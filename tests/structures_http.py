"""Stage 4 real HTTP/PDO integration. Isolated *_auth_test, sequential with other
fixture suites. No coordinates or real addresses. Args: base-url PHP executable.
"""
import concurrent.futures
import http.cookiejar
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, HTTPRedirectHandler, Request

BASE=sys.argv[1].rstrip('/')
PHP=sys.argv[2] if len(sys.argv)>2 else 'php'
ROOT=Path(__file__).resolve().parent.parent
passed=0

def bridge(script,action,**params):
    p=subprocess.run([PHP,str(ROOT/'tests'/script)],input=json.dumps({'action':action,**params}),text=True,encoding='utf-8',capture_output=True)
    if p.returncode: raise RuntimeError(p.stderr or p.stdout)
    return json.loads(p.stdout)

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args): return None

class Hidden(HTMLParser):
    def __init__(self): super().__init__(); self.values={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='input' and a.get('type')=='hidden': self.values[a['name']]=a.get('value','')

class Client:
    def __init__(self): self.opener=build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()),NoRedirect())
    def request(self,path,data=None,method=None):
        try: response=self.opener.open(Request(BASE+path,data=urlencode(data).encode() if data is not None else None,method=method),timeout=30)
        except HTTPError as e: response=e
        with response: return response.status,response.headers,response.read().decode('utf-8')
    def hidden(self,path):
        code,_,html=self.request(path); assert code==200,(path,code)
        p=Hidden();p.feed(html);return p.values
    def login(self,user,password):
        t=self.hidden('/masuk')['_token'];assert self.request('/masuk',{'_token':t,'email':user['email'],'password':password})[0]==303

def verify(name,value):
    global passed
    assert value,name
    passed+=1;print('PASS',name)

fixture=bridge('auth_fixture.php','setup')
tag=fixture['tag'];needle='CT-'+tag
def cat(action,**params):return bridge('catalog_fixture.php',action,tag=tag,**params)
def find(name):return cat('find',entity='facilities',name=name)['row']
def logs(actor):return cat('logs',actor=actor)['logs']

