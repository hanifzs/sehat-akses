"""Real browser UI checks. Fixture credentials arrive via stdin, never CLI/logs.
Invoked by scripts/e2e.ts against its isolated localhost DB only.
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
import hmac
import hashlib

data = json.load(sys.stdin)
base = data['base']
assert urlsplit(base).hostname == '127.0.0.1' or (data.get('staging') is True and base == 'https://sehat-akses-staging.vercel.app')
browser = next((p for p in [shutil.which('msedge'), r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Google\Chrome\Application\chrome.exe'] if p and Path(p).is_file()), None)
if not browser:
    raise SystemExit('Existing Edge/Chrome browser required.')
root = Path(os.environ['LOCALAPPDATA']) / 'Temp' / 'opencode'
profile = Path(tempfile.mkdtemp(prefix='sehat-next-auth-', dir=root))
with socket.socket() as listener:
    listener.bind(('127.0.0.1', 0))
    port = listener.getsockname()[1]
process = subprocess.Popen([browser, '--headless=new', '--no-first-run', '--no-default-browser-check', '--remote-debugging-address=127.0.0.1', f'--remote-debugging-port={port}', f'--user-data-dir={profile}', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
connection = None
sequence = 0
events = []
page_loader = None
checks = 0


def command(method, params=None):
    global sequence
    sequence += 1
    connection.send(json.dumps({'id': sequence, 'method': method, 'params': params or {}}))
    while True:
        response = json.loads(connection.recv())
        if 'method' in response:
            events.append(response)
        if response.get('id') == sequence:
            if 'error' in response:
                raise RuntimeError('Browser protocol error: ' + method)
            return response.get('result', {})


def evaluate(expression):
    result = command('Runtime.evaluate', {'expression': expression, 'returnByValue': True, 'awaitPromise': True})
    if result.get('exceptionDetails'):
        raise RuntimeError('Browser evaluation failed (private details omitted)')
    return result['result'].get('value')


def navigate(path):
    global page_loader
    events.clear()
    response = command('Page.navigate', {'url': base + path})
    loader = response.get('loaderId')
    page_loader = loader
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        if any(e.get('method') == 'Page.lifecycleEvent' and e['params'].get('loaderId') == loader and e['params'].get('name') == 'load' for e in events):
            return
        events.append(json.loads(connection.recv()))
    raise TimeoutError('Page navigation timed out')


def wait_for(expression):
    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        if evaluate(expression):
            return
        time.sleep(.1)
    state = evaluate("({path:location.pathname,title:document.title,message:document.querySelector('[role=alert]')?.innerText||document.querySelector('main')?.innerText.slice(0,400)||'',forms:document.forms.length,mapBounds:document.querySelector('.leaflet-container')?.getBoundingClientRect().toJSON(),popupBounds:document.querySelector('.leaflet-popup')?.getBoundingClientRect().toJSON()})")
    raise TimeoutError('Expected browser state not reached: ' + json.dumps(state))


def open_search():
    """Native summary activation, retried in case hydration re-renders the details."""
    for _ in range(20):
        if evaluate("document.querySelector('.reference-search').open"):
            return
        evaluate("document.querySelector('.reference-search summary').click()")
        time.sleep(.1)
    raise AssertionError('Search disclosure did not open')


def assert_product_language(context):
    # Inspect rendered text/accessibility labels, not source, field names or URLs.
    assert not evaluate(r"/\b(stack|queue|fifo|lifo|linked\s*list|tree|recursion|graph|bfs|dfs|preorder|postorder|vertex|csrf|postgresql|prisma|typescript)\b|struktur\s+data|rekursi/i.test([document.body.innerText,document.title,...[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label'))].join(' '))"), (context, 'technical wording in UI')


try:
    for _ in range(60):
        try:
            with urlopen(f'http://127.0.0.1:{port}/json', timeout=1) as response:
                targets = json.load(response)
            break
        except OSError:
            time.sleep(.1)
    else:
        raise RuntimeError('Browser startup failed')
    target = next(t for t in targets if t['type'] == 'page')
    connection = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=30, suppress_origin=True)
    for method in ['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable']:
        command(method)
    command('Page.setLifecycleEventsEnabled', {'enabled': True})
    command('Network.setBlockedURLs', {'urls': [] if data.get('liveTiles') else ['*tile.openstreetmap.org/*']})
    command('Network.clearBrowserCookies')
    # Baseline for all checks: reduced motion. Full-motion behaviour is observed in one isolated block.
    command('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
    navigate('/')
    wait_for("!!document.querySelector('.notice-bar')")
    assert evaluate("document.querySelector('.notice-bar').textContent.trim()") == 'Kabupaten Sidoarjo'
    assert evaluate("!!document.querySelector('.site-footer a[href=\"/tentang\"]') && !document.querySelector('.site-footer').textContent.includes('bukan rekam medis')")
    checks += 2
    assert evaluate("!document.querySelector('.site-header a[href=\"/cara-kerja\"]') && !/cara kerja/i.test(document.querySelector('.site-header').textContent)"), 'Header omits Cara kerja'
    checks += 1
    if data.get('catalogOnly'):
        assert evaluate("[...document.querySelectorAll('.featured-facilities .facility-card h3 a')].map(a=>new URL(a.href).searchParams.get('id'))") == ['423', '426', '424']
        assert evaluate("!document.body.innerText.includes('DEMO') && new URL(document.querySelector('.featured-facilities .facility-card h3 a').href).searchParams.get('id') === '423'")
        checks += 2
    # Reduced motion is emulated for the whole harness: the readable final state must be immediate.
    assert evaluate("!!document.querySelector('.reference-hero-copy h1') && getComputedStyle(document.querySelector('.reference-hero-copy h1')).opacity==='1' && getComputedStyle(document.querySelector('.reference-hero-copy h1')).animationName==='none'"), 'Reduced motion keeps hero text fully visible without animation'
    wait_for("document.querySelector('.page-transition')?.dataset.motion==='off'")
    motion_state = evaluate("({route:document.querySelector('.page-transition')?.dataset.motion,toast:!!document.querySelector('.toast-viewport[role=status]'),reduce:matchMedia('(prefers-reduced-motion: reduce)').matches})")
    assert motion_state == {'route': 'off', 'toast': True, 'reduce': True}, motion_state
    wait_for("[...document.querySelectorAll('[data-reveal]')].every(e=>e.dataset.reveal==='off')")
    assert evaluate("!!document.querySelector('.reference-featured') && parseFloat(getComputedStyle(document.querySelector('.reference-featured')).opacity)>0.9"), 'Reveal sections are readable under reduced motion'
    checks += 3
    assert evaluate("!document.querySelector('form[action=\"/api/aksi/masuk\"]')"), 'Homepage and login must be separate pages'
    assert evaluate("new URL(document.querySelector('form.hero-search').action).pathname") == '/masuk'
    assert evaluate("!!document.querySelector('.reference-hero .health-illustration svg') && !!document.querySelector('.reference-map-band .map-illustration') && document.querySelectorAll('.reference-steps li').length===3"), 'Reference homepage sections'
    assert evaluate("!document.querySelector('.reference-map-band .leaflet-container')"), 'Decorative map must not load external tiles'
    checks += 2
    assert evaluate("!!document.querySelector('.reference-map-band a[href=\"/peta\"]') && !!document.querySelector('.site-header a[href=\"/peta\"]') && !!document.querySelector('.site-footer a[href=\"/peta\"]')"), 'Public homepage keeps map entry points'
    checks += 1
    assert evaluate("['/','/fasilitas','/layanan','/peta'].every(path=>[...document.querySelectorAll('.site-header .navigation a')].some(a=>new URL(a.href).pathname===path))"), 'Logged-out visitors retain the four public header links'
    checks += 1
    open_search()
    assert evaluate("document.querySelector('.reference-search').open"), 'Search disclosure opens by native summary activation'
    evaluate("document.querySelector('.reference-search').open=false")
    checks += 1
    for path in ['/', '/fasilitas', '/tentang', '/cara-kerja', '/layanan', '/masuk', '/daftar', '/peta']:
        navigate(path)
        # Explicit internal-queue/non-integration notice is required, not a stale label.
        assert not evaluate("/\\b(DEMO|simulasi|akademik)\\b|bukan (diagnosis|rujukan|rekomendasi|bukti)/i.test(document.body.innerText)"), ('stale label', path)
        assert_product_language(path)
        checks += 2
        if path in ['/', '/fasilitas', '/layanan']:
            selector = '#hero-district' if path == '/' else '.filter-bar select[name=district]'
            options = evaluate("[...document.querySelectorAll(" + json.dumps(selector + ' option') + ")].map(o=>o.textContent.trim())")
            assert options == ['Semua kecamatan', 'Sidoarjo', 'Taman'], (path, options)
            checks += 1
        if path == '/peta':
            wait_for("document.querySelectorAll('.facility-map-pin').length===3")
            assert evaluate("!!document.querySelector('.leaflet-control-attribution') && ![...document.querySelectorAll('button')].some(b=>b.textContent.includes('Muat peta OpenStreetMap'))"), 'Public map starts automatically with attribution'
            assert evaluate("[...document.querySelectorAll('.facility-map-pin')].length===3 && [...document.querySelectorAll('.facility-map-pin')].every(p=>p.querySelectorAll('.map-pin-pulse').length===2)"), 'Every marker keeps its decorative pulse without blocking interaction'
            checks += 1
    command('Emulation.setDeviceMetricsOverride', {'width': 1440, 'height': 900, 'deviceScaleFactor': 1, 'mobile': False})
    navigate('/peta')
    wait_for("document.querySelectorAll('.map-location-card .button').length===3")
    assert evaluate("(()=>{const r=[...document.querySelectorAll('.map-location-card .button')].map(e=>e.getBoundingClientRect());return r.length===3&&r.every(x=>Math.abs(x.top-r[0].top)<2&&Math.abs(x.bottom-r[0].bottom)<2&&Math.abs(x.width-r[0].width)<2)})()"), 'Location buttons are bottom-aligned and equal width'
    checks += 1
    navigate('/')
    for width, height in [(375, 812), (1440, 900)]:
        command('Emulation.setDeviceMetricsOverride', {'width': width, 'height': height, 'deviceScaleFactor': 1, 'mobile': width == 375})
        assert evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"), ('homepage', width, 'overflow')
        open_search()
        search_state = evaluate("({open:document.querySelector('.reference-search').open,scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth})")
        assert search_state['open'] and search_state['scroll'] <= search_state['viewport'], ('homepage search', width, search_state)
        evaluate("document.querySelector('.reference-search').open=false")
        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
        (profile / f'homepage-{width}.png').write_bytes(base64.b64decode(image))
        checks += 2
    # Observe the full-motion path explicitly, then restore the reduced-motion baseline.
    command('Emulation.setEmulatedMedia', {'features': []})
    navigate('/')
    wait_for("[...document.querySelectorAll('.reference-hero-copy > *')].every(e=>getComputedStyle(e).animationName==='sa-enter')")
    assert evaluate("getComputedStyle(document.querySelector('.reference-facility-card')).transitionDuration!=='0s'"), 'Facility cards have a real hover transition'
    assert evaluate("[...document.querySelectorAll('.facility-card')].every(e=>e.dataset.reveal==='pending')"), 'Reveal is applied to directory cards'
    assert evaluate("getComputedStyle(document.querySelector('.site-header .navigation a:not(.nav-account)'),'::after').transitionProperty.includes('transform')"), 'Navigation underline animates on hover'
    assert evaluate("document.querySelector('.page-transition')?.dataset.motion==='on'"), 'Route fade is enabled with full motion'
    evaluate("document.querySelector('.reference-featured').scrollIntoView()")
    wait_for("[...document.querySelectorAll('.facility-card')].every(e=>parseFloat(getComputedStyle(e).opacity)>0.9)")
    wait_for("document.querySelector('.site-header').hasAttribute('data-scrolled')")
    checks += 6
    command('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
    open_search()
    search_input = evaluate("({open:document.querySelector('.reference-search').open,height:document.querySelector('#hero-q')?.getBoundingClientRect().height,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches})")
    assert search_input['open'] and (search_input['height'] or 0) >= 44, ('Search disclosure opens usable inputs', search_input)
    checks += 1
    evaluate("document.querySelector('#hero-q').value='klinik'; document.querySelector('#hero-district').value='Sidoarjo'; document.querySelector('form.hero-search').requestSubmit()")
    wait_for("location.pathname === '/masuk' && document.readyState === 'complete'")
    assert evaluate("document.querySelector('input[name=after_login]').value") == 'fasilitas'
    assert evaluate("document.querySelector('input[name=q]').value") == 'klinik'
    assert evaluate("document.querySelector('input[name=district]').value") == 'Sidoarjo'
    checks += 5
    paths = {
        'admin': ['/dashboard/admin', '/kelola/antrean', '/kelola/facilities', '/kelola/facilities?baru=1', '/kelola/categories', '/kelola/categories?baru=1', '/kelola/services', '/kelola/services?status=publik', '/kelola/services?status=arsip', '/kelola/akun', '/kelola/laporan', '/aktivitas', '/struktur-data', '/hubungan', '/hubungan?algorithm=dfs', '/profil'],
        'petugas': ['/dashboard/petugas', '/operasional', '/riwayat', '/riwayat?status=selesai', '/profil'],
        'pasien': ['/dashboard/pasien', '/antrean', '/antrean/baru', f"/antrean/baru?facility_id={data['facilityId']}", f"/fasilitas/detail?id={data['facilityId']}"] + ([f"/antrean/konfirmasi?service_id={data['serviceId']}"] if data.get('serviceId') else []) + ['/profil', '/peta'],
    }
    if data.get('catalogOnly'):
        paths['admin'] += ['/kelola/facilities?status=nonaktif', '/kelola/facilities?status=semua']
    information_facilities = ['423', '424', '426'] if data.get('verifiedServices') and not data.get('internalQueues') else [data['infoFacilityId']] if data.get('infoFacilityId') else []
    internal_facilities = ['423', '424', '426'] if data.get('internalQueues') else []
    for role_paths in paths.values():
        role_paths.append('/layanan')
        role_paths += [f'/fasilitas/detail?id={facility_id}' for facility_id in information_facilities]
        role_paths += [f'/fasilitas/detail?id={facility_id}' for facility_id in internal_facilities if f'/fasilitas/detail?id={facility_id}' not in role_paths]
    for user in data['users']:
        role = user['role']
        command('Network.clearBrowserCookies')
        navigate('/masuk?peran=' + role + ('&tujuan=fasilitas&q=klinik&district=Sidoarjo' if role == 'pasien' else ''))
        wait_for("document.querySelector('form[action=\"/api/aksi/masuk\"]')?.dataset.enhanced === 'true'")
        assert evaluate("document.querySelector('input[name=login_role]:checked').value") == role
        assert evaluate("document.querySelectorAll('input[name=login_role]').length") == 3
        assert evaluate("[...document.querySelectorAll('input[name=email],input[name=password]')].every(e=>!e.value)"), 'Role cards must never expose or autofill private credentials'
        checks += 3
        if role == 'admin':
            for width, height in [(375, 812), (768, 1024), (1440, 900), (812, 375)]:
                command('Emulation.setDeviceMetricsOverride', {'width': width, 'height': height, 'deviceScaleFactor': 1, 'mobile': width == 375})
                state = evaluate("({overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,cards:[...document.querySelectorAll('.login-role-card')].every(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44),fieldset:!!document.querySelector('.login-role-picker legend')})")
                assert not state['overflow'] and state['cards'] and state['fieldset'], ('login', width, 'role picker layout')
                image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                (profile / f'login-{width}.png').write_bytes(base64.b64decode(image))
                checks += 3
            evaluate("document.querySelector('input[name=login_role]:checked').focus()")
            command('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': 'ArrowRight', 'code': 'ArrowRight'})
            command('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': 'ArrowRight', 'code': 'ArrowRight'})
            assert evaluate("document.querySelector('input[name=login_role]:checked').value") == 'petugas', 'Native role picker keyboard navigation'
            evaluate("document.querySelector('input[name=login_role][value=admin]').click()")
            checks += 1
        # Check cookie binding without logging any token/seed/secret. This catches
        # speculative prefetch cookie races that a single-request HTTP test misses.
        jar = {c['name']: c['value'] for c in command('Network.getCookies', {'urls': [base]})['cookies']}
        csrf = evaluate("document.querySelector('input[name=_csrf]').value")
        timestamp, nonce, signature = csrf.split('.')
        message = jar.get('sehat_akses_csrf', '') + ':' + jar.get('sehat_akses_session', 'guest') + ':' + timestamp + '.' + nonce
        binding_valid = hmac.compare_digest(hmac.new(data['authSecret'].encode(), message.encode(), hashlib.sha256).hexdigest(), signature)
        if not binding_valid:
            # Diagnose cookie races without printing cookies, tokens or credentials.
            cookie_responses = []
            requests = {event['params']['requestId']: urlsplit(event['params']['request']['url']).path for event in events if event.get('method') == 'Network.requestWillBeSent'}
            request_kinds = {event['params']['requestId']: {key: value for key, value in event['params']['request'].get('headers', {}).items() if key.lower() in ['rsc', 'next-router-prefetch', 'purpose', 'sec-purpose']} for event in events if event.get('method') == 'Network.requestWillBeSent'}
            for event in events:
                if event.get('method') == 'Network.responseReceivedExtraInfo':
                    headers = event['params'].get('headers', {})
                    if any(key.lower() == 'set-cookie' for key in headers):
                        names = [part.split('=', 1)[0] for key, value in headers.items() if key.lower() == 'set-cookie' for part in value.split('\n')]
                        cookie_responses.append({'path': requests.get(event['params']['requestId'], 'earlier-request'), 'kind': request_kinds.get(event['params']['requestId']), 'status': event['params'].get('statusCode'), 'names': names})
            raise AssertionError('Visible CSRF binding mismatch: ' + json.dumps({'role': role, 'seed_present': bool(jar.get('sehat_akses_csrf')), 'session_present': bool(jar.get('sehat_akses_session')), 'cookie_response_statuses': cookie_responses}))
        # Use native browser form handling / React submit handler, not a fixture auth bypass.
        evaluate("document.querySelector('input[name=email]').value=" + json.dumps(user['email']) + "; document.querySelector('input[name=password]').value=" + json.dumps(user['password']) + "; document.querySelector('form[action=\"/api/aksi/masuk\"]').requestSubmit()")
        wait_for("location.pathname === " + json.dumps('/fasilitas' if role == 'pasien' else '/dashboard/' + role) + " && document.readyState === 'complete'")
        if role == 'pasien':
            assert evaluate("new URLSearchParams(location.search).get('q')") == 'klinik'
            assert evaluate("new URLSearchParams(location.search).get('district')") == 'Sidoarjo'
            checks += 2
        checks += 1
        if role == 'admin':
            navigate('/kelola/akun')
            patient_email = next(u['email'] for u in data['users'] if u['role'] == 'pasien')
            account_path = evaluate("[...document.querySelectorAll('tbody tr')].find(row=>row.cells[1].textContent===" + json.dumps(patient_email) + ")?.querySelector('a')?.getAttribute('href')")
            assert account_path, 'Known test patient account must be manageable'
            paths['admin'].append(account_path)
            checks += 1
        for width, height in [(375, 812), (768, 1024), (1440, 900), (812, 375)]:
            command('Emulation.setDeviceMetricsOverride', {'width': width, 'height': height, 'deviceScaleFactor': 1, 'mobile': width == 375})
            command('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
            for path in paths[role]:
                navigate(path)
                assert_product_language((role, width, path))
                checks += 1
                assert evaluate("!document.querySelector('.site-header .navigation a[href=\"/\"],.site-header .navigation a[href=\"/fasilitas\"],.site-header .navigation a[href=\"/layanan\"],.site-header .navigation a[href=\"/peta\"]') && !!document.querySelector('.site-header form[action=\"/api/aksi/keluar\"]')"), 'Authenticated header has no duplicate public menu and keeps logout'
                checks += 1
                assert evaluate("!document.querySelector('.queue-notice,.desk-footnote') && !document.body.innerText.includes('Tanggal dan nomor di sini tidak menjamin') && !document.body.innerText.includes('Ringkasan dihitung untuk seluruh antrean')"), 'Removed long queue notice and footnote stay off every tested page'
                checks += 1
                # Active location is computed per navigation, including nested pages.
                wait_for("(()=>{const nav=document.querySelector('.workspace-sidebar nav')||document.querySelector('.patient-section-nav');if(!nav)return true;const matches=[...nav.querySelectorAll('a')].filter(a=>location.pathname===new URL(a.href).pathname||new URL(a.href).pathname!=='/'&&location.pathname.startsWith(new URL(a.href).pathname+'/'));return matches.every(a=>a.getAttribute('aria-current')==='page')})()")
                assert evaluate("[...document.querySelectorAll('.workspace-sidebar nav,.patient-section-nav,.site-header .navigation,.footer-project-links')].every(nav=>{const links=[...nav.querySelectorAll('a')];return links.every(a=>{const p=new URL(a.href).pathname,match=location.pathname===p||(p!=='/'&&location.pathname.startsWith(p+'/'));return (a.getAttribute('aria-current')==='page')===match})&&links.filter(a=>a.getAttribute('aria-current')==='page').length<=1})"), (role, path, 'Only matching navigation links are active')
                if role == 'pasien':
                    assert evaluate("document.querySelectorAll('.patient-section-nav a').length===5 && !document.querySelector('.workspace-sidebar') && !document.querySelector('.site-header a[href=\"/peta\"],.site-footer a[href=\"/peta\"]')"), 'Patient has five horizontal links, no sidebar or map navigation in header/footer'
                    checks += 1
                    if path == '/dashboard/pasien':
                        assert evaluate("!document.querySelector('.filter-bar') && !document.querySelector('.facility-grid') && !!document.querySelector('.patient-home-panels .patient-active-ticket') && !!document.querySelector('.patient-home-help a[href=\"/cara-kerja\"]')"), 'Patient home keeps reference ticket/help cards without duplicating the directory'
                        if evaluate("!!document.querySelector('.patient-ticket-number')"):
                            assert evaluate("document.querySelectorAll('.patient-ticket-details dt').length===3 && document.querySelectorAll('.patient-ticket-progress li').length===4 && document.querySelectorAll('.patient-ticket-progress [aria-current=step]').length===1 && !!document.querySelector('.patient-ticket-badge') && !!document.querySelector('time[datetime]')"), 'Active card displays actual ticket details and one current progress stage'
                        else:
                            assert evaluate("!!document.querySelector('.patient-ticket-empty') && !document.querySelector('.patient-ticket-progress,.patient-ticket-badge')"), 'Empty state never invents a queue number or progress'
                        assert evaluate("[...document.querySelectorAll('.patient-home-panels a')].every(a=>a.getBoundingClientRect().height>=44)"), 'Patient card links remain touch-usable'
                        if width in [375, 1440]:
                            image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                            (profile / f'patient-home-cards-{width}.png').write_bytes(base64.b64decode(image))
                        checks += 2
                        checks += 1
                    if path in ['/dashboard/pasien', '/antrean']:
                        assert evaluate("!!document.querySelector('.workspace-content a.button.primary[href=\"/antrean/baru\"]')"), 'Patient can start a new booking from home and history'
                        checks += 1
                    if path == '/antrean/baru':
                        assert evaluate("!!document.querySelector('select[name=facility_id]') && !document.querySelector('select[name=service_id]')"), 'Booking starts with an explicit facility choice'
                        checks += 1
                    if path.startswith('/antrean/baru?'):
                        assert evaluate("!!document.querySelector('select[name=service_id]') && !!document.querySelector('input[type=date][name=queue_date]') && !document.querySelector('form[action=\"/api/aksi/booking\"]')"), 'Service/date selection does not create a ticket'
                        evaluate("document.querySelector('select[name=service_id]').selectedIndex=1;const date=document.querySelector('input[name=queue_date]');const next=new Date(date.min+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);date.value=next.toISOString().slice(0,10);window.__bookingSelection={service:document.querySelector('select[name=service_id]').value,date:date.value}")
                        selection = evaluate("window.__bookingSelection")
                        evaluate("document.querySelector('form[action=\"/antrean/konfirmasi\"]').requestSubmit()")
                        wait_for("location.pathname==='/antrean/konfirmasi' && document.readyState==='complete' && !!document.querySelector('form[action=\"/api/aksi/booking\"]')")
                        assert evaluate("({service:document.querySelector('input[name=service_id]').value,date:document.querySelector('input[name=queue_date]').value})") == selection, 'Selected service and future date reach confirmation unchanged'
                        checks += 2
                        navigate(path)
                        if width in [375, 1440]:
                            image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                            (profile / f'patient-new-queue-{width}.png').write_bytes(base64.b64decode(image))
                if role == 'admin' and path == '/kelola/facilities?baru=1':
                    assert evaluate("document.querySelectorAll('select[name=district] option').length>=18"), 'Admin catalogue editor keeps the full district list for retained records'
                    checks += 1
                if role == 'admin' and path.startswith('/kelola/services'):
                    headers = evaluate("[...document.querySelectorAll('thead th')].map(e=>e.textContent.trim())")
                    assert 'Fasilitas' in headers and 'Tampil publik' in headers and evaluate("!!document.querySelector('select[name=status]')"), 'Service list explains facility and public visibility'
                    assert evaluate("[...document.querySelectorAll('select[name=status] option')].map(o=>o.value)") == ['semua', 'publik', 'arsip'], 'Service visibility filter options'
                    checks += 2
                    if 'status=publik' in path:
                        assert evaluate("[...document.querySelectorAll('tbody tr')].every(r=>r.children[3].textContent.trim()==='Ya')"), 'Public filter only lists publicly visible services'
                        checks += 1
                    if 'status=arsip' in path:
                        assert evaluate("[...document.querySelectorAll('tbody tr')].every(r=>r.children[2].textContent.includes('(arsip)'))"), 'Archive filter only lists services of archived facilities'
                        checks += 1
                    if width in [375, 1440] and path == '/kelola/services':
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'admin-services-{width}.png').write_bytes(base64.b64decode(image))
                if role == 'admin' and path == '/kelola/antrean' or role == 'pasien' and path == '/antrean':
                    if width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'{role}-navigation-{width}.png').write_bytes(base64.b64decode(image))
                if width == 1440 and path == f'/dashboard/{role}':
                    nav_selector = '.patient-section-nav' if role == 'pasien' else '.workspace-sidebar nav'
                    # Exercise client-side navigation without a document reload or mutation.
                    evaluate("window.__navigationDocument='same-document';document.querySelector(" + json.dumps(nav_selector + ' a[href="/profil"]') + ").click()")
                    wait_for("location.pathname==='/profil' && !!document.querySelector(" + json.dumps(nav_selector + ' a[href="/profil"][aria-current="page"]') + ")")
                    assert evaluate("window.__navigationDocument==='same-document'"), 'Active state updates on client navigation'
                    evaluate("document.querySelector(" + json.dumps(nav_selector + f' a[href="/dashboard/{role}"]') + ").click()")
                    wait_for("location.pathname===" + json.dumps(f'/dashboard/{role}') + " && !!document.querySelector(" + json.dumps(nav_selector + f' a[href="/dashboard/{role}"][aria-current="page"]') + ")")
                    assert evaluate("!document.querySelector(" + json.dumps(nav_selector + ' a[href="/profil"][aria-current]') + ")"), 'Previous page highlight is removed'
                    checks += 2
                checks += 1
                if role == 'petugas' and path == '/dashboard/petugas':
                    assert evaluate("document.querySelector('h1').textContent.startsWith('Selamat bertugas,') && !!document.querySelector('.workspace-content a.button[href=\"/operasional\"]') && !document.querySelector('.staff-desk,.desk-filters,.desk-refresh,.workspace-content table,.workspace-content form[action^=\"/api/aksi/\"]')"), 'Staff home is an assignment overview, not a duplicate operational desk'
                    checks += 1
                    if width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'staff-home-{width}.png').write_bytes(base64.b64decode(image))
                if role == 'petugas' and path == '/operasional':
                    wait_for("document.querySelector('.desk-refresh')?.dataset.enhanced==='true'")
                    assert evaluate("document.querySelectorAll('.desk-metric').length===3 && !!document.querySelector('.desk-context h2') && !!document.querySelector('.desk-filters select[name=status]') && !!document.querySelector('.desk-table caption') && !!document.querySelector('.desk-refresh input[type=checkbox]')"), 'Staff desk summaries, assigned service, filters and refresh controls'
                    assert evaluate("!document.querySelector('.desk-refresh input[type=checkbox]').checked"), 'Automatic refresh is opt-in'
                    assert evaluate("[...document.querySelectorAll('.desk-table form[action=\"/api/aksi/panggil\"]')].length<=1"), 'Only first waiting patient can be called from table'
                    assert evaluate("!document.querySelector('.desk-table time') || [...document.querySelectorAll('.desk-table time')].every(e=>!isNaN(Date.parse(e.dateTime)))"), 'Registration times use actual ticket timestamps'
                    checks += 4
                    if width in [375, 1440] and path == '/operasional':
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'staff-desk-{width}.png').write_bytes(base64.b64decode(image))
                    if width == 1440 and path == '/operasional':
                        # Observe refresh GETs only. Never invoke queue mutation forms on staging.
                        evaluate("window.__deskFetch=window.fetch;window.__deskGets=0;window.__deskPosts=0;window.fetch=function(...args){const h=new Headers(args[1]?.headers),method=(args[1]?.method||'GET').toUpperCase();if(method==='POST')window.__deskPosts++;if(method==='GET'&&h.get('rsc')==='1'&&!h.get('next-router-prefetch'))window.__deskGets++;return window.__deskFetch.apply(this,args)};(()=>{const date=document.querySelector('.desk-filters input[name=queue_date]');date.value='2026-01-01';document.querySelector('.desk-refresh button').click()})()")
                        wait_for("document.querySelector('.desk-refresh p').textContent.includes('Pembaruan dijeda')")
                        assert evaluate("window.__deskGets===0"), 'Refresh cannot discard unapplied filters'
                        evaluate("(()=>{const date=document.querySelector('.desk-filters input[name=queue_date]');date.value=date.defaultValue;document.querySelector('.desk-refresh button').click()})()")
                        wait_for("window.__deskGets>0 && !document.querySelector('.desk-refresh button').disabled")
                        assert evaluate("document.querySelectorAll('.desk-metric').length===3"), 'Manual refresh retains staff desk'
                        evaluate("window.__deskInterval=window.setInterval;window.setInterval=function(fn,ms,...args){if(ms===30000)window.__deskTick=fn;return window.__deskInterval(fn,ms,...args)};document.querySelector('.desk-refresh input[type=checkbox]').click()")
                        wait_for("typeof window.__deskTick==='function' && document.querySelector('.desk-refresh input[type=checkbox]').checked")
                        evaluate("window.__deskGets=0;document.querySelector('.desk-filters input[name=queue_date]').focus();window.__deskTick()")
                        wait_for("document.querySelector('.desk-refresh p').textContent.includes('Pembaruan dijeda')")
                        assert evaluate("window.__deskGets===0"), 'Periodic refresh pauses while a form has focus'
                        evaluate("document.querySelector('.desk-filters input[name=queue_date]').blur();window.__deskTick()")
                        wait_for("window.__deskGets>0 && !document.querySelector('.desk-refresh button').disabled")
                        assert evaluate("window.__deskPosts===0"), 'Refresh never calls a mutation endpoint'
                        evaluate("document.querySelector('.desk-refresh input[type=checkbox]').click()")
                        wait_for("!document.querySelector('.desk-refresh input[type=checkbox]').checked")
                        evaluate("window.fetch=window.__deskFetch;window.setInterval=window.__deskInterval;delete window.__deskFetch;delete window.__deskGets;delete window.__deskPosts;delete window.__deskInterval;delete window.__deskTick")
                        checks += 6
                if role == 'petugas' and path.startswith('/riwayat'):
                    assert evaluate("!!document.querySelector('.workspace-sidebar a[href=\"/riwayat\"][aria-current=page]') && ![...document.querySelectorAll('.workspace-sidebar a')].some(a=>a.textContent.includes('Direktori publik'))"), 'Staff history replaces the public directory menu'
                    assert evaluate("[...document.querySelectorAll('select[name=status] option')].map(o=>o.value).join(',')===',selesai,dibatalkan' && !!document.querySelector('select[name=facility_id]') && !!document.querySelector('input[name=queue_date]')"), 'History filters use assigned facilities, optional date and final statuses'
                    assert evaluate("!document.querySelector('.workspace-content form[action^=\"/api/aksi/\"]') && [...document.querySelectorAll('tbody tr')].every(row=>['Selesai','Dibatalkan'].includes(row.cells[4].textContent.trim()))"), 'History has only final statuses and no mutation controls'
                    assert evaluate("getComputedStyle(document.querySelector('.history-table table')).minWidth==='720px' && document.querySelector('.history-table').tabIndex===0"), 'History scrolls within a focusable region instead of squeezing table columns'
                    if 'status=selesai' in path:
                        assert evaluate("[...document.querySelectorAll('tbody tr')].every(row=>row.cells[4].textContent.trim()==='Selesai')"), 'Completed filter does not include cancellations'
                        checks += 1
                    checks += 4
                    if width in [375, 1440] and path == '/riwayat':
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'staff-history-{width}.png').write_bytes(base64.b64decode(image))
                if role == 'petugas' and user.get('facilityId') and path in ['/dashboard/petugas', '/operasional', '/riwayat']:
                    content = evaluate("document.querySelector('.workspace-content').innerText")
                    assert not any(name in content for name in data.get('activeFacilityNames', []) if name != user['facilityName']), 'Staff workspace never includes another active facility'
                    if path == '/dashboard/petugas':
                        assert user['facilityName'] in content, 'Home shows the account-specific facility'
                        assert evaluate("document.querySelector('h1').textContent") == 'Selamat bertugas, Petugas ' + user['facilityName'] + '.', 'Staff greeting consistently uses the assigned facility, not a legacy account name'
                        checks += 1
                    if path == '/operasional':
                        assert evaluate("document.querySelector('.desk-context h2').textContent.trim()") == user['facilityName'], 'Operational desk uses this staff account facility'
                        assert evaluate("[...document.querySelectorAll('select[name=service_id] option')].every(option=>option.textContent.startsWith(" + json.dumps(user['facilityName'] + ' — ') + ") && !option.textContent.includes('Contoh'))"), 'Operational choices contain only this active facility, never the archived Contoh facilities'
                        checks += 1
                    checks += 1
                    if width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        suffix = 'home' if path == '/dashboard/petugas' else 'queue' if path == '/operasional' else 'history'
                        (profile / f'staff-{user["facilityId"]}-{suffix}-{width}.png').write_bytes(base64.b64decode(image))
                if path == '/kelola/antrean':
                    assert role == 'admin'
                    assert evaluate("!!document.querySelector('table caption') && !!document.querySelector('input[name=queue_date]') && !!document.querySelector('select[name=facility_id]')"), 'Admin queue list keeps date and facility filters'
                    options = evaluate("[...document.querySelectorAll('select[name=facility_id] option')].map(o=>o.textContent.trim())")
                    assert not any(word in option for option in options for word in ['Contoh', 'Inactive', 'Nonaktif']), ('Queue filter lists only active facilities', options)
                    checks += 2
                    if width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'admin-queues-{width}.png').write_bytes(base64.b64decode(image))
                if path.startswith('/antrean/konfirmasi?'):
                    assert role == 'pasien'
                    assert evaluate("!!document.querySelector('form[action=\"/api/aksi/booking\"]') && !document.querySelector('input[name=name]') && !!document.querySelector('dl dd')?.textContent.trim() && document.querySelector('.workspace-content').textContent.includes('bukan kuota fasilitas')"), 'Booking keeps account identity and accurate application quota wording'
                    checks += 1
                    assert evaluate("document.querySelector('.confirm-row').textContent.trim()==='Saya memastikan fasilitas, layanan, dan tanggal yang dipilih sudah benar, serta menyetujui pendaftaran antrean.' && document.querySelector('.confirm-row input').required"), 'Booking consent is natural, explicit and mandatory'
                    checks += 1
                    if width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'booking-{width}.png').write_bytes(base64.b64decode(image))
                if path.startswith('/fasilitas/detail?id=') and path.split('=')[-1] in internal_facilities:
                    assert evaluate("[...document.querySelectorAll('.migration-service')].every(e=>e.textContent.includes('15 pendaftaran per layanan per hari') && e.textContent.includes('Bukan kuota resmi fasilitas'))"), 'Owner-approved 15-slot quota is internal, not a facility fact'
                    if role == 'pasien':
                        assert evaluate("document.querySelectorAll('.migration-service form').length === document.querySelectorAll('.migration-service').length"), 'Patient can continue to confirmation for every enabled service'
                    else:
                        assert evaluate("!document.querySelector('.migration-service form')"), 'Admin/staff cannot book as a patient'
                    checks += 2
                if path.startswith('/fasilitas/detail?id=') and path.split('=')[-1] in information_facilities:
                    assert evaluate("document.querySelectorAll('.migration-service').length>0 && !!document.querySelector('.migration-service a[target=_blank]') && !document.querySelector('.migration-service form') && [...document.querySelectorAll('.migration-service')].every(e=>e.textContent.includes('Antrean di Sehat Akses belum tersedia'))"), 'Information-only services have source links and no booking form'
                    checks += 1
                if path == '/layanan' and information_facilities:
                    assert evaluate("document.querySelectorAll('.card-grid article').length>0 && !!document.querySelector('.card-grid a[target=_blank]')"), 'Service catalogue is populated with cited information'
                    checks += 1
                    if role == 'admin' and width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'services-{width}.png').write_bytes(base64.b64decode(image))
                if path.startswith('/hubungan'):
                    assert evaluate("document.querySelector('select[name=algorithm]').value") == ('dfs' if 'algorithm=dfs' in path else 'bfs')
                    assert evaluate("[...document.querySelectorAll('select[name=algorithm] option')].map(e=>e.textContent)") == ['Hubungan langsung dulu', 'Telusuri per rangkaian']
                    checks += 2
                if path.startswith('/kelola/akun?id='):
                    assert evaluate("(()=>{const p=document.querySelector('.account-password-panel'),f=p?.querySelector('form');return p&&f&&f.querySelector('input[name=action]').value==='password'&&f.querySelector('input[name=password]').autocomplete==='new-password'&&f.querySelector('input[name=password_confirmation]')&&f.querySelector('input[name=current_password]').autocomplete==='current-password'&&p.innerText.includes('bukan password pasien')})()"), 'Separate password reset and admin confirmation'
                    assert evaluate("[...document.querySelectorAll('.account-password-panel input[type=password]')].every(e=>!e.value)"), 'Password inputs must be empty'
                    checks += 2
                    if width in [375, 1440]:
                        image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                        (profile / f'account-password-{width}.png').write_bytes(base64.b64decode(image))
                if width == 1440:
                    assert not evaluate("/\\b(DEMO|simulasi|akademik)\\b|bukan (diagnosis|rujukan|rekomendasi|bukti)/i.test(document.body.innerText)"), (role, path, 'stale label')
                    checks += 1
                if data.get('catalogOnly') and path.startswith('/kelola/facilities') and 'baru' not in path:
                    actual_ids = evaluate("[...document.querySelectorAll('tbody tr')].map(row=>row.cells[0].textContent)")
                    expected_ids = ['1', '2', '3'] if 'status=nonaktif' in path else ['1', '2', '3', '423', '424', '426'] if 'status=semua' in path else ['423', '424', '426']
                    assert actual_ids == expected_ids, 'Admin active/inactive filters must preserve archived records'
                    checks += 1
                state = evaluate("""({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,
                  h1:document.querySelectorAll('h1').length,main:document.querySelectorAll('main').length,
                  sidebar:!!document.querySelector('.workspace-sidebar'),
                  unlabeled:[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(x=>!x.labels?.length&&!x.getAttribute('aria-label')).length,
                  missingStyles:[...document.querySelectorAll('link[rel=stylesheet]')].filter(x=>!x.sheet).length,
                  motion:matchMedia('(prefers-reduced-motion: reduce)').matches})""")
                assert state['scroll'] <= state['viewport'], (role, width, path, 'overflow')
                assert state['h1'] == 1 and state['main'] == 1, (role, path, 'landmarks')
                assert state['unlabeled'] == 0 and state['missingStyles'] == 0, (role, path, 'labels/styles')
                assert state['motion'], 'reduced motion'
                if path.startswith(('/dashboard', '/kelola', '/operasional', '/profil', '/aktivitas', '/struktur-data', '/hubungan')):
                    assert state['sidebar'] == (role != 'pasien'), (role, path, 'sidebar scope')
                    if state['sidebar']:
                        assert evaluate("document.querySelector('.workspace-sidebar > p').textContent.trim()") == role.upper(), 'Sidebar shows role, not testing account name'
                assert not any(e.get('method') == 'Runtime.exceptionThrown' for e in events), (role, path, 'JS exception')
                assert not any(e.get('method') == 'Log.entryAdded' and e['params']['entry'].get('source') == 'security' for e in events), (role, path, 'CSP violation')
                if path != '/peta':
                    assert not any(e.get('method') == 'Network.requestWillBeSent' and e['params'].get('loaderId') == page_loader and 'tile.openstreetmap.org' in e['params']['request']['url'] for e in events), 'Tiles only on map page (exclude previous-document requests during navigation)'
                else:
                    wait_for("!!document.querySelector('.leaflet-container .leaflet-control-attribution')")
                    assert evaluate("![...document.querySelectorAll('button')].some(b=>b.textContent.includes('Muat peta OpenStreetMap'))"), 'Map loads without activation button'
                checks += 7
                if width == 375 and path.startswith('/dashboard'):
                    image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                    (profile / f'{role}-375.png').write_bytes(base64.b64decode(image))
                if role == 'admin' and width in [375, 1440] and path in ['/aktivitas', '/hubungan', '/struktur-data']:
                    image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                    (profile / f'{path[1:]}-{width}.png').write_bytes(base64.b64decode(image))
        navigate('/peta')
        expected_markers = evaluate("fetch('/peta/data').then(r=>r.json()).then(data=>data.markers)")
        assert len(expected_markers) == 3, 'Expected three sourced map fixtures/facilities'
        assert evaluate("document.querySelectorAll('.map-location-card').length") == len(expected_markers)
        assert evaluate("![...document.querySelectorAll('button')].some(b=>b.textContent.includes('Muat peta OpenStreetMap'))"), 'No map activation required'
        checks += 3
        wait_for("!!document.querySelector('.leaflet-container .leaflet-control-attribution')")
        wait_for("document.querySelectorAll('.facility-map-pin').length === " + str(len(expected_markers)))
        wait_for("[...document.querySelectorAll('.map-location-card button')].every(b=>!b.disabled)")
        assert sorted(evaluate("[...document.querySelectorAll('.facility-map-pin')].map(e=>e.getAttribute('title'))")) == sorted(marker['name'] for marker in expected_markers)
        assert sorted(evaluate("[...document.querySelectorAll('.facility-map-pin text')].map(e=>e.textContent)")) == ['K', 'P', 'RS']
        assert evaluate("[...document.querySelectorAll('.facility-map-pin')].every(pin=>{const p=pin.getBoundingClientRect(),m=document.querySelector('.leaflet-container').getBoundingClientRect();return p.left>=m.left&&p.right<=m.right&&p.top>=m.top&&p.bottom<=m.bottom})"), 'Map must frame every facility marker'
        evaluate("document.querySelector('.facility-map-pin').focus()")
        command('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': 'Enter', 'code': 'Enter', 'windowsVirtualKeyCode': 13, 'nativeVirtualKeyCode': 13, 'text': '\r'})
        command('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': 'Enter', 'code': 'Enter', 'windowsVirtualKeyCode': 13, 'nativeVirtualKeyCode': 13})
        wait_for("!!document.querySelector('.leaflet-popup-content a')")
        assert evaluate("new URL(document.querySelector('.leaflet-popup-content a').href).searchParams.get('id')") == expected_markers[0]['id']
        evaluate("document.querySelector('.map-location-card:last-child button').click()")
        wait_for("document.querySelector('.leaflet-popup-content a') && new URL(document.querySelector('.leaflet-popup-content a').href).searchParams.get('id') === " + json.dumps(expected_markers[-1]['id']))
        assert evaluate("new URL(document.querySelector('.leaflet-popup-content a').href).searchParams.get('id')") == expected_markers[-1]['id']
        evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Lihat semua lokasi').click()")
        if data.get('liveTiles'):
            wait_for("document.querySelectorAll('.leaflet-tile').length > 0 && [...document.querySelectorAll('.leaflet-tile')].every(img=>img.complete&&img.naturalWidth>0)")
            checks += 1
        assert not any(e.get('method') == 'Runtime.exceptionThrown' for e in events), 'Map JS exception'
        assert not any(e.get('method') == 'Log.entryAdded' and e['params']['entry'].get('source') == 'security' for e in events), 'Map CSP violation'
        for width, height in [(375, 812), (1440, 900)]:
            command('Emulation.setDeviceMetricsOverride', {'width': width, 'height': height, 'deviceScaleFactor': 1, 'mobile': width == 375})
            assert evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"), ('map', width, 'overflow')
            evaluate("document.querySelector('.map-location-card:last-child button').click()")
            wait_for("!!document.querySelector('.leaflet-popup-content a')")
            wait_for("(()=>{const p=document.querySelector('.leaflet-popup')?.getBoundingClientRect(),m=document.querySelector('.leaflet-container').getBoundingClientRect();return p&&p.left>=m.left&&p.right<=m.right})()")
            evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Lihat semua lokasi').click()")
            if data.get('liveTiles'):
                wait_for("document.querySelectorAll('.leaflet-tile').length > 0 && [...document.querySelectorAll('.leaflet-tile')].every(img=>img.complete&&img.naturalWidth>0)")
            if role == 'admin':
                image = command('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True})['data']
                (profile / f'map-{width}.png').write_bytes(base64.b64decode(image))
            checks += 2
        navigate('/fasilitas')
        assert evaluate("!document.querySelector('.leaflet-container')"), 'Map is removed when leaving its page'
        checks += 9
        checks += 1
    print(json.dumps({'authenticated_browser_checks': checks, 'viewports': [375, 768, 1440, '812-landscape'], 'screenshots': str(profile), 'roles': len(set(user['role'] for user in data['users'])), 'accounts': len(data['users']), 'live_map_tiles': bool(data.get('liveTiles'))}))
finally:
    if connection:
        connection.close()
    process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()
