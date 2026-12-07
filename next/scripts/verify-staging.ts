import assert from "node:assert/strict";
import { parse } from "dotenv";
import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "../src/server/environment";
import { jakartaToday } from "../src/domain/queue";
import { catalogInput, publicServiceWhere } from "../src/services/catalog";
import { researchedFacilities } from "./data/verified-services-20261206";

async function runBrowser(base: string, authSecret: string, users: unknown, facilityId: bigint, serviceId: bigint | null, logPath: string, catalogOnly = false, liveTiles = false, verifiedServices = false, internalQueues = false) {
  const browser = spawn("python", ["scripts/auth-browser.py"], { stdio: ["pipe", "pipe", "pipe"] });
  browser.stdin.end(JSON.stringify({ base, staging: true, authSecret, users, facilityId: String(facilityId), serviceId: serviceId === null ? null : String(serviceId), catalogOnly, liveTiles, verifiedServices, internalQueues }));
  let output = "", error = ""; browser.stdout.on("data", b => { output += b; }); browser.stderr.on("data", b => { error += b; });
  const [code] = await once(browser, "exit");
  if (code !== 0) { await writeFile(logPath, error, { mode: 0o600 }); throw new Error("HTTPS browser test failed; inspect private diagnostic log."); }
  console.log(output.trim());
}

