<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';
use App\DataStructures\{Stack, Queue, LinkedList, Tree, TreeNode, Recursion, Graph};
use App\Services\CategoryService;
use App\Core\FormException;

$passed = 0; $failed = 0;
function ds(string $name, callable $test): void {
    global $passed,$failed;
    try { $test(); $passed++; echo "PASS $name\n"; }
    catch (Throwable $error) { $failed++; echo "FAIL $name: {$error->getMessage()}\n"; }
}
function yes(bool $value): void { if (!$value) { throw new RuntimeException('Assertion failed'); } }
function raises(string $type, callable $action): void {
    try { $action(); } catch (Throwable $error) { if ($error instanceof $type) { return; } throw $error; }
    throw new RuntimeException('Expected ' . $type);
}
function ids(array $nodes): array { return array_map(static fn (TreeNode $node): int => $node->id, $nodes); }

ds('Stack empty state and underflow', function (): void { $s=new Stack(); yes($s->isEmpty() && count($s)===0 && $s->getAll()===[]); raises(UnderflowException::class,fn()=>$s->pop()); raises(UnderflowException::class,fn()=>$s->peek()); });
ds('Stack LIFO, peek non-mutating, getAll order', function (): void { $s=new Stack(); foreach([1,2,3] as $v){$s->push($v);} yes($s->peek()===3 && count($s)===3 && $s->getAll()===[3,2,1]); yes($s->pop()===3 && $s->pop()===2 && $s->pop()===1 && $s->isEmpty()); });
ds('Stack mixed/null values and reuse after drain', function (): void { $s=new Stack();$s->push(null);yes(!$s->isEmpty()&&$s->pop()===null);$s->push(['id'=>1]);yes($s->pop()===['id'=>1]); });
ds('Stack 1000 deterministic operations vs test-only array oracle', function (): void { $s=new Stack();$ref=[];for($i=0;$i<1000;$i++){if($i%3||!$ref){$s->push($i);$ref[]=$i;}else{yes($s->pop()===array_pop($ref));}yes(count($s)===count($ref));}yes($s->getAll()===array_reverse($ref)); });
ds('Queue empty state and underflow', function (): void { $q=new Queue();yes($q->isEmpty()&&count($q)===0&&$q->getAll()===[]);raises(UnderflowException::class,fn()=>$q->front());raises(UnderflowException::class,fn()=>$q->dequeue()); });
ds('Queue FIFO with independent front and tail', function (): void { $q=new Queue();foreach([1,2,3] as $v){$q->enqueue($v);}yes($q->front()===1&&count($q)===3);yes($q->dequeue()===1);$q->enqueue(4);yes($q->getAll()===[2,3,4]); });
ds('Queue last-node tail reset and reuse, null allowed', function (): void { $q=new Queue();$q->enqueue(null);yes($q->dequeue()===null&&$q->isEmpty());$q->enqueue('new');yes($q->front()==='new'&&$q->dequeue()==='new'&&count($q)===0); });
ds('Queue 1000 operations vs test-only array oracle', function (): void { $q=new Queue();$ref=[];for($i=0;$i<1000;$i++){if($i%3||!$ref){$q->enqueue($i);$ref[]=$i;}else{yes($q->dequeue()===array_shift($ref));}yes(count($q)===count($ref));}yes($q->getAll()===$ref); });
ds('LinkedList empty traversal/search/delete', function (): void { $l=new LinkedList();yes($l->isEmpty()&&$l->traverse()===[]&&$l->search(fn($v)=>true)===null&&!$l->delete(fn($v)=>true)); });
ds('LinkedList prepend/append preserve order', function (): void { $l=new LinkedList();$l->append(2);$l->prepend(1);$l->append(3);yes($l->traverse()===[1,2,3]&&count($l)===3); });
ds('LinkedList search and searchAll use predicates', function (): void { $l=new LinkedList();foreach([1,2,2,3] as $v){$l->append($v);}yes($l->search(fn($v)=>$v===2)===2&&$l->searchAll(fn($v)=>$v===2)===[2,2]); });
ds('LinkedList delete head/middle/tail with duplicates', function (): void { $l=new LinkedList();foreach([1,2,2,3] as $v){$l->append($v);}yes($l->delete(fn($v)=>$v===1));yes($l->delete(fn($v)=>$v===2));yes($l->traverse()===[2,3]);yes($l->delete(fn($v)=>$v===3));$l->append(4);yes($l->traverse()===[2,4]); });
ds('LinkedList single-node deletion resets tail', function (): void { $l=new LinkedList();$l->append(null);yes($l->delete(fn($v)=>$v===null)&&$l->isEmpty());$l->append('a');$l->prepend('b');yes($l->traverse()===['b','a']); });
ds('LinkedList actual node/next representation', function (): void { $l=new LinkedList();$l->append('a');$l->append('b');$head=(new ReflectionProperty($l,'head'))->getValue($l);yes($head instanceof App\DataStructures\Node && $head->value==='a' && $head->next->value==='b' && $head->next->next===null); });
$rows=[['id'=>3,'parent_id'=>1,'name'=>'Child B'],['id'=>1,'parent_id'=>null,'name'=>'Root A'],['id'=>2,'parent_id'=>1,'name'=>'Child A'],['id'=>4,'parent_id'=>2,'name'=>'Grandchild'],['id'=>5,'parent_id'=>null,'name'=>'Root B']];
ds('Tree builds forest from child-before-parent rows', function ()use($rows):void{$t=Tree::fromRows($rows);yes(count($t)===5&&count($t->root()->children())===2&&$t->find(4)->data['name']==='Grandchild');});
ds('Recursion true preorder/postorder on sorted hierarchy', function ()use($rows):void{$t=(new CategoryService())->tree($rows);yes(ids(Recursion::preorder($t->root()))===[0,1,2,4,3,5]);yes(ids(Recursion::postorder($t->root()))===[4,2,3,1,5,0]);});
ds('Recursion finds deep node and returns null when absent', function ()use($rows):void{$t=Tree::fromRows($rows);yes(Recursion::search($t->root(),4)->id===4&&Recursion::search($t->root(),99)===null);});
ds('Tree empty root excluded from count', function ():void{$t=Tree::fromRows([]);yes(count($t)===0&&ids(Recursion::preorder($t->root()))===[0]&&$t->find(0)===null);});
ds('Tree insert and descendant lookup', function ()use($rows):void{$t=Tree::fromRows($rows);$t->insert(['id'=>6,'parent_id'=>4,'name'=>'Deep']);yes(count($t)===6&&$t->containsInSubtree(1,6)&&!$t->containsInSubtree(5,6));});
ds('Tree rejects duplicate and zero IDs', function ():void{raises(DomainException::class,fn()=>Tree::fromRows([['id'=>0]]));raises(DomainException::class,fn()=>Tree::fromRows([['id'=>1],['id'=>1]]));});
ds('Tree rejects orphan, self-parent and disconnected cycle', function ():void{raises(DomainException::class,fn()=>Tree::fromRows([['id'=>1,'parent_id'=>99]]));raises(DomainException::class,fn()=>Tree::fromRows([['id'=>1,'parent_id'=>1]]));raises(DomainException::class,fn()=>Tree::fromRows([['id'=>1,'parent_id'=>null],['id'=>2,'parent_id'=>3],['id'=>3,'parent_id'=>2]]));});
ds('Tree insert rejects missing parent and leaves tree intact', function ()use($rows):void{$t=Tree::fromRows($rows);raises(DomainException::class,fn()=>$t->insert(['id'=>8,'parent_id'=>99]));yes(count($t)===5);});
ds('Recursion rejects malformed cyclic node graph', function ():void{$a=new TreeNode(1,[]);$b=new TreeNode(2,[]);$a->attach($b);$b->attach($a);raises(DomainException::class,fn()=>Recursion::preorder($a));raises(DomainException::class,fn()=>Recursion::postorder($a));raises(DomainException::class,fn()=>Recursion::search($a,99));});
ds('Recursion depth 64 accepted, 65 rejected before insert', function ():void{$rows=[];for($i=1;$i<=64;$i++){$rows[]=['id'=>$i,'parent_id'=>$i===1?null:$i-1,'name'=>'Depth '.$i];}$t=Tree::fromRows($rows);yes(count($t)===64);raises(DomainException::class,fn()=>$t->insert(['id'=>65,'parent_id'=>64,'name'=>'Too deep']));yes(count($t)===64);});
ds('Category outline paths/depth/parent are recursive preorder', function ()use($rows):void{$out=(new CategoryService())->outline($rows);yes(array_column($out,'id')===[1,2,4,3,5]);yes($out[2]['path']==='Root A / Child A / Grandchild'&&$out[2]['depth']===2&&$out[2]['parent_name']==='Child A');});
ds('Category policy rejects self/descendant/missing parent', function ()use($rows):void{$s=new CategoryService();foreach([1,4,99]as$p){raises(FormException::class,fn()=>$s->assertParent($rows,$p,1));}$s->assertParent($rows,5,1);});
ds('Category policy rejects reparent subtree beyond depth limit', function ():void{$rows=[];for($i=1;$i<=64;$i++){$rows[]=['id'=>$i,'parent_id'=>$i===1?null:$i-1,'name'=>'N'.$i];}$rows[]=['id'=>65,'parent_id'=>null,'name'=>'Other'];raises(FormException::class,fn()=>(new CategoryService())->assertParent($rows,64,65));});
function sampleGraph():Graph{$g=new Graph();foreach(range(1,6)as$id){$g->addVertex($id,['name'=>'V'.$id]);}foreach([[1,2],[1,3],[2,4],[3,4],[3,5],[4,1]]as[$a,$b]){$g->addEdge($a,$b);}return $g;}
ds('Graph stores real directed adjacency list with null weights', function ():void{$g=sampleGraph();yes(count($g->vertices())===6&&array_keys($g->neighbors(1))===[2,3]&&$g->neighbors(1)[2]['weight']===null&&$g->neighbors(6)===[]);});
ds('Graph BFS uses FIFO and visits cycle once', function ():void{yes(sampleGraph()->bfs(1)===[1,2,3,4,5]);});
ds('Graph DFS visits depth first in neighbor order', function ():void{yes(sampleGraph()->dfs(1)===[1,2,4,3,5]);});
ds('Graph directionality and isolated vertex', function ():void{$g=sampleGraph();yes($g->bfs(5)===[5]&&$g->bfs(6)===[6]&&$g->dfs(6)===[6]);});
ds('Graph rejects missing start and missing endpoints', function ():void{$g=sampleGraph();raises(OutOfBoundsException::class,fn()=>$g->bfs(99));raises(OutOfBoundsException::class,fn()=>$g->dfs(99));raises(OutOfBoundsException::class,fn()=>$g->addEdge(1,99));});
ds('Graph rejects duplicate vertex, edge and self-edge', function ():void{$g=sampleGraph();raises(DomainException::class,fn()=>$g->addVertex(1));raises(DomainException::class,fn()=>$g->addVertex(0));raises(DomainException::class,fn()=>$g->addEdge(1,2));raises(DomainException::class,fn()=>$g->addEdge(1,1));});
ds('Graph weights must be finite positive or unknown', function ():void{$g=sampleGraph();foreach([0.0,-1.0,INF,NAN]as$w){raises(DomainException::class,fn()=>$g->addEdge(2,5,$w));}$g->addEdge(2,5,2.5,['is_demo'=>true]);yes($g->neighbors(2)[5]['weight']===2.5);});
ds('Graph 300 vertices chain traverses all without recursion', function ():void{$g=new Graph();for($i=1;$i<=300;$i++){$g->addVertex($i);if($i>1){$g->addEdge($i-1,$i);}}yes($g->bfs(1)===range(1,300)&&$g->dfs(1)===range(1,300));});
ds('Activity stack reverses DB newest input without losing entries', function ():void{$stack=App\Services\AdminActivityService::stackFromNewest([['id'=>3],['id'=>2],['id'=>1]]);yes($stack->peek()['id']===3&&$stack->pop()['id']===3&&$stack->pop()['id']===2);});
echo "$passed passed, $failed failed.\n";
exit($failed?1:0);
