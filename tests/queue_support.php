<?php
declare(strict_types=1);
// Shared CLI-only fixtures; never a web endpoint or runtime dependency.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database = require dirname(__DIR__) . '/app/bootstrap.php';
if (config('app','environment') !== 'testing' || !str_ends_with((string) config('database','database'), '_auth_test')) {
    fwrite(STDERR,"DITOLAK: perlu APP_ENV=testing dan database khusus *_auth_test.\n"); exit(1);
}

final class QueueTestFixture
{
    public array $data;
    public PDO $pdo;
    public App\Models\QueueRepository $repository;
    public App\Models\CatalogRepository $catalog;
    public App\Services\QueueService $service;
    public function __construct(App\Core\Database $db)
    {
        $this->pdo=$db->connection(); $this->repository=new App\Models\QueueRepository($db); $this->catalog=new App\Models\CatalogRepository($db);
        $this->service=new App\Services\QueueService($db,$this->repository,$this->catalog);
        $tag=bin2hex(random_bytes(6)); $password=bin2hex(random_bytes(18)); $hash=password_hash($password,PASSWORD_DEFAULT);
        $this->data=['tag'=>$tag,'password'=>$password,'users'=>[],'facilities'=>[],'services'=>[]]; $this->pdo->beginTransaction();
        try {
            foreach(['patient'=>'pasien','other'=>'pasien','staff'=>'petugas','staff2'=>'petugas','unassigned'=>'petugas','admin'=>'admin',...array_fill_keys(array_map(fn($i)=>'p'.$i,range(1,8)),'pasien')]as$key=>$role){
                $email='q5-'.$tag.'-'.$key.'@example.test';
                $this->pdo->prepare('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)')->execute(['DEMO Q5 '.$tag.' '.$key,$email,$hash,$role]);
                $this->data['users'][$key]=['id'=>(int)$this->pdo->lastInsertId(),'email'=>$email,'role'=>$role];
            }
            foreach(['primary','foreign']as$key){
                $this->pdo->prepare("INSERT INTO facilities(name,type,address,district,description,is_demo) VALUES(?,'klinik','Alamat tidak disediakan — DEMO test','Krian','DEMO queue fixture',1)")->execute(['DEMO Q5-'.$tag.' '.$key]);
                $this->data['facilities'][$key]=(int)$this->pdo->lastInsertId();
                $this->pdo->prepare("INSERT INTO services(facility_id,category_id,name,description,daily_capacity,is_demo) VALUES(?,1,?,'DEMO queue fixture',3,1)")->execute([$this->data['facilities'][$key],'DEMO Q5-'.$tag.' '.$key]);
                $this->data['services'][$key]=(int)$this->pdo->lastInsertId();
            }
            foreach(['staff','staff2']as$key){$this->pdo->prepare('INSERT INTO facility_staff(user_id,facility_id) VALUES(?,?)')->execute([$this->user($key),$this->data['facilities']['primary']]);}
            $this->pdo->commit();
        }catch(Throwable$e){$this->pdo->rollBack();throw$e;}
    }
    public function user(string $key='patient'):int{return $this->data['users'][$key]['id'];}
    public function sid(string $key='primary'):int{return $this->data['services'][$key];}
    public function book(string $user='patient',?string $date=null,string $scope='primary'):int{return $this->service->book($this->user($user),$this->sid($scope),$date??App\Helpers\QueueRules::today());}
    public function row(int $id):array{return $this->repository->raw($id);}
    public function counter(?string $date=null):int{
        $q=$this->pdo->prepare('SELECT last_number FROM queue_counters WHERE service_id=? AND counter_date=?');$q->execute([$this->sid(),$date??App\Helpers\QueueRules::today()]);return(int)($q->fetchColumn()?:0);
    }
    public function capacity(int $value):void{$this->pdo->prepare('UPDATE services SET daily_capacity=?,row_version=row_version+1 WHERE id=?')->execute([$value,$this->sid()]);}
    public static function cleanup(PDO $pdo,array $data):void
    {
        if(!preg_match('/^[a-f0-9]{12}$/D',$data['tag']??'')){throw new RuntimeException('Invalid test tag');}
        $facilities=array_values($data['facilities']);$users=array_column($data['users'],'id');$services=array_values($data['services']);
        foreach($facilities as$id){$q=$pdo->prepare('SELECT name FROM facilities WHERE id=?');$q->execute([$id]);if(!str_contains((string)$q->fetchColumn(),'Q5-'.$data['tag'])){throw new RuntimeException('Not own fixture');}}
        $pdo->beginTransaction();
        try{
            $marks=implode(',',array_fill(0,count($services),'?'));
            foreach(['queues','queue_counters']as$table){$pdo->prepare("DELETE FROM $table WHERE service_id IN ($marks)")->execute($services);}
            $pdo->prepare("DELETE FROM services WHERE id IN ($marks)")->execute($services);
            $marks=implode(',',array_fill(0,count($users),'?'));
            foreach(['activity_logs','facility_staff']as$table){$pdo->prepare("DELETE FROM $table WHERE user_id IN ($marks)")->execute($users);}
            foreach($facilities as$id){$pdo->prepare('DELETE FROM facilities WHERE id=?')->execute([$id]);}
            $pdo->prepare("DELETE FROM users WHERE id IN ($marks)")->execute($users);$pdo->commit();
        }catch(Throwable$e){$pdo->rollBack();throw$e;}
    }
}
