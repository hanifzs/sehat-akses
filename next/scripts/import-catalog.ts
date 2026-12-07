import { config } from "dotenv";
import { readFile, stat } from "node:fs/promises";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { postgresConnection } from "../src/server/environment";
import { validateCatalog, importCatalog } from "../src/services/import-catalog";

async function main() {
  config({ path: ".env.local", quiet: true }); config({ path: ".env", quiet: true });
  const path = process.argv[2]; if (!path || (await stat(path)).size > 32 * 1024 * 1024) throw new Error("Private input file required, max 32MB.");
  const source = JSON.parse(await readFile(path, "utf8")), data = validateCatalog(source);
  console.log(JSON.stringify({ validated: true, counts: { facilities: data.facilities.length, categories: data.categories.length, services: data.services.length, connections: data.connections.length } }));
  if (!process.argv.includes("--apply-empty-database")) { console.log("Dry-run only. No database connection or mutation."); return; }
  const db = new PrismaClient({ adapter: new PrismaPg(postgresConnection(process.env.DIRECT_URL, process.env.VERCEL === "1" || process.env.APP_ENV !== "local")), log: [] });
  try { console.log(JSON.stringify({ imported: await importCatalog(db, source) })); } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("Import ditolak/gagal. Periksa input, DIRECT_URL, validasi, dan syarat tujuan kosong; tidak ada reset otomatis. Credential tidak ditampilkan."); process.exitCode = 1; });
