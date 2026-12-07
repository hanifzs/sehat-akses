"""Account/assignment/profile real HTTP, isolated *_auth_test CLI+server. Sequential suites."""
from concurrent.futures import ThreadPoolExecutor
import http.cookiejar
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from threading import Barrier
from urllib.error import HTTPError
from urllib.parse import urlencode, urlparse, parse_qs
from urllib.request import build_opener, HTTPCookieProcessor, HTTPRedirectHandler, Request

BASE=sys.argv[1].rstrip('/'); PHP=sys.argv[2] if len(sys.argv)>2 else 'php'
ROOT=Path(__file__).resolve().parent.parent; passed=0
def bridge(action,**params):
    r=subprocess.run([PHP,str(ROOT/'tests/account_fixture.php')],input=json.dumps({'action':action,**params}),text=True,encoding='utf-8',capture_output=True)
    if r.returncode:raise RuntimeError(r.stderr or r.stdout)
    return json.loads(r.stdout)
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):return None
class Hidden(HTMLParser):
    def __init__(self):super().__init__();self.fields={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='input' and a.get('type')=='hidden':self.fields[a['name']]=a.get('value','')
class Client:
    def __init__(self):self.opener=build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()),NoRedirect())
    def request(self,path,data=None,method=None):
        try:r=self.opener.open(Request(BASE+path,data=urlencode(data).encode() if data is not None else None,method=method),timeout=40)
        except HTTPError as e:r=e
        with r:return r.status,r.headers,r.read().decode('utf-8')
    def fields(self,path):
        code,_,html=self.request(path);assert code==200,(path,code);p=Hidden();p.feed(html);return p.fields
    def login(self,email,password):return self.request('/masuk',{**self.fields('/masuk'),'email':email,'password':password})
def verify(name,ok):
    global passed
    assert ok,name
    passed+=1;print('PASS',name)
def race(calls):
    barrier=Barrier(len(calls))
    def run(fn):barrier.wait(timeout=10);return fn()
    with ThreadPoolExecutor(max_workers=len(calls))as pool:return list(pool.map(run,calls))

