<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$database=require dirname(__DIR__).'/app/bootstrap.php';
if(config('app','environment')!=='testing'||!str_ends_with((string)config('database','database'),'_auth_test')){fwrite(STDERR,"DITOLAK: perlu testing dan *_auth_test.\n");exit(1);}
$pdo=$database->connection();$input=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);$tag=$input['tag']??'';
if(!is_string($tag)||!preg_match('/^[a-f0-9]{12}$/D',$tag)){throw new RuntimeException('Invalid fixture tag');}
if($input['action']==='extra-admin'){
    $email='admin2-'.$tag.'@example.test';
    $pdo->prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')")->execute(['DEMO Test admin2 '.$tag,$email,password_hash($input['password'],PASSWORD_DEFAULT)]);
    $output=['id'=>(int)$pdo->lastInsertId(),'email'=>$email,'role'=>'admin'];
}elseif($input['action']==='connect'){
    $ids=[(int)$input['from'],(int)$input['to']];
    $q=$pdo->prepare('SELECT id,name FROM facilities WHERE id IN (?,?)');$q->execute($ids);$rows=$q->fetchAll();
    if(count($rows)!==2){throw new RuntimeException('Fixture endpoints missing');}
    foreach($rows as$row){if(!str_contains($row['name'],'CT-'.$tag)){throw new RuntimeException('Not a test facility');}}
    $pdo->prepare('INSERT INTO facility_connections(source_id,destination_id,is_demo) VALUES(?,?,1)')->execute($ids);
    $output=['id'=>(int)$pdo->lastInsertId()];
}else{throw new RuntimeException('Unknown fixture action');}
echo json_encode($output,JSON_THROW_ON_ERROR);
