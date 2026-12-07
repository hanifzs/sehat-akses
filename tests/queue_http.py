"""Real queue HTTP/PDO races. Guarded *_auth_test server+CLI, sequential suites.
No real facilities, coordinates, default accounts, or medical information.
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timedelta,timezone
import http.cookiejar
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from threading import Barrier
from urllib.error import HTTPError
from urllib.parse import urlencode,urlparse,parse_qs
from urllib.request import build_opener,HTTPCookieProcessor,HTTPRedirectHandler,Request

BASE=sys.argv[1].rstrip('/')
PHP=sys.argv[2] if len(sys.argv)>2 else 'php'
ROOT=Path(__file__).resolve().parent.parent
TODAY=datetime.now(timezone(timedelta(hours=7))).date()
passed=0
def bridge(action,**params):
    r=subprocess.run([PHP,str(ROOT/'tests/queue_fixture.php')],input=json.dumps({'action':action,**params}),text=True,encoding='utf-8',capture_output=True)
    if r.returncode:raise RuntimeError(r.stderr or r.stdout)
    return json.loads(r.stdout)
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):return None
class Hidden(HTMLParser):
    def __init__(self):super().__init__();self.values={}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='input' and a.get('type')=='hidden':self.values[a['name']]=a.get('value','')
class Client:
    def __init__(self):self.opener=build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()),NoRedirect())
    def request(self,path,data=None,method=None):
        try:r=self.opener.open(Request(BASE+path,data=urlencode(data).encode() if data is not None else None,method=method),timeout=45)
        except HTTPError as e:r=e
        with r:return r.status,r.headers,r.read().decode('utf-8')
    def hidden(self,path):
        code,_,html=self.request(path);assert code==200,(path,code);p=Hidden();p.feed(html);return p.values
    def login(self,fixture,key):
        form=self.hidden('/masuk');r=self.request('/masuk',{**form,'email':fixture['users'][key]['email'],'password':fixture['password']});assert r[0]==303,(key,r[0])
def verify(name,value):
    global passed
    assert value,name
    passed+=1;print('PASS',name)
def race(calls):
    barrier=Barrier(len(calls))
    def run(fn):barrier.wait(timeout=10);return fn()
    with ThreadPoolExecutor(max_workers=len(calls))as pool:return list(pool.map(run,calls))

fixture=bridge('setup');bridge('clear-limits')
def fx(action,**params):return bridge(action,fixture=fixture,**params)
sid=fixture['services']['primary'];foreign=fixture['services']['foreign']
date=TODAY.isoformat()
path='/antrean/ambil?'+urlencode({'service_id':sid})
def state():return fx('state')
def row(qid):return next(r for r in state()['queues'] if r['id']==qid)
def counter(day=date,scope=sid):return next((r['last_number']for r in state()['counters']if r['counter_date']==day and r['service_id']==scope),0)
def qid(response):return int(parse_qs(urlparse(response[1]['Location']).query)['id'][0])
def postbook(client,day=date,service=sid,extra=None):
    return client.request('/antrean/ambil',{'_token':client.hidden('/antrean/ambil?'+urlencode({'service_id':service}))['_token'],'service_id':service,'queue_date':day,'confirm':'1',**(extra or {})})
def token(client):return client.hidden('/operasional/antrean')['_token']
def operate(client,action,q,**extra):return client.request('/operasional/antrean/'+action,{'_token':token(client),'queue_id':q,'confirm':'1',**extra})

try:
    clients={}
    for key in ['patient','other','staff','staff2','unassigned','admin']+['p'+str(i)for i in range(1,9)]:
        c=Client();c.login(fixture,key);clients[key]=c
    p=clients['patient'];o=clients['other'];s=clients['staff'];s2=clients['staff2'];guest=Client()
    for route in [path,'/antrean/saya','/antrean/detail?id=1','/operasional/antrean']:
        verify('Guest blocked '+route,guest.request(route)[0]==302)
    for route in ['/antrean/ambil','/antrean/batal','/operasional/antrean/panggil','/operasional/antrean/selesai','/operasional/antrean/batal']:
        verify('Guest POST blocked '+route,guest.request(route,{})[0]==302)
    for who,route in [('staff',path),('admin',path),('patient','/operasional/antrean'),('admin','/operasional/antrean')]:verify('Wrong role '+who+' '+route,clients[who].request(route)[0]==403)
    for who,route in [('staff','/antrean/ambil'),('admin','/antrean/ambil'),('patient','/operasional/antrean/panggil'),('admin','/operasional/antrean/selesai')]:verify('POST wrong role '+who+' '+route,clients[who].request(route,{})[0]==403)
    for route in ['/antrean/batal','/operasional/antrean/panggil','/operasional/antrean/selesai','/operasional/antrean/batal']:verify('GET does not mutate '+route,p.request(route)[0]==405)
    verify('Booking source private',guest.request('/app/Services/QueueService.php')[0]in[403,404])
    verify('Patient has service CTA',('/antrean/ambil?service_id='+str(sid))in p.request('/layanan?facility_id='+str(fixture['facilities']['primary']))[2])
    verify('Booking form disclaims official registration','bukan pendaftaran' in p.request(path)[2] or 'Tidak mendaftarkan' in p.request(path)[2])
    verify('CSRF missing cannot book',p.request('/antrean/ambil',{'service_id':sid,'queue_date':date,'confirm':'1'})[0]==403 and counter()==0)
    verify('Confirmation required',p.request('/antrean/ambil',{**p.hidden(path),'queue_date':date})[0]==422)
    for bad,status in [({'service_id[]':'1','service_id':None},400),({'queue_date':'2026-02-30'},422),({'queue_date':'2001-01-01'},422),({'queue_date':(TODAY+timedelta(days=8)).isoformat()},422),({'queue_date[]':date,'queue_date':None},422)]:
        data={**p.hidden(path),'queue_date':date,'confirm':'1',**bad};data={k:v for k,v in data.items()if v is not None}
        verify('Invalid booking '+str(bad),p.request('/antrean/ambil',data)[0]==status)
    a=postbook(p,extra={'user_id':fixture['users']['other']['id'],'queue_number':'999','status':'selesai','facility_id':fixture['facilities']['foreign']})
    verify('Booking persists before redirect',a[0]==303)
    qa=qid(a)
    verify('User/status/number/facility override ignored',row(qa)['user_id']==fixture['users']['patient']['id'] and row(qa)['queue_number']==1 and row(qa)['status']=='menunggu' and row(qa)['facility_id']==fixture['facilities']['primary'])
    verify('Receipt reads actual committed number and date',p.request('/antrean/detail?id='+str(qa))[0]==200 and '#1' in p.request('/antrean/detail?id='+str(qa))[2] and date in p.request('/antrean/detail?id='+str(qa))[2])
    verify('Duplicate booking conflict no counter gap',postbook(p)[0]==409 and counter()==1)
    verify('Other patient cannot view receipt',o.request('/antrean/detail?id='+str(qa))[0]==404)
    verify('Other patient cannot cancel',o.request('/antrean/batal',{**o.hidden('/antrean/ambil?service_id='+str(sid)),'queue_id':qa,'confirm':'1'})[0]==404)
    verify('Cancel CSRF required',p.request('/antrean/batal',{'queue_id':qa,'confirm':'1'})[0]==403)
    verify('Cancel confirmation required',p.request('/antrean/batal',{**p.hidden(path),'queue_id':qa})[0]==422)
    b=postbook(o);qb=qid(b)
    verify('Second patient gets next number',row(qb)['queue_number']==2)
    foreign_row=qid(postbook(clients['p8'],service=foreign))
    html=s.request('/operasional/antrean?'+urlencode({'service_id':sid,'facility_id':fixture['facilities']['foreign'],'user_id':fixture['users']['p8']['id']}))[2]
    verify('Staff names private and scoped; no patient emails',fixture['tag']+' patient' in html and fixture['tag']+' p8' not in html and '@example.test' not in html)
    verify('Staff cannot select foreign service',s.request('/operasional/antrean?service_id='+str(foreign))[0]==403)
    verify('Unassigned staff sees no patient list',clients['unassigned'].request('/operasional/antrean')[0]==200 and 'Belum ada layanan' in clients['unassigned'].request('/operasional/antrean')[2])
    verify('Unassigned staff cannot mutate',clients['unassigned'].request('/operasional/antrean/panggil',{'_token':clients['unassigned'].hidden('/operasional/antrean')['_token'],'queue_id':qa,'service_id':sid,'queue_date':date,'confirm':'1'})[0]==403)
    verify('Staff foreign cancel denied',operate(s,'batal',foreign_row)[0]==403)
    verify('Staff CSRF required',s.request('/operasional/antrean/panggil',{'queue_id':qa,'service_id':sid,'queue_date':date,'confirm':'1'})[0]==403)
    verify('Staff confirmation required',s.request('/operasional/antrean/panggil',{'_token':token(s),'queue_id':qa,'service_id':sid,'queue_date':date})[0]==422)
    verify('Cannot skip FIFO head',operate(s,'panggil',qb,service_id=sid,queue_date=date)[0]==409)
    verify('Cannot complete waiting',operate(s,'selesai',qa)[0]==409)
    # Independent staff/session clients; one called at a time.
    ts1,ts2=token(s),token(s2)
    calls=race([lambda:s.request('/operasional/antrean/panggil',{'_token':ts1,'queue_id':qa,'service_id':sid,'queue_date':date,'confirm':'1'}),lambda:s2.request('/operasional/antrean/panggil',{'_token':ts2,'queue_id':qa,'service_id':sid,'queue_date':date,'confirm':'1'})])
    verify('Concurrent staff calls: one commit, one conflict',sorted(r[0]for r in calls)==[303,409] and row(qa)['status']=='dipanggil' and row(qb)['status']=='menunggu')
    verify('Cannot call next while another called',operate(s,'panggil',qb,service_id=sid,queue_date=date)[0]==409)
    verify('Patient cannot cancel called',p.request('/antrean/batal',{'_token':p.hidden(path)['_token'],'queue_id':qa,'confirm':'1'})[0]==409)
    verify('Staff cannot cancel called',operate(s,'batal',qa)[0]==409)
    done=race([lambda:s.request('/operasional/antrean/selesai',{'_token':ts1,'queue_id':qa,'confirm':'1'}),lambda:s2.request('/operasional/antrean/selesai',{'_token':ts2,'queue_id':qa,'confirm':'1'})])
    verify('Concurrent completion applies exactly once',sorted(r[0]for r in done)==[303,409] and row(qa)['status']=='selesai')
    verify('Stale old call intent never silently calls next',operate(s,'panggil',qa,service_id=sid,queue_date=date)[0]==409 and row(qb)['status']=='menunggu')
    verify('Patient cancel waiting commits without rewinding counter',o.request('/antrean/batal',{'_token':o.hidden(path)['_token'],'queue_id':qb,'confirm':'1'})[0]==303 and counter()==2)
    verify('Canceled replay conflict',o.request('/antrean/batal',{'_token':o.hidden(path)['_token'],'queue_id':qb,'confirm':'1'})[0]==409)
    qc=qid(postbook(o));verify('Rebooking uses fresh number not canceled number',row(qc)['queue_number']==3)
    verify('Staff history mode has no mutation controls', '/operasional/antrean/panggil"' not in s.request('/operasional/antrean?'+urlencode({'service_id':sid,'queue_date':(TODAY+timedelta(days=1)).isoformat()}))[2])
    # Capacity race on a fresh date; eight independent patient sessions.
    tomorrow=(TODAY+timedelta(days=1)).isoformat()
    forms={key:clients[key].hidden(path)for key in ['p'+str(i)for i in range(1,9)]}
    responses=race([lambda key=key,form=form:clients[key].request('/antrean/ambil',{**form,'queue_date':tomorrow,'confirm':'1'})for key,form in forms.items()])
    booked=[r for r in responses if r[0]==303];failed=[r for r in responses if r[0]==409]
    rows=[r for r in state()['queues']if r['service_id']==sid and r['queue_date']==tomorrow]
    verify('8-way capacity race: exactly 3 commits and 5 conflicts',len(booked)==3 and len(failed)==5 and len(rows)==3)
    verify('8-way race unique sequential numbers and correct counter',sorted(r['queue_number']for r in rows)==[1,2,3] and counter(tomorrow)==3)
    verify('Future staff mutations denied',operate(s,'batal',rows[0]['id'])[0]==409 and operate(s,'panggil',rows[0]['id'],service_id=sid,queue_date=tomorrow)[0]==409)
    # Same account in different sessions, not serialized by PHP's session file lock.
    second=Client();second.login(fixture,'patient');day2=(TODAY+timedelta(days=2)).isoformat();pa,pb=p.hidden(path),second.hidden(path)
    dup=race([lambda:p.request('/antrean/ambil',{**pa,'queue_date':day2,'confirm':'1'}),lambda:second.request('/antrean/ambil',{**pb,'queue_date':day2,'confirm':'1'})])
    verify('Duplicate patient race across sessions: one commit only',sorted(r[0]for r in dup)==[303,409] and counter(day2)==1)
    # Actual catalogue form, not test SQL: capacity edits share the service lock.
    admin=clients['admin'];edit='/kelola/layanan/ubah?id='+str(sid)
    def capacity_form(value):return {**admin.hidden(edit),'facility_id':fixture['facilities']['primary'],'category_id':'1','name':'DEMO Q5-'+fixture['tag']+' primary','description':'DEMO queue fixture','daily_capacity':str(value),'is_demo':'1','is_active':'1'}
    verify('Admin capacity update through real catalogue service',admin.request(edit,capacity_form(8))[0]==303)
    day3=(TODAY+timedelta(days=3)).isoformat()
    successful=race([lambda key=key,form=form:clients[key].request('/antrean/ambil',{**form,'queue_date':day3,'confirm':'1'})for key,form in forms.items()])
    day3rows=[r for r in state()['queues']if r['service_id']==sid and r['queue_date']==day3]
    verify('8-way unconstrained booking all commit uniquely',all(r[0]==303 for r in successful)and sorted(r['queue_number']for r in day3rows)==list(range(1,9))and counter(day3)==8)
    day4=(TODAY+timedelta(days=4)).isoformat();lower=capacity_form(1)
    mixed=race([lambda:admin.request(edit,lower)]+[lambda key=key,form=form:clients[key].request('/antrean/ambil',{**form,'queue_date':day4,'confirm':'1'})for key,form in list(forms.items())[:4]])
    mixedlogs=state()['logs'];reduction=max(r['id']for r in mixedlogs if r['activity']=='catalog.update'and r['entity_id']==sid)
    daylogs=[r for r in mixedlogs if r['activity']=='queue.book'and json.loads(r['after_data'])['queue_date']==day4]
    before=sum(r['id']<reduction for r in daylogs);after=sum(r['id']>reduction for r in daylogs)
    verify('Capacity edit vs booking race respects serialized ordering',mixed[0][0]==303 and all(r[0]in[303,409]for r in mixed[1:])and ((before>=1 and after==0)or(before==0 and after==1))and counter(day4)==len(daylogs))
    verify('Reduced capacity blocks subsequent booking without deleting history',postbook(clients['p8'],day4)[0]==409 and len(day3rows)==8)
    # Cancel vs call; only one transition out of waiting can commit.
    oc=o.hidden(path)['_token'];ts=token(s)
    result=race([lambda:o.request('/antrean/batal',{'_token':oc,'queue_id':qc,'confirm':'1'}),lambda:s.request('/operasional/antrean/panggil',{'_token':ts,'queue_id':qc,'service_id':sid,'queue_date':date,'confirm':'1'})])
    verify('Cancel vs call race has one winner, no overwritten status',sorted(r[0]for r in result)==[303,409] and row(qc)['status']in['dipanggil','dibatalkan'])
    verify('Patient query cannot override owner history',fixture['tag']+' foreign' not in p.request('/antrean/saya?user_id='+str(fixture['users']['p8']['id']))[2])
    verify('History status filter and pagination accepted',p.request('/antrean/saya?status=selesai')[0]==200 and p.request('/antrean/saya?page=2')[0]==200)
    for route,status in [('/antrean/saya?status[]=x',422),('/antrean/saya?page=0',422),('/antrean/detail?id[]=1',400),('/operasional/antrean?service_id[]=1',400),('/operasional/antrean?queue_date[]=x',422)]:verify('Invalid private read '+route,(s if route.startswith('/operasional')else p).request(route)[0]==status)
    history=p.request('/antrean/saya');verify('Private queue views no-store/noindex','no-store'in history[1]['Cache-Control'] and 'noindex'in history[2])
    qlogs=[r for r in state()['logs']if r['activity'].startswith('queue.')]
    verify('All queue mutations audited and never undoable',qlogs and all(r['is_undoable']==0 and r['entity_type']=='queues'for r in qlogs))
    verify('Failed races do not produce duplicate successful audit',sum(r['activity']=='queue.book' and json.loads(r['after_data'])['queue_date']==tomorrow for r in qlogs)==3)
    fx('assignment',user='staff')
    verify('Revoked assignment immediately denies staff page and write',s.request('/operasional/antrean?service_id='+str(sid))[0]==403 and s.request('/operasional/antrean/panggil',{'_token':ts,'queue_id':qc,'service_id':sid,'queue_date':date,'confirm':'1'})[0]==403)
    fx('active',user='patient',value=0)
    verify('Inactive patient loses access immediately',p.request('/antrean/saya')[0]==302)
    print(str(passed)+' queue HTTP checks passed.')
finally:
    try:fx('cleanup')
    finally:bridge('clear-limits')
