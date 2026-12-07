"""Integration authentication over real Apache/PHP/MySQL.

Requires APP_ENV=testing, DB_DATABASE=*_auth_test for CLI fixtures and a server
pointing to the same isolated database. Arguments: base-url, optional php binary.
Temporary account credentials stay in process memory; fixtures cleaned in finally.
"""

import http.cookiejar
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import build_opener, HTTPCookieProcessor, HTTPRedirectHandler, Request


BASE = sys.argv[1].rstrip("/")
PHP = sys.argv[2] if len(sys.argv) > 2 else "php"
ROOT = Path(__file__).resolve().parent.parent
passed, failed = 0, 0


def fixture(action, **params):
    process = subprocess.run([PHP, str(ROOT / "tests" / "auth_fixture.php")], input=json.dumps({"action": action, **params}), text=True, capture_output=True, cwd=ROOT)
    if process.returncode:
        raise RuntimeError(process.stderr or process.stdout)
    return json.loads(process.stdout)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


class TokenParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.token = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "input" and attrs.get("name") == "_token":
            self.token = attrs["value"]


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.opener = build_opener(HTTPCookieProcessor(self.jar), NoRedirect())

    def request(self, path, data=None, method=None):
        data = urlencode(data).encode() if data is not None else None
        try:
            response = self.opener.open(Request(BASE + path, data=data, method=method), timeout=15)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read().decode("utf-8")

    def token(self, path):
        code, _, html = self.request(path)
        assert code == 200, (path, code)
        parser = TokenParser()
        parser.feed(html)
        assert parser.token, path
        return parser.token

    def sid(self):
        return next(cookie.value for cookie in self.jar if cookie.name == "sehat_akses_session")

    def login(self, email, password):
        token = self.token("/masuk")
        self.prelogin_token = token
        before = self.sid()
        code, headers, html = self.request("/masuk", {"_token": token, "email": email, "password": password})
        assert code == 303, ("login", code)
        assert before != self.sid(), "Session fixation: id not regenerated"
        return headers, before

    def adopt_sid(self, sid):
        origin = urlsplit(BASE)
        self.jar.set_cookie(http.cookiejar.Cookie(0, "sehat_akses_session", sid, None, False, origin.hostname, False, False, origin.path + "/", True, False, None, True, None, None, {}))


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


