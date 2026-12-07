"""Native account forms, actual DB state, four viewports. Optional websocket-client/Edge."""
import base64
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
import websocket
import account_http as harness

base=harness.BASE;root=harness.ROOT;passed=0;fixture=None;connection=None;seq=0;events=[];responses={};problems=[]
browser=next((p for p in [shutil.which('msedge'),shutil.which('google-chrome'),r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',r'C:\Program Files\Google\Chrome\Application\chrome.exe']if p and Path(p).is_file()),None)
if not browser:raise SystemExit('Browser unavailable')
with socket.socket()as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
profile=tempfile.mkdtemp(prefix='sehat-accounts-',dir=Path(os.environ['LOCALAPPDATA'])/'Temp/opencode')
process=subprocess.Popen([browser,'--headless=new','--no-first-run','--no-default-browser-check',f'--remote-debugging-port={port}','--remote-debugging-address=127.0.0.1',f'--user-data-dir={profile}','about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
output=root/'storage/test-results';output.mkdir(parents=True,exist_ok=True)
def receive():
    r=json.loads(connection.recv())
    if 'method'in r:
        events.append(r)
        if r['method']=='Runtime.exceptionThrown' or(r['method']=='Log.entryAdded' and r['params']['entry'].get('source')=='security'):problems.append(r)
    else:responses[r['id']]=r
def command(method,params=None):
    global seq
    seq+=1;key=seq;connection.send(json.dumps({'id':key,'method':method,'params':params or {}}))
    while key not in responses:receive()
    r=responses.pop(key)
    if 'error'in r:raise RuntimeError(r['error'])
    return r.get('result',{})
def evaluate(js):
    r=command('Runtime.evaluate',{'expression':js,'returnByValue':True,'awaitPromise':True})
    if r.get('exceptionDetails'):raise RuntimeError(r['exceptionDetails'])
    return r['result'].get('value')
def loaded(loader=None):
    while not any(e['method']=='Page.lifecycleEvent' and e['params'].get('name')=='load' and(not loader or e['params'].get('loaderId')==loader)for e in events):receive()
def navigate(path):events.clear();r=command('Page.navigate',{'url':base+path});loaded(r.get('loaderId'))
def submit(selector,fields):
    events.clear()
    evaluate('(()=>{const f=document.querySelector('+json.dumps(selector)+');for(const [name,value]of Object.entries('+json.dumps(fields)+')){const x=f.elements.namedItem(name);if(x.type==="checkbox")x.checked=value;else x.value=value;}f.requestSubmit();})()')
    loaded()
def verify(name,ok):
    global passed
    assert ok,name
    passed+=1;print('PASS',name)
def login(key):
    command('Network.clearBrowserCookies');navigate('/masuk')
    submit('.auth-form',{'email':fixture['users'][key]['email'],'password':fixture['password']})
    verify('Native '+key+' login',evaluate('location.pathname.includes("/dashboard/")'))
def state():return harness.bridge('state',fixture=fixture)
def responsive(path,label):
    for width,height in [(375,812),(768,1024),(1440,900),(812,375)]:
        command('Emulation.setDeviceMetricsOverride',{'width':width,'height':height,'deviceScaleFactor':1,'mobile':width==375});navigate(path)
        verify(label+' layout '+str(width),evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth && document.querySelectorAll("main").length===1 && new Set([...document.querySelectorAll("[id]")].map(x=>x.id)).size===document.querySelectorAll("[id]").length'))
        verify(label+' labels/buttons '+str(width),evaluate('[...document.querySelectorAll("main input:not([type=hidden]),main select")].every(x=>x.labels?.length) && [...document.querySelectorAll("main button")].every(x=>!x.getClientRects().length || x.getBoundingClientRect().height>=44)'))
        if width in[375,1440]:
            shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375});(output/f'account-{label}-{width}.png').write_bytes(base64.b64decode(shot['data']))
try:
    for attempt in range(60):
        try:
            with urlopen(f'http://127.0.0.1:{port}/json',timeout=1)as r:targets=json.load(r)
            break
        except OSError:time.sleep(.1)
    target=next(t for t in targets if t['type']=='page');connection=websocket.create_connection(target['webSocketDebuggerUrl'],timeout=30,suppress_origin=True)
    for method in['Page.enable','Runtime.enable','Network.enable','Log.enable']:command(method)
    command('Page.setLifecycleEventsEnabled',{'enabled':True});command('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-reduced-motion','value':'reduce'}]})
    fixture=harness.bridge('setup');harness.bridge('clear-limits');pw=fixture['password'];login('admin')
    responsive('/kelola/akun','list');responsive('/kelola/akun/buat','create')
    data={'name':'DEMO Browser Account','email':'a6-'+fixture['tag']+'-browser@example.test','role':'petugas','is_active':'1','password':pw,'password_confirmation':pw,'current_password':pw,'confirm':True}
    verify('Admin confirmation not prechecked',evaluate('!document.getElementById("confirm").checked'))
    submit('.catalog-form',data)
    uid=int(evaluate('new URL(location.href).searchParams.get("id")'))
    verify('Native account creation committed',any(u['id']==uid and u['role']=='petugas'for u in state()['users']))
    edit='/kelola/akun/ubah?id='+str(uid)
    submit('form[action*="/tugas"]',{'facility_id':str(fixture['facilities']['primary']),'current_password':pw,'confirm':True})
    verify('Native assignment commits',any(x['user_id']==uid for x in state()['assignments']))
    responsive(edit,'assigned')
    evaluate('document.querySelector("details").open=true')
    submit('form[action*="/cabut"]',{'current_password':pw,'confirm':True})
    verify('Native revoke removes actual assignment',not any(x['user_id']==uid for x in state()['assignments']))
    responsive('/kelola/akun/hapus?id='+str(uid),'delete')
    submit('.catalog-form',{'current_password':pw,'confirm':True})
    verify('Native delete unreferenced account works',not any(u['id']==uid for u in state()['users']))
    login('patient');responsive('/profil','profile')
    submit('form[action$="/profil"]',{'name':'DEMO Updated Browser','current_password':pw,'confirm':True})
    verify('Native profile save logs out after commit',evaluate('location.pathname.endsWith("/masuk")')and next(u for u in state()['users']if u['id']==fixture['users']['patient']['id'])['name']=='DEMO Updated Browser')
    login('patient');navigate('/profil');new='New-'+fixture['tag']+'-browser-password'
    submit('form[action$="/password"]',{'password':new,'password_confirmation':new,'current_password':'wrong-current-password','confirm':True})
    verify('Password error focuses summary and links correct input',evaluate('document.activeElement.id==="form-errors" && document.querySelector("#form-errors a").getAttribute("href")==="#security-current_password" && !document.querySelector("#password").value && !document.querySelector("#security-current_password").value'))
    submit('form[action$="/password"]',{'password':new,'password_confirmation':new,'current_password':pw,'confirm':True})
    verify('Native password change logs out',evaluate('location.pathname.endsWith("/masuk")'))
    submit('.auth-form',{'email':fixture['users']['patient']['email'],'password':new})
    verify('New password native login succeeds',evaluate('location.pathname.endsWith("/dashboard/pasien")'))
    verify('Account flows have no JS exceptions/CSP violations',not problems)
    print(str(passed)+' account browser checks passed.')
finally:
    if fixture:
        try:harness.bridge('cleanup',fixture=fixture)
        finally:harness.bridge('clear-limits')
    if connection:
        try:command('Browser.close')
        except(OSError,websocket.WebSocketException):pass
        connection.close()
    try:process.wait(timeout=5)
    except subprocess.TimeoutExpired:process.terminate()
