<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (config('app','environment') !== 'testing' || !str_ends_with((string) config('database','database'), '_auth_test')) {
    fwrite(STDERR,"DITOLAK: perlu APP_ENV=testing dan database khusus *_auth_test.\n"); exit(1);
}
use App\Core\FormException;
use App\Models\CatalogRepository;
use App\Services\{CatalogService, AdminActivityService, UndoService};

final class UndoFixture
{
    public PDO $pdo; public CatalogRepository $repo; public CatalogService $catalog; public AdminActivityService $activity; public UndoService $undo;
    public int $a; public int $b; public string $tag;
    private array $facilities=[]; private array $services=[];
    public function __construct(App\Core\Database $db)
    {
        $this->pdo=$db->connection(); $this->repo=new CatalogRepository($db); $this->catalog=new CatalogService($db,$this->repo);
        $this->activity=new AdminActivityService($db); $this->undo=new UndoService($db,$this->repo,$this->activity); $this->tag='UD-'.bin2hex(random_bytes(8));
        foreach(['a','b']as$key){$this->pdo->prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')")->execute([$this->tag.' '.$key,$this->tag.$key.'@example.test',password_hash(bin2hex(random_bytes(18)),PASSWORD_DEFAULT)]);$this->$key=(int)$this->pdo->lastInsertId();}
    }
    public function facility(string $label='F'):int
    {
        $id=$this->catalog->save('facilities',['name'=>$this->tag.' '.$label,'description'=>'DEMO original','is_demo'=>'1','is_active'=>'1','type'=>'klinik','district'=>'Krian','address'=>'Alamat tidak disediakan — DEMO test'],null,$this->a);
        $this->facilities[]=$id;return $id;
    }
    public function service(int $f):int
    {
        $id=$this->catalog->save('services',['name'=>$this->tag.' S','description'=>'DEMO original','is_demo'=>'1','is_active'=>'1','facility_id'=>(string)$f,'category_id'=>'1','daily_capacity'=>'17'],null,$this->a);
        $this->services[]=$id;return $id;
    }
    public function update(string $entity,int $id,array $changes=[],?int $actor=null):int
    {
        $row=$this->repo->find($entity,$id);$input=[];
        foreach(CatalogRepository::editableFields($entity)as$field){$input[$field]=(string)($row[$field]??'');}
        foreach(['verified_at','coordinates_verified_at']as$date){if(isset($input[$date])){$input[$date]=substr($input[$date],0,10);}}
        $input['row_version']=(string)$row['row_version'];$input['coordinate_confirmed']='1';
        $this->catalog->save($entity,array_replace($input,$changes),$id,$actor??$this->a);
        return (int)$this->activity->pending($actor??$this->a)->peek()['id'];
    }
    public function log(int $id):array{$q=$this->pdo->prepare('SELECT * FROM activity_logs WHERE id=?');$q->execute([$id]);return $q->fetch();}
    public function clean():void
    {
        $this->pdo->beginTransaction();
        try{
            $this->pdo->prepare('DELETE FROM queues WHERE user_id IN (?,?)')->execute([$this->a,$this->b]);
            foreach($this->services as$id){$this->pdo->prepare('DELETE FROM services WHERE id=?')->execute([$id]);}
            foreach($this->facilities as$id){$this->pdo->prepare('DELETE FROM facilities WHERE id=?')->execute([$id]);}
            $this->pdo->prepare('DELETE FROM activity_logs WHERE user_id IN (?,?)')->execute([$this->a,$this->b]);
            $this->pdo->prepare('DELETE FROM users WHERE id IN (?,?)')->execute([$this->a,$this->b]);$this->pdo->commit();
        }catch(Throwable$error){$this->pdo->rollBack();throw$error;}
    }
}
$passed=0;$failed=0;
function ud(string $label,callable $test):void{
    global $database,$passed,$failed;$f=new UndoFixture($database);
    try{$test($f);$passed++;echo"PASS $label\n";}catch(Throwable$e){$failed++;echo"FAIL $label: {$e->getMessage()}\n";}finally{$f->clean();}
}
function ensure(bool $value):void{if(!$value){throw new RuntimeException('Assertion failed');}}
function denied(callable $test,int $status=409):void{try{$test();}catch(FormException$e){ensure($e->status===$status);return;}throw new RuntimeException('Expected rejection');}
ud('Empty stack and create-only history cannot be undone',function($x){$x->facility();ensure($x->activity->pending($x->a)->isEmpty());denied(fn()=>$x->undo->undo($x->a,999999999));});
ud('Undo restores actual facility fields, not just history',function($x){$f=$x->facility();$before=$x->repo->find('facilities',$f);$log=$x->update('facilities',$f,['description'=>'DEMO changed','is_active'=>'0']);$x->undo->undo($x->a,$log);$row=$x->repo->find('facilities',$f);ensure($row['description']===$before['description']&&$row['is_active']===1&&$row['row_version']===3&&$x->log($log)['undone_at']!==null);});
ud('Undo writes before/after audit and preserves original snapshots',function($x){$f=$x->facility();$log=$x->update('facilities',$f,['description'=>'DEMO changed']);$original=$x->log($log);$x->undo->undo($x->a,$log);$new=$x->activity->recent($x->a)[0];ensure($new['activity']==='catalog.undo'&&json_decode($new['before_data'],true)['description']==='DEMO changed'&&json_decode($new['after_data'],true)['description']==='DEMO original'&&$x->log($log)['after_data']===$original['after_data']);});
ud('Repeated undo request cannot apply twice',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$x->undo->undo($x->a,$log);$before=$x->repo->find('facilities',$f);denied(fn()=>$x->undo->undo($x->a,$log));ensure($before===$x->repo->find('facilities',$f));});
ud('Consecutive same-entity LIFO undos preserve monotonic versions',function($x){$f=$x->facility();$a=$x->update('facilities',$f,['description'=>'DEMO A']);$aOriginal=$x->log($a);$b=$x->update('facilities',$f,['description'=>'DEMO B']);$x->undo->undo($x->a,$b);ensure($x->log($a)['undo_expected_version']===4&&$x->log($a)['after_data']===$aOriginal['after_data']);$x->undo->undo($x->a,$a);$row=$x->repo->find('facilities',$f);ensure($row['description']==='DEMO original'&&$row['row_version']===5&&$x->activity->pending($x->a)->isEmpty());});
ud('New update after undo continues an intact predecessor chain',function($x){$f=$x->facility();$a=$x->update('facilities',$f,['description'=>'DEMO A']);$b=$x->update('facilities',$f,['description'=>'DEMO B']);$x->undo->undo($x->a,$b);$c=$x->update('facilities',$f,['description'=>'DEMO C']);$x->undo->undo($x->a,$c);$x->undo->undo($x->a,$a);ensure($x->repo->find('facilities',$f)['description']==='DEMO original');});
ud('Global own stack rejects skipping a newer entity update',function($x){$f=$x->facility('F');$g=$x->facility('G');$a=$x->update('facilities',$f);$b=$x->update('facilities',$g);denied(fn()=>$x->undo->undo($x->a,$a));$x->undo->undo($x->a,$b);$x->undo->undo($x->a,$a);ensure($x->activity->pending($x->a)->isEmpty());});
ud('Another admin cannot undo the owner log',function($x){$f=$x->facility();$log=$x->update('facilities',$f);denied(fn()=>$x->undo->undo($x->b,$log));ensure($x->log($log)['undone_at']===null);});
ud('Another admin edit causes conflict without overwriting it',function($x){$f=$x->facility();$a=$x->update('facilities',$f,['description'=>'DEMO A']);$x->update('facilities',$f,['description'=>'DEMO B'],$x->b);denied(fn()=>$x->undo->undo($x->a,$a));ensure($x->repo->find('facilities',$f)['description']==='DEMO B'&&$x->log($a)['undone_at']===null);});
ud('Other-admin undo does not authorize crossing their intervening edit',function($x){$f=$x->facility();$a=$x->update('facilities',$f,['description'=>'DEMO A']);$b=$x->update('facilities',$f,['description'=>'DEMO B'],$x->b);$x->undo->undo($x->b,$b);denied(fn()=>$x->undo->undo($x->a,$a));ensure($x->repo->find('facilities',$f)['description']==='DEMO A');});
ud('Content changed outside version system still conflicts',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$x->pdo->prepare('UPDATE facilities SET description=? WHERE id=?')->execute(['DEMO external',$f]);denied(fn()=>$x->undo->undo($x->a,$log));});
ud('Deleted entity cannot be recreated by undo',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$x->catalog->delete('facilities',$f,'2',$x->a);denied(fn()=>$x->undo->undo($x->a,$log));ensure($x->repo->find('facilities',$f)===null);});
ud('Duplicate restored name rolls back entity/log flags',function($x){$f=$x->facility('F');$original=$x->repo->find('facilities',$f)['name'];$log=$x->update('facilities',$f,['name'=>$original.' renamed']);$x->facility('F');denied(fn()=>$x->undo->undo($x->a,$log));ensure($x->repo->find('facilities',$f)['name']===$original.' renamed'&&$x->log($log)['undone_at']===null);});
ud('Service capacity and active state really restored',function($x){$f=$x->facility();$s=$x->service($f);$log=$x->update('services',$s,['daily_capacity'=>'28','is_active'=>'0']);$x->undo->undo($x->a,$log);$row=$x->repo->find('services',$s);ensure($row['daily_capacity']===17&&$row['is_active']===1&&$row['row_version']===3);});
ud('Undo service relocation with new queue is restricted',function($x){$f=$x->facility('F');$g=$x->facility('G');$s=$x->service($f);$log=$x->update('services',$s,['facility_id'=>(string)$g]);$x->pdo->prepare("INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number) VALUES(?,?,?,'2031-01-01',9101)")->execute([$x->a,$g,$s]);denied(fn()=>$x->undo->undo($x->a,$log));ensure($x->repo->find('services',$s)['facility_id']===$g&&$x->log($log)['undone_at']===null);});
ud('Malformed/incomplete snapshot is rejected without marking undone',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$x->pdo->prepare("UPDATE activity_logs SET before_data='{}' WHERE id=?")->execute([$log]);denied(fn()=>$x->undo->undo($x->a,$log));ensure($x->log($log)['undone_at']===null);});
ud('Missing editable snapshot column is rejected',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$before=json_decode($x->log($log)['before_data'],true);unset($before['description']);$x->pdo->prepare('UPDATE activity_logs SET before_data=? WHERE id=?')->execute([json_encode($before),$log]);denied(fn()=>$x->undo->undo($x->a,$log));});
ud('Unsafe old source fails current validator and rolls back',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$before=json_decode($x->log($log)['before_data'],true);$before['source_url']='javascript:alert(1)';$x->pdo->prepare('UPDATE activity_logs SET before_data=? WHERE id=?')->execute([json_encode($before),$log]);denied(fn()=>$x->undo->undo($x->a,$log));ensure($x->log($log)['undone_at']===null);});
ud('Undo rejects noncanonical snapshot instead of silently normalizing it',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$before=json_decode($x->log($log)['before_data'],true);$before['description']='  DEMO original  ';$x->pdo->prepare('UPDATE activity_logs SET before_data=? WHERE id=?')->execute([json_encode($before),$log]);denied(fn()=>$x->undo->undo($x->a,$log));});
ud('Unsupported log type cannot be forced into undo by flag',function($x){$x->pdo->prepare("INSERT INTO activity_logs(user_id,activity,description,is_undoable) VALUES(?,'auth.login','DEMO test',1)")->execute([$x->a]);$log=(int)$x->pdo->lastInsertId();denied(fn()=>$x->undo->undo($x->a,$log));});
ud('Inactive admin and revoked role cannot undo',function($x){$f=$x->facility();$log=$x->update('facilities',$f);$x->pdo->prepare('UPDATE users SET is_active=0 WHERE id=?')->execute([$x->a]);denied(fn()=>$x->undo->undo($x->a,$log),403);$x->pdo->prepare("UPDATE users SET is_active=1,role='pasien' WHERE id=?")->execute([$x->a]);denied(fn()=>$x->undo->undo($x->a,$log),403);});
ud('Stale intended log never silently undoes the new top',function($x){$f=$x->facility();$a=$x->update('facilities',$f,['description'=>'DEMO A']);$b=$x->update('facilities',$f,['description'=>'DEMO B']);denied(fn()=>$x->undo->undo($x->a,$a));ensure($x->repo->find('facilities',$f)['description']==='DEMO B'&&$x->log($b)['undone_at']===null);});
ud('Undo audit insert failure rolls back restored row and undone flag',function($x){
    $f=$x->facility();$log=$x->update('facilities',$f,['description'=>'DEMO changed']);$before=$x->repo->find('facilities',$f);$oldLog=$x->log($log);$trigger='ud_audit_'.bin2hex(random_bytes(6));
    // Test-only, uniquely named trigger in guarded *_auth_test, scoped to this actor.
    $x->pdo->exec("CREATE TRIGGER $trigger BEFORE INSERT ON activity_logs FOR EACH ROW BEGIN IF NEW.activity='catalog.undo' AND NEW.user_id={$x->a} THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='UD_TEST injected audit failure'; END IF; END");
    try{$caught=false;try{$x->undo->undo($x->a,$log);}catch(PDOException$e){ensure((int)$e->errorInfo[1]===1644);$caught=true;}ensure($caught&&$before===$x->repo->find('facilities',$f)&&$oldLog===$x->log($log));}
    finally{$x->pdo->exec("DROP TRIGGER $trigger");}
});
echo "$passed passed, $failed failed. All test rows/triggers cleaned.\n";
exit($failed?1:0);
