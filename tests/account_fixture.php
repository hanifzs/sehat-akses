<?php
declare(strict_types=1);
require __DIR__ . '/queue_support.php';
$input = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
$pdo = $database->connection(); $action = $input['action'] ?? '';
if ($action === 'setup') {
    $fixture = new QueueTestFixture($database); $data = $fixture->data;
    $email = 'q5-' . $data['tag'] . '-admin2@example.test';
    $pdo->prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')")->execute(['DEMO Admin 2',$email,password_hash($data['password'],PASSWORD_DEFAULT)]);
    $data['users']['admin2'] = ['id' => (int) $pdo->lastInsertId(), 'email' => $email, 'role' => 'admin'];
    $output = $data;
} elseif ($action === 'clear-limits') {
    $pdo->exec('DELETE FROM auth_rate_limits'); $output = ['ok' => true];
} else {
    $data = $input['fixture']; $tag = $data['tag'] ?? '';
    if (!preg_match('/^[a-f0-9]{12}$/D', $tag)) { throw new RuntimeException('Invalid fixture'); }
    foreach ($data['facilities'] as $id) {
        $q = $pdo->prepare('SELECT name FROM facilities WHERE id=?'); $q->execute([$id]);
        if (!str_contains((string) $q->fetchColumn(), 'Q5-' . $tag)) { throw new RuntimeException('Not own fixture'); }
    }
    $q = $pdo->prepare('SELECT id FROM users WHERE email LIKE ?'); $q->execute(['a6-' . $tag . '-%@example.test']);
    foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) { $data['users']['extra-' . $id] = ['id' => (int) $id]; }
    $ids = array_values(array_unique(array_column($data['users'], 'id'))); $marks = implode(',', array_fill(0, count($ids), '?'));
    if ($action === 'cleanup') { QueueTestFixture::cleanup($pdo, $data); $output = ['ok' => true]; }
    elseif ($action === 'state') {
        $q = $pdo->prepare("SELECT id,name,email,role,is_active,row_version,session_version FROM users WHERE id IN ($marks) ORDER BY id"); $q->execute($ids); $users = $q->fetchAll();
        $q = $pdo->prepare("SELECT * FROM facility_staff WHERE user_id IN ($marks) ORDER BY user_id,facility_id"); $q->execute($ids); $assignments = $q->fetchAll();
        $q = $pdo->prepare("SELECT activity,before_data,after_data,is_undoable FROM activity_logs WHERE user_id IN ($marks) ORDER BY id"); $q->execute($ids);
        $output = ['users' => $users, 'assignments' => $assignments, 'logs' => $q->fetchAll()];
    } else { throw new RuntimeException('Unknown action'); }
}
echo json_encode($output, JSON_THROW_ON_ERROR);
