import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { hash } from "bcryptjs";
import { isolatedPostgres } from "../tests/support/postgres";
import { saveCatalog } from "../src/services/catalog";
import { jakartaToday, addDays } from "../src/domain/queue";

async function freePort() { const server = createServer(); server.listen(0, "127.0.0.1"); await once(server, "listening"); const port = (server.address() as { port: number }).port; await new Promise<void>(resolve => server.close(() => resolve())); return port; }

async function main() {
  const fixture = await isolatedPostgres(), db = fixture.db;
  const secret = "Test" + randomBytes(18).toString("hex");
  const users = [];
  for (const [index, role] of ["admin", "petugas", "pasien", "pasien"].entries()) users.push(await db.user.create({ data: { name: `E2E ${role} ${index}`, email: `e2e${index}@example.invalid`, role: role as "pasien" | "petugas" | "admin", password: await hash(secret, 10) } }));
  const facilityId = await saveCatalog(db, users[0], "facilities", { name: "E2E Facility", description: "Fiktif untuk pengujian", type: "klinik", district: "Sidoarjo", address: "Alamat tidak tersedia", is_demo: "1", is_active: "1" }, null);
  const inactiveId = await saveCatalog(db, users[0], "facilities", { name: "E2E Inactive Facility", description: "Fiktif untuk pengujian arsip", type: "klinik", district: "Sidoarjo", address: "Alamat tidak tersedia", is_demo: "1", is_active: "0" }, null);
  // Explicit fictional, isolated map fixtures, never imported to staging/retained DB.
  for (const [index, type] of ["rumah_sakit", "klinik", "puskesmas"].entries()) await saveCatalog(db, users[0], "facilities", {
    name: `E2E Map Fixture ${type} with a deliberately long name for mobile popup containment`, description: "Fiktif untuk pengujian pin terisolasi, bukan fasilitas nyata", type, district: "Sidoarjo", address: "Alamat fiktif untuk pengujian popup sempit dengan kalimat cukup panjang; bukan lokasi fasilitas kesehatan nyata", is_demo: "0", is_active: "1", source_url: "https://example.invalid/map-fixture", verified_at: jakartaToday(),
    latitude: String(index / 10), longitude: String(index / 10), coordinate_source_url: "https://example.invalid/map-fixture", coordinates_verified_at: jakartaToday(), coordinate_confirmed: "1",
  }, null);
  const categoryId = await saveCatalog(db, users[0], "categories", { name: "E2E Category", is_demo: "1" }, null);
  const serviceId = await saveCatalog(db, users[0], "services", { name: "E2E Service with deliberately long options to verify that operational selects wrap within the mobile viewport", description: "Layanan pengujian", is_demo: "1", is_active: "1", facility_id: String(facilityId), category_id: String(categoryId), daily_capacity: "15" }, null);
  const infoFacility = await db.facility.findFirstOrThrow({ where: { isDemo: false, type: "rumah_sakit" } });
  const infoCategory = await saveCatalog(db, users[0], "categories", { name: "Information Category", is_demo: "0" }, null);
  const infoServiceId = await saveCatalog(db, users[0], "services", { name: "E2E Information Service", description: "Information fixture with no invented capacity", is_demo: "0", is_active: "1", facility_id: String(infoFacility.id), category_id: String(infoCategory), daily_capacity: "", source_url: "https://example.invalid/information-source", verified_at: jakartaToday() }, null);
  await db.facilityStaff.create({ data: { userId: users[1].id, facilityId } });
  const port = await freePort(), base = `http://127.0.0.1:${port}`;
  const authSecret = randomBytes(48).toString("hex");
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: process.cwd(), env: { ...process.env, APP_URL: base, APP_ENV: "local", AUTH_SECRET: authSecret, DATABASE_URL: fixture.url, DIRECT_URL: fixture.url }, stdio: ["ignore", "pipe", "pipe"],
  });
  let ready = false, checks = 0;
  class Browser {
    jar = new Map<string, string>();
    csrf = "";
    async request(path: string, options: RequestInit = {}) {
      const headers = new Headers(options.headers); headers.set("cookie", [...this.jar].map(([key, value]) => `${key}=${value}`).join("; "));
      const response = await fetch(base + path, { ...options, headers, redirect: "manual", signal: AbortSignal.timeout(30000) });
      for (const cookie of response.headers.getSetCookie()) { const [pair] = cookie.split(";"); const at = pair.indexOf("="); this.jar.set(pair.slice(0, at), pair.slice(at + 1)); }
      return response;
    }
    async page(path: string, status = 200) {
      const response = await this.request(path); assert.equal(response.status, status, `GET ${path}`);
      const html = await response.text(); const token = html.match(/name="_csrf"[^>]*value="([^"]+)"/); if (token) this.csrf = token[1];
      assert.equal(html.includes(secret), false, "No password in HTML"); assert.equal(html.includes("$2b$"), false, "No password hash in HTML");
      checks++; return html;
    }
    async post(action: string, form: Record<string, string>, status = 200, origin = base) {
      const response = await this.request(`/api/aksi/${action}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json", origin }, body: new URLSearchParams({ _csrf: this.csrf, ...form }) });
      const result = await response.json(); assert.equal(response.status, status, `${action}: ${result.error ?? "success"}`); checks++; return result;
    }
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Next startup timed out")), 30000);
      child.stdout.on("data", data => { if (String(data).includes("Ready")) { ready = true; clearTimeout(timer); resolve(); } });
      child.on("exit", () => { clearTimeout(timer); if (!ready) reject(new Error("Next startup failed; inspect local build.")); });
      child.on("error", reject);
    });
    const guest = new Browser();
    for (const headers of [{ rsc: "1" }, { "next-router-prefetch": "1" }, { rsc: "1", "next-router-prefetch": "1" }]) {
      const response = await fetch(base + "/masuk", { headers: headers as Record<string, string> });
      assert.equal(response.status, 200); assert.equal(response.headers.getSetCookie().some(cookie => cookie.startsWith("sehat_akses_csrf=")), false, "Speculative requests must not issue CSRF cookies");
      await response.text(); checks++;
    }
    await guest.page("/masuk"); assert.ok(guest.csrf, "CSRF present on login");
    await guest.post("masuk", { email: users[2].email, password: secret, _csrf: "invalid" }, 403);
    await guest.post("masuk", { email: users[2].email, password: secret }, 403, "https://evil.example.invalid");
    await guest.post("masuk", { email: users[2].email, password: "wrong" }, 401);
    for (const path of ["/dashboard/admin", "/profil", "/struktur-data", "/hubungan", "/kelola/akun", "/kelola/antrean", "/operasional", "/antrean"]) { const response = await guest.request(path); assert.equal(response.status, 307, path); checks++; }
    await guest.page("/daftar");
    await guest.post("daftar", { name: "New E2E", email: "new-e2e@example.invalid", password: secret, password_confirmation: secret, confirm: "1", role: "admin" });
    assert.equal((await db.user.findUniqueOrThrow({ where: { email: "new-e2e@example.invalid" } })).role, "pasien"); checks++;
    const sessions = [new Browser(), new Browser(), new Browser(), new Browser()];
    for (const [index, browser] of sessions.entries()) { await browser.page("/masuk"); const result = await browser.post("masuk", { email: users[index].email, password: secret }); assert.equal(result.redirect, `/dashboard/${users[index].role}`); checks++; }
    const [admin, staff, patient, patient2] = sessions;
    await staff.page(`/operasional?service_id=${infoServiceId}`, 403);
    const infoDirectory = await guest.page("/layanan?q=E2E%20Information"); assert.ok(infoDirectory.includes("E2E Information Service") && infoDirectory.includes("Sumber layanan") && infoDirectory.includes("Antrean di Sehat Akses belum tersedia")); checks++;
    const infoDetail = await guest.page(`/fasilitas/detail?id=${infoFacility.id}`); assert.ok(infoDetail.includes("E2E Information Service")); assert.equal(infoDetail.includes("Masuk sebagai pasien untuk mengambil nomor"), false); checks++;
    const infoBooking = await patient.page(`/antrean/konfirmasi?service_id=${infoServiceId}`); assert.equal(infoBooking.includes('action="/api/aksi/booking"'), false); assert.ok(infoBooking.includes("Antrean melalui Sehat Akses belum tersedia")); checks++;
    await patient.post("booking", { service_id: String(infoServiceId), queue_date: jakartaToday(), confirm: "1" }, 409);
    assert.equal(await db.queueTicket.count({ where: { serviceId: infoServiceId } }), 0); assert.equal(await db.queueCounter.count({ where: { serviceId: infoServiceId } }), 0); checks++;
    assert.equal((await admin.page("/kelola/facilities")).includes("E2E Inactive Facility"), false); checks++;
    assert.ok((await admin.page("/kelola/facilities?status=nonaktif")).includes("E2E Inactive Facility")); checks++;
    assert.ok((await admin.page("/kelola/facilities?status=semua")).includes("E2E Inactive Facility")); checks++;
    assert.equal((await guest.page("/fasilitas")).includes("E2E Inactive Facility"), false); checks++;
    await guest.page(`/fasilitas/detail?id=${inactiveId}`, 404);
    for (const browser of [patient, staff]) for (const path of ["/dashboard/admin", "/kelola/facilities", "/kelola/akun", "/kelola/antrean", "/kelola/laporan", "/struktur-data", "/hubungan", "/aktivitas"]) await browser.page(path, 403);
    for (const path of ["/dashboard/admin", "/kelola/facilities", "/kelola/categories", "/kelola/services", "/kelola/facilities?baru=1", `/kelola/facilities?id=${facilityId}`, "/kelola/akun", "/kelola/akun?baru=1", `/kelola/akun?id=${users[1].id}`, "/kelola/laporan", "/struktur-data", "/hubungan", "/aktivitas", "/profil"]) await admin.page(path);
    const patientHtml = await patient.page("/dashboard/pasien"); assert.equal(patientHtml.includes('class="workspace-sidebar"'), false); checks++;
    assert.ok(patientHtml.includes('href="/antrean/baru"') && (await patient.page("/antrean")).includes('href="/antrean/baru"')); checks++;
    for (const browser of [admin, staff]) await browser.page("/antrean/baru", 403);
    const newQueue = await patient.page("/antrean/baru");
    assert.ok(newQueue.includes('name="facility_id"') && !newQueue.includes("E2E Inactive Facility")); checks++;
    assert.equal((await patient.page(`/antrean/baru?facility_id=${infoFacility.id}`)).includes("E2E Information Service"), false); checks++;
    const selectedQueue = await patient.page(`/antrean/baru?facility_id=${facilityId}`);
    assert.ok(selectedQueue.includes('name="service_id"') && selectedQueue.includes('name="queue_date"') && selectedQueue.includes(`max="${addDays(jakartaToday(), 7)}"`) && !selectedQueue.includes('action="/api/aksi/booking"')); checks++;
    for (const invalid of [String(inactiveId), "invalid", `${facilityId}&facility_id=${facilityId}`]) {
      const invalidQueue = await patient.page(`/antrean/baru?facility_id=${invalid}`);
      assert.ok(invalidQueue.includes("Fasilitas tidak tersedia") && !invalidQueue.includes('name="service_id"')); checks++;
    }
    const futureBooking = await patient.page(`/antrean/konfirmasi?service_id=${serviceId}&queue_date=${addDays(jakartaToday(), 1)}`);
    assert.ok(futureBooking.includes(`value="${addDays(jakartaToday(), 1)}"`)); checks++;
    const staffHtml = await staff.page("/dashboard/petugas"); assert.ok(staffHtml.includes('class="workspace-sidebar"')); checks++;
    const staffNavigation = staffHtml.match(/<aside\b[\s\S]*?<\/aside>/)?.[0] ?? "";
    assert.ok(staffNavigation.includes('href="/riwayat"') && !staffNavigation.includes("Direktori publik")); checks++;
    for (const browser of [admin, patient]) await browser.page("/riwayat", 403);
    assert.equal((await guest.request("/riwayat")).status, 307); checks++;
    await staff.page(`/riwayat?facility_id=${infoFacility.id}`, 403);
    assert.ok((await staff.page("/riwayat?status=menunggu")).includes("Filter riwayat tidak valid")); checks++;
    assert.ok(staffHtml.includes("Selamat bertugas, Petugas E2E Facility.") && staffHtml.includes("Fasilitas penugasan Anda") && staffHtml.includes('href="/operasional"') && !staffHtml.includes('class="staff-desk"') && !staffHtml.includes('class="desk-filters"')); checks++;
    assert.ok(staffHtml.includes("E2E Facility") && !staffHtml.includes("E2E Inactive Facility") && !staffHtml.includes(infoFacility.name)); checks++;
    await db.facilityStaff.delete({ where: { userId_facilityId: { userId: users[1].id, facilityId } } });
    assert.ok((await staff.page("/dashboard/petugas")).includes("Belum ada penugasan fasilitas aktif")); checks++;
    await db.facilityStaff.create({ data: { userId: users[1].id, facilityId } });
    for (const [browser, path] of [[admin, "/dashboard/admin"], [staff, "/dashboard/petugas"], [patient, "/dashboard/pasien"]] as const) {
      const header = (await browser.page(path)).match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? "";
      const mainNavigation = header.match(/<nav\b[\s\S]*?<\/nav>/)?.[0] ?? "";
      assert.ok(mainNavigation && !/href="(?:\/|\/fasilitas|\/layanan|\/peta)"/.test(mainNavigation) && mainNavigation.includes("Keluar")); checks++;
    }
    const operationalHtml = await staff.page("/operasional");
    assert.ok(operationalHtml.includes("Meja kendali antrean") && operationalHtml.includes('class="desk-filters"')); checks++;
    assert.equal(staffHtml.includes('action="/api/aksi/panggil"'), false); checks++;
    assert.ok((await staff.page("/operasional?queue_date=invalid")).includes("Filter tidak valid")); checks++;
    await patient.page(`/fasilitas/detail?id=${facilityId}`);
    await patient.page(`/antrean/konfirmasi?service_id=${serviceId}&queue_date=${jakartaToday()}`);
    const booking = await patient.post("booking", { service_id: String(serviceId), queue_date: jakartaToday(), confirm: "1" });
    const ticketId = booking.redirect.split("=")[1]; const ticketHtml = await patient.page(booking.redirect); await patient2.page(booking.redirect, 404);
    const activeHome = await patient.page("/dashboard/pasien");
    assert.ok(activeHome.includes('data-ticket-status="menunggu"') && activeHome.includes('aria-current="step"') && activeHome.includes(users[2].name)); checks++;
    assert.ok(ticketHtml.includes(users[2].name) && ticketHtml.includes("Antrean Sehat Akses") && ticketHtml.includes("Tanggal antrean aplikasi") && !ticketHtml.includes("Tanggal dan nomor di sini tidak menjamin")); checks++;
    const adminQueues = await admin.page(`/kelola/antrean?queue_date=${jakartaToday()}&facility_id=${facilityId}&status=menunggu`);
    assert.ok(adminQueues.includes(users[2].name) && adminQueues.includes("001")); assert.equal(adminQueues.includes(users[2].email), false); checks++;
    assert.equal((await admin.page(`/kelola/antrean?queue_date=${jakartaToday()}&status=selesai`)).includes(`<td>${users[2].name}</td>`), false); checks++;
    assert.ok((await admin.page("/kelola/antrean?queue_date=invalid")).includes("Filter tidak valid")); checks++;
    for (const path of ["/layanan", `/fasilitas/detail?id=${facilityId}`, "/peta/data"]) assert.equal((await guest.page(path)).includes(users[2].name), false); checks++;
    await patient.post("booking", { service_id: String(serviceId), queue_date: jakartaToday(), confirm: "1" }, 409);
    await patient2.page("/profil"); await patient2.post("batal", { id: ticketId, confirm: "1" }, 404);
    const deskWaiting = await staff.page(`/operasional?service_id=${serviceId}`);
    assert.ok(deskWaiting.includes("Panggil pasien berikutnya") && deskWaiting.includes('action="/api/aksi/panggil"') && deskWaiting.includes('data-count="menunggu">01')); checks++;
    const historyDesk = await staff.page(`/operasional?service_id=${serviceId}&queue_date=${addDays(jakartaToday(), -1)}`);
    assert.equal(historyDesk.includes('action="/api/aksi/panggil"'), false); assert.equal(historyDesk.includes('action="/api/aksi/batal-petugas"'), false); checks++;
    await staff.page(`/operasional?service_id=${serviceId}`);
    await staff.post("panggil", { service_id: String(serviceId), queue_date: jakartaToday(), expected_id: ticketId });
    const deskCalled = await staff.page(`/operasional?service_id=${serviceId}`);
    assert.ok((await patient.page("/dashboard/pasien")).includes('data-ticket-status="dipanggil"')); checks++;
    assert.ok(deskCalled.includes('class="desk-row-current"') && deskCalled.includes('action="/api/aksi/selesai"')); assert.equal(deskCalled.includes('action="/api/aksi/panggil"'), false); checks++;
    await staff.post("selesai", { id: ticketId, confirm: "1" });
    assert.ok((await staff.page(`/operasional?service_id=${serviceId}&status=selesai`)).includes('data-count="selesai">01')); checks++;
    const staffHistory = await staff.page(`/riwayat?facility_id=${facilityId}&status=selesai`);
    assert.ok(staffHistory.includes(users[2].name) && staffHistory.includes("Riwayat antrean") && !staffHistory.includes(users[2].email) && !/action="\/api\/aksi\/(?:panggil|selesai|batal-petugas)"/.test(staffHistory)); checks++;
    await patient.page("/antrean");
    await admin.page(`/kelola/facilities?id=${facilityId}`);
    await admin.post("katalog-simpan", { entity: "facilities", id: String(facilityId), row_version: "1", name: "E2E Updated", description: "Update through HTTP", type: "klinik", district: "Sidoarjo", address: "Alamat tidak tersedia", is_demo: "1", is_active: "1" });
    const log = await db.activityLog.findFirstOrThrow({ where: { userId: users[0].id, isUndoable: true, undoneAt: null }, orderBy: { id: "desc" } });
    assert.ok((await admin.page("/aktivitas")).includes("Pulihkan perubahan terakhir")); checks++;
    await admin.post("undo", { log_id: String(log.id) });
    assert.equal((await db.facility.findUniqueOrThrow({ where: { id: facilityId } })).name, "E2E Facility"); checks++;
    await patient.page("/profil"); await patient.post("katalog-simpan", { entity: "facilities", name: "forged" }, 403);
    const csp = (await guest.request("/masuk")).headers.get("content-security-policy") ?? ""; assert.ok(csp.includes("'nonce-")); assert.equal(csp.includes("unsafe-eval"), false); checks++;
    const searchPatient = new Browser();
    const context = await searchPatient.page("/masuk?peran=pasien&tujuan=fasilitas&q=E2E&district=Sidoarjo");
    assert.match(context, /name="after_login"[^>]*value="fasilitas"/); checks++;
    const continued = await searchPatient.post("masuk", { email: "new-e2e@example.invalid", password: secret, login_role: "pasien", after_login: "fasilitas", q: "E2E", district: "Sidoarjo" });
    assert.equal(continued.redirect, "/fasilitas?q=E2E&district=Sidoarjo"); checks++;
    await searchPatient.page(continued.redirect);
    const confirmation = await searchPatient.page(`/antrean/konfirmasi?service_id=${serviceId}`);
    assert.ok(confirmation.includes("New E2E") && confirmation.includes("Kuota aplikasi") && confirmation.includes("15")); checks++;
    const selfBooking = await searchPatient.post("booking", { service_id: String(serviceId), queue_date: jakartaToday(), confirm: "1", user_id: String(users[2].id), name: "Forged Patient Name" });
    const selfTicket = await searchPatient.page(selfBooking.redirect); assert.ok(selfTicket.includes("New E2E")); assert.equal(selfTicket.includes("Forged Patient Name"), false); checks++;
    const newUser = await db.user.findUniqueOrThrow({ where: { email: "new-e2e@example.invalid" } });
    assert.equal((await db.queueTicket.findUniqueOrThrow({ where: { id: BigInt(selfBooking.redirect.split("=")[1]) } })).userId, newUser.id); checks++;
    assert.ok((await admin.page("/kelola/antrean")).includes("New E2E")); checks++;
    assert.ok((await staff.page(`/operasional?service_id=${serviceId}`)).includes("New E2E")); checks++;
    assert.equal((await patient.page("/antrean")).includes("New E2E"), false); checks++;
    await patient.page(selfBooking.redirect, 404);
    await searchPatient.post("keluar", {});
    const yesterday = addDays(jakartaToday(), -1);
    await db.queueTicket.createMany({ data: Array.from({ length: 21 }, (_, i) => ({ userId: newUser.id, facilityId, serviceId, queueDate: new Date(yesterday + "T00:00:00Z"), queueNumber: BigInt(i + 1), status: "selesai" as const })) });
    const paged = await admin.page(`/kelola/antrean?queue_date=${yesterday}&facility_id=${facilityId}&status=selesai`);
    assert.equal((paged.match(/<tr><td>/g) ?? []).length, 20); assert.ok(paged.includes("Berikutnya")); checks++;
    const secondPage = await admin.page(`/kelola/antrean?queue_date=${yesterday}&facility_id=${facilityId}&status=selesai&page=2`);
    assert.equal((secondPage.match(/<tr><td>/g) ?? []).length, 1); assert.ok(secondPage.includes("Sebelumnya")); checks++;
    const deskPast = await staff.page(`/operasional?service_id=${serviceId}&queue_date=${yesterday}&status=selesai&page=2`);
    assert.ok(deskPast.includes('data-count="selesai">21') && deskPast.includes("Sebelumnya")); assert.equal(deskPast.includes('action="/api/aksi/selesai"'), false); checks++;
    const historyFirst = await staff.page(`/riwayat?queue_date=${yesterday}&facility_id=${facilityId}&status=selesai`);
    assert.equal((historyFirst.match(/<tr><td>/g) ?? []).length, 20); assert.ok(historyFirst.includes("Berikutnya")); checks++;
    const historySecond = await staff.page(`/riwayat?queue_date=${yesterday}&facility_id=${facilityId}&status=selesai&page=2`);
    assert.equal((historySecond.match(/<tr><td>/g) ?? []).length, 1); assert.ok(historySecond.includes("Sebelumnya")); checks++;
    // Reset only the disposable registered fixture; never staging or retained accounts.
    const resetTarget = await db.user.findUniqueOrThrow({ where: { email: "new-e2e@example.invalid" } });
    const resetBefore = new Browser(); await resetBefore.page("/masuk"); await resetBefore.post("masuk", { email: resetTarget.email, password: secret });
    const nextSecret = "Reset" + randomBytes(18).toString("hex");
    const resetForm = { action: "password", id: String(resetTarget.id), row_version: String(resetTarget.rowVersion), password: nextSecret, password_confirmation: nextSecret, current_password: secret, confirm: "1" };
    const accountHtml = await admin.page(`/kelola/akun?id=${resetTarget.id}`); assert.ok(accountHtml.includes("Ganti password akun")); checks++;
    await patient.page("/profil"); await patient.post("akun", resetForm, 403);
    await staff.page("/profil"); await staff.post("akun", resetForm, 403);
    await admin.post("akun", { ...resetForm, _csrf: "invalid" }, 403);
    await admin.post("akun", resetForm, 403, "https://evil.example.invalid");
    const wrongAdmin = await admin.post("akun", { ...resetForm, current_password: "wrong" }, 422); assert.match(wrongAdmin.error, /Password admin yang sedang masuk/); checks++;
    await admin.post("akun", { ...resetForm, password_confirmation: "wrong" }, 422);
    await admin.post("akun", { ...resetForm, confirm: "0" }, 422);
    const reset = await admin.post("akun", resetForm); assert.equal(reset.redirect, "/kelola/akun?password_diperbarui=1"); checks++;
    assert.ok((await admin.page(reset.redirect)).includes("Password akun berhasil diperbarui")); checks++;
    assert.equal((await resetBefore.request("/profil")).status, 307); checks++;
    await admin.post("akun", resetForm, 409);
    const resetAfter = new Browser(); await resetAfter.page("/masuk");
    await resetAfter.post("masuk", { email: resetTarget.email, password: secret }, 401);
    await resetAfter.post("masuk", { email: resetTarget.email, password: nextSecret, login_role: "pasien" });
    assert.equal((await resetAfter.page("/profil")).includes(nextSecret), false); checks++;
    await resetAfter.post("keluar", {});
    for (const path of ["/.env", "/private/catalog-retained-20261204.json", "/prisma/schema.prisma", "/tests/integration.test.ts", "/app/bootstrap.php"]) await guest.page(path, 404);
    for (const path of ["/peta", "/peta/data", "/fasilitas?q=E2E", "/layanan?q=E2E"]) {
      const html = await guest.page(path);
      if (path === "/peta") { assert.ok(html.includes('class="migration-map"')); assert.equal(html.includes("Muat peta OpenStreetMap"), false); assert.ok(html.includes("<noscript>")); checks++; }
    }
    // Disposable local data only: exercise the reference card with a real future booking.
    await patient.page(`/antrean/konfirmasi?service_id=${serviceId}&queue_date=${addDays(jakartaToday(), 1)}`);
    await patient.post("booking", { service_id: String(serviceId), queue_date: addDays(jakartaToday(), 1), confirm: "1" });
    const browser = spawn("python", ["scripts/auth-browser.py"], { stdio: ["pipe", "pipe", "pipe"] });
    browser.stdin.end(JSON.stringify({ base, authSecret, users: users.slice(0, 3).map(user => ({ email: user.email, password: secret, role: user.role })), facilityId: String(facilityId), serviceId: String(serviceId), infoFacilityId: String(infoFacility.id) }));
    let browserOutput = ""; browser.stdout.on("data", data => { browserOutput += String(data); });
    let browserError = ""; browser.stderr.on("data", data => { browserError += String(data); });
    const [code] = await once(browser, "exit");
    assert.equal(code, 0, `Browser checks failed: ${browserError.replaceAll(secret, "[redacted]")}`);
    console.log(browserOutput.trim());
    await patient.page("/profil"); await patient.post("keluar", {}); const ended = await patient.request("/antrean"); assert.equal(ended.status, 307); checks++;
    console.log(`${checks} production HTTP/auth/role/scoping checks passed on isolated PostgreSQL. No Neon/Vercel deployment claimed.`);
  } finally { child.kill(); await once(child, "exit").catch(() => {}); await fixture.close(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "E2E failed"); process.exitCode = 1; });
