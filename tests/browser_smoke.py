"""Optional responsive smoke test: Python + websocket-client + Chrome/Edge.

Uses an isolated headless browser profile, never the user's logged-in profile.
python tests/browser_smoke.py http://127.0.0.1:8086/sehat-akses
Optional: append --auth "path/to/php" with CLI environment for *_auth_test.
After interruption, append --resume-after N to skip N already-recorded checks.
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


base = sys.argv[1].rstrip("/")
(Path(__file__).resolve().parent.parent / 'storage' / 'test-results').mkdir(parents=True, exist_ok=True)
auth_requested = len(sys.argv) > 2 and sys.argv[2] == '--auth'
php = sys.argv[3] if len(sys.argv) > 3 else 'php'
fixture_data = None
events = []
resume_after = int(sys.argv[sys.argv.index('--resume-after') + 1]) if '--resume-after' in sys.argv else 0
if resume_after < 0:
    raise SystemExit('Invalid resume count')
visited = 0


def pending():
    global visited
    visited += 1
    return visited > resume_after
candidates = [
    shutil.which("msedge"),
    shutil.which("google-chrome"),
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
]
browser = next((path for path in candidates if path and Path(path).is_file()), None)
if not browser:
    raise SystemExit("No supported browser executable found.")
with socket.socket() as listener:
    listener.bind(("127.0.0.1", 0))
    port = listener.getsockname()[1]
temp_root = Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp" / "opencode"
temp_root.mkdir(parents=True, exist_ok=True)
profile = tempfile.mkdtemp(prefix="sehat-akses-browser-", dir=temp_root)
process = subprocess.Popen([
    browser, "--headless=new", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-address=127.0.0.1", f"--remote-debugging-port={port}",
    f"--user-data-dir={profile}", "about:blank",
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
connection = None
sequence = 0


def command(method, params=None):
    global sequence
    sequence += 1
    connection.send(json.dumps({"id": sequence, "method": method, "params": params or {}}))
    deadline = time.monotonic() + 45
    while True:
        if time.monotonic() > deadline:
            raise TimeoutError('CDP command timeout: ' + method)
        response = json.loads(connection.recv())
        if 'method' in response:
            events.append(response)
        if response.get("id") == sequence:
            if "error" in response:
                raise RuntimeError(response["error"])
            return response.get("result", {})


def evaluate(expression):
    result = command("Runtime.evaluate", {"expression": expression, "returnByValue": True, "awaitPromise": True})
    if result.get("exceptionDetails"):
        raise RuntimeError(result["exceptionDetails"])
    return result["result"].get("value")


def bridge(action, **params):
    script = Path(__file__).resolve().parent / 'auth_fixture.php'
    result = subprocess.run([php, str(script)], input=json.dumps({'action': action, **params}), text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return json.loads(result.stdout)


def navigate(url):
    events.clear()
    target = command('Page.navigate', {'url': url})
    loader = target.get('loaderId')
    if not loader:
        raise RuntimeError(target)
    deadline = time.monotonic() + 45
    while True:
        if time.monotonic() > deadline:
            raise TimeoutError('Navigation timeout: ' + url)
        for event in events:
            params = event.get('params', {})
            if event.get('method') == 'Page.lifecycleEvent' and params.get('loaderId') == loader and params.get('name') == 'load':
                return
        events.append(json.loads(connection.recv()))


try:
    for attempt in range(60):
        try:
            with urlopen(f"http://127.0.0.1:{port}/json", timeout=1) as response:
                targets = json.load(response)
            break
        except OSError:
            time.sleep(0.1)
    else:
        raise RuntimeError("Headless browser startup failed.")
    target = next(target for target in targets if target["type"] == "page")
    connection = websocket.create_connection(target["webSocketDebuggerUrl"], timeout=15, suppress_origin=True)
    command("Page.enable")
    command('Runtime.enable')
    command('Log.enable')
    command('Network.enable')
    command('Page.setLifecycleEventsEnabled', {'enabled': True})
    if auth_requested:
        fixture_data = bridge('setup')
        bridge('clear-limits')
    results = []
    for width, height in [(375, 812), (768, 1024), (1440, 900), (812, 375)]:
        command("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width == 375})
        command("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": "reduce"}]})
        for path in ["/", "/fasilitas", "/fasilitas/detail?id=1", "/layanan", "/peta", "/struktur-data", "/hubungan", "/tentang", "/cara-kerja", "/masuk", "/daftar"]:
            if not pending():
                continue
            navigate(base + path)
            result = evaluate("({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,title:document.title,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,scrollBehavior:getComputedStyle(document.documentElement).scrollBehavior})")
            assert result["scrollWidth"] <= result["viewport"], result
            assert result["reducedMotion"] and result["scrollBehavior"] == "auto", result
            assert not [e for e in events if e.get('method') == 'Runtime.exceptionThrown'], (path, 'JS error')
            assert not [e for e in events if e.get('method') == 'Log.entryAdded' and e['params']['entry'].get('source') == 'security'], (path, 'CSP violation')
            if path in ['/struktur-data', '/hubungan']:
                assert evaluate('location.pathname.endsWith("/masuk")'), 'Guest proof route must redirect to login'
            if path == '/peta':
                assert evaluate('!document.getElementById("map-schematic").hidden && document.getElementById("facility-map").hidden && document.querySelectorAll(".schematic-node").length===3 && document.querySelectorAll(".map-facility-card").length===3'), 'Offline DEMO schematic and real database list must be immediately available'
                assert not [e for e in events if e.get('method') == 'Network.requestWillBeSent' and ('tile.openstreetmap.org' in e['params']['request']['url'] or '/peta/data' in e['params']['request']['url'])], 'Schematic must not request geographic tiles or markers'
                assert evaluate('(()=>{const n=document.querySelector(".schematic-node");n.click();return document.querySelectorAll(".map-facility-card.is-selected").length===1 && document.querySelector("#selected-facility h2").textContent===n.querySelector("strong").textContent && !!document.querySelector(".map-card-actions button[aria-pressed=true]");})()'), 'Schematic selection must synchronize detail panel and list'
                if width in [375,1440]:
                    shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375})
                    (Path(__file__).resolve().parent.parent/'storage'/'test-results'/f'reference-map-public-{width}.png').write_bytes(base64.b64decode(shot['data']))
            if path == '/':
                assert evaluate('document.querySelectorAll(".quick-link-card").length===4 && [...document.querySelectorAll(".quick-link-card")].every(a=>a.getBoundingClientRect().height>=44 && a.getBoundingClientRect().width>=44)'), 'Home shortcuts must be real accessible links'
                assert evaluate('getComputedStyle(document.querySelector(".quick-link-icon svg")).fill==="none"'), 'Icons must retain outline styling'
            if path in ['/masuk', '/daftar']:
                assert evaluate('(()=>{const p=document.getElementById("password"),t=document.querySelector(".password-toggle");p.value="UI-only-test-value";t.click();const shown=p.type==="text" && t.getAttribute("aria-pressed")==="true";t.click();const hidden=p.type==="password" && t.getAttribute("aria-pressed")==="false" && p.value==="UI-only-test-value";p.value="";return shown && hidden;})()'), 'Password visibility must preserve input and expose state'
            if path in ['/', '/masuk', '/daftar'] and width in [375, 1440]:
                assert evaluate('[...document.querySelectorAll("img")].every(i=>i.complete && i.naturalWidth>0)'), 'Local illustration must load'
                shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375})
                name = {'/': 'home', '/masuk': 'login', '/daftar': 'register'}[path]
                (Path(__file__).resolve().parent.parent/'storage'/'test-results'/f'mint-{name}-{width}.png').write_bytes(base64.b64decode(shot['data']))
            if path == '/cara-kerja':
                assert evaluate('document.querySelectorAll(".journey-grid>li").length===6 && !!window.bootstrap && getComputedStyle(document.querySelector(".journey-grid")).display==="flex"')
                evaluate('document.querySelector(".journey-help summary").focus()')
                command('Input.dispatchKeyEvent', {'type':'keyDown','key':'Enter','code':'Enter','windowsVirtualKeyCode':13,'text':'\r','unmodifiedText':'\r'})
                command('Input.dispatchKeyEvent', {'type':'keyUp','key':'Enter','code':'Enter','windowsVirtualKeyCode':13})
                assert evaluate('document.querySelector(".journey-help details").open'), 'FAQ must open with keyboard'
                assert evaluate('[...document.querySelectorAll(".journey-index a")].every(a=>document.querySelector(a.hash) && a.getBoundingClientRect().height>=44)')
                if width in [375, 1440]:
                    shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375})
                    (Path(__file__).resolve().parent.parent/'storage'/'test-results'/f'journey-{width}.png').write_bytes(base64.b64decode(shot['data']))
            if width == 375 and path == "/":
                menu = evaluate("(()=>{let t=document.querySelector('.nav-toggle'),n=document.querySelector('#main-navigation');t.click();return {expanded:t.getAttribute('aria-expanded'),display:getComputedStyle(n).display,width:t.getBoundingClientRect().width,height:t.getBoundingClientRect().height};})()")
                assert menu["expanded"] == "true" and menu["display"] != "none", menu
                assert menu["width"] >= 44 and menu["height"] >= 44, menu
                command("Input.dispatchKeyEvent", {"type": "keyDown", "key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27})
                assert evaluate("document.querySelector('.nav-toggle').getAttribute('aria-expanded')") == "false"
                screenshot = command("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
                output = Path(__file__).resolve().parent.parent / "storage" / "test-results" / "mobile-home.png"
                output.write_bytes(base64.b64decode(screenshot["data"]))
                command('Emulation.setScriptExecutionDisabled', {'value': True})
                try:
                    navigate(base + path)
                    assert evaluate('getComputedStyle(document.getElementById("main-navigation")).display!=="none" && getComputedStyle(document.querySelector(".nav-toggle")).display==="none"'), 'Public navigation must remain available without JavaScript'
                finally:
                    command('Emulation.setScriptExecutionDisabled', {'value': False})
                navigate(base + path)
            results.append({"viewport": f"{width}x{height}", "path": path, "result": "PASS"})
            print(f"PASS {width}x{height} {path}: no horizontal overflow; reduced motion respected")
            if path == '/peta' and width == 1440:
                tile_requests = [e for e in events if e.get('method') == 'Network.requestWillBeSent' and 'tile.openstreetmap.org' in e['params']['request']['url']]
                assert not tile_requests, 'Tiles requested without consent'
                status = evaluate("(async()=>{document.getElementById('load-map').click();for(let i=0;i<100;i++){if(!document.getElementById('load-map').disabled)return document.getElementById('map-status').textContent;await new Promise(r=>setTimeout(r,100));}throw Error('Map load timeout');})()")
                assert 'Tidak ada marker buatan' in status, status
                assert evaluate("document.querySelectorAll('.leaflet-control-zoom a').length === 2 && !!document.querySelector('.leaflet-control-attribution a[href=\"https://www.openstreetmap.org/copyright\"]')")
                assert not [e for e in events if e.get('method') == 'Runtime.exceptionThrown'], 'JavaScript map error'
                assert not [e for e in events if e.get('method') == 'Log.entryAdded' and e['params']['entry'].get('source') == 'security'], 'Map CSP violation'
                print('PASS live Leaflet: consent, empty markers, zoom controls, OSM attribution, no JS/CSP errors')
                tiles = evaluate("(async()=>{for(let i=0;i<100;i++){const imgs=[...document.querySelectorAll('.leaflet-tile')];if(imgs.length && imgs.every(x=>x.complete))return {loaded:imgs.filter(x=>x.naturalWidth>0).length,total:imgs.length};await new Promise(r=>setTimeout(r,100));}return {loaded:document.querySelectorAll('.leaflet-tile-loaded').length,total:document.querySelectorAll('.leaflet-tile').length};})()")
                print('Live OSM tile outcome:', json.dumps(tiles))
                shot = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})
                (Path(__file__).resolve().parent.parent / 'storage' / 'test-results' / 'map-desktop.png').write_bytes(base64.b64decode(shot['data']))
                evaluate('document.getElementById("show-schematic").click()')
                assert evaluate('document.getElementById("facility-map").hidden && !document.getElementById("map-schematic").hidden'), 'User can return to offline schematic'
        if fixture_data:
            for actor in ['patient', 'staff', 'admin']:
                command('Network.clearBrowserCookies')
                navigate(base + '/masuk')
                token = evaluate("document.querySelector('input[name=_token]').value")
                login_data = {'_token': token, 'email': fixture_data['users'][actor]['email'], 'password': fixture_data['password']}
                login = evaluate('(async()=>{const response=await fetch(' + json.dumps(base + '/masuk') + ',{method:"POST",body:new URLSearchParams(' + json.dumps(login_data) + ')});return {status:response.status,url:response.url};})()')
                assert login['status'] == 200 and '/dashboard/' in login['url'], login['status']
                navigate(login['url'])
                check_dashboard = pending()
                if check_dashboard:
                    size = evaluate('({scrollWidth:document.documentElement.scrollWidth,width:document.documentElement.clientWidth})')
                    assert size['scrollWidth'] <= size['width'], size
                    assert evaluate("[...document.querySelectorAll('.dashboard-nav a')].filter(a=>a.pathname.endsWith('/struktur-data')).length") == (1 if actor == 'admin' else 0)
                    if actor == 'patient':
                        assert evaluate('!document.querySelector(".dashboard-sidebar") && !document.querySelector(".dashboard-nav-toggle") && !!document.querySelector(".patient-brand") && document.querySelectorAll(".patient-facility-card").length===3 && !!document.querySelector(".patient-active-card") && !!document.querySelector(".patient-help-card") && !document.querySelector(".metric-grid")'), 'Patient reference uses topbar, search/results and ticket/help, never a sidebar'
                        assert evaluate('document.querySelector(".patient-account").pathname.endsWith("/profil") && [...document.querySelectorAll(".patient-footer-nav a")].some(a=>a.pathname.endsWith("/antrean/saya"))'), 'History and profile remain reachable without a sidebar'
                    else:
                        assert evaluate('document.querySelectorAll(".dashboard-shortcuts .quick-link-card").length===4 && document.querySelectorAll(".dashboard-nav [aria-current=page]").length===1'), 'Role-specific shortcuts and single active navigation'
                    if actor != 'admin':
                        assert not evaluate('[...document.querySelectorAll(".quick-link-card")].some(a=>a.pathname.endsWith("/struktur-data"))'), 'Proof shortcut must remain admin-only'
                    shortcut_paths = {
                        'patient': ['/layanan', '/antrean/saya', '/fasilitas', '/profil'],
                        'staff': ['/operasional/antrean', '/dashboard/petugas#penugasan', '/dashboard/petugas#riwayat', '/profil'],
                        'admin': ['/kelola/akun', '/kelola/fasilitas', '/struktur-data', '/kelola/aktivitas'],
                    }
                    if actor != 'patient':
                        assert evaluate('[...document.querySelectorAll(".quick-link-card")].map(a=>a.href)') == [base + path for path in shortcut_paths[actor]], 'Shortcut targets must match the role and fragment'
                    if width <= 800 and actor != 'patient':
                        assert evaluate('getComputedStyle(document.getElementById("dashboard-navigation")).display==="none"'), 'Mobile dashboard menu starts collapsed'
                        menu = evaluate('(()=>{const t=document.querySelector(".dashboard-nav-toggle");t.click();return {expanded:t.getAttribute("aria-expanded"),display:getComputedStyle(document.getElementById("dashboard-navigation")).display,height:t.getBoundingClientRect().height};})()')
                        assert menu['expanded']=='true' and menu['display']=='grid' and menu['height']>=44, menu
                        command('Input.dispatchKeyEvent',{'type':'keyDown','key':'Escape','code':'Escape','windowsVirtualKeyCode':27})
                        assert evaluate('document.querySelector(".dashboard-nav-toggle").getAttribute("aria-expanded")==="false" && document.activeElement===document.querySelector(".dashboard-nav-toggle")'), 'Escape closes menu and restores focus'
                    assert not [e for e in events if e.get('method') == 'Runtime.exceptionThrown'], 'Dashboard JS error'
                    assert not [e for e in events if e.get('method') == 'Log.entryAdded' and e['params']['entry'].get('source') == 'security'], 'Dashboard CSP violation'
                    results.append({'viewport': f'{width}x{height}', 'path': '/dashboard/' + actor, 'result': 'PASS'})
                    print(f'PASS {width}x{height} dashboard {actor}: real login; no page overflow')
                if check_dashboard and width in [375, 1440]:
                    shot = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})
                    output = Path(__file__).resolve().parent.parent / 'storage' / 'test-results' / f'dashboard-{actor}-{width}.png'
                    output.write_bytes(base64.b64decode(shot['data']))
                if check_dashboard and width == 375:
                    command('Emulation.setScriptExecutionDisabled', {'value': True})
                    try:
                        navigate(login['url'])
                        if actor == 'patient':
                            assert evaluate('!document.querySelector(".dashboard-sidebar") && !!document.querySelector(".patient-footer-nav a") && document.querySelector(".patient-search-bar").method==="get"'), 'Patient navigation/search must work without JavaScript'
                        else:
                            assert evaluate('getComputedStyle(document.getElementById("dashboard-navigation")).display==="grid" && getComputedStyle(document.querySelector(".dashboard-nav-toggle")).display==="none"'), 'Role navigation must remain available without JavaScript'
                    finally:
                        command('Emulation.setScriptExecutionDisabled', {'value': False})
                    navigate(login['url'])
                if actor == 'patient':
                    for route in ['/fasilitas/detail?id=1', '/antrean/ambil?service_id=1', '/antrean/saya', '/profil', '/fasilitas', '/layanan']:
                        navigate(base + route)
                        assert evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth && !document.querySelector(".dashboard-sidebar") && !!document.querySelector(".patient-brand") && document.querySelectorAll("main").length===1'), route
                        if route.startswith('/fasilitas/detail'):
                            assert evaluate('!!document.querySelector(".patient-detail-grid") && document.querySelector(".patient-registration-card form").method==="get" && !document.querySelector(".queue-number")'), 'Facility has real service/date form and no invented ticket'
                        if width in [375,1440] and route.startswith('/fasilitas/detail'):
                            shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375})
                            (Path(__file__).resolve().parent.parent/'storage'/'test-results'/f'patient-facility-{width}.png').write_bytes(base64.b64decode(shot['data']))
                        assert not [e for e in events if e.get('method')=='Runtime.exceptionThrown'], (actor,route,'JS')
                        assert not [e for e in events if e.get('method')=='Log.entryAdded' and e['params']['entry'].get('source')=='security'], (actor,route,'CSP')
                        results.append({'viewport':f'{width}x{height}','path':route,'result':'PASS'})
                        print(f'PASS {width}x{height} patient {route}: no sidebar; no overflow/JS/CSP errors')
                for route in ['/peta', '/kelola/laporan']:
                    if not pending():
                        continue
                    navigate(base + route)
                    if route == '/kelola/laporan' and actor != 'admin':
                        assert evaluate('document.body.textContent.includes("403") || document.body.textContent.includes("akses")'), 'Reports are admin-only'
                        assert not evaluate('!!document.querySelector(".report-chart")'), 'No aggregate report leaked to nonadmin'
                    else:
                        assert evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth'), (actor, route)
                        if actor == 'patient':
                            assert evaluate('!document.querySelector(".dashboard-sidebar") && !!document.querySelector(".patient-brand")'), 'Patient map also has no sidebar'
                        else:
                            assert evaluate('document.querySelectorAll(".dashboard-nav [aria-current=page]").length===1'), (actor, route)
                        if route == '/peta':
                            assert evaluate('!document.getElementById("map-schematic").hidden && document.querySelectorAll(".schematic-node").length===3'), 'Authenticated map retains dashboard and offline schematic'
                            evaluate('document.querySelector(".schematic-node").click()')
                        else:
                            assert evaluate('document.querySelector(".report-metrics .metric-card strong").textContent==="3" && document.querySelectorAll(".chart-bar").length===7 && document.querySelectorAll(".report-status-list li").length===4'), 'Report reflects three actual fixture queues and seven dates'
                        if width in [375,1440] and actor=='admin':
                            shot=command('Page.captureScreenshot',{'format':'png','captureBeyondViewport':width!=375})
                            label='map' if route=='/peta' else 'reports'
                            (Path(__file__).resolve().parent.parent/'storage'/'test-results'/f'reference-admin-{label}-{width}.png').write_bytes(base64.b64decode(shot['data']))
                    assert not [e for e in events if e.get('method')=='Runtime.exceptionThrown'], (actor,route,'JS')
                    assert not [e for e in events if e.get('method')=='Log.entryAdded' and e['params']['entry'].get('source')=='security'], (actor,route,'CSP')
                    results.append({'viewport':f'{width}x{height}','path':route+'/'+actor,'result':'PASS'})
                    print(f'PASS {width}x{height} {actor} {route}: new reference layout, scoped access, no overflow/JS/CSP errors')
                if actor == 'admin':
                    for path in ['/struktur-data', '/hubungan', '/struktur-data?category_id=2']:
                        if not pending():
                            continue
                        navigate(base + path)
                        assert evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth && !!document.querySelector(".dashboard-sidebar") && document.querySelectorAll(".dashboard-nav [aria-current=page]").length===1'), path
                        assert not [e for e in events if e.get('method')=='Runtime.exceptionThrown'], path
                        assert not [e for e in events if e.get('method')=='Log.entryAdded' and e['params']['entry'].get('source')=='security'], path
                        results.append({'viewport':f'{width}x{height}','path':path,'result':'PASS'})
                        print(f'PASS {width}x{height} {path}: guarded admin evidence; no overflow/JS/CSP errors')
                    for entity in ['fasilitas', 'kategori', 'layanan']:
                        for suffix in ['', '/buat', '/ubah?id=1', '/hapus?id=1']:
                            if not pending():
                                continue
                            path = '/kelola/' + entity + suffix
                            navigate(base + path)
                            size = evaluate('({scrollWidth:document.documentElement.scrollWidth,width:document.documentElement.clientWidth})')
                            assert size['scrollWidth'] <= size['width'], (path, size)
                            assert not [e for e in events if e.get('method') == 'Runtime.exceptionThrown'], (path, 'JS error')
                            results.append({'viewport': f'{width}x{height}', 'path': path, 'result': 'PASS'})
                            print(f'PASS {width}x{height} {path}: admin session; no page overflow')
                            if suffix == '/buat' and width in [375, 1440]:
                                # Mobile full-page capture can repeat composited slices in CDP.
                                # Use a viewport image there; DOM overflow checks are separate.
                                shot = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': width != 375})
                                (Path(__file__).resolve().parent.parent / 'storage' / 'test-results' / f'catalog-{entity}-{width}.png').write_bytes(base64.b64decode(shot['data']))
                    if pending():
                        navigate(base + '/kelola/aktivitas')
                        size = evaluate('({scrollWidth:document.documentElement.scrollWidth,width:document.documentElement.clientWidth})')
                        assert size['scrollWidth'] <= size['width'], size
                        results.append({'viewport': f'{width}x{height}', 'path': '/kelola/aktivitas', 'result': 'PASS'})
                        print(f'PASS {width}x{height} activity stack: admin only; no page overflow')
            command('Network.clearBrowserCookies')
    print(f"{len(results)} responsive checks passed; {resume_after} earlier checks skipped." if resume_after else f"{len(results)} responsive checks + mobile menu open/Escape/44px checks passed.")
finally:
    if fixture_data:
        bridge('cleanup', fixture=fixture_data)
        bridge('clear-limits')
    if connection:
        try:
            # Browser.close can tear down the page socket before acknowledging.
            # Request shutdown without waiting forever for that acknowledgement.
            sequence += 1
            connection.send(json.dumps({'id': sequence, 'method': 'Browser.close'}))
        except (OSError, websocket.WebSocketException):
            pass
        connection.close(timeout=2)
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.terminate()