try:
    bridge('auth_fixture.php','clear-limits')
    fixture['users']['admin2']=bridge('structure_fixture.php','extra-admin',tag=tag,password=fixture['password'])
    clients={}
    for role in ['admin','admin2','patient','staff']:
        clients[role]=Client();clients[role].login(fixture['users'][role],fixture['password'])
    a,b=clients['admin'],clients['admin2'];guest=Client()
    for path in ['/struktur-data','/hubungan']:
        verify('Guest cannot read '+path,guest.request(path)[0]==302)
        verify('Guest HEAD is also guarded '+path,guest.request(path,method='HEAD')[0]==302)
        for role in ['patient','staff']:
            verify(role+' cannot read '+path,clients[role].request(path)[0]==403)
        verify('Admin reads '+path+' in account layout','dashboard-sidebar' in a.request(path)[2])
    verify('Guest cannot read activity',guest.request('/kelola/aktivitas')[0]==302)
    verify('Guest cannot POST undo',guest.request('/kelola/aktivitas/undo',{})[0]==302)
    for role in ['patient','staff']:
        verify(role+' cannot read activity',clients[role].request('/kelola/aktivitas')[0]==403)
        verify(role+' cannot POST undo',clients[role].request('/kelola/aktivitas/undo',{})[0]==403)
    verify('GET undo unsupported',a.request('/kelola/aktivitas/undo')[0]==405)
    verify('Data structure source is not directly web-accessible',guest.request('/app/DataStructures/Stack.php')[0] in [403,404])
    verify('Undo service source is not directly web-accessible',guest.request('/app/Services/UndoService.php')[0] in [403,404])
    verify('Own create/login logs do not fabricate undo candidate','log_id' not in a.hidden('/kelola/aktivitas'))
    data={'description':'DEMO original','is_demo':'1','is_active':'1','type':'klinik','district':'Krian','address':'Alamat tidak disediakan — DEMO test'}
    names={};ids={}
    for label in ['F %_','G','Isolated']:
        name=needle+' '+label
        verify('Create real fixture '+label,a.request('/kelola/fasilitas/buat',{**data,'name':name,**a.hidden('/kelola/fasilitas/buat')})[0]==303)
        names[label]='DEMO — '+name;ids[label]=find(names[label])['id']
    def path(label):return '/kelola/fasilitas/ubah?id='+str(ids[label])
    def update(client,label,description):return client.request(path(label),{**data,'name':names[label],'description':description,**client.hidden(path(label))})
    verify('Directory LinkedList literal substring search',names['F %_'] in guest.request('/fasilitas?'+urlencode({'q':needle+' F %_'}))[2])
    verify('LinkedList search case insensitive',names['Isolated'] in guest.request('/fasilitas?'+urlencode({'q':(needle+' isolated').lower()}))[2])
    verify('Proof page reads actual active count and class names',a.request('/struktur-data')[0]==200 and 'LinkedList::searchAll()' in a.request('/struktur-data')[2])
    verify('Recursive search returns actual category',a.request('/struktur-data?category_id=2')[0]==200 and 'Node #2 ditemukan' in a.request('/struktur-data?category_id=2')[2])
    verify('Recursive search unknown node is 404',a.request('/struktur-data?category_id=9999999999')[0]==404)
    verify('Recursive search array ID is 400',a.request('/struktur-data?category_id[]=2')[0]==400)
    for source,target in [('F %_','G'),('G','F %_')]:bridge('structure_fixture.php','connect',tag=tag,**{'from':ids[source],'to':ids[target]})
    for algorithm in ['bfs','dfs']:
        code,_,html=a.request('/hubungan?'+urlencode({'facility_id':ids['F %_'],'algorithm':algorithm}))
        order=html.split('<ol class="traversal-order">')[1].split('</ol>')[0]
        verify('Graph '+algorithm+' follows actual directed cycle once',code==200 and order.count(names['F %_'])==1 and order.count(names['G'])==1 and names['Isolated'] not in order)
        verify('Graph '+algorithm+' unknown weights remain NULL', 'Jarak tidak tersedia (NULL), bukan 0 km.' in html)
    for query,status in [('algorithm=invalid',422),('algorithm[]=bfs',422),('facility_id=-1',400),('facility_id=9999999999',404)]:verify('Graph invalid input '+query,a.request('/hubungan?'+query)[0]==status)
    verify('Graph isolated start visits only itself',names['Isolated'] in a.request('/hubungan?'+urlencode({'facility_id':ids['Isolated']}))[2].split('<ol class="traversal-order">')[1].split('</ol>')[0])
    verify('POST read-only structure/graph routes cannot mutate',guest.request('/struktur-data',{})[0]==405 and guest.request('/hubungan',{})[0]==405)
    verify('Facility update supports a reversible log',update(a,'F %_','DEMO version A')[0]==303)
    top=a.hidden('/kelola/aktivitas');first_log=int(top['log_id'])
    record=next(log for log in logs(fixture['users']['admin']['id']) if log['id']==first_log)
    verify('Update records expected version and flag',record['is_undoable']==1 and record['undo_expected_version']==2)
    verify('Undo CSRF required',a.request('/kelola/aktivitas/undo',{'log_id':first_log,'confirm':'1'})[0]==403)
    verify('Undo confirmation required',a.request('/kelola/aktivitas/undo',top)[0]==422)
    verify('Undo ID array rejected',a.request('/kelola/aktivitas/undo',{'_token':top['_token'],'log_id[]':'1','confirm':'1'})[0]==400)
    verify('Other admin cannot pop this owner entry',b.request('/kelola/aktivitas/undo',{**b.hidden('/kelola/aktivitas'),'log_id':first_log,'confirm':'1'})[0]==409)
    verify('Newer entity update becomes new stack top',update(a,'G','DEMO newer G')[0]==303)
    newer=a.hidden('/kelola/aktivitas')
    verify('Stale intent does not silently undo new top',a.request('/kelola/aktivitas/undo',{**top,'confirm':'1'})[0]==409 and find(names['G'])['description']=='DEMO newer G')
    verify('Undo newest entity restores database values',a.request('/kelola/aktivitas/undo',{**newer,'confirm':'1'})[0]==303 and find(names['G'])['description']=='DEMO original')
    verify('Next own candidate can also undo',a.request('/kelola/aktivitas/undo',{**a.hidden('/kelola/aktivitas'),'confirm':'1'})[0]==303 and find(names['F %_'])['description']=='DEMO original')
    verify('Replay of already undone intent rejected',a.request('/kelola/aktivitas/undo',{**newer,'confirm':'1'})[0]==409)
    verify('Undo action appears as audit not another reversible action','catalog.undo' in a.request('/kelola/aktivitas')[2] and 'log_id' not in a.hidden('/kelola/aktivitas'))
    verify('Other admin logs stay private',update(b,'G','DEMO PRIVATE-B-'+tag)[0]==303 and 'PRIVATE-B-'+tag not in a.request('/kelola/aktivitas?user_id='+str(fixture['users']['admin2']['id']))[2])
    # Separate sessions for same admin: tests actual DB serialization, not PHP session lock.
    second=Client();second.login(fixture['users']['admin'],fixture['password'])
    verify('Prepare concurrent undo fixture',update(a,'F %_','DEMO race undo')[0]==303)
    one,two=a.hidden('/kelola/aktivitas'),second.hidden('/kelola/aktivitas')
    old_version=find(names['F %_'])['row_version']
    with concurrent.futures.ThreadPoolExecutor(max_workers=2)as pool:
        r1=pool.submit(a.request,'/kelola/aktivitas/undo',{**one,'confirm':'1'})
        r2=pool.submit(second.request,'/kelola/aktivitas/undo',{**two,'confirm':'1'})
        statuses=sorted([r1.result()[0],r2.result()[0]])
    verify('Concurrent duplicate undo: exactly one commit',statuses==[303,409] and find(names['F %_'])['row_version']==old_version+1)
    verify('Prepare concurrent update vs undo fixture',update(a,'F %_','DEMO race baseline')[0]==303)
    undo_form=a.hidden('/kelola/aktivitas');edit_form=second.hidden(path('F %_'))
    with concurrent.futures.ThreadPoolExecutor(max_workers=2)as pool:
        r1=pool.submit(a.request,'/kelola/aktivitas/undo',{**undo_form,'confirm':'1'})
        r2=pool.submit(second.request,path('F %_'),{**data,'name':names['F %_'],'description':'DEMO writer won',**edit_form})
        statuses=sorted([r1.result()[0],r2.result()[0]])
    verify('Concurrent update vs undo never both overwrite stale state',statuses==[303,409] and find(names['F %_'])['description'] in ['DEMO original','DEMO writer won'])
    verify('Prepare conflict with another admin',update(a,'F %_','DEMO own latest')[0]==303)
    intent=a.hidden('/kelola/aktivitas')
    verify('Another admin update succeeds normally',update(b,'F %_','DEMO other latest')[0]==303)
    verify('Undo refuses another admin later work',a.request('/kelola/aktivitas/undo',{**intent,'confirm':'1'})[0]==409 and find(names['F %_'])['description']=='DEMO other latest')
    verify('Activity is no-store and robots noindex','no-store' in a.request('/kelola/aktivitas')[1]['Cache-Control'] and 'noindex' in a.request('/kelola/aktivitas')[2])
    print(str(passed)+' stage 4 HTTP checks passed.')
finally:
    try:cat('cleanup')
    finally:
        bridge('auth_fixture.php','cleanup',fixture=fixture)
        bridge('auth_fixture.php','clear-limits')
