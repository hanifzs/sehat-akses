import { isolatedPostgres } from "../tests/support/postgres";
import { importCatalog } from "../src/services/import-catalog";
import { readFile, mkdtemp, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { hash } from "bcryptjs";
import { spawn } from "node:child_process";
import { once } from "node:events";

async function main() {
  if (process.env.VERCEL) throw new Error("Local preview is never allowed on hosting.");
  const source = process.argv[2]; if (!source) throw new Error("Private catalog export path is required; no fallback seed.");
  const data = JSON.parse(await readFile(source, "utf8"));
  const fixture = await isolatedPostgres();
  const counts = await importCatalog(fixture.db, data);
  const privateRoot = join(process.env.LOCALAPPDATA!, "Temp", "opencode");
  const folder = await mkdtemp(join(privateRoot, "sehat-next-local-"));
  const users = [];
  for (const role of ["admin", "petugas", "pasien"] as const) {
    const password = "Local" + randomBytes(18).toString("hex"), email = `${role}@preview.example.invalid`;
    const user = await fixture.db.user.create({ data: { name: `Preview ${role}`, email, role, password: await hash(password, 12) } });
    if (role === "petugas") {
      const facility = await fixture.db.facility.findFirst({ where: { isActive: true, services: { some: { isActive: true } } }, orderBy: { id: "asc" } });
      if (facility) await fixture.db.facilityStaff.create({ data: { userId: user.id, facilityId: facility.id } });
    }
    users.push({ role, email, password });
  }
  const base = "http://127.0.0.1:3095";
  await writeFile(join(folder, "accounts.private.json"), JSON.stringify({ warning: "LOCAL ONLY: random ephemeral accounts, never deploy or publish this file", url: base, accounts: users }, null, 2), { flag: "wx", mode: 0o600 });
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3095"], { env: { ...process.env, APP_ENV: "local", APP_URL: base, AUTH_SECRET: randomBytes(48).toString("hex"), DATABASE_URL: fixture.url, DIRECT_URL: fixture.url }, stdio: "inherit" });
  console.log(JSON.stringify({ localPreview: base, catalog: counts, credentialFile: join(folder, "accounts.private.json"), database: "Isolated in-memory PostgreSQL; changes lost when preview stops; source MySQL untouched." }));
  const stop = () => child.kill(); process.on("SIGINT", stop); process.on("SIGTERM", stop);
  await once(child, "exit"); await fixture.close();
}
main().catch(() => { console.error("Local preview failed. Check private catalog path and availability of port 3095. No credential is printed."); process.exitCode = 1; });
