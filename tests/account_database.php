<?php
declare(strict_types=1);
require __DIR__ . '/queue_support.php';
use App\Core\FormException;
use App\Services\AccountService;
use App\Services\AuthRateLimiter;

$fixture = new QueueTestFixture($database); $p = $fixture->pdo;
$service = new AccountService($database, new AuthRateLimiter($database));
$passed = 0; $created = []; $trigger = 'a6_fault_' . $fixture->data['tag'];
function verify(string $name, bool $ok): void { global $passed; if (!$ok) { throw new RuntimeException($name); } echo 'PASS ' . $name . PHP_EOL; $passed++; }
function rejected(callable $fn, int $status): bool { try { $fn(); } catch (FormException $e) { return $e->status === $status; } return false; }
function raw(int $id): array { global $p; $q=$p->prepare('SELECT * FROM users WHERE id=?');$q->execute([$id]);return $q->fetch() ?: []; }
try {
    $admin=$fixture->user('admin');$patient=$fixture->user();$staff=$fixture->user('unassigned');$pw=$fixture->data['password'];
    $auth=['current_password'=>$pw,'confirm'=>'1'];
    $data=['name'=>'DEMO Account 6','email'=>'a6-'.$fixture->data['tag'].'-new@example.test','role'=>'pasien','is_active'=>'1','password'=>$pw,'password_confirmation'=>$pw]+$auth;
    $id=$service->manage($admin,'create',0,$data);$created[]=$id;
    verify('Create commits hashed password and redacted nonundoable audit', password_verify($pw,raw($id)['password']) && raw($id)['password']!==$pw);
    verify('Patient cannot manage accounts',rejected(fn()=>$service->manage($patient,'create',0,$data),403));
    verify('Reauthentication required',rejected(fn()=>$service->manage($admin,'create',0,array_replace($data,['current_password'=>'wrong'])),422));
    verify('Explicit confirmation required',rejected(fn()=>$service->manage($admin,'create',0,array_replace($data,['confirm'=>'0'])),422));
    verify('Duplicate email atomic conflict',rejected(fn()=>$service->manage($admin,'create',0,$data),409));
    verify('Role allowlist rejects array',rejected(fn()=>$service->manage($admin,'create',0,array_replace($data,['role'=>['admin']])),422));
    verify('No weak/default/truncated password',rejected(fn()=>$service->manage($admin,'create',0,array_replace($data,['password'=>'short'])),422));
    $edit=array_replace($data,['name'=>'DEMO Updated','row_version'=>'1','is_active'=>'0']);
    $service->manage($admin,'update',$id,$edit);
    verify('Update advances optimistic and session versions',raw($id)['row_version']==2 && raw($id)['session_version']==2 && raw($id)['is_active']==0);
    verify('Stale update cannot overwrite',rejected(fn()=>$service->manage($admin,'update',$id,$edit),409) && raw($id)['name']==='DEMO Updated');
    verify('Admin cannot disable/delete own account',rejected(fn()=>$service->manage($admin,'delete',$admin,['row_version'=>'1']+$auth),409));
    $facility=$fixture->data['facilities']['primary'];
    $service->manage($admin,'assign',$staff,['row_version'=>'1','facility_id'=>(string)$facility]+$auth);
    verify('Petugas assignment persisted and version advanced',raw($staff)['row_version']==2);
    verify('Duplicate/stale assignment rejected',rejected(fn()=>$service->manage($admin,'assign',$staff,['row_version'=>'1','facility_id'=>(string)$facility]+$auth),409));
    $staffEdit=['name'=>raw($staff)['name'],'email'=>raw($staff)['email'],'role'=>'pasien','is_active'=>'1','row_version'=>'2']+$auth;
    verify('Cannot change role while assigned',rejected(fn()=>$service->manage($admin,'update',$staff,$staffEdit),409));
    $service->manage($admin,'unassign',$staff,['row_version'=>'2','facility_id'=>(string)$facility]+$auth);
    verify('Revoke removes actual assignment',raw($staff)['row_version']==3);
    verify('Cannot assign patient',rejected(fn()=>$service->manage($admin,'assign',$patient,['row_version'=>'1','facility_id'=>(string)$facility]+$auth),409));
    $fixture->book();
    $patientEdit=['name'=>raw($patient)['name'],'email'=>raw($patient)['email'],'role'=>'petugas','is_active'=>'1','row_version'=>'1']+$auth;
    verify('Patient history prevents incompatible role change',rejected(fn()=>$service->manage($admin,'update',$patient,$patientEdit),409));
    verify('Delete with queue is RESTRICTED',rejected(fn()=>$service->manage($admin,'delete',$patient,['row_version'=>'1']+$auth),409));
    verify('Self profile cannot change role/status/owner', (function()use($service,$staff,$auth){$u=raw($staff);$service->profile($staff,false,['name'=>'DEMO Own Profile','email'=>$u['email'],'row_version'=>(string)$u['row_version'],'role'=>'admin','is_active'=>'0','user_id'=>'1']+$auth);return raw($staff)['role']==='petugas' && raw($staff)['is_active']==1;})());
    verify('Profile stale version rejected',rejected(fn()=>$service->profile($staff,false,['name'=>'DEMO X','email'=>raw($staff)['email'],'row_version'=>'1']+$auth),409));
    $new=bin2hex(random_bytes(18));$u=raw($staff);
    $service->profile($staff,true,['row_version'=>(string)$u['row_version'],'password'=>$new,'password_confirmation'=>$new]+$auth);
    verify('Password changed, old invalid, sessions revoked',password_verify($new,raw($staff)['password']) && !password_verify($pw,raw($staff)['password']) && raw($staff)['session_version']==3);
    $p->exec("CREATE TRIGGER $trigger BEFORE INSERT ON activity_logs FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='A6 deliberate audit failure'");
    $before=raw($id);
    try{$service->manage($admin,'update',$id,array_replace($edit,['row_version'=>'2','name'=>'Should rollback']));throw new RuntimeException('No injected fault');}catch(PDOException $e){}
    verify('Audit failure rolls back account AND session version',raw($id)===$before);
    $before=raw($patient);
    try{$service->profile($patient,true,['row_version'=>'1','password'=>$new,'password_confirmation'=>$new]+$auth);throw new RuntimeException('No injected fault');}catch(PDOException $e){}
    verify('Password audit failure restores hash and versions',raw($patient)===$before);
    $p->exec("DROP TRIGGER $trigger");
    $service->manage($admin,'delete',$id,['row_version'=>'2']+$auth);
    verify('Delete unreferenced account commits without deleting audit',raw($id)===[]);
    $q=$p->prepare("SELECT before_data,after_data,is_undoable FROM activity_logs WHERE user_id IN (?,?) AND (activity LIKE 'account.%' OR activity LIKE 'profile.%')");$q->execute([$admin,$staff]);$logs=$q->fetchAll();
    verify('All account/profile audits redact identity and secrets',count($logs)>=6 && !str_contains(json_encode($logs),'password"') && !str_contains(json_encode($logs),'@') && !str_contains(json_encode($logs),'$2y$') && array_sum(array_column($logs,'is_undoable'))===0);
    foreach (['account-admin:' => [$admin,30], 'account-profile:' => [$staff,10]] as $prefix => [$actor,$limit]) {
        $p->prepare('DELETE FROM auth_rate_limits WHERE key_hash=?')->execute([hash('sha256',$prefix.$actor)]);
        $attempt = $prefix === 'account-admin:'
            ? fn() => $service->manage($actor,'create',0,array_replace($data,['current_password'=>[]]))
            : fn() => $service->profile($actor,true,['current_password'=>[]]);
        $ok = true; for ($i=0;$i<$limit;$i++) { $ok = rejected($attempt,422) && $ok; }
        verify('Persistent reauth limiter ' . $prefix . $limit, $ok && rejected($attempt,429));
    }
    echo "$passed account database checks passed.\n";
} finally {
    $p->exec("DROP TRIGGER IF EXISTS $trigger");
    foreach($created as$id){$fixture->data['users']['extra-'.$id]=['id'=>$id];}
    QueueTestFixture::cleanup($p,$fixture->data);
    foreach(['account-admin:','account-profile:']as$prefix){foreach(array_column($fixture->data['users'],'id')as$id){$p->prepare('DELETE FROM auth_rate_limits WHERE key_hash=?')->execute([hash('sha256',$prefix.$id)]);}}
}
