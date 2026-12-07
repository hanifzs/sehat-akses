import assert from "node:assert/strict";

// No DB fixtures, account creation, login or write. Local unavailable-mode only.
const base = new URL(process.argv[2] ?? "http://127.0.0.1:3000");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Smoke ini khusus localhost, bukan URL production.");
let passed = 0;
async function check(name: string, action: () => Promise<void>) {
  await action(); passed++; console.log(`PASS ${name}`);
}
async function request(path: string, options?: RequestInit) {
  return fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(20_000), ...options });
}

async function main() {
for (const path of ["/", "/fasilitas", "/layanan", "/peta", "/cara-kerja", "/tentang", "/masuk"]) {
  await check(`GET ${path} shell HTML tanpa database`, async () => {
    const response = await request(path); assert.equal(response.status, 200);
    const html = await response.text(); assert.match(html, /Sehat Akses|Sehat.*Akses/); assert.match(html, /lang="id"/);
    assert.equal((html.match(/<main[\s>]/g) ?? []).length, 1);
    for (const secret of ["DB_PASSWORD=", "DATABASE_URL=", "postgresql://", "mysql:host="]) assert.equal(html.includes(secret), false);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff"); assert.equal(response.headers.get("x-frame-options"), "DENY");
  });
}
await check("Public directory has honest unavailable state, no fallback", async () => {
  const html = await (await request("/fasilitas")).text(); assert.match(html, /Data sementara belum dapat diakses/); assert.equal(html.includes("Puskesmas Contoh"), false);
});
await check("Map JSON returns safe no-store 503 without DB", async () => {
  const response = await request("/peta/data"); assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store, private");
  const body = await response.json(); assert.deepEqual(Object.keys(body), ["error"]); assert.equal(JSON.stringify(body).includes("postgresql"), false);
});
await check("Map endpoint refuses POST", async () => assert.equal((await request("/peta/data", { method: "POST" })).status, 405));
for (const path of ["/hubungan", "/struktur-data"]) for (const method of ["GET", "HEAD"]) {
  await check(`${method} ${path} rejects guest role spoof`, async () => {
    const response = await request(`${path}?role=admin&user_id=1`, { method }); assert.ok([302, 303, 307, 308].includes(response.status));
    assert.equal(new URL(response.headers.get("location")!, base).pathname, "/masuk");
  });
}
for (const path of ["/.env", "/config/database.php", "/database/sehat_akses.sql", "/storage/logs/app.log", "/tests/diagnose.php", "/nonexistent"]) {
  await check(`Private source not published: ${path}`, async () => assert.equal((await request(path)).status, 404));
}
for (const path of ["/assets/images/logo.svg", "/assets/css/reference-theme.css", "/assets/css/patient.css", "/assets/vendor/bootstrap/bootstrap.min.css"]) {
  await check(`Original design asset ${path}`, async () => { const response = await request(path); assert.equal(response.status, 200); assert.ok((await response.text()).length > 100); });
}
await check("Repeated filters rejected without rendering an exception", async () => {
  const html = await (await request("/fasilitas?q=a&q=b")).text(); assert.match(html, /Filter tidak valid/);
});
console.log(`${passed} HTTP checks passed. No connected-Neon/auth/write/race parity claimed.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
