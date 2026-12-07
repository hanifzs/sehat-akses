<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require dirname(__DIR__).'/app/bootstrap.php';
use App\Helpers\QueueRules;
use App\Core\FormException;
$passed=0;$failed=0;
function qu(string $name,callable $test):void{global$passed,$failed;try{$test();$passed++;echo"PASS $name\n";}catch(Throwable$e){$failed++;echo"FAIL $name: {$e->getMessage()}\n";}}
function ok(bool $v):void{if(!$v){throw new RuntimeException('Assertion failed');}}
function bad(callable $action,int $status=422):void{try{$action();}catch(FormException$e){ok($e->status===$status);return;}throw new RuntimeException('Expected rejection');}
qu('Jakarta today and +7 bound',function(){ok(QueueRules::today()===(new DateTimeImmutable('now',new DateTimeZone('Asia/Jakarta')))->format('Y-m-d'));ok(QueueRules::date(QueueRules::today(),true)===QueueRules::today());ok(QueueRules::date(QueueRules::lastDate(),true)===QueueRules::lastDate());});
qu('Invalid dates/array/null/control rejected',function(){foreach([null,[],123,'2026-2-01','2026-02-30','2026-13-01','2026-01-01x',"2026-01-01\n",'0000-00-00','2101-01-01']as$v){bad(fn()=>QueueRules::date($v));}});
qu('Leap-year day accepted only in leap year',function(){ok(QueueRules::date('2028-02-29')==='2028-02-29');bad(fn()=>QueueRules::date('2027-02-29'));});
qu('Booking past and +8 rejected',function(){bad(fn()=>QueueRules::date((new DateTimeImmutable(QueueRules::today()))->modify('-1 day')->format('Y-m-d'),true));bad(fn()=>QueueRules::date((new DateTimeImmutable(QueueRules::today()))->modify('+8 days')->format('Y-m-d'),true));});
qu('Historical reads may use dates outside booking window',function(){ok(QueueRules::date('2000-01-01')==='2000-01-01');});
qu('Status filter allowlist rejects array/injection',function(){foreach(['','menunggu','dipanggil','selesai','dibatalkan']as$v){ok(QueueRules::status($v)===$v);}foreach([[],null,'all',"' OR 1=1"]as$v){bad(fn()=>QueueRules::status($v));}});
foreach(['menunggu','dipanggil','selesai','dibatalkan']as$from){foreach(['menunggu','dipanggil','selesai','dibatalkan']as$to){qu("Transition $from -> $to",function()use($from,$to){if(($from==='menunggu'&&in_array($to,['dipanggil','dibatalkan'],true))||($from==='dipanggil'&&$to==='selesai')){QueueRules::transition($from,$to);}else{bad(fn()=>QueueRules::transition($from,$to),409);}});}}
qu('Patient FIFO uses real Queue enqueue/dequeue',function(){$q=App\Services\QueueService::fifo([['id'=>1],['id'=>4],['id'=>9]]);ok($q instanceof App\DataStructures\Queue&&$q->front()['id']===1&&$q->dequeue()['id']===1&&$q->dequeue()['id']===4&&$q->dequeue()['id']===9&&$q->isEmpty());});
echo"$passed passed, $failed failed.\n";exit($failed?1:0);