async function main() {
  const [envPath, accountsPath] = process.argv.slice(2);
  const env = parse(await readFile(envPath)), { accounts } = JSON.parse(await readFile(accountsPath, "utf8"));
  const base = env.APP_URL;
  if (base !== "https://sehat-akses-staging.vercel.app" || !accounts.every((user: { email: string }) => user.email.endsWith("@staging.example.invalid"))) throw new Error("Only the dedicated staging site and its own random test accounts are allowed.");
  const db = new PrismaClient({ adapter: new PrismaPg(postgresConnection(env.DATABASE_URL, true)), log: [] });
  let checks = 0;
  class Browser {
    jar = new Map<string, string>(); csrf = "";
    async request(path: string, options: RequestInit = {}) {
      const headers = new Headers(options.headers); headers.set("cookie", [...this.jar].map(([key, value]) => `${key}=${value}`).join("; "));
      const response = await fetch(base + path, { ...options, headers, redirect: "manual", signal: AbortSignal.timeout(60000) }).catch(() => { throw new Error(`HTTPS request failed for ${path.split("?")[0]}; no credentials logged.`); });
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(";"), at = pair.indexOf("="); this.jar.set(pair.slice(0, at), pair.slice(at + 1));
        if (pair.startsWith("sehat_akses_session=") || pair.startsWith("sehat_akses_csrf=")) { assert.match(cookie, /httponly/i); assert.match(cookie, /secure/i); assert.match(cookie, /samesite=lax/i); checks++; }
      }
      return response;
    }
    async page(path: string, status = 200) {
      const response = await this.request(path); assert.equal(response.status, status, `GET ${path}`);
      const html = await response.text(); const token = html.match(/name="_csrf"[^>]*value="([^"]+)"/); if (token) this.csrf = token[1];
      for (const account of accounts) assert.equal(html.includes(account.password), false, "No password in HTML");
      assert.equal(html.includes("$2b$"), false); checks++; return html;
    }
    async post(action: string, values: Record<string, string>, status = 200, origin = base) {
      const response = await this.request(`/api/aksi/${action}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json", origin }, body: new URLSearchParams({ _csrf: this.csrf, ...values }) });
      const result = await response.json(); assert.equal(response.status, status, `POST ${action}: ${result.error ?? "success"}`); checks++; return result;
    }
  }
  try {
    assert.equal(await db.facility.count(), 6); assert.equal(await db.facility.count({ where: { id: 425n } }), 0); checks += 2;
    if (process.argv.includes("--catalog-only")) {
      assert.deepEqual((await db.facility.findMany({ where: { isActive: true }, orderBy: { id: "asc" }, select: { id: true } })).map(row => String(row.id)), ["423", "424", "426"]); checks++;
      assert.equal(await db.facility.count({ where: { isDemo: true, isActive: true } }), 0); checks++;
      const guest = new Browser();
      if (process.argv.includes("--verified-services")) {
        for (const source of researchedFacilities) {
          const rows = await db.healthService.findMany({ where: { facilityId: source.id, isActive: true } });
          assert.equal(rows.length, source.services.length);
          for (const item of source.services) {
            const row = rows.find(row => row.name === item.name); assert.ok(row);
            assert.equal(row.sourceUrl, item.sourceUrl); assert.ok(row.verifiedAt && row.verifiedAt <= new Date()); assert.equal(row.isDemo, false); assert.equal(row.dailyCapacity, process.argv.includes("--internal-queues") ? 15 : null);
          }
          const html = await guest.page(`/layanan?type=${source.type}&q=${encodeURIComponent(source.services[0].name)}`);
          assert.ok(html.includes(source.services[0].name) && html.includes("Sumber layanan")); checks++;
        }
        const lastPage = await guest.page("/layanan?page=5"); assert.match(lastPage.replace(/<!--[\s\S]*?-->/g, ""), /Halaman 5/); assert.equal(lastPage.includes("Belum ada layanan yang sesuai"), false); checks++;
      }
      const markerResponse = await guest.request("/peta/data"); assert.equal(markerResponse.status, 200);
      const markerData = (await markerResponse.json()).markers;
      assert.deepEqual(markerData.map((marker: { id: string }) => marker.id), ["423", "424", "426"]);
      assert.deepEqual(markerData.map((marker: { type: string }) => marker.type), ["rumah_sakit", "puskesmas", "klinik"]);
      for (const marker of markerData) { assert.ok(marker.latitude > -8 && marker.latitude < -7 && marker.longitude > 112 && marker.longitude < 113); assert.ok(marker.sourceUrl.startsWith("https://")); assert.ok(new Date(marker.checkedAt).getTime() <= Date.now()); } checks += 4;
      for (const path of ["/", "/fasilitas", "/layanan", "/peta", "/tentang", "/cara-kerja", "/masuk", "/daftar", ...[423, 424, 426].map(id => `/fasilitas/detail?id=${id}`)]) await guest.page(path);
      for (const id of [1, 2, 3]) await guest.page(`/fasilitas/detail?id=${id}`, 404);
      for (const path of ["/.env", "/.env.local", "/private/staging-access.private.json", "/private/staging-login.private.txt", "/private/staging-runtime.private.env", "/private/staging-owner.private.env"]) await guest.page(path, 404);
      for (const path of ["/profil", "/kelola/akun", "/kelola/antrean", "/struktur-data", "/hubungan", "/operasional", "/antrean"]) { assert.equal((await guest.request(path)).status, 307); checks++; }
      for (const headers of [{ rsc: "1" }, { "next-router-prefetch": "1" }, { rsc: "1", "next-router-prefetch": "1" }]) {
        const response: Response = await fetch(base + "/masuk", { headers: headers as Record<string, string>, signal: AbortSignal.timeout(60000) });
        assert.equal(response.status, 200); assert.equal(response.headers.getSetCookie().some(cookie => cookie.startsWith("sehat_akses_csrf=")), false); await response.text(); checks++;
      }
      const browsers = [];
      for (const account of accounts) {
        const browser = new Browser(); await browser.page(`/masuk?peran=${account.role}`);
        if (account.role === "pasien") { await browser.post("masuk", { email: account.email, password: account.password }, 403, "https://evil.example.invalid"); await browser.post("masuk", { email: account.email, password: account.password, _csrf: "invalid" }, 403); }
        const result = await browser.post("masuk", { email: account.email, password: account.password, login_role: account.role });
        assert.equal(result.redirect, `/dashboard/${account.role}`); checks++; await browser.page(result.redirect);
        if (account.role === "admin") {
          const ids = (html: string) => [...(html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? "").matchAll(/<tr><td>(\d+)<\/td>/g)].map(match => match[1]);
          assert.deepEqual(ids(await browser.page("/kelola/facilities")), ["423", "424", "426"]); checks++;
          assert.deepEqual(ids(await browser.page("/kelola/facilities?status=nonaktif")), ["1", "2", "3"]); checks++;
          assert.deepEqual(ids(await browser.page("/kelola/facilities?status=semua")), ["1", "2", "3", "423", "424", "426"]); checks++;
          const queueList = await browser.page("/kelola/antrean"); assert.ok(queueList.includes("Nama pasien") && queueList.includes("Antrean Sehat Akses")); checks++;
        } else for (const path of ["/kelola/facilities", "/kelola/akun", "/kelola/antrean", "/struktur-data", "/hubungan"]) await browser.page(path, 403);
        if (account.role === "petugas" && process.argv.includes("--staff-desk")) {
          const staff = await db.user.findUniqueOrThrow({ where: { email: account.email } });
          assert.ok(await db.facilityStaff.findUnique({ where: { userId_facilityId: { userId: staff.id, facilityId: 423n } } }));
          assert.ok(await db.facilityStaff.findUnique({ where: { userId_facilityId: { userId: staff.id, facilityId: 1n } } }));
          const service = await db.healthService.findUniqueOrThrow({ where: { facilityId_name: { facilityId: 423n, name: "Poliklinik Spesialis" } } });
          const tickets = await db.queueTicket.findMany({ where: { serviceId: service.id, queueDate: new Date(jakartaToday() + "T00:00:00Z") }, include: { user: { select: { name: true } } } });
          const desk = (await browser.page(`/operasional?service_id=${service.id}`)).replace(/<!--[\s\S]*?-->/g, "");
          assert.ok(desk.includes("Meja kendali antrean") && desk.includes("RSUD R.T. Notopuro Sidoarjo"));
          assert.ok(desk.includes(`data-count="menunggu">${String(tickets.filter(t => t.status === "menunggu").length).padStart(2, "0")}`));
          for (const ticket of tickets) assert.ok(desk.includes(ticket.user.name));
          const foreign = await db.healthService.findFirstOrThrow({ where: { facilityId: 424n } });
          await browser.page(`/operasional?service_id=${foreign.id}`, 403); checks++;
          const filtered = (await browser.page(`/operasional?service_id=${service.id}&status=selesai`)).replace(/<!--[\s\S]*?-->/g, "");
          assert.ok(filtered.includes(`data-count="menunggu">${String(tickets.filter(t => t.status === "menunggu").length).padStart(2, "0")}`)); checks++;
        }
        browsers.push(browser);
      }
      if (process.argv.includes("--verified-services")) {
        const patient = browsers[accounts.findIndex((a: { role: string }) => a.role === "pasien")];
        const enabled = process.argv.includes("--internal-queues");
        const row = await db.healthService.findFirstOrThrow({ where: { facilityId: 423n, dailyCapacity: enabled ? 15 : null } });
        const html = await patient.page(`/antrean/konfirmasi?service_id=${row.id}`);
        if (enabled) { assert.ok(html.includes("Nama pasien") && html.includes("bukan kuota fasilitas") && html.includes("Kuota aplikasi")); assert.ok(html.includes('action="/api/aksi/booking"')); }
        else { assert.ok(html.includes("Antrean melalui Sehat Akses belum tersedia")); assert.equal(html.includes('action="/api/aksi/booking"'), false); } checks++;
      }
      const browserService = process.argv.includes("--internal-queues") ? await db.healthService.findFirstOrThrow({ where: { facilityId: 423n, dailyCapacity: 15 } }) : null;
      await runBrowser(base, env.AUTH_SECRET, accounts, 423n, browserService?.id ?? null, envPath + ".browser.log", true, process.argv.includes("--live-map"), process.argv.includes("--verified-services"), process.argv.includes("--internal-queues"));
      for (const browser of browsers) { await browser.page("/profil"); await browser.post("keluar", {}); assert.equal((await browser.request("/profil")).status, 307); checks++; }
      console.log(`${checks} HTTPS real-catalog checks passed. Active facilities 423/424/426 only; archive history retained. No queue/catalog writes or archived services moved to real facilities.`);
      return;
    }
    const staffAccount = accounts.find((user: { role: string }) => user.role === "petugas");
    const staffUser = await db.user.findUniqueOrThrow({ where: { email: staffAccount.email } });
    const service = await db.healthService.findFirst({ where: { isDemo: true, isActive: true, facility: { isDemo: true, isActive: true, assignments: { some: { userId: staffUser.id } } } }, include: { facility: true }, orderBy: { id: "asc" } });
    if (!service) throw new Error("No active test facility. Use --catalog-only; do not reactivate archived fixtures for verification.");
    if (process.argv.includes("--browser-only")) {
      await runBrowser(base, env.AUTH_SECRET, accounts, service.facilityId, service.id, envPath + ".browser.log");
      return;
    }
    const guest = new Browser();
    for (const headers of [{ rsc: "1" }, { "next-router-prefetch": "1" }, { rsc: "1", "next-router-prefetch": "1" }]) {
      const response: Response = await fetch(base + "/masuk", { headers: headers as Record<string, string>, signal: AbortSignal.timeout(60000) });
      assert.equal(response.status, 200); assert.equal(response.headers.getSetCookie().some(cookie => cookie.startsWith("sehat_akses_csrf=")), false, "Speculative requests must not issue CSRF cookies");
      await response.text(); checks++;
    }
    for (const path of ["/", "/fasilitas", "/layanan", "/peta", "/tentang", "/cara-kerja", "/masuk", "/daftar", `/fasilitas/detail?id=${service.facilityId}`]) await guest.page(path);
    const headers = (await guest.request("/masuk")).headers;
    assert.match(headers.get("content-security-policy") ?? "", /nonce-/); assert.equal(headers.get("x-content-type-options"), "nosniff"); assert.match(headers.get("cache-control") ?? "", /no-store/); checks += 3;
    await guest.post("masuk", { email: staffAccount.email, password: staffAccount.password }, 403, "https://evil.example.invalid");
    await guest.post("masuk", { email: staffAccount.email, password: staffAccount.password, _csrf: "invalid" }, 403);
    for (const path of ["/profil", "/kelola/akun", "/struktur-data", "/hubungan", "/operasional", "/antrean"]) { const response = await guest.request(path); assert.equal(response.status, 307, path); checks++; }
    const browsers = new Map<string, Browser>();
    for (const account of accounts) {
      const browser = new Browser(); await browser.page(`/masuk?peran=${account.role}`); const result = await browser.post("masuk", { email: account.email, password: account.password, login_role: account.role });
      assert.equal(result.redirect, `/dashboard/${account.role}`); checks++; await browser.page(result.redirect); browsers.set(account.role, browser);
    }
    const admin = browsers.get("admin")!, patient = browsers.get("pasien")!, staff = browsers.get("petugas")!;
    for (const browser of [patient, staff]) for (const path of ["/kelola/akun", "/kelola/facilities", "/kelola/laporan", "/struktur-data", "/hubungan", "/aktivitas"]) await browser.page(path, 403);
    for (const path of ["/kelola/akun", "/kelola/facilities", "/kelola/categories", "/kelola/services", "/kelola/laporan", "/struktur-data", "/hubungan", "/aktivitas", "/profil"]) await admin.page(path);
    const servicesPage = await admin.page("/kelola/services?status=publik");
    const [serviceTotal, servicePublic, serviceArchived] = await Promise.all([db.healthService.count(),
      db.healthService.count({ where: { ...publicServiceWhere, facility: { isActive: true } } }),
      db.healthService.count({ where: { facility: { isActive: false } } })]);
    assert.match(servicesPage, new RegExp(`${serviceTotal}(?:<!-- -->)? layanan tersimpan`));
    assert.match(servicesPage, new RegExp(`${servicePublic}(?:<!-- -->)? tampil di direktori publik`));
    assert.match(servicesPage, new RegExp(`${serviceArchived}(?:<!-- -->)? pada fasilitas arsip`));
    checks += 3;
    for (const path of ["/.env", "/.env.local", "/private/catalog-retained-20261204.json", "/scripts/prepare-staging.ts", "/prisma/schema.prisma", "/tests/integration.test.ts"]) await guest.page(path, 404);
    const wrongMethod = await guest.request("/peta/data", { method: "POST" }); assert.equal(wrongMethod.status, 405); checks++;
    // Owned test ticket only. Rerun will refuse active duplicates, never erase history.
    await patient.page(`/antrean/konfirmasi?service_id=${service.id}&queue_date=${jakartaToday()}`);
    const initial = await patient.post("booking", { service_id: String(service.id), queue_date: jakartaToday(), confirm: "1" });
    const firstId = BigInt(initial.redirect.split("=")[1]), first = await db.queueTicket.findUniqueOrThrow({ where: { id: firstId } });
    await patient.page(initial.redirect); await patient.post("batal", { id: String(firstId), confirm: "1" });
    await patient.page(`/antrean/konfirmasi?service_id=${service.id}&queue_date=${jakartaToday()}`);
    const secondResult = await patient.post("booking", { service_id: String(service.id), queue_date: jakartaToday(), confirm: "1" });
    const secondId = BigInt(secondResult.redirect.split("=")[1]), second = await db.queueTicket.findUniqueOrThrow({ where: { id: secondId } });
    assert.equal(second.queueNumber, first.queueNumber + 1n); checks++;
    await patient.post("booking", { service_id: String(service.id), queue_date: jakartaToday(), confirm: "1" }, 409);
    await staff.page(`/operasional?service_id=${service.id}`);
    await staff.post("panggil", { service_id: String(service.id), expected_id: String(secondId), queue_date: jakartaToday() });
    await staff.page(`/operasional?service_id=${service.id}`); await staff.post("selesai", { id: String(secondId), confirm: "1" });
    assert.equal((await db.queueTicket.findUniqueOrThrow({ where: { id: secondId } })).status, "selesai"); checks++;
    await patient.page("/antrean");
    // Restore only this admin's own test update through normal guarded Stack undo.
    const facility = await db.facility.findUniqueOrThrow({ where: { id: service.facilityId } });
    await admin.page(`/kelola/facilities?id=${facility.id}`);
    await admin.post("katalog-simpan", { ...catalogInput("facilities", facility), entity: "facilities", id: String(facility.id), description: facility.description + "\nPemeriksaan staging sementara." });
    const log = await db.activityLog.findFirstOrThrow({ where: { user: { email: accounts.find((user: { role: string }) => user.role === "admin").email }, isUndoable: true, undoneAt: null }, orderBy: { id: "desc" } });
    await admin.page("/aktivitas"); await admin.post("undo", { log_id: String(log.id) });
    assert.equal((await db.facility.findUniqueOrThrow({ where: { id: facility.id } })).description, facility.description); checks++;
    console.log(`${checks} HTTPS/Vercel/Neon HTTP checks passed, including Secure cookies and fixture-only queue/undo writes.`);
    await runBrowser(base, env.AUTH_SECRET, accounts, service.facilityId, service.id, envPath + ".browser.log");
    for (const browser of browsers.values()) { await browser.page("/profil"); await browser.post("keluar", {}); assert.equal((await browser.request("/profil")).status, 307); checks++; }
    console.log(`${checks} total HTTPS HTTP checks passed. Real facility facts and legacy source were not changed. Staging only, not official medical service.`);
  } finally { await db.$disconnect(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Staging verification failed safely."); process.exitCode = 1; });
