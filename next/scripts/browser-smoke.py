"""Local read-only responsive smoke. Requires existing Python websocket-client + Edge.
No package install, database fixture, user browser profile, or authenticated session.
python scripts/browser-smoke.py http://127.0.0.1:3095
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

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000").rstrip("/")
assert urlsplit(base).hostname in ("127.0.0.1", "localhost"), "Localhost only"
browser = next((p for p in [shutil.which("msedge"),
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe"] if p and Path(p).is_file()), None)
if not browser:
    raise SystemExit("A supported browser must already be installed.")
root = Path(os.environ["LOCALAPPDATA"]) / "Temp" / "opencode"
root.mkdir(exist_ok=True)
profile = Path(tempfile.mkdtemp(prefix="sehat-next-browser-", dir=root))
with socket.socket() as listener:
    listener.bind(("127.0.0.1", 0))
    port = listener.getsockname()[1]
process = subprocess.Popen([browser, "--headless=new", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-address=127.0.0.1", f"--remote-debugging-port={port}",
    f"--user-data-dir={profile}", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
connection = None
sequence = 0
events = []
page_loader = None
results = []


def command(method, params=None):
    global sequence
    sequence += 1
    connection.send(json.dumps({"id": sequence, "method": method, "params": params or {}}))
    while True:
        response = json.loads(connection.recv())
        if "method" in response:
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


def navigate(path):
    global page_loader
    events.clear()
    response = command("Page.navigate", {"url": base + path})
    loader = response.get("loaderId")
    page_loader = loader
    if not loader:
        raise RuntimeError(response)
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        if any(e.get("method") == "Page.lifecycleEvent" and e["params"].get("loaderId") == loader
               and e["params"].get("name") == "load" for e in events):
            return
        events.append(json.loads(connection.recv()))
    raise TimeoutError("Navigation " + path)


try:
    for attempt in range(60):
        try:
            with urlopen(f"http://127.0.0.1:{port}/json", timeout=1) as response:
                targets = json.load(response)
            break
        except OSError:
            time.sleep(0.1)
    else:
        raise RuntimeError("Browser startup failed")
    target = next(t for t in targets if t["type"] == "page")
    connection = websocket.create_connection(target["webSocketDebuggerUrl"], timeout=30, suppress_origin=True)
    for method in ["Page.enable", "Runtime.enable", "Log.enable", "Network.enable"]:
        command(method)
    command("Page.setLifecycleEventsEnabled", {"enabled": True})
    for width, height in [(375, 812), (768, 1024), (1440, 900)]:
        command("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width == 375})
        command("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-motion", "value": "reduce"}]})
        for path in ["/", "/fasilitas", "/layanan", "/peta", "/cara-kerja", "/tentang", "/masuk"]:
            navigate(path)
            state = evaluate("""({width:innerWidth,scroll:document.documentElement.scrollWidth,
              viewport:document.documentElement.clientWidth,
              nav:getComputedStyle(document.querySelector('.navigation')).display,
              missingStyles:[...document.querySelectorAll('link[rel=stylesheet]')].filter(x=>!x.sheet).map(x=>x.href),
              unlabeled:[...document.querySelectorAll('input,select')].filter(x=>!x.labels?.length&&!x.getAttribute('aria-label')).length,
              main:document.querySelectorAll('main').length,h1:document.querySelectorAll('h1').length,
              sidebar:!!document.querySelector('.dashboard-sidebar'),
              headerHeight:document.querySelector('.site-header').getBoundingClientRect().height,
              motion:matchMedia('(prefers-reduced-motion: reduce)').matches,
              scrollBehavior:getComputedStyle(document.documentElement).scrollBehavior})""")
            assert state["scroll"] <= state["viewport"], (path, state)
            assert state["nav"] != "none" and not state["missingStyles"], (path, state)
            assert state["headerHeight"] <= 240, (path, "Header must stay compact", state)
            assert state["unlabeled"] == 0 and state["main"] == 1 and state["h1"] == 1, (path, state)
            assert not state["sidebar"] and state["motion"] and state["scrollBehavior"] == "auto", (path, state)
            assert not any(e.get("method") == "Runtime.exceptionThrown" for e in events), (path, "JS exception")
            assert not any(e.get("method") == "Log.entryAdded" and e["params"]["entry"].get("source") == "security" for e in events), (path, "Security/CSP error")
            if path != "/peta":
                assert not any(e.get("method") == "Network.requestWillBeSent" and e["params"].get("loaderId") == page_loader and "tile.openstreetmap.org" in e["params"]["request"]["url"] for e in events), "OSM requested outside map page"
            if path == "/":
                image = command("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})["data"]
                (profile / f"home-{width}.png").write_bytes(base64.b64decode(image))
            results.append({"width": width, "path": path, "checks": 7})
    # Progressive enhancement: core navigation/search still usable without JS.
    command("Emulation.setScriptExecutionDisabled", {"value": True})
    navigate("/fasilitas")
    assert evaluate("document.querySelector('.navigation').getBoundingClientRect().height > 0"), "No-JS navigation"
    assert evaluate("document.querySelector('form').method === 'get'"), "No-JS search"
    print(json.dumps({"pages": len(results), "checks": sum(r["checks"] for r in results) + 2,
                      "mode": "unavailable/read-only", "screenshots": str(profile), "results": results}, indent=2))
finally:
    if connection:
        connection.close()
    process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()
