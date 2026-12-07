import { parse } from "dotenv";
import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { Client, escapeLiteral } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "../src/server/environment";
import { importCatalog } from "../src/services/import-catalog";
import { transaction, audit } from "../src/services/shared";

async function main() {
  const [envPath, catalogPath] = process.argv.slice(2);
  if (!envPath || !catalogPath || !process.argv.includes("--new-sehat-akses-staging")) throw new Error("Explicit staging acknowledgement required.");
  const env = parse(await readFile(envPath)), catalog = JSON.parse(await readFile(catalogPath, "utf8"));
  const options = postgresConnection(env.DIRECT_URL, true);
  const direct = new PrismaClient({ adapter: new PrismaPg(options), log: [] });
  try {
    const tables = await direct.$queryRaw<{ name: string }[]>`SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public'`;
    if (tables.length) throw new Error("Staging database must be new/entirely empty; no reset or overwrite.");
  } finally { await direct.$disconnect(); }
  const child = spawn(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let output = ""; child.stdout.on("data", b => { output += b; }); child.stderr.on("data", b => { output += b; });
  const [code] = await once(child, "exit");
  await writeFile(envPath + ".migration.log", output, { mode: 0o600 });
  if (code !== 0) throw new Error("Migration failed, see private log.");
  const db = new PrismaClient({ adapter: new PrismaPg(options), log: [] });
  try {
    const counts = await importCatalog(db, catalog);
    console.log(JSON.stringify({ stagingCatalog: counts, importedAccounts: false }));
    // New random credentials, never reuse PHP/default/fixture passwords. These
    // are for private staging verification, not a production patient transfer.
    const accounts = [];
    for (const role of ["admin", "petugas", "pasien"] as const) {
      const password = "Stage" + randomBytes(24).toString("hex"), email = `${role}@staging.example.invalid`;
      const encoded = await hash(password, 12);
      const user = await transaction(db, async tx => {
        const row = await tx.user.create({ data: { name: `Penguji staging ${role}`, email, role, password: encoded } });
        await audit(tx, row.id, "account.provision.staging"); return row;
      });
      if (role === "petugas") {
        const facility = await db.facility.findFirst({ where: { isDemo: true, isActive: true, services: { some: { isActive: true } } }, orderBy: { id: "asc" } });
        if (facility) await db.facilityStaff.create({ data: { userId: user.id, facilityId: facility.id } });
      }
      accounts.push({ role, email, password });
    }
    await writeFile(envPath + ".accounts.json", JSON.stringify({ warning: "Private staging verification only. Not public/default accounts; no real patient data.", accounts }, null, 2), { flag: "wx", mode: 0o600 });
    const client = new Client(options); await client.connect();
    const runtimePassword = randomBytes(32).toString("hex");
    try {
      await client.query("BEGIN");
      // Fixed role identifier and CSPRNG-generated hex, not arbitrary form SQL.
      await client.query(`CREATE ROLE sehat_akses_runtime LOGIN PASSWORD ${escapeLiteral(runtimePassword)} NOSUPERUSER NOCREATEDB NOCREATEROLE`);
      await client.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
      await client.query("GRANT USAGE ON SCHEMA public TO sehat_akses_runtime");
      await client.query("GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO sehat_akses_runtime");
      await client.query("REVOKE ALL ON TABLE _prisma_migrations FROM sehat_akses_runtime");
      await client.query("GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO sehat_akses_runtime");
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { await client.end(); }
    const runtimeUrl = new URL(env.DATABASE_URL); runtimeUrl.username = "sehat_akses_runtime"; runtimeUrl.password = runtimePassword;
    const runtimeEnv = { DATABASE_URL: runtimeUrl.href, AUTH_SECRET: randomBytes(48).toString("hex"), APP_ENV: "production", APP_URL: "https://sehat-akses-staging.vercel.app", APP_TIMEZONE: "Asia/Jakarta" };
    await writeFile(envPath + ".runtime.env", Object.entries(runtimeEnv).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join("\n") + "\n", { flag: "wx", mode: 0o600 });
    const runtime = new PrismaClient({ adapter: new PrismaPg(postgresConnection(runtimeUrl.href, true)), log: [] });
    try {
      console.log(JSON.stringify({ runtimeFacilities: await runtime.facility.count(), runtimeUsers: await runtime.user.count(), restrictedRuntimeRole: true }));
      const privilege = await runtime.$queryRaw<{ ddl: boolean; migrations: boolean }[]>`SELECT has_schema_privilege(current_user,'public','CREATE') AS ddl,has_table_privilege(current_user,'public._prisma_migrations','SELECT') AS migrations`;
      if (privilege[0].ddl || privilege[0].migrations) throw new Error("Runtime privilege boundary failed.");
    } finally { await runtime.$disconnect(); }
    console.log("Staging ready. Private accounts/runtime env stored beside private source env. No secrets printed or copied into public/repository.");
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("Staging preparation failed safely. Inspect private configuration/database status; never rerun with reset/overwrite. No credential printed."); process.exitCode = 1; });
