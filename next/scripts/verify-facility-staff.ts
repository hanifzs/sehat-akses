import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { parse } from "dotenv";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "../src/server/environment";
import { readStaffDesk } from "../src/services/staff-desk";
import { readStaffHistory } from "../src/services/staff-history";
import { jakartaToday } from "../src/domain/queue";
import { json } from "../src/services/shared";

type Entry = { facilityId: string; facilityName: string; email: string; password: string; userId: string; role: string };
let stage = "configuration";
async function main() {
  const [envPath, accountsPath] = process.argv.slice(2);
  assert.ok(envPath && accountsPath, "Provide private runtime and facility-staff access paths.");
  const env = parse(await readFile(envPath)), batch = JSON.parse(await readFile(accountsPath, "utf8")) as { base: string; accounts: Entry[] };
  const base = env.APP_URL;
  assert.equal(base, "https://sehat-akses-staging.vercel.app"); assert.equal(batch.base, base);
  assert.deepEqual(batch.accounts.map(row => row.facilityId), ["423", "424", "426"]);
  assert.ok(batch.accounts.every(row => row.role === "petugas" && row.email.endsWith("@staging.example.invalid")));
  const db = new PrismaClient({ adapter: new PrismaPg(postgresConnection(env.DATABASE_URL, true)), log: [] });
  let checks = 0;
  class Browser {
    jar = new Map<string, string>(); csrf = "";
    async request(path: string, options: RequestInit = {}) {
      assert.ok(path.startsWith("/") && !path.startsWith("//"));
      const headers = new Headers(options.headers); headers.set("cookie", [...this.jar].map(([key, value]) => `${key}=${value}`).join("; "));
      const response = await fetch(base + path, { ...options, headers, redirect: "manual", signal: AbortSignal.timeout(60000) });
      for (const cookie of response.headers.getSetCookie()) { const [pair] = cookie.split(";"), at = pair.indexOf("="); this.jar.set(pair.slice(0, at), pair.slice(at + 1)); }
      return response;
    }
    async page(path: string, status = 200) {
      const response = await this.request(path); assert.equal(response.status, status, `GET ${path.split("?")[0]}`);
      const html = (await response.text()).replace(/<!--[\s\S]*?-->/g, "");
      const token = html.match(/name="_csrf"[^>]*value="([^"]+)"/); if (token) this.csrf = token[1];
      for (const row of batch.accounts) assert.equal(html.includes(row.password), false);
      checks++; return html;
    }
    async post(action: "masuk" | "keluar", values: Record<string, string>) {
      const response = await this.request(`/api/aksi/${action}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json", origin: base }, body: new URLSearchParams({ _csrf: this.csrf, ...values }) });
      assert.equal(response.status, 200); checks++; return await response.json() as { redirect: string };
    }
  }
  try {
    const snapshot = async () => ({ tickets: await db.queueTicket.findMany({ orderBy: { id: "asc" } }), counters: await db.queueCounter.findMany({ orderBy: { id: "asc" } }), users: await db.user.findMany({ orderBy: { id: "asc" } }), assignments: await db.facilityStaff.findMany({ orderBy: { id: "asc" } }), facilities: await db.facility.findMany({ orderBy: { id: "asc" } }), services: await db.healthService.findMany({ orderBy: { id: "asc" } }) });
    const before = await snapshot();
    for (const entry of batch.accounts) {
      stage = `facility ${entry.facilityId} scope verification`;
      const facilityId = BigInt(entry.facilityId), user = await db.user.findUniqueOrThrow({ where: { email: entry.email } });
      assert.ok(user.isActive && user.role === "petugas"); assert.equal(String(user.id), entry.userId);
      const assignments = await db.facilityStaff.findMany({ where: { userId: user.id, facility: { isActive: true } }, select: { facilityId: true } });
      assert.deepEqual(assignments.map(row => String(row.facilityId)), [entry.facilityId]);
      assert.equal(await db.facilityStaff.count({ where: { facilityId, user: { role: "petugas", isActive: true } } }), 1); checks += 2;
      const ownService = await db.healthService.findFirstOrThrow({ where: { facilityId, isActive: true }, orderBy: { id: "asc" } });
      const existingTicket = await db.queueTicket.findFirst({ where: { facilityId }, orderBy: [{ queueDate: "desc" }, { id: "desc" }] });
      const date = existingTicket?.queueDate.toISOString().slice(0, 10) ?? jakartaToday();
      const serviceId = existingTicket?.serviceId ?? ownService.id;
      const desk = await readStaffDesk(db, user, { service_id: String(serviceId), queue_date: date });
      assert.ok(desk.choices.every(row => row.facilityId === facilityId && row.facility.isActive));
      assert.equal(desk.chosen?.facilityId, facilityId);
      const history = await readStaffHistory(db, user, {});
      assert.ok(history.rows.every(row => row.service.facility.name === entry.facilityName || history.facilities.some(facility => !facility.isActive && facility.name === row.service.facility.name))); checks += 3;
      const browser = new Browser(); await browser.page("/masuk?peran=petugas");
      const result = await browser.post("masuk", { email: entry.email, password: entry.password, login_role: "petugas" });
      assert.equal(result.redirect, "/dashboard/petugas");
      try {
        const home = await browser.page(result.redirect);
        assert.ok(home.includes(`Selamat bertugas, Petugas ${entry.facilityName}.`) && home.includes('href="/riwayat"') && !home.includes('class="staff-desk"')); checks++;
        const operational = await browser.page(`/operasional?service_id=${serviceId}&queue_date=${date}`);
        assert.ok(operational.includes("Meja kendali antrean") && operational.includes(entry.facilityName));
        const serviceOptions = operational.match(/<select name="service_id"[\s\S]*?<\/select>/)?.[0] ?? "";
        assert.ok(serviceOptions && !serviceOptions.includes("Contoh"));
        const tbody = operational.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? "";
        assert.equal((tbody.match(/<tr\b/g) ?? []).length, Math.min(20, desk.rows.length)); checks++;
        const historic = await browser.page(`/riwayat?facility_id=${facilityId}`);
        assert.ok(historic.includes("Riwayat antrean") && !/action="\/api\/aksi\/(?:panggil|selesai|batal-petugas)"/.test(historic)); checks++;
        for (const foreign of batch.accounts.filter(row => row.facilityId !== entry.facilityId)) {
          assert.ok(!home.includes(foreign.facilityName) && !operational.includes(foreign.facilityName) && !historic.includes(foreign.facilityName)); checks++;
          const foreignService = await db.healthService.findFirstOrThrow({ where: { facilityId: BigInt(foreign.facilityId), isActive: true }, orderBy: { id: "asc" } });
          await browser.page(`/operasional?service_id=${foreignService.id}`, 403);
          await browser.page(`/riwayat?facility_id=${foreign.facilityId}`, 403);
        }
        await browser.page("/kelola/akun", 403); await browser.page("/kelola/antrean", 403); await browser.page("/antrean", 403);
      } finally { await browser.page("/profil"); await browser.post("keluar", {}); }
      console.log(`Facility ${entry.facilityId}: own dashboard, queue and history verified; other active facilities denied. No queue mutations.`);
    }
    stage = "preservation checks";
    assert.deepEqual(json(await snapshot()), json(before)); checks++;
    console.log(`${checks} HTTPS/read-scope checks passed for 3 separate staff accounts. Existing users/passwords/assignments/tickets/counters/catalogue unchanged; only login/logout sessions and their audit records were written.`);
    if (process.argv.includes("--browser")) {
      stage = "three-account responsive browser verification";
      const browser = spawn("python", ["scripts/auth-browser.py"], { stdio: ["pipe", "pipe", "pipe"] });
      browser.stdin.end(JSON.stringify({ base, staging: true, authSecret: env.AUTH_SECRET, users: batch.accounts,
        activeFacilityNames: batch.accounts.map(row => row.facilityName), facilityId: "423", serviceId: null, catalogOnly: true, verifiedServices: true, internalQueues: true, liveTiles: false }));
      let output = "", error = ""; browser.stdout.on("data", value => { output += value; }); browser.stderr.on("data", value => { error += value; });
      const [code] = await once(browser, "exit");
      if (code !== 0) { await writeFile(`${accountsPath}.browser.log`, error, { mode: 0o600 }); throw new Error("Browser test failed; private diagnostics saved."); }
      console.log(output.trim());
      assert.deepEqual(json(await snapshot()), json(before));
    }
  } finally { await db.$disconnect(); }
}
main().catch(error => { console.error(`Three-staff verification failed at ${stage} (${error instanceof Error ? error.name : "Error"}); no credentials printed.`); process.exitCode = 1; });
