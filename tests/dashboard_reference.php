<?php
declare(strict_types=1);

// Isolated fixture for the new read models. Never run against the user's preview.
require __DIR__ . '/queue_support.php';
if (config('database', 'database') !== 'sehat_akses_smartbin_batch1_auth_test') {
    fwrite(STDERR, "DITOLAK: database khusus batch-1 diperlukan.\n"); exit(1);
}
$pdo = $database->connection();
if ((int) $pdo->query('SELECT COUNT(*) FROM queues')->fetchColumn() !== 0) {
    throw new RuntimeException('Perlu database uji tanpa antrean; tidak menghapus antrean yang ada.');
}
$fixture = new QueueTestFixture($database);
$passed = 0;
$check = static function (string $label, bool $condition) use (&$passed): void {
    if (!$condition) { throw new RuntimeException($label); }
    $passed++; echo 'PASS ' . $label . PHP_EOL;
};
try {
    $today = new DateTimeImmutable(date('Y-m-d'));
    $insert = $pdo->prepare('INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number,status) VALUES(?,?,?,?,?,?)');
    $specs = [
        ['patient', 'primary', 0, 'menunggu'], ['other', 'primary', 0, 'dipanggil'],
        ['p1', 'primary', 0, 'selesai'], ['p2', 'primary', 0, 'dibatalkan'],
        ['patient', 'primary', 1, 'menunggu'], ['p3', 'primary', -7, 'selesai'],
        ['p4', 'primary', -1, 'selesai'], ['p5', 'foreign', 0, 'menunggu'],
    ];
    foreach ($specs as $index => [$user, $scope, $offset, $status]) {
        $insert->execute([$fixture->user($user), $fixture->data['facilities'][$scope], $fixture->sid($scope),
            $today->modify(($offset >= 0 ? '+' : '') . $offset . ' days')->format('Y-m-d'), $index + 1, $status]);
    }
    $service = new App\Services\DashboardService($database);
    $report = $service->report();
    $check('Report uses exactly seven visit dates', count($report['daily']) === 7 && $report['periodStart'] === $today->modify('-6 days')->format('Y-m-d') && $report['periodEnd'] === $today->format('Y-m-d'));
    $check('Future and out-of-period visits excluded', $report['reportTotal'] === 6);
    $check('Statuses come from real rows, including cancellation', $report['statuses'] === ['menunggu' => 2, 'dipanggil' => 1, 'selesai' => 2, 'dibatalkan' => 1]);
    $check('Chart and status totals reconcile', array_sum(array_column($report['daily'], 'total')) === $report['reportTotal']);
    $check('Missing dates are truthful zero counts', count(array_filter($report['daily'], static fn ($row) => $row['total'] === 0)) === 5);
    $staff = $service->staff($fixture->user('staff'));
    $check('Staff metrics count only today and assigned facility', (int) $staff['metrics']['Antrean hari ini'] === 4 && (int) $staff['metrics']['Dipanggil hari ini'] === 1);
    $check('Capacity excludes cancelled and other dates', count($staff['capacity']) === 1 && (int) $staff['capacity'][0]['used'] === 3);
    $check('Staff capacity does not leak foreign facility', (int) $staff['capacity'][0]['id'] === $fixture->sid('primary'));
    $check('Unassigned staff has no capacity data', $service->staff($fixture->user('unassigned'))['capacity'] === []);
    $patient = $service->patient($fixture->user());
    $check('Patient history remains owned', count($patient['queues']) === 2);
    $check('Active ticket selects earliest current or future booking', $patient['activeQueue']['queue_date'] === $today->format('Y-m-d') && (int) $patient['activeQueue']['queue_number'] === 1);
    $check('Patient read model does not expose all-facility capacity', !array_key_exists('capacity', $patient));
    $check('Admin summary includes all queue rows', (int) $service->admin()['metrics']['Total antrean'] === 8);
    $filters = App\Helpers\CatalogValidator::filters(['q' => $fixture->data['tag']]);
    $directory = $service->patientDirectory($filters);
    $check('Patient search uses actual catalogue rows', $directory['total'] === 2 && count($directory['matchedFacilities']) === 2);
    $pdo->prepare('UPDATE services SET name=? WHERE id=?')->execute(['DEMO dental ' . $fixture->data['tag'] . ' 100%_', $fixture->sid('primary')]);
    $filters['q'] = 'dental ' . $fixture->data['tag'];
    $directory = $service->patientDirectory($filters);
    $check('Service search returns its facility, not just facility-name matches', $directory['total'] === 1 && (int) $directory['matchedFacilities'][0]['id'] === $fixture->data['facilities']['primary']);
    $check('Patient facility cards do not expose queue identities', !array_key_exists('user_id', $directory['matchedFacilities'][0]) && !array_key_exists('queue_number', $directory['matchedFacilities'][0]));
    $filters['q'] = '100%_';
    $check('Patient search escapes literal wildcard characters', $service->patientDirectory($filters)['total'] === 1);
    $filters['q'] = "' OR 1=1 --";
    $check('Search injection remains literal text', $service->patientDirectory($filters)['total'] === 0);
    $filters['q'] = $fixture->data['tag']; $filters['district'] = 'Porong';
    $check('Patient district filter combines with search', $service->patientDirectory($filters)['total'] === 0);
    $filters['district'] = ''; $filters['page'] = '2';
    $directory = $service->patientDirectory($filters);
    $check('Out-of-range result page does not fabricate cards', $directory['total'] === 2 && $directory['matchedFacilities'] === []);
    $pdo->prepare('UPDATE services SET is_active=0 WHERE id=?')->execute([$fixture->sid('primary')]);
    $check('Inactive services excluded from capacity', $service->staff($fixture->user('staff'))['capacity'] === []);
    $filters['page'] = '1'; $filters['q'] = 'dental ' . $fixture->data['tag'];
    $check('Inactive service name cannot return a searchable card', $service->patientDirectory($filters)['total'] === 0);
    echo $passed . " dashboard reference checks passed.\n";
} finally {
    QueueTestFixture::cleanup($pdo, $fixture->data);
}
