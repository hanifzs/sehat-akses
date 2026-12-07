"""Stage 3 HTTP+PDO integration, isolated *_auth_test only. Never concurrent with
other fixture suites. Args: base-url, php executable. All created rows cleaned.
No facility coordinates, addresses, phones, or operating hours are fabricated.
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

BASE = sys.argv[1].rstrip('/')
PHP = sys.argv[2] if len(sys.argv) > 2 else 'php'
ROOT = Path(__file__).resolve().parent.parent
passed = 0


def bridge(script, action, **params):
    result = subprocess.run([PHP, str(ROOT / 'tests' / script)], input=json.dumps({'action': action, **params}), text=True, encoding='utf-8', capture_output=True, cwd=ROOT)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return json.loads(result.stdout)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class HiddenParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'input' and attrs.get('type') == 'hidden':
            self.values[attrs['name']] = attrs.get('value', '')


class Client:
    def __init__(self):
        self.opener = build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()), NoRedirect())

    def request(self, path, data=None, method=None):
        body = urlencode(data).encode() if data is not None else None
        try:
            response = self.opener.open(Request(BASE + path, data=body, method=method), timeout=30)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read().decode('utf-8')

    def hidden(self, path):
        code, _, html = self.request(path)
        assert code == 200, (path, code)
        parser = HiddenParser()
        parser.feed(html)
        return parser.values

    def login(self, user, password):
        token = self.hidden('/masuk')['_token']
        assert self.request('/masuk', {'_token': token, 'email': user['email'], 'password': password})[0] == 303


def verify(name, condition):
    global passed
    assert condition, name
    passed += 1
    print('PASS', name)


fixture = bridge('auth_fixture.php', 'setup')
tag = fixture['tag']
needle = 'CT-' + tag


def cat(action, **params):
    return bridge('catalog_fixture.php', action, tag=tag, **params)


def find(entity, name):
    return cat('find', entity=entity, name=name)['row']


try:
    bridge('auth_fixture.php', 'clear-limits')
    guest = Client()
    clients = {}
    for role in ['patient', 'staff', 'admin']:
        clients[role] = Client()
        clients[role].login(fixture['users'][role], fixture['password'])
    admin = clients['admin']
    for entity in ['fasilitas', 'kategori', 'layanan']:
        for suffix in ['', '/buat', '/ubah?id=1', '/hapus?id=1']:
            path = '/kelola/' + entity + suffix
            verify('Guest blocked ' + path, guest.request(path)[0] == 302)
            for role in ['patient', 'staff']:
                verify('Role blocked ' + role + ' ' + path, clients[role].request(path)[0] == 403)
        for role in ['patient', 'staff']:
            verify('POST role blocked ' + role + ' ' + entity, clients[role].request('/kelola/' + entity + '/buat', {'name': 'forged'})[0] == 403)
        verify('POST missing CSRF ' + entity, admin.request('/kelola/' + entity + '/buat', {'name': 'forged'})[0] == 403)
        verify('Bad ID rejected ' + entity, admin.request('/kelola/' + entity + '/ubah?id[]=1')[0] == 400)
        verify('Missing record 404 ' + entity, admin.request('/kelola/' + entity + '/ubah?id=9999999999')[0] == 404)

    facility_name = 'DEMO — ' + needle + ' Facility %_!'
    facility = {'name': needle + ' Facility %_!', 'description': 'DEMO <script>alert("catalog-xss")</script>', 'is_demo': '1', 'is_active': '1', 'type': 'klinik', 'district': 'Krian', 'address': 'Alamat tidak disediakan — fixture pengujian DEMO'}
    create_path = '/kelola/fasilitas/buat'
    payload = {**facility, **admin.hidden(create_path), 'id': '1', 'row_version': '999', 'role': 'admin'}
    verify('Facility create redirects after actual insert', admin.request(create_path, payload)[0] == 303)
    row = find('facilities', facility_name)
    verify('DEMO name normalized; extra fields ignored; coordinates absent', row is not None and row['id'] != 1 and row['row_version'] == 1 and row['latitude'] is None and row['phone'] is None)
    facility_id = row['id']
    edit_path = '/kelola/fasilitas/ubah?id=' + str(facility_id)
    public_path = '/fasilitas/detail?id=' + str(facility_id)
    code, _, html = guest.request(public_path)
    verify('Detail reads persisted facility and escapes stored HTML', code == 200 and '&lt;script&gt;' in html and '<script>alert("catalog-xss")</script>' not in html and 'Koordinat belum tersedia' in html)
    for query in ['%', '_', '!']:
        code, _, html = guest.request('/fasilitas?' + urlencode({'q': query}))
        verify('LIKE wildcard treated literally ' + query, code == 200 and needle in html and 'Puskesmas Contoh' not in html)
    verify('Combined filters return actual row', needle in guest.request('/fasilitas?' + urlencode({'q': needle, 'type': 'klinik', 'district': 'Krian'}))[2])
    verify('Wrong district excludes row', facility_name not in guest.request('/fasilitas?' + urlencode({'q': needle, 'district': 'Tarik'}))[2])
    verify('SQL injection does not widen facility result', needle not in guest.request('/fasilitas?' + urlencode({'q': "' OR 1=1 --"}))[2])
    verify('Duplicate facility rejected', admin.request(create_path, {**facility, **admin.hidden(create_path)})[0] == 422)
    for invalid, field in [({'is_demo': '0'}, 'source_url'), ({'source_url': 'javascript:alert(1)'}, 'source_url'), ({'latitude': '-7'}, 'latitude'), ({'latitude': '91', 'longitude': '112'}, 'latitude'), ({'phone[]': 'bad'}, 'phone'), ({'verified_at': '2099-01-01'}, 'verified_at')]:
        code, _, html = admin.request(edit_path, {**facility, **admin.hidden(edit_path), **invalid})
        verify('Validation retains form and inline error ' + str(invalid), code == 422 and 'id="form-errors"' in html and ('id="' + field + '-error"') in html)
    version = admin.hidden(edit_path)
    changed = {**facility, 'description': 'DEMO updated description'}
    verify('Facility update persists with row version', admin.request(edit_path, {**changed, **version})[0] == 303 and find('facilities', facility_name)['row_version'] == 2)
    verify('Stale facility update rejected, data preserved', admin.request(edit_path, {**facility, **version})[0] == 409 and find('facilities', facility_name)['description'] == changed['description'])
    verify('Stale delete rejected', admin.request('/kelola/fasilitas/hapus?id=' + str(facility_id), version)[0] == 409)
    verify('GET delete only confirms without mutation', admin.request('/kelola/fasilitas/hapus?id=' + str(facility_id))[0] == 200 and find('facilities', facility_name) is not None)
    verify('Delete CSRF rejected', admin.request('/kelola/fasilitas/hapus?id=' + str(facility_id), {'row_version': '2'})[0] == 403)
    verify('Update CSRF rejected without changing version', admin.request(edit_path, {**facility, 'row_version': '2'})[0] == 403 and find('facilities', facility_name)['row_version'] == 2)
    inactive = {**changed, 'is_active': '0'}
    verify('Deactivate facility hides public detail', admin.request(edit_path, {**inactive, **admin.hidden(edit_path)})[0] == 303 and guest.request(public_path)[0] == 404)
    verify('Inactive facility excluded from search', facility_name not in guest.request('/fasilitas?' + urlencode({'q': needle}))[2])
    verify('Reactivate facility', admin.request(edit_path, {**changed, **admin.hidden(edit_path)})[0] == 303)
    marker_data = json.loads(guest.request('/peta/data?facility_id=' + str(facility_id))[2])
    verify('Facility without coordinate evidence produces no marker', marker_data['markers'] == [] and marker_data['total'] == 0)

    category_ids = []
    for suffix in ['Root', 'Child', 'Other']:
        category = {'name': needle + ' ' + suffix, 'description': 'DEMO catalog test', 'is_demo': '1', 'parent_id': str(category_ids[0]) if suffix == 'Child' else ''}
        verify('Category create ' + suffix, admin.request('/kelola/kategori/buat', {**category, **admin.hidden('/kelola/kategori/buat')})[0] == 303)
        category_ids.append(find('categories', category['name'])['id'])
    root_id, child_id, other_id = category_ids
    root_path = '/kelola/kategori/ubah?id=' + str(root_id)
    root_data = {'name': needle + ' Root', 'description': 'DEMO catalog test', 'is_demo': '1'}
    for parent, label in [(root_id, 'self'), (child_id, 'descendant'), (9999999999, 'nonexistent')]:
        code, _, html = admin.request(root_path, {**root_data, 'parent_id': str(parent), **admin.hidden(root_path)})
        verify('Category parent rejects ' + label, code == 422 and 'id="parent_id-error"' in html)
    verify('Parent with children cannot be deleted', admin.request('/kelola/kategori/hapus?id=' + str(root_id), admin.hidden(root_path))[0] == 409)
    verify('Duplicate sibling category rejected', admin.request('/kelola/kategori/buat', {**root_data, **admin.hidden('/kelola/kategori/buat')})[0] == 422)
    verify('Public category outline contains root/child paths', needle + ' Root / ' + needle + ' Child' in guest.request('/layanan')[2])

    service_name = 'DEMO — ' + needle + ' Service'
    service = {'name': needle + ' Service', 'description': 'DEMO simulated service', 'is_demo': '1', 'is_active': '1', 'facility_id': str(facility_id), 'category_id': str(child_id), 'daily_capacity': '17'}
    service_create = '/kelola/layanan/buat'
    verify('Service create links actual facility/category', admin.request(service_create, {**service, **admin.hidden(service_create)})[0] == 303)
    service_row = find('services', service_name)
    service_path = '/kelola/layanan/ubah?id=' + str(service_row['id'])
    verify('Service persisted references and simulated capacity', service_row['facility_id'] == facility_id and service_row['category_id'] == child_id and service_row['daily_capacity'] == 17)
    verify('Service search by category + facility', service_name in guest.request('/layanan?' + urlencode({'facility_id': facility_id, 'category_id': child_id, 'q': needle}))[2])
    verify('Facility detail reads related service', service_name in guest.request(public_path)[2])
    for invalid, label in [({'facility_id': '9999999999'}, 'missing facility'), ({'category_id': '9999999999'}, 'missing category'), ({'daily_capacity': '0'}, 'zero capacity'), ({'is_demo': '0', 'source_url': 'https://example.test/source', 'verified_at': '2026-01-01'}, 'DEMO relationship')]:
        verify('Service rejects ' + label, admin.request(service_path, {**service, **admin.hidden(service_path), **invalid})[0] == 422)
    verify('Duplicate service rejected', admin.request(service_create, {**service, **admin.hidden(service_create)})[0] == 422)
    verify('Facility with service cannot be deleted', admin.request('/kelola/fasilitas/hapus?id=' + str(facility_id), admin.hidden(edit_path))[0] == 409)
    verify('Category with service cannot be deleted', admin.request('/kelola/kategori/hapus?id=' + str(child_id), admin.hidden('/kelola/kategori/ubah?id=' + str(child_id)))[0] == 409)
    verify('Inactive service hidden from list/detail', admin.request(service_path, {**service, 'is_active': '0', **admin.hidden(service_path)})[0] == 303 and service_name not in guest.request(public_path)[2])
    verify('Active service on inactive facility stays hidden', admin.request(service_path, {**service, **admin.hidden(service_path)})[0] == 303 and admin.request(edit_path, {**inactive, **admin.hidden(edit_path)})[0] == 303 and service_name not in guest.request('/layanan?' + urlencode({'q': needle}))[2])
    verify('Reactivation restores service visibility', admin.request(edit_path, {**changed, **admin.hidden(edit_path)})[0] == 303 and service_name in guest.request(public_path)[2])
    verify('Stale service version cannot overwrite reactivation', admin.request(service_path, {**service, **admin.hidden(service_path), 'row_version': '1', 'is_active': '0'})[0] == 409 and find('services', service_name)['is_active'] == 1)

    # Separate authenticated sessions: no PHP session-lock serialization between writers.
    second = Client()
    second.login(fixture['users']['admin'], fixture['password'])
    first_form, second_form = admin.hidden(edit_path), second.hidden(edit_path)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        a = pool.submit(admin.request, edit_path, {**changed, 'description': 'DEMO writer A', **first_form})
        b = pool.submit(second.request, edit_path, {**changed, 'description': 'DEMO writer B', **second_form})
        statuses = sorted([a.result()[0], b.result()[0]])
    verify('Concurrent facility edits: one commits, one conflict', statuses == [303, 409] and find('facilities', facility_name)['description'] in ['DEMO writer A', 'DEMO writer B'])

    # Concurrent opposite parent changes must never produce a category cycle.
    other_path = '/kelola/kategori/ubah?id=' + str(other_id)
    a_form, b_form = admin.hidden(root_path), second.hidden(other_path)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        a = pool.submit(admin.request, root_path, {**root_data, 'parent_id': str(other_id), **a_form})
        b = pool.submit(second.request, other_path, {'name': needle + ' Other', 'description': 'DEMO', 'is_demo': '1', 'parent_id': str(root_id), **b_form})
        statuses = sorted([a.result()[0], b.result()[0]])
    root_row, other_row = find('categories', needle + ' Root'), find('categories', needle + ' Other')
    verify('Concurrent category reparent never creates a cycle', statuses[0] == 303 and statuses[1] in [409, 422] and not (root_row['parent_id'] == other_id and other_row['parent_id'] == root_id))

    logs = cat('logs', actor=fixture['users']['admin']['id'])['logs']
    verify('Audit creation stores after snapshot, no undo claim', any(log['activity'] == 'catalog.create' and log['entity_id'] == facility_id and log['before_data'] is None and json.loads(log['after_data'])['name'] == facility_name and log['is_undoable'] == 0 for log in logs))
    verify('Audit update stores before/after snapshots', any(log['activity'] == 'catalog.update' and log['entity_id'] == facility_id and json.loads(log['before_data'])['description'] != json.loads(log['after_data'])['description'] for log in logs))
    verify('Audit excludes failed writes', len([log for log in logs if log['activity'] == 'catalog.create' and log['entity_type'] == 'facilities' and log['entity_id'] == facility_id]) == 1)

    verify('Service delete persists', admin.request('/kelola/layanan/hapus?id=' + str(service_row['id']), admin.hidden(service_path))[0] == 303 and find('services', service_name) is None)
    verify('Unreferenced child category delete persists', admin.request('/kelola/kategori/hapus?id=' + str(child_id), admin.hidden('/kelola/kategori/ubah?id=' + str(child_id)))[0] == 303 and find('categories', needle + ' Child') is None)
    ordered_categories = [(root_id, 'Root'), (other_id, 'Other')] if root_row['parent_id'] == other_id else [(other_id, 'Other'), (root_id, 'Root')]
    for cid, label in ordered_categories:
        verify('Unreferenced category delete persists ' + label, admin.request('/kelola/kategori/hapus?id=' + str(cid), admin.hidden('/kelola/kategori/ubah?id=' + str(cid)))[0] == 303 and find('categories', needle + ' ' + label) is None)
    verify('Unreferenced facility delete persists', admin.request('/kelola/fasilitas/hapus?id=' + str(facility_id), admin.hidden(edit_path))[0] == 303 and find('facilities', facility_name) is None and guest.request(public_path)[0] == 404)
    logs = cat('logs', actor=fixture['users']['admin']['id'])['logs']
    verify('Delete audit keeps before snapshot after row is gone', any(log['activity'] == 'catalog.delete' and log['entity_type'] == 'facilities' and log['entity_id'] == facility_id and log['before_data'] is not None and log['after_data'] is None for log in logs))
    for query in ['q[]=bad', 'type=invalid', 'district=Surabaya', 'page=0', 'facility_id=-1']:
        verify('Public invalid filter ' + query, guest.request('/fasilitas?' + query)[0] == 422)
    verify('Pagination page 2 handles empty results', guest.request('/fasilitas?page=2')[0] == 200 and 'Tidak ada fasilitas pada halaman ini' in guest.request('/fasilitas?page=2')[2])
    verify('Map filter error is JSON', guest.request('/peta/data?q[]=bad')[0] == 422 and 'error' in json.loads(guest.request('/peta/data?q[]=bad')[2]))
    verify('Seed map remains empty without invented locations', json.loads(guest.request('/peta/data')[2])['markers'] == [])
    verify('CSP restricts external tile access to map page', 'https://tile.openstreetmap.org' in guest.request('/peta')[1]['Content-Security-Policy'] and 'https://tile.openstreetmap.org' not in guest.request('/fasilitas')[1]['Content-Security-Policy'])
    verify('Map assets local and consent exists', 'vendor/leaflet/leaflet.js' in guest.request('/peta')[2] and 'id="load-map"' in guest.request('/peta')[2])
    print(str(passed) + ' catalog HTTP checks passed.')
finally:
    try:
        cat('cleanup')
    finally:
        bridge('auth_fixture.php', 'cleanup', fixture=fixture)
        bridge('auth_fixture.php', 'clear-limits')