data = fixture("setup")
users, password = data["users"], data["password"]
fixture("clear-limits")
try:
    for path in ["/dashboard", "/dashboard/pasien", "/dashboard/petugas", "/dashboard/admin"]:
        check("Guest redirected " + path, lambda path=path: expect(Client().request(path)[0] == 302))

    client = Client()
    check("Registration missing CSRF rejected", lambda: expect(client.request("/daftar", {"email": data["registered_email"]})[0] == 403))
    check("Login missing CSRF rejected", lambda: expect(client.request("/masuk", {"email": users["admin"]["email"], "password": password})[0] == 403))
    check("GET logout cannot mutate session", lambda: expect(client.request("/keluar")[0] == 405))

    registration = {"_token": client.token("/daftar"), "name": "Pasien Terdaftar", "email": data["registered_email"], "password": password, "password_confirmation": password, "acknowledge": "1", "role": "admin"}

    def register():
        code, headers, _ = client.request("/daftar", registration)
        expect(code == 303 and headers["Location"].endswith("/masuk"))
        state = fixture("inspect", email=data["registered_email"], password=password)
        expect(state["role"] == "pasien" and state["hash_valid"], "Role/hash invalid")

    check("Public registration creates patient only with password hash", register)
    check("Duplicate email rejected", lambda: expect(client.request("/daftar", registration)[0] == 422))
    check("Registered patient can log in", lambda: expect(client.login(data["registered_email"], password)[0]["Location"].endswith("/dashboard/pasien")))

    bad = Client()
    payload = {**registration, "_token": bad.token("/daftar"), "name": '<script>alert("x")</script>', "password": "short", "password_confirmation": "different", "acknowledge": ""}

    def invalid_registration():
        code, _, html = bad.request("/daftar", payload)
        expect(code == 422 and 'id="form-errors"' in html and 'aria-invalid="true"' in html)
        expect('<script>alert("x")</script>' not in html and 'value="short"' not in html)

    check("Invalid form has safe summary, inline errors, no password echo", invalid_registration)
    check("Reserved seed email rejected", lambda: expect(bad.request("/daftar", {**registration, "_token": bad.token("/daftar"), "email": "admin@sehat-akses.example.invalid"})[0] == 422))
    check("Array inputs handled without warning", lambda: expect(bad.request("/masuk", {"_token": bad.token("/masuk"), "email[]": "bad", "password[]": "bad"})[0] == 401))
    check("SQL injection email does not bypass login", lambda: expect(bad.request("/masuk", {"_token": bad.token("/masuk"), "email": "' OR 1=1 --", "password": password})[0] == 401))

    def wrong_credentials():
        for email in [users['patient']['email'], 'missing-' + data['tag'] + '@example.test']:
            code, _, html = bad.request('/masuk', {'_token': bad.token('/masuk'), 'email': email, 'password': 'password yang salah'})
            expect(code == 401 and 'Email atau password tidak sesuai.' in html)
            expect('SQLSTATE' not in html and 'password yang salah' not in html)
    check('Wrong password and unknown account get the same generic error', wrong_credentials)

    clients = {}
    for key in ["patient", "staff", "admin", "unassigned"]:
        actor = Client()
        clients[key] = actor
        def role_login(actor=actor, key=key):
            headers, old_sid = actor.login(users[key]["email"], password)
            role = users[key]["role"]
            expect(headers["Location"].endswith("/dashboard/" + role))
            code, headers, html = actor.request("/dashboard/" + role)
            expect(code == 200 and (('patient-account' in html and 'class="dashboard-sidebar"' not in html) if key == 'patient' else users[key]["email"] in html))
            expect("no-store" in headers["Cache-Control"])
            replay = Client()
            replay.adopt_sid(old_sid)
            expect(replay.request("/dashboard")[0] == 302, "Old pre-login session remained authenticated")
        check("Role login/session rotation/cache protection " + key, role_login)

    for key, forbidden in [("patient", "admin"), ("patient", "petugas"), ("staff", "admin"), ("staff", "pasien"), ("admin", "pasien")]:
        check("Cross-role denied " + key + " -> " + forbidden, lambda key=key, forbidden=forbidden: expect(clients[key].request("/dashboard/" + forbidden)[0] == 403))

    def patient_scope():
        code, _, html = clients["patient"].request("/dashboard/pasien?user_id=" + str(users["other"]["id"]))
        expect(code == 200 and "#701" in html and "#702" not in html and "#703" not in html)
    check("Patient cannot request another patient's data", patient_scope)

    def staff_scope():
        code, _, html = clients["staff"].request("/dashboard/petugas?facility_id=2")
        expect(code == 200 and "#701" in html and "#702" not in html and "#703" not in html)
        expect("DEMO — Klinik Contoh" not in html and "DEMO — Rumah Sakit Contoh" not in html)
    check("Staff cannot override facility assignment via query", staff_scope)
    check("Unassigned staff sees no facility queues", lambda: expect(all(number not in clients["unassigned"].request("/dashboard/petugas")[2] for number in ["#701", "#702", "#703"])))
    check("Admin sees global summary and queues", lambda: expect(all(number in clients["admin"].request("/dashboard/admin")[2] for number in ["#701", "#702", "#703"])))

    patient = clients["patient"]
    check('Pre-login CSRF token becomes invalid after session rotation', lambda: expect(patient.request('/keluar', {'_token': patient.prelogin_token})[0] == 403))
    check("Wrong logout CSRF preserves authenticated session", lambda: expect(patient.request("/keluar", {"_token": "wrong"})[0] == 403 and patient.request("/dashboard/pasien")[0] == 200))
    sid_before_logout = patient.sid()
    replay_authenticated = Client()
    replay_authenticated.adopt_sid(sid_before_logout)
    check('Replay test positive control uses the actual authenticated cookie', lambda: expect(replay_authenticated.request('/dashboard/pasien')[0] == 200))
    logout_token = patient.token("/dashboard/pasien")
    check("POST logout destroys session and blocks subsequent dashboard", lambda: expect(patient.request("/keluar", {"_token": logout_token})[0] == 303 and patient.request("/dashboard/pasien")[0] == 302))
    check('Logged-out session cannot be replayed', lambda: expect(replay_authenticated.request('/dashboard/pasien')[0] == 302))

    def disable():
        fixture("active", id=users["staff"]["id"], value=0)
        expect(clients["staff"].request("/dashboard/petugas")[0] == 302)
        denied = Client()
        expect(denied.request("/masuk", {"_token": denied.token("/masuk"), "email": users["staff"]["email"], "password": password})[0] == 401)
        fixture("active", id=users["staff"]["id"], value=1)
    check("Inactive account immediately loses session and cannot log in", disable)

    def role_revoked():
        fixture("role", id=users["admin"]["id"], value="pasien")
        expect(clients["admin"].request("/dashboard/admin")[0] == 403)
        expect(clients["admin"].request("/dashboard/pasien")[0] == 200)
    check("Role changes apply without relogin", role_revoked)

    for absolute in [False, True]:
        def expiry(absolute=absolute):
            actor = Client()
            actor.login(users["patient"]["email"], password)
            fixture("expire-session", sid=actor.sid(), absolute=absolute)
            expect(actor.request("/dashboard/pasien")[0] == 302)
        check("Session expiry " + ("absolute" if absolute else "idle"), expiry)

    def throttle():
        statuses = []
        email = "throttle-" + data["tag"] + "@example.test"
        for attempt in range(9):
            actor = Client()  # Cookie baru tidak boleh mereset rate limit.
            code, _, _ = actor.request("/masuk", {"_token": actor.token("/masuk"), "email": email, "password": password})
            statuses.append(code)
        expect(statuses[:8] == [401] * 8 and statuses[8] == 429, statuses)
    check("Login throttle persists across new cookies/sessions", throttle)
finally:
    fixture("cleanup", fixture=data)
    fixture("clear-limits")

print(f"{passed} passed, {failed} failed; temporary fixture accounts removed.")
sys.exit(1 if failed else 0)
