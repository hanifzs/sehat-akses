<?php
declare(strict_types=1);
require __DIR__.'/queue_support.php';
$input=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);$pdo=$database->connection();$action=$input['action']??'';
if($action==='setup'){$fixture=new QueueTestFixture($database);$output=$fixture->data;}
elseif($action==='clear-limits'){$pdo->exec('DELETE FROM auth_rate_limits');$output=['cleared'=>true];}
else{
    $data=$input['fixture'];$tag=$data['tag']??'';
    if(!preg_match('/^[a-f0-9]{12}$/D',$tag)){throw new RuntimeException('Invalid fixture');}
    foreach($data['facilities']as$id){$q=$pdo->prepare('SELECT name FROM facilities WHERE id=?');$q->execute([$id]);if(!str_contains((string)$q->fetchColumn(),'Q5-'.$tag)){throw new RuntimeException('Not own fixture');}}
    $sid=(int)($data['services'][$input['scope']??'primary']);
    if($action==='cleanup'){QueueTestFixture::cleanup($pdo,$data);$output=['cleaned'=>true];}
    elseif($action==='state'){
        $q=$pdo->prepare('SELECT * FROM queues WHERE service_id IN (?,?) ORDER BY queue_date,queue_number,id');$q->execute(array_values($data['services']));$queues=$q->fetchAll();
        $q=$pdo->prepare('SELECT * FROM queue_counters WHERE service_id IN (?,?) ORDER BY counter_date');$q->execute(array_values($data['services']));$counters=$q->fetchAll();
        $ids=array_column($data['users'],'id');$marks=implode(',',array_fill(0,count($ids),'?'));
        $q=$pdo->prepare("SELECT id,user_id,activity,entity_type,entity_id,before_data,after_data,is_undoable FROM activity_logs WHERE user_id IN ($marks) ORDER BY id");$q->execute($ids);
        $output=['queues'=>$queues,'counters'=>$counters,'logs'=>$q->fetchAll()];
    }elseif($action==='capacity'){
        $capacity=(int)$input['value'];if($capacity<1||$capacity>10000){throw new RuntimeException('Invalid capacity');}
        $pdo->prepare('UPDATE services SET daily_capacity=?,row_version=row_version+1 WHERE id=?')->execute([$capacity,$sid]);$output=['updated'=>true];
    }elseif($action==='assignment'){
        $uid=$data['users'][$input['user']??'staff']['id'];
        $pdo->prepare('DELETE FROM facility_staff WHERE user_id=?')->execute([$uid]);$output=['updated'=>true];
    }elseif($action==='active'){
        $uid=$data['users'][$input['user']??'patient']['id'];$pdo->prepare('UPDATE users SET is_active=? WHERE id=?')->execute([(int)$input['value'],$uid]);$output=['updated'=>true];
    }else{throw new RuntimeException('Unknown fixture action');}
}
echo json_encode($output,JSON_THROW_ON_ERROR);
