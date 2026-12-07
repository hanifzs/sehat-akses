import { config } from "dotenv";
import { defineConfig } from "prisma/config";
import { postgresConnection } from "./src/server/environment";

// CLI and Next use the same local file. Process/Vercel env always wins.
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

// Fail closed for commands that contact a database. The fallback below is ONLY
// for offline generate/validate/diff, never a silent deployment target.
const onlineMigration = process.argv.includes("migrate") &&
  ["deploy", "status", "dev", "reset", "resolve"].some(command => process.argv.includes(command));
if (onlineMigration) {
  if (!process.env.DIRECT_URL) throw new Error("DIRECT_URL wajib diisi secara privat sebelum mengakses database migrasi.");
  postgresConnection(process.env.DIRECT_URL, process.env.NODE_ENV === "production");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Build/generate/validate do not open a connection. Deployment requires DIRECT_URL.
  datasource: { url: process.env.DIRECT_URL ?? "postgresql://unused:unused@127.0.0.1:5432/sehat_akses_not_configured" },
});
