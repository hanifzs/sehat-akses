"""Smoke test fondasi HTTP (stdlib Python). Server uji harus sudah berjalan.

Contoh: python tests/smoke_http.py http://127.0.0.1:8086/sehat-akses
Tidak menulis data aplikasi; hanya membaca halaman, POST ditolak 405.
"""

import sys
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000"
passed = 0
failed = 0


def request(path, method="GET"):
    try:
        response = urlopen(Request(BASE + path, method=method), timeout=10)
    except HTTPError as error:
        response = error
    with response:
        return response.status, response.headers, response.read().decode("utf-8")


def check(name, callback):
    global passed, failed
    try:
        callback()
        passed += 1
        print("PASS", name)
    except Exception as error:
        failed += 1
        print("FAIL", name, str(error))


def expect(condition, message="Assertion failed"):
    if not condition:
        raise AssertionError(message)


def status(path, code, method="GET"):
    actual, _, _ = request(path, method)
    expect(actual == code, f"{path}: expected {code}, got {actual}")


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if (tag, name) in {("a", "href"), ("link", "href"), ("script", "src"), ("img", "src")}:
                if value and not value.startswith("#"):
                    self.paths.append(value)


def navigation():
    _, _, html = request("/")
    parser = Links()
    parser.feed(html)
    origin = urlsplit(BASE)
    base_path = origin.path
    for path in set(parser.paths):
        expect(path.startswith(base_path + "/"), f"Wrong base path: {path}")
        response = urlopen(origin.scheme + "://" + origin.netloc + path, timeout=10)
        with response:
            expect(response.status == 200, path)


def headers():
    _, values, html = request("/")
    expect(values.get("X-Content-Type-Options") == "nosniff")
    expect(values.get("X-Frame-Options") == "DENY")
    expect("default-src 'self'" in values.get("Content-Security-Policy", ""))
    cookie = values.get("Set-Cookie", "").lower()
    expect("httponly" in cookie and "samesite=lax" in cookie)
    expect("<html lang=\"id\">" in html)
    expect("Fatal error" not in html and "Warning:" not in html)


def directory():
    code, _, html = request("/fasilitas")
    expect(code == 200)
    expect("DEMO — Puskesmas Contoh" in html)
    expect("DEMO — Klinik Contoh" in html)
    expect("DEMO — Rumah Sakit Contoh" in html)
    expect("Database belum siap" not in html)


check("Beranda", lambda: status("/", 200))
check("Direktori menggunakan seed database", directory)
check("Tentang proyek", lambda: status("/tentang", 200))
check("HEAD didukung", lambda: status("/", 200, "HEAD"))
check("404 halaman tidak dikenal", lambda: status("/tidak-ada", 404))
check("Direktori privat /admin tidak dapat diakses", lambda: expect(request("/admin")[0] in (403, 404)))
check("POST halaman GET ditolak", lambda: status("/", 405, "POST"))
check("Seluruh link dan aset beranda dapat dibuka", navigation)
check("Header keamanan dan cookie session", headers)
for path in ["/.env", "/.gitignore", "/config/app.php", "/database/sehat_akses.sql", "/storage/sessions/", "/tests/run.php"]:
    check("File privat diblokir " + path, lambda path=path: expect(request(path)[0] in (403, 404)))

print(f"{passed} passed, {failed} failed ({BASE})")
sys.exit(1 if failed else 0)
