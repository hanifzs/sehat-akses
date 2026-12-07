"""SmartBin adaptation batch 1. Uses account fixture helpers, own disposable DB only.

CLI and server must both target sehat_akses_smartbin_batch1_auth_test.
Run sequentially with fixture suites, never against the preview containing user work.
"""
from html.parser import HTMLParser
import os
from urllib.parse import urlsplit
import account_http as harness


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []
    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.hrefs.append(dict(attrs).get('href', ''))


def links(body):
    parser = Links()
    parser.feed(body)
    return parser.hrefs


if __name__ == '__main__':
    if os.getenv('APP_ENV') != 'testing' or os.getenv('DB_DATABASE') != 'sehat_akses_smartbin_batch1_auth_test':
        raise SystemExit('Refusing: requires the dedicated batch-1 testing database.')
    fixture = harness.bridge('setup')
    harness.bridge('clear-limits')
    check = harness.verify
    base_path = urlsplit(harness.BASE).path
    def path(route): return base_path + route
    try:
        guest = harness.Client()
        for route in ['/', '/fasilitas', '/fasilitas/detail?id=1', '/layanan', '/peta', '/tentang', '/cara-kerja', '/masuk', '/daftar']:
            code, _, body = guest.request(route)
            check('Public page without evidence links ' + route, code == 200 and not any(urlsplit(x).path in [path('/struktur-data'), path('/hubungan')] for x in links(body)))
        home = guest.request('/')[2]
        nav = home.split('id="main-navigation"')[1].split('</nav>')[0]
        check('Cara kerja in main nav, about top menu still removed', path('/cara-kerja') in nav and 'Tentang proyek' not in nav)
        check('Removed homepage sections stay removed', 'Dari informasi menuju akses.' not in home and 'Bukan pengganti layanan kesehatan.' not in home and 'id="cara-kerja"' not in home)
        check('Hero quick links and three linked steps', 'hero-quick-links' in home and home.count('class="flow-card') == 3)
        code, headers, guide = guest.request('/cara-kerja')
        check('Guide six steps and four FAQs', all('id="langkah-'+str(i)+'"' in guide for i in range(1,7)) and guide.count('<details>') == 4)
        check('Guide statuses and actual manual refresh caveat', all(text in guide for text in ['Menunggu','Dipanggil','Selesai','Dibatalkan','Muat ulang halaman','tujuh hari']))
        check('Guide main nav selected', 'href="'+path('/cara-kerja')+'" aria-current="page"' in guide)
        check('Guide CSP/no-store maintained', "script-src 'self'" in headers['Content-Security-Policy'] and 'no-store' in headers['Cache-Control'])
        check('Guide HEAD works, POST rejected', guest.request('/cara-kerja', method='HEAD')[0] == 200 and guest.request('/cara-kerja', {})[0] == 405)
        for file, needle in [('bootstrap.min.css', 'v5.3.8'), ('bootstrap.bundle.min.js', 'v5.3.8')]:
            code, _, body = guest.request('/assets/vendor/bootstrap/'+file)
            check('Pinned local asset ' + file, code == 200 and needle in body)
        check('Layouts load local Bootstrap without runtime CDN', 'vendor/bootstrap/bootstrap.min.css' in home and 'vendor/bootstrap/bootstrap.bundle.min.js' in home and 'cdn.jsdelivr.net' not in home)
        for route in ['/struktur-data', '/hubungan', '/kelola/laporan']:
            for method in ['GET', 'HEAD']:
                code, headers, body = guest.request(route+'?category_id[]=2&role=admin', method=method)
                check('Guest guarded before validation '+method+' '+route, code == 302 and urlsplit(headers['Location']).path == path('/masuk') and 'LinkedList::searchAll()' not in body)
        clients = {}
        for role in ['patient', 'staff', 'admin']:
            client = harness.Client()
            check(role+' login', client.login(fixture['users'][role]['email'], fixture['password'])[0] == 303)
            clients[role] = client
            # Inspect the actual guarded role page, not the /dashboard redirect.
            body = client.request('/dashboard/'+fixture['users'][role]['role'])[2]
            expected = role == 'admin'
            check(role+' sidebar evidence scope', (path('/struktur-data') in links(body)) == expected and (path('/hubungan') in links(body)) == expected)
            for route in ['/struktur-data', '/hubungan', '/kelola/laporan']:
                code, headers, body = client.request(route)
                check(role+' direct access '+route, code == (200 if expected else 403))
                if expected:
                    check('Admin account layout and single active menu '+route, 'dashboard-sidebar' in body and 'noindex' in body and body.count('aria-current="page"') == 1 and 'no-store' in headers['Cache-Control'])
                else:
                    check(role+' cannot spoof admin '+route, client.request(route+'?role=admin&user_id='+str(fixture['users']['admin']['id']))[0] == 403)
            guide = client.request('/cara-kerja')[2]
            check(role+' guide has relevant CTA', (path('/antrean/saya') in links(guide)) == (role == 'patient') and path('/daftar') not in links(guide))
        admin = clients['admin']
        patient = clients['patient']
        for route in ['/dashboard/pasien', '/fasilitas/detail?id=1', '/antrean/ambil?service_id=1', '/antrean/saya', '/profil', '/fasilitas', '/layanan']:
            code, headers, patient_body = patient.request(route)
            check('Patient reference topbar without sidebar '+route, code==200 and 'class="dashboard-sidebar"' not in patient_body and 'dashboard-nav-toggle' not in patient_body and 'class="brand patient-brand"' in patient_body and 'no-store' in headers['Cache-Control'])
        patient_home = patient.request('/dashboard/pasien')[2]
        check('Patient home uses real facilities, ticket empty state, help', 'patient-facility-list' in patient_home and 'Belum ada antrean.' in patient_home and 'patient-help-card' in patient_home and 'class="metric-grid"' not in patient_home)
        check('Patient search empty state and safe escaping', 'Belum ada fasilitas yang sesuai.' in patient.request('/dashboard/pasien?q=NO-MATCH-PATIENT')[2] and '<script>alert(1)</script>' not in patient.request('/dashboard/pasien?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E')[2])
        check('Patient search rejects array input', patient.request('/dashboard/pasien?q[]=x')[0]==422)
        check('Guest cannot spoof patient layout on facility detail', 'class="brand patient-brand"' not in guest.request('/fasilitas/detail?id=1&role=pasien')[2])
        for role, client in clients.items():
            code, headers, map_body = client.request('/peta')
            account_layout = ('class="dashboard-sidebar"' not in map_body and 'class="brand patient-brand"' in map_body) if role == 'patient' else ('class="dashboard-sidebar"' in map_body and map_body.count('aria-current="page"')==1)
            check(role+' map keeps role-specific account layout', code==200 and account_layout and 'id="map-schematic"' in map_body)
            check(role+' map keeps tile-only CSP exception', 'img-src' in headers['Content-Security-Policy'] and 'https://tile.openstreetmap.org' in headers['Content-Security-Policy'] and "script-src 'self'" in headers['Content-Security-Policy'])
        report = admin.request('/kelola/laporan')[2]
        check('Report includes real aggregates and no invented duration/status', 'report-chart' in report and report.count('class="chart-bar"')==7 and 'Rata-rata tunggu' not in report and 'Tidak hadir' not in report)
        check('Reports support HEAD and reject POST', admin.request('/kelola/laporan',method='HEAD')[0]==200 and admin.request('/kelola/laporan',{})[0]==405)
        code, _, empty_map = guest.request('/peta?q=NO-MATCH-REFERENCE')
        check('Empty map has explicit empty state without fake nodes', code==200 and 'Tidak ada fasilitas DEMO sesuai filter.' in empty_map and 'class="schematic-node ' not in empty_map)
        check('Map filters reject arrays and unknown district', guest.request('/peta?district[]=Krian')[0]==422 and guest.request('/peta?district=Fabricated')[0]==422)
        check('Recursive search still backend/database', 'Node #2 ditemukan' in admin.request('/struktur-data?category_id=2')[2])
        check('Admin invalid proof query keeps account layout', admin.request('/struktur-data?category_id[]=2')[0] == 400 and 'dashboard-sidebar' in admin.request('/struktur-data?category_id[]=2')[2])
        check('Admin graph BFS and DFS remain available', all(admin.request('/hubungan?algorithm='+algorithm)[0] == 200 for algorithm in ['bfs','dfs']))
        check('Read-only proof routes reject POST for admin', all(admin.request(route, {})[0] == 405 for route in ['/struktur-data','/hubungan']))
        check('Guide internal links resolve', all(guest.request(href[len(base_path):])[0] in [200,302] for href in links(guest.request('/cara-kerja')[2]) if href.startswith(base_path+'/')))
        print(str(harness.passed)+' batch-1 HTTP checks passed.')
    finally:
        harness.bridge('cleanup', fixture=fixture)
        harness.bridge('clear-limits')
