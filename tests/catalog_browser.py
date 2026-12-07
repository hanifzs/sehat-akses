"""Interactive browser checks (optional Python + websocket-client + Edge/Chrome).
Positive marker JSON is intercepted IN THIS ISOLATED BROWSER ONLY. Coordinates
are synthetic test geometry, never saved in MySQL or presented as real facilities.
Args: base-url php. Uses auth fixtures on the same *_auth_test server/CLI DB.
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
from urllib.parse import urlsplit
from urllib.request import urlopen
import websocket

base = sys.argv[1].rstrip('/')
php = sys.argv[2] if len(sys.argv) > 2 else 'php'
root = Path(__file__).resolve().parent.parent
(root / 'storage' / 'test-results').mkdir(parents=True, exist_ok=True)
browser = next((p for p in [shutil.which('msedge'), shutil.which('google-chrome'), r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Google\Chrome\Application\chrome.exe'] if p and Path(p).is_file()), None)
if not browser:
    raise SystemExit('Supported browser not found')
with socket.socket() as listener:
    listener.bind(('127.0.0.1', 0))
    port = listener.getsockname()[1]
temp_root = Path(os.environ.get('LOCALAPPDATA', tempfile.gettempdir())) / 'Temp' / 'opencode'
profile = tempfile.mkdtemp(prefix='sehat-akses-catalog-browser-', dir=temp_root)
process = subprocess.Popen([browser, '--headless=new', '--no-first-run', '--no-default-browser-check', '--remote-debugging-address=127.0.0.1', f'--remote-debugging-port={port}', f'--user-data-dir={profile}', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
connection = None
sequence = 0
events = []
ignored = set()
responses = {}
mode = 'fixture'
tile_failure = False
fixture = None
passed = 0


def send(method, params=None, ignore=False):
    global sequence
    sequence += 1
    key = sequence
    if ignore:
        ignored.add(key)
    connection.send(json.dumps({'id': key, 'method': method, 'params': params or {}}))
    return key


def receive():
    response = json.loads(connection.recv())
    if response.get('method') == 'Fetch.requestPaused':
        request = response['params']
        url = request['request']['url']
        if urlsplit(url).hostname == 'tile.openstreetmap.org':
            if tile_failure:
                send('Fetch.failRequest', {'requestId': request['requestId'], 'errorReason': 'InternetDisconnected'}, True)
            else:
                # A transparent test tile, not an actual map or geographic information.
                png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZZkAAAAASUVORK5CYII='
                send('Fetch.fulfillRequest', {'requestId': request['requestId'], 'responseCode': 200, 'responseHeaders': [{'name': 'Content-Type', 'value': 'image/png'}], 'body': png}, True)
        elif mode == 'fixture':
            rows = []
            for i, kind in enumerate(['puskesmas', 'klinik', 'rumah_sakit']):
                rows.append({'id': 9999999900 + i, 'name': 'DEMO TEST ONLY <img src=x onerror=alert(1)> ' + str(i), 'type': kind, 'district': 'Krian', 'address': 'TEST ONLY — alamat tidak disediakan', 'is_demo': True, 'latitude': -7.45 + i * 0.01, 'longitude': 112.7 + i * 0.01, 'detail_url': base + '/fasilitas/detail?id=' + str(9999999900 + i)})
            body = json.dumps({'markers': rows, 'total': 3, 'limit': 200})
            send('Fetch.fulfillRequest', {'requestId': request['requestId'], 'responseCode': 200, 'responseHeaders': [{'name': 'Content-Type', 'value': 'application/json'}], 'body': base64.b64encode(body.encode()).decode()}, True)
        elif mode == 'failure':
            send('Fetch.fulfillRequest', {'requestId': request['requestId'], 'responseCode': 503, 'responseHeaders': [{'name': 'Content-Type', 'value': 'application/json'}], 'body': base64.b64encode(b'{"error":"Test service unavailable"}').decode()}, True)
        else:
            send('Fetch.continueRequest', {'requestId': request['requestId']}, True)
    if 'method' in response:
        events.append(response)
    elif response.get('id') in ignored:
        ignored.discard(response['id'])
    else:
        responses[response['id']] = response


def command(method, params=None):
    key = send(method, params)
    while key not in responses:
        receive()
    response = responses.pop(key)
    if 'error' in response:
        raise RuntimeError(response['error'])
    return response.get('result', {})


def evaluate(expression):
    result = command('Runtime.evaluate', {'expression': expression, 'returnByValue': True, 'awaitPromise': True})
    if result.get('exceptionDetails'):
        raise RuntimeError(result['exceptionDetails'])
    return result['result'].get('value')


def wait_load(loader=None):
    while True:
        if loader and any(e.get('method') == 'Page.lifecycleEvent' and e['params'].get('loaderId') == loader and e['params'].get('name') == 'load' for e in events):
            return
        if not loader and any(e.get('method') == 'Page.loadEventFired' for e in events):
            return
        receive()


def navigate(path):
    events.clear()
    target = command('Page.navigate', {'url': base + path})
    wait_load(target['loaderId'])


def bridge(action, **params):
    result = subprocess.run([php, str(root / 'tests' / 'auth_fixture.php')], input=json.dumps({'action': action, **params}), text=True, encoding='utf-8', capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return json.loads(result.stdout)


def cleanup_catalog(tag):
    result = subprocess.run([php, str(root / 'tests' / 'catalog_fixture.php')], input=json.dumps({'action': 'cleanup', 'tag': tag}), text=True, encoding='utf-8', capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)


def verify(name, value):
    global passed
    assert value, name
    passed += 1
    print('PASS', name)


def load_map():
    return evaluate("(async()=>{document.getElementById('load-map').click();for(let i=0;i<180;i++){if(!document.getElementById('load-map').disabled)return document.getElementById('map-status').textContent;await new Promise(r=>setTimeout(r,100));}throw Error('Map timeout');})()")


try:
    for attempt in range(60):
        try:
            with urlopen(f'http://127.0.0.1:{port}/json', timeout=1) as response:
                targets = json.load(response)
            break
        except OSError:
            time.sleep(0.1)
    target = next(t for t in targets if t['type'] == 'page')
    connection = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=30, suppress_origin=True)
    for method in ['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable']:
        command(method)
    command('Page.setLifecycleEventsEnabled', {'enabled': True})
    command('Emulation.setDeviceMetricsOverride', {'width': 375, 'height': 812, 'deviceScaleFactor': 1, 'mobile': True})
    command('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
    command('Fetch.enable', {'patterns': [{'urlPattern': '*://tile.openstreetmap.org/*'}, {'urlPattern': '*peta/data*'}]})
    navigate('/peta')
    verify('No tile or marker-data requests before consent', not [e for e in events if e.get('method') == 'Fetch.requestPaused'])
    verify('Synthetic marker fixture renders three markers', '3 fasilitas' in load_map() and evaluate("document.querySelectorAll('.leaflet-interactive').length") == 3)
    verify('Three facility types use distinct marker colors', evaluate("new Set([...document.querySelectorAll('.leaflet-interactive')].map(x=>x.getAttribute('stroke'))).size") == 3)
    verify('DEMO markers explicitly dashed and labelled', evaluate("[...document.querySelectorAll('.leaflet-interactive')].every(x=>x.getAttribute('stroke-dasharray') && x.getAttribute('aria-label').includes('DEMO'))"))
    verify('Accessible marker list contains same three fixtures', evaluate("document.querySelectorAll('#mapped-facilities li').length") == 3)
    evaluate("document.querySelector('.leaflet-interactive').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))")
    verify('Keyboard Enter opens popup with details', evaluate("!!document.querySelector('.leaflet-popup-content a')"))
    verify('Marker names inserted as text, no popup HTML injection', evaluate("document.querySelector('.leaflet-popup-content').textContent.includes('<img') && !document.querySelector('.leaflet-popup-content img') && !document.querySelector('#mapped-facilities img')"))
    verify('Marker keyboard selection also updates safe detail panel', evaluate("document.querySelector('#selected-facility').textContent.includes('<img') && !document.querySelector('#selected-facility img') && !!document.querySelector('#selected-facility a')"))
    evaluate("document.querySelector('#mapped-facilities button').click()")
    verify('Non-drag alternative pans map and focuses map region', evaluate("document.activeElement.id === 'facility-map' && !!document.querySelector('.leaflet-popup')"))
    verify('Mobile loaded map has no page overflow', evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
    verify('No script exceptions or CSP violations in marker flow', not [e for e in events if e.get('method') == 'Runtime.exceptionThrown' or (e.get('method') == 'Log.entryAdded' and e['params']['entry'].get('source') == 'security')])
    mode = 'failure'
    navigate('/peta')
    verify('Map data failure produces useful fallback status', 'Data peta gagal dimuat' in load_map())
    verify('Retry button is re-enabled after failure', evaluate("!document.getElementById('load-map').disabled"))
    mode = 'fixture'
    verify('Retry can load data after an error', '3 fasilitas' in load_map())
    tile_failure = True
    navigate('/peta')
    load_map()
    warning = evaluate("(async()=>{for(let i=0;i<60;i++){const s=document.getElementById('map-tile-status').textContent;if(s)return s;await new Promise(r=>setTimeout(r,100));}return '';})()")
    verify('Tile network failure is announced; facility list survives', 'ubin peta tidak dapat dimuat' in warning and evaluate("document.querySelectorAll('#mapped-facilities li').length") == 3)
    command('Fetch.disable')
    fixture = bridge('setup')
    bridge('clear-limits')
    navigate('/masuk')
    fields = {'email': fixture['users']['admin']['email'], 'password': fixture['password']}
    login = evaluate('(async()=>{let d=new URLSearchParams(' + json.dumps(fields) + ');d.set("_token",document.querySelector("input[name=_token]").value);let r=await fetch(location.href,{method:"POST",body:d});return {status:r.status,url:r.url};})()')
    verify('Real admin authentication for form test', login['status'] == 200 and '/dashboard/admin' in login['url'])
    navigate('/kelola/fasilitas/buat')
    # Intentionally invalid form: no record is created and no source data is invented.
    events.clear()
    evaluate("(()=>{const f=document.querySelector('.catalog-form');f.noValidate=true;f.requestSubmit();})()")
    wait_load()
    verify('Failed form focuses linked error summary', evaluate("document.activeElement.id === 'form-errors' && !!document.querySelector('#form-errors a[href=\"#name\"]')"))
    verify('Invalid field has accessible inline error', evaluate("document.getElementById('name').getAttribute('aria-invalid') === 'true' && document.getElementById('name-error').textContent.length > 0"))
    verify('Invalid mobile form remains within viewport', evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
    shot = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': False})
    (root / 'storage' / 'test-results' / 'catalog-errors-mobile.png').write_bytes(base64.b64decode(shot['data']))
    navigate('/kelola/fasilitas/buat')
    name = 'CT-' + fixture['tag'] + ' Browser Undo'
    fields = {'name': name, 'description': 'DEMO browser original', 'type': 'klinik', 'district': 'Krian', 'address': 'Alamat tidak disediakan — DEMO browser test'}
    events.clear()
    evaluate('(()=>{const values=' + json.dumps(fields) + ';for(const [id,value] of Object.entries(values))document.getElementById(id).value=value;document.querySelector(".catalog-form").requestSubmit();})()')
    wait_load()
    edit_url = evaluate('(()=>{const row=[...document.querySelectorAll(".catalog-table tbody tr")].find(x=>x.textContent.includes(' + json.dumps(name) + '));return row?.querySelector("a")?.href;})()')
    verify('Browser native form creates actual DEMO fixture', bool(edit_url))
    navigate(edit_url[len(base):])
    events.clear()
    evaluate("(()=>{document.getElementById('description').value='DEMO browser changed';document.querySelector('.catalog-form').requestSubmit();})()")
    wait_load()
    navigate('/kelola/aktivitas')
    verify('Activity page has reversible top for actual browser update', evaluate('document.querySelector(".undo-panel").textContent.includes(' + json.dumps(name) + ') && !!document.querySelector(".undo-form input[name=log_id]")'))
    verify('Undo needs explicit checkbox confirmation', evaluate("!document.getElementById('confirm').checked && !document.querySelector('.undo-form').checkValidity()"))
    command('Emulation.setDeviceMetricsOverride', {'width': 1440, 'height': 900, 'deviceScaleFactor': 1, 'mobile': False})
    verify('Populated activity desktop has no overflow', evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
    shot = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})
    (root / 'storage' / 'test-results' / 'activity-desktop.png').write_bytes(base64.b64decode(shot['data']))
    command('Emulation.setDeviceMetricsOverride', {'width': 375, 'height': 812, 'deviceScaleFactor': 1, 'mobile': True})
    evaluate("document.querySelector('.snapshot-details').open=true")
    verify('Expanded snapshots mobile remain within viewport', evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'))
    events.clear()
    evaluate("(()=>{document.getElementById('confirm').checked=true;document.querySelector('.undo-form').requestSubmit();})()")
    wait_load()
    verify('Confirmed native POST undo displays success and drains top', evaluate("!!document.querySelector('.success-message') && !document.querySelector('.undo-form')"))
    navigate(edit_url[len(base):])
    verify('Browser undo restored actual data and advanced version', evaluate("document.getElementById('description').value==='DEMO browser original' && document.querySelector('input[name=row_version]').value==='3'"))
    verify('Browser update/undo flow has no JS exception', not [e for e in events if e.get('method') == 'Runtime.exceptionThrown'])
    print(str(passed) + ' interactive checks passed. Marker geometry was browser-only mock data, not database data.')
finally:
    if fixture:
        try:
            cleanup_catalog(fixture['tag'])
        finally:
            bridge('cleanup', fixture=fixture)
            bridge('clear-limits')
    if connection:
        try:
            command('Browser.close')
        except (OSError, websocket.WebSocketException):
            pass
        connection.close()
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.terminate()