if __name__=='__main__':
    fixture=bridge('setup');bridge('clear-limits')
    def fx(action,**params):return bridge(action,fixture=fixture,**params)
    def state():return fx('state')
    def user(key):return next(u for u in state()['users'] if u['id']==fixture['users'][key]['id'])
    def byid(uid):return next(u for u in state()['users'] if u['id']==uid)
    pw=fixture['password'];basefields={'confirm':'1','current_password':pw}
    def form(c,uid):return {**c.fields('/kelola/akun/ubah?id='+str(uid)),**basefields}
    def identity(u):return {k:str(u[k])for k in ['name','email','role','is_active','row_version']}
    try:
        clients={}
        for key in ['admin','admin2','patient','other','staff','unassigned']:
            c=Client();assert c.login(fixture['users'][key]['email'],pw)[0]==303;clients[key]=c
        a=clients['admin'];a2=clients['admin2'];p=clients['patient'];s=clients['unassigned'];guest=Client()
        for path in ['/kelola/akun','/kelola/akun/buat','/kelola/akun/ubah?id=1','/kelola/akun/hapus?id=1','/profil']:
            verify('Guest denied '+path,guest.request(path)[0]==302)
        for key in ['patient','staff']:
            for path in ['/kelola/akun','/kelola/akun/buat','/kelola/akun/ubah?id=1','/kelola/akun/hapus?id=1']:
                verify(key+' cannot read '+path,clients[key].request(path)[0]==403)
            for action in ['buat','ubah','hapus','tugas','cabut']:
                verify(key+' cannot POST '+action,clients[key].request('/kelola/akun/'+action,{})[0]==403)
        verify('Patient/staff/admin own profile available',all(c.request('/profil')[0]==200 for c in [p,s,a]))
        verify('GET assignment/password actions never mutate',a.request('/kelola/akun/tugas')[0]==405 and a.request('/kelola/akun/cabut')[0]==405 and p.request('/profil/password')[0]==405)
        create={**a.fields('/kelola/akun/buat'),**basefields,'name':'DEMO Account & Access','email':'a6-'+fixture['tag']+'-created@example.test','role':'petugas','is_active':'1','password':pw,'password_confirmation':pw}
        verify('CSRF required',a.request('/kelola/akun/buat',{k:v for k,v in create.items()if k!='_token'})[0]==403)
        verify('Admin password required',a.request('/kelola/akun/buat',{**create,'current_password':'wrong'})[0]==422)
        verify('Confirmation required',a.request('/kelola/akun/buat',{**create,'confirm':'0'})[0]==422)
        verify('Array role rejected',a.request('/kelola/akun/buat',{**{k:v for k,v in create.items()if k!='role'},'role[]':'admin'})[0]==422)
        bad=a.request('/kelola/akun/buat',{**create,'password_confirmation':'different'})
        verify('Password mismatch has linked errors, no secret echo',bad[0]==422 and 'id="form-errors"' in bad[2] and 'href="#password_confirmation"' in bad[2] and pw not in bad[2])
        result=a.request('/kelola/akun/buat',create);verify('Create commits before redirect',result[0]==303)
        uid=int(parse_qs(urlparse(result[1]['Location']).query)['id'][0]);created=Client()
        verify('Created account can authenticate',created.login(create['email'],pw)[0]==303 and byid(uid)['role']=='petugas')
        verify('Identity escaped and stored', 'DEMO Account &amp; Access' in a.request('/kelola/akun?q='+urlencode({'q':create['email']}).split('=',1)[1])[2])
        verify('Duplicate email conflict',a.request('/kelola/akun/buat',create)[0]==409)
        update={**form(a,uid),**identity(byid(uid)),'is_active':'0'}
        verify('Deactivation commits and revokes target sessions',a.request('/kelola/akun/ubah?id='+str(uid),update)[0]==303 and created.request('/profil')[0]==302)
        verify('Stale form cannot overwrite account',a.request('/kelola/akun/ubah?id='+str(uid),update)[0]==409)
        verify('Inactive account cannot login',created.login(create['email'],pw)[0]==401)
        verify('Reactivate with fresh version',a.request('/kelola/akun/ubah?id='+str(uid),{**form(a,uid),**identity(byid(uid)),'is_active':'1'})[0]==303)
        sid=fixture['users']['unassigned']['id'];fid=fixture['facilities']['primary'];service=fixture['services']['primary']
        assign={**form(a,sid),'facility_id':str(fid)}
        verify('Assignment CSRF guard',a.request('/kelola/akun/tugas?id='+str(sid),{k:v for k,v in assign.items()if k!='_token'})[0]==403)
        verify('Assignment creates actual private scope',a.request('/kelola/akun/tugas?id='+str(sid),assign)[0]==303 and s.request('/operasional/antrean?service_id='+str(service))[0]==200)
        verify('Cannot change assigned role',a.request('/kelola/akun/ubah?id='+str(sid),{**form(a,sid),**identity(user('unassigned')),'role':'pasien'})[0]==409)
        verify('Duplicate assignment conflicts',a.request('/kelola/akun/tugas?id='+str(sid),{**form(a,sid),'facility_id':str(fid)})[0]==409)
        verify('Revoke immediately denies operational scope',a.request('/kelola/akun/cabut?id='+str(sid),{**form(a,sid),'facility_id':str(fid)})[0]==303 and s.request('/operasional/antrean?service_id='+str(service))[0]==403)
        verify('Self administrative deletion is blocked',a.request('/kelola/akun/hapus?id='+str(fixture['users']['admin']['id']),{**form(a,fixture['users']['admin']['id'])})[0]==409)
        verify('Referenced logged-in account cannot be deleted',a.request('/kelola/akun/hapus?id='+str(uid),form(a,uid))[0]==409 and byid(uid)['id']==uid)
        temp={**create,'email':'a6-'+fixture['tag']+'-delete@example.test'};result=a.request('/kelola/akun/buat',temp)
        tid=int(parse_qs(urlparse(result[1]['Location']).query)['id'][0]);before=len(state()['users'])
        verify('GET delete is confirmation only',a.request('/kelola/akun/hapus?id='+str(tid))[0]==200 and len(state()['users'])==before)
        verify('Unreferenced account deletion works',a.request('/kelola/akun/hapus?id='+str(tid),form(a,tid))[0]==303 and len(state()['users'])==before-1)
        for path in ['/kelola/akun?page=0','/kelola/akun?q[]=bad','/kelola/akun/ubah?id[]=1']:
            verify('Invalid private query '+path,a.request(path)[0]==400)
        other_id=fixture['users']['other']['id'];bridge('clear-limits')
        fa={**form(a,other_id),**identity(user('other')),'name':'DEMO Winner A'};fb={**form(a2,other_id),**identity(user('other')),'name':'DEMO Winner B'}
        res=race([lambda:a.request('/kelola/akun/ubah?id='+str(other_id),fa),lambda:a2.request('/kelola/akun/ubah?id='+str(other_id),fb)])
        verify('Two-admin stale edit race commits exactly once',sorted(r[0]for r in res)==[303,409] and user('other')['row_version']==2)
        second=Client();assert second.login(fixture['users']['patient']['email'],pw)[0]==303
        profile={**p.fields('/profil'),**basefields,'name':'DEMO Own Name','email':fixture['users']['patient']['email'],'role':'admin','is_active':'0','user_id':str(uid)}
        verify('Profile CSRF required',p.request('/profil',{k:v for k,v in profile.items()if k!='_token'})[0]==403)
        verify('Profile password required',p.request('/profil',{**profile,'current_password':'bad'})[0]==422)
        verify('Own profile updates ignore role/status/owner and revoke sessions',p.request('/profil',profile)[0]==303 and user('patient')['role']=='pasien' and user('patient')['is_active']==1 and byid(uid)['name']==create['name'] and second.request('/profil')[0]==302 and p.request('/profil')[0]==302)
        assert p.login(fixture['users']['patient']['email'],pw)[0]==303
        assert second.login(fixture['users']['patient']['email'],pw)[0]==303
        new='New-'+fixture['tag']+'-secure-password'
        password={**p.fields('/profil'),**basefields,'password':new,'password_confirmation':new}
        verify('New password must meet policy',p.request('/profil/password',{**password,'password':'short','password_confirmation':'short'})[0]==422)
        verify('New password confirmation required',p.request('/profil/password',{**password,'password_confirmation':'no'})[0]==422)
        verify('Password change commits and invalidates other sessions',p.request('/profil/password',password)[0]==303 and second.request('/profil')[0]==302)
        verify('Old password rejected, new password authenticates',p.login(fixture['users']['patient']['email'],pw)[0]==401 and p.login(fixture['users']['patient']['email'],new)[0]==303)
        _,headers,html=p.request('/profil')
        verify('Private profile is no-store/noindex without secret echo','no-store' in headers.get('Cache-Control','') and 'noindex' in html and new not in html and '$2y$' not in html)
        logs=[l for l in state()['logs']if l['activity'].startswith(('account.','profile.'))]
        verify('Audit is nonundoable without identities or hashes',len(logs)>5 and all(l['is_undoable']==0 for l in logs) and '@' not in json.dumps(logs) and '$2y$' not in json.dumps(logs) and pw not in json.dumps(logs))
        # Concurrent cross-demotion cannot remove the final active admin.
        bridge('clear-limits');aid=fixture['users']['admin']['id'];bid=fixture['users']['admin2']['id']
        fa={**form(a,bid),**identity(user('admin2')),'role':'petugas'};fb={**form(a2,aid),**identity(user('admin')),'role':'petugas'}
        res=race([lambda:a.request('/kelola/akun/ubah?id='+str(bid),fa),lambda:a2.request('/kelola/akun/ubah?id='+str(aid),fb)])
        verify('Concurrent cross-demotion retains one active admin',sum(r[0]==303 for r in res)==1 and all(r[0]in[302,303,403]for r in res) and sum(u['role']=='admin'and u['is_active']==1 for u in state()['users'])==1)
        print(str(passed)+' account HTTP checks passed.')
    finally:
        fx('cleanup');bridge('clear-limits')
