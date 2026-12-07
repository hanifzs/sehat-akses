"""Optional real native-form queue E2E + four viewport checks using isolated CDP.
Requires Python websocket-client and Edge/Chrome, same testing *_auth_test DB.
Args: base-url php. No interception, fabricated locations, or real medical data.
"""
import base64
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
import websocket

base=sys.argv[1].rstrip('/')
php=sys.argv[2] if len(sys.argv)>2 else 'php'
root=Path(__file__).resolve().parent.parent
output=root/'storage/test-results';output.mkdir(parents=True,exist_ok=True)
browser=next((p for p in [shutil.which('msedge'),shutil.which('google-chrome'),r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',r'C:\Program Files\Google\Chrome\Application\chrome.exe']if p and Path(p).is_file()),None)
if not browser:raise SystemExit('Supported browser not found')
with socket.socket()as listener:listener.bind(('127.0.0.1',0));port=listener.getsockname()[1]
temp_root=Path(os.environ.get('LOCALAPPDATA',tempfile.gettempdir()))/'Temp/opencode'
profile=tempfile.mkdtemp(prefix='sehat-akses-queue-browser-',dir=temp_root)
process=subprocess.Popen([browser,'--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1',f'--remote-debugging-port={port}',f'--user-data-dir={profile}','about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
connection=None;sequence=0;events=[];responses={};problems=[];fixture=None;passed=0
def command(method,params=None):
    global sequence
    sequence+=1;key=sequence;connection.send(json.dumps({'id':key,'method':method,'params':params or {}}))
    while key not in responses:receive()
    response=responses.pop(key)
    if 'error'in response:raise RuntimeError(response['error'])
    return response.get('result',{})
def receive():
    response=json.loads(connection.recv())
    if 'method'in response:
        events.append(response)
        if response['method']=='Runtime.exceptionThrown'or(response['method']=='Log.entryAdded'and response['params']['entry'].get('source')=='security'):problems.append(response)
    else:responses[response['id']]=response
def evaluate(expression):
    result=command('Runtime.evaluate',{'expression':expression,'returnByValue':True,'awaitPromise':True})
    if result.get('exceptionDetails'):raise RuntimeError(result['exceptionDetails'])
    return result['result'].get('value')
def wait_load(loader=None):
    while True:
        if loader and any(e.get('method')=='Page.lifecycleEvent'and e['params'].get('loaderId')==loader and e['params'].get('name')=='load'for e in events):return
        if not loader and any(e.get('method')=='Page.loadEventFired'for e in events):return
        receive()
def navigate(path):
    events.clear();target=command('Page.navigate',{'url':base+path});wait_load(target['loaderId'])
def submit(selector,js=''):
    events.clear();evaluate('(()=>{'+js+'document.querySelector('+json.dumps(selector)+').requestSubmit();})()');wait_load()
def bridge(action,**params):
    r=subprocess.run([php,str(root/'tests/queue_fixture.php')],input=json.dumps({'action':action,**params}),text=True,encoding='utf-8',capture_output=True)
    if r.returncode:raise RuntimeError(r.stderr or r.stdout)
    return json.loads(r.stdout)
def verify(name,value):
    global passed
    assert value,name
    passed+=1;print('PASS',name)
def login(key):
    command('Network.clearBrowserCookies');navigate('/masuk')
    fields={'email':fixture['users'][key]['email'],'password':fixture['password']}
    submit('.auth-form','const fields='+json.dumps(fields)+';for(const [id,value]of Object.entries(fields))document.getElementById(id).value=value;')
    verify('Native login '+key,evaluate('location.pathname.endsWith('+json.dumps('/dashboard/'+fixture['users'][key]['role'])+')'))
def responsive(path,label):
    for width,height in [(375,812),(768,1024),(1440,900),(812,375)]:
        command('Emulation.setDeviceMetricsOverride',{'width':width,'height':height,'deviceScaleFactor':1,'mobile':width==375})
        navigate(path)
        verify(f'{label} {width}x{height}: no overflow and one main',evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth && document.querySelectorAll("main").length===1'))
        if evaluate('document.body.classList.contains("role-pasien")'):
            verify(f'{label} {width}: patient topbar without sidebar',evaluate('!document.querySelector(".dashboard-sidebar") && !document.querySelector(".dashboard-nav-toggle") && !!document.querySelector(".patient-account") && !!document.querySelector(".patient-footer-nav")'))
        verify(f'{label} {width}: form labels and 44px buttons',evaluate('''[...document.querySelectorAll('main input:not([type=hidden]), main select')].every(x=>x.labels?.length || x.getAttribute('aria-label')) && [...document.querySelectorAll('main button')].every(x=>x.getBoundingClientRect().height>=44)'''))
        if width in[375,1440]:
            shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375});(output/f'queue-{label}-{width}.png').write_bytes(base64.b64decode(shot['data']))
try:
    for attempt in range(60):
        try:
            with urlopen(f'http://127.0.0.1:{port}/json',timeout=1)as response:targets=json.load(response)
            break
        except OSError:time.sleep(.1)
    target=next(t for t in targets if t['type']=='page');connection=websocket.create_connection(target['webSocketDebuggerUrl'],timeout=30,suppress_origin=True)
    for method in['Page.enable','Runtime.enable','Log.enable','Network.enable']:command(method)
    command('Page.setLifecycleEventsEnabled',{'enabled':True})
    command('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
    fixture=bridge('setup');bridge('clear-limits');sid=fixture['services']['primary'];book='/antrean/ambil?service_id='+str(sid)
    login('patient');responsive('/dashboard/pasien','patient-home')
    submit('.patient-search-bar','document.getElementById("patient-q").value='+json.dumps(fixture['tag']+' primary')+';')
    verify('Native patient search filters actual facility cards',evaluate('document.querySelectorAll(".patient-facility-card").length===1 && document.querySelector(".patient-facility-copy h3").textContent.includes('+json.dumps(fixture['tag'])+')'))
    facility_path='/fasilitas/detail?id='+str(fixture['facilities']['primary'])
    responsive(facility_path,'patient-facility')
    verify('Facility detail offers service and date, no fabricated ticket',evaluate('!!document.querySelector("#patient-service") && !document.querySelector(".queue-number") && document.querySelector("#layanan form").method==="get"'))
    verify('Reading facility detail creates no booking',not bridge('state',fixture=fixture)['queues'])
    submit('#layanan form')
    verify('Native facility form opens correct confirmation without mutation',evaluate('location.pathname.endsWith("/antrean/ambil") && document.querySelector("#booking-form input[name=service_id]").value==='+json.dumps(str(sid)))and not bridge('state',fixture=fixture)['queues'])
    responsive(book,'booking')
    verify('Booking requires explicit simulation confirmation',evaluate("!document.getElementById('confirm').checked && !document.getElementById('booking-form').checkValidity()"))
    submit('#booking-form',"document.getElementById('confirm').checked=true;")
    verify('Native booking lands on committed receipt',evaluate("location.pathname.endsWith('/antrean/detail') && !!document.querySelector('.success-message') && document.querySelector('.queue-number').textContent==='#1'"))
    first=int(evaluate("new URL(location.href).searchParams.get('id')"));detail='/antrean/detail?id='+str(first)
    state=bridge('state',fixture=fixture)
    verify('Receipt corresponds to actual database row',next(q for q in state['queues']if q['id']==first)['status']=='menunggu')
    responsive('/antrean/saya','history');responsive(detail,'receipt')
    verify('Cancellation requires explicit confirmation',evaluate("!document.getElementById('confirm').checked && !document.querySelector('.queue-form').checkValidity()"))
    submit('.queue-form',"document.getElementById('confirm').checked=true;")
    verify('Native cancel displays terminal status without delete',evaluate("!!document.querySelector('.status-dibatalkan') && !document.querySelector('.queue-form')"))
    navigate(book);submit('#booking-form',"document.getElementById('confirm').checked=true;")
    second=int(evaluate("new URL(location.href).searchParams.get('id')"))
    verify('Native rebooking does not reuse old number',evaluate("document.querySelector('.queue-number').textContent==='#2'"))
    login('staff');ops='/operasional/antrean?service_id='+str(sid);responsive(ops,'staff-waiting')
    verify('FIFO confirmation is explicit and immutable intent matches front',evaluate("!document.getElementById('call-confirm').checked && !document.querySelector('.queue-form').checkValidity() && document.querySelector('.queue-form input[name=queue_id]').value==="+json.dumps(str(second))))
    submit('.queue-form',"document.getElementById('call-confirm').checked=true;")
    verify('Native call commits one called number and hides next-call button',evaluate("!!document.querySelector('.status-dipanggil') && !document.getElementById('call-confirm')"))
    responsive(ops,'staff-called')
    selector="form[action$='/selesai']"
    submit(selector,'document.querySelector('+json.dumps(selector)+').querySelector("input[type=checkbox]").checked=true;')
    verify('Native completion persists and removes terminal actions',evaluate("!!document.querySelector('.status-selesai') && !document.querySelector(\"form[action$='/selesai']\")"))
    verify('Counter stays at 2 and row actually complete',next(q for q in bridge('state',fixture=fixture)['queues']if q['id']==second)['status']=='selesai'and bridge('state',fixture=fixture)['counters'][0]['last_number']==2)
    login('patient');navigate('/antrean/detail?id='+str(second));verify('Patient refreshed receipt sees completed status',evaluate("!!document.querySelector('.status-selesai') && !document.querySelector('.queue-form')"))
    responsive('/antrean/detail?id[]=bad','error')
    verify('Server error focuses summary',evaluate("document.activeElement.id==='form-errors'"))
    verify('All native queue flows have no JS exceptions or CSP violations',not problems)
    print(str(passed)+' queue browser checks passed; all native forms, actual PDO rows, four viewports.')
finally:
    if fixture:
        try:bridge('cleanup',fixture=fixture)
        finally:bridge('clear-limits')
    if connection:
        try:command('Browser.close')
        except(OSError,websocket.WebSocketException):pass
        connection.close()
    try:process.wait(timeout=5)
    except subprocess.TimeoutExpired:process.terminate()
