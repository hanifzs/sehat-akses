import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { readdir, readFile } from "node:fs/promises";
import { postgresConnection } from "../../src/server/environment";

export async function isolatedPostgres() {
  if (process.env.PRISMA_TEST_DATABASE_URL) {
    if (process.env.PRISMA_TEST_EMPTY_BRANCH !== "sehat-akses-verification-20261204") throw new Error("Explicit disposable branch acknowledgement required.");
    const url = process.env.PRISMA_TEST_DATABASE_URL;
    const db = new PrismaClient({ adapter: new PrismaPg(postgresConnection(url, true)), log: [] });
    // Remote tests are opt-in and refuse all retained/nonempty application data.
    const counts = await db.$queryRaw<{ table_name: string; count: bigint }[]>`SELECT 'users' AS table_name, COUNT(*) AS count FROM users UNION ALL SELECT 'facilities', COUNT(*) FROM facilities UNION ALL SELECT 'activity_logs',COUNT(*) FROM activity_logs`;
    if (counts.some(row => row.count !== 0n)) { await db.$disconnect(); throw new Error("Disposable remote verification database is not empty; tests refused."); }
    return { db, url, engine: null, async close() { await db.$disconnect(); } };
  }
  const engine = await PGlite.create();
  const root = new URL("../../prisma/migrations/", import.meta.url);
  for (const file of (await readdir(root)).filter(name => /^\d/.test(name)).sort()) {
    await engine.exec(await readFile(new URL(`${file}/migration.sql`, root), "utf8"));
  }
  const server = new PGLiteSocketServer({ db: engine, host: "127.0.0.1", port: 0, maxConnections: 10 });
  await server.start();
  const url = `postgresql://postgres:fixture@${server.getServerConn()}/postgres`;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 3 }), log: [] });
  return { db, url, engine, async close() { await db.$disconnect(); await server.stop(); await engine.close(); } };
}
