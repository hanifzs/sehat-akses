import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { directory, filters, categoryOutline } from "../src/domain/catalog";
import { exploreRelationships } from "../src/domain/relationships";

// PostgreSQL WASM in memory: never opens MySQL/Neon or uses any .env setting.
const db = new PGlite();
before(async () => {
  await db.waitReady;
  for (const file of ["202612040001_initial", "202612040002_invariants", "202612060001_information_services"]) {
    await db.exec(await readFile(new URL(`../prisma/migrations/${file}/migration.sql`, import.meta.url), "utf8"));
  }
  await db.exec(`
    INSERT INTO users(id,name,email,password,role) VALUES
      (1,'Fixture A','a@example.invalid','test-only-not-a-login-hash','pasien'),
      (2,'Fixture B','b@example.invalid','test-only-not-a-login-hash','pasien'),
      (3,'Fixture Admin','admin@example.invalid','test-only-not-a-login-hash','admin');
    INSERT INTO facilities(id,name,type,address,district,description) VALUES
      (1,'DEMO A','klinik','DEMO — alamat tidak tersedia','Sidoarjo','Fiktif untuk uji'),
      (2,'DEMO B','puskesmas','DEMO — alamat tidak tersedia','Taman','Fiktif untuk uji');
    INSERT INTO categories(id,parent_id,name) VALUES (1,NULL,'Umum'), (2,1,'Anak');
    INSERT INTO services(id,facility_id,category_id,name,daily_capacity) VALUES
      (1,1,1,'DEMO Konsultasi',2), (2,2,2,'DEMO Anak',2);
    INSERT INTO queues(id,user_id,facility_id,service_id,queue_date,queue_number)
      VALUES (1,1,1,1,'2026-12-04',1);
    INSERT INTO facility_connections(id,source_id,destination_id) VALUES (1,1,2);
  `);
  // Explicit IDs do not advance PostgreSQL sequences (also essential at cutover).
  for (const table of ["users", "facilities", "categories", "services", "queues", "facility_connections"]) {
    await db.exec(`SELECT setval(pg_get_serial_sequence('${table}','id'), (SELECT MAX(id) FROM ${table}))`);
  }
});
after(async () => { await db.close(); });

async function rejected(sql: string, code: string | string[]): Promise<void> {
  await assert.rejects(db.exec(sql), (error: unknown) => typeof error === "object" && error !== null && "code" in error && (Array.isArray(code) ? code.includes(String(error.code)) : error.code === code));
}

test("PostgreSQL migration creates 11 tables, no hidden generated columns", async () => {
  const tables = await db.query<{ table_name: string }>("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
  assert.equal(tables.rows.length, 11);
  const columns = await db.query<{ table_name: string; column_name: string }>("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'");
  assert.equal(columns.rows.length, 97); // 93 old - 2 derived + 6 session fields
  assert.equal(columns.rows.some(row => ["parent_scope", "active_user_id"].includes(row.column_name)), false);
});
test("Every nonderived MySQL column has a PostgreSQL mapping", async () => {
  const mysql = await readFile(new URL("../../database/sehat_akses.sql", import.meta.url), "utf8");
  const columns = await db.query<{ table_name: string; column_name: string }>("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'");
  const pg = new Set(columns.rows.map(row => `${row.table_name}.${row.column_name}`));
  let checked = 0;
  for (const table of mysql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\) ENGINE=/g)) {
    for (const column of table[2].matchAll(/^    (\w+) (?:BIGINT|VARCHAR|ENUM|TINYINT|INT|SMALLINT|DATETIME|DATE|DECIMAL|TEXT|JSON|CHAR)\b/gm)) {
      if (["parent_scope", "active_user_id"].includes(column[1])) continue;
      assert.ok(pg.has(`${table[1]}.${column[1]}`), `Missing ${table[1]}.${column[1]}`); checked++;
    }
  }
  assert.equal(checked, 91);
});

test("Information-service migration preserves old quotas and represents unknown capacity with NULL", async () => {
  const old = await db.query<{ daily_capacity: number }>("SELECT daily_capacity FROM services WHERE id=1");
  assert.equal(old.rows[0].daily_capacity, 2);
  const created = await db.query<{ daily_capacity: number | null }>("INSERT INTO services(facility_id,category_id,name) VALUES(1,1,'Information only') RETURNING daily_capacity");
  assert.equal(created.rows[0].daily_capacity, null);
  await rejected("INSERT INTO services(facility_id,category_id,name,daily_capacity) VALUES(1,1,'Invalid zero capacity',0)", "23514");
});
test("Role enum rejects privilege typos; registration default is patient", async () => {
  await rejected("INSERT INTO users(name,email,password,role) VALUES('Bad','role@example.invalid','test','superadmin')", "22P02");
  const result = await db.query<{ column_default: string }>("SELECT column_default FROM information_schema.columns WHERE table_name='users' AND column_name='role'");
  assert.ok(result.rows[0].column_default.includes("pasien"));
});
test("Email uniqueness is case-insensitive", async () => {
  await rejected("INSERT INTO users(name,email,password) VALUES('Bad','A@EXAMPLE.INVALID','test')", "23505");
});
test("Positive IDs/version invariants replace MySQL unsigned", async () => {
  await rejected("UPDATE users SET row_version=0 WHERE id=1", "23514");
  await rejected("INSERT INTO categories(id,name) VALUES(-1,'Negative')", "23514");
});
test("Category root siblings unique despite NULL parent", async () => {
  await rejected("INSERT INTO categories(name) VALUES('UMUM')", "23505");
});
test("Category orphan/self-parent rejected in database", async () => {
  await rejected("UPDATE categories SET parent_id=999 WHERE id=2", "23503");
  await rejected("UPDATE categories SET parent_id=id WHERE id=2", "23514");
});
test("Category Tree + recursive outline consumes actual PostgreSQL rows", async () => {
  const rows = await db.query<{ id: string; parent_id: string | null; name: string }>("SELECT id,parent_id,name FROM categories ORDER BY id");
  const outline = categoryOutline(rows.rows.map(row => ({ id: BigInt(row.id), parentId: row.parent_id === null ? null : BigInt(row.parent_id), name: row.name })));
  assert.deepEqual(outline.map(row => row.path), ["Umum", "Umum / Anak"]);
});
test("Facility evidence required for non-DEMO and coordinates", async () => {
  await rejected("UPDATE facilities SET is_demo=false WHERE id=1", "23514");
  await rejected("UPDATE facilities SET latitude=-7 WHERE id=1", "23514");
  await rejected("UPDATE facilities SET latitude=-7,longitude=112 WHERE id=1", "23514");
});
test("Facility coordinate ranges cannot be bypassed by direct SQL", async () => {
  await rejected("UPDATE facilities SET latitude=91,longitude=112,coordinate_source_url='https://example.invalid',coordinates_verified_at=now() WHERE id=1", "23514");
});
test("Facility catalogue uniqueness remains case-insensitive", async () => {
  await rejected("INSERT INTO facilities(name,type,address,district,description) VALUES('demo a','klinik','DEMO','SIDOARJO','DEMO')", "23505");
});
test("Service quota and non-DEMO evidence database constraints", async () => {
  await rejected("UPDATE services SET daily_capacity=0 WHERE id=1", "23514");
  await rejected("UPDATE services SET daily_capacity=10001 WHERE id=1", "23514");
  await rejected("UPDATE services SET is_demo=false WHERE id=1", "23514");
});
test("Composite service/facility foreign key rejects cross-scope tickets", async () => {
  await rejected("INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number) VALUES(2,2,1,'2026-12-04',9)", "23503");
});
test("Partial unique active booking rejects duplicate even with a new number", async () => {
  await rejected("INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number) VALUES(1,1,1,'2026-12-04',2)", "23505");
});
test("Queue numbers remain unique including canceled history", async () => {
  await rejected("INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number,status) VALUES(2,1,1,'2026-12-04',1,'dibatalkan')", "23505");
});
test("Cancellation frees active booking but does not allow number reuse", async () => {
  await db.exec("BEGIN; UPDATE queues SET status='dibatalkan' WHERE id=1;");
  try {
    await db.exec("INSERT INTO queues(id,user_id,facility_id,service_id,queue_date,queue_number) VALUES(50,1,1,1,'2026-12-04',2)");
    const result = await db.query<{ count: string }>("SELECT COUNT(*) FROM queues WHERE user_id=1"); assert.equal(Number(result.rows[0].count), 2);
  } finally { await db.exec("ROLLBACK"); }
});
test("Single called ticket constraint across distinct patients", async () => {
  await db.exec("BEGIN; UPDATE queues SET status='dipanggil' WHERE id=1;");
  try {
    await rejected("INSERT INTO queues(user_id,facility_id,service_id,queue_date,queue_number,status) VALUES(2,1,1,'2026-12-04',2,'dipanggil')", "23505");
  } finally { await db.exec("ROLLBACK"); }
});
test("Queue counter preserves unsigned integer range", async () => {
  await rejected("INSERT INTO queue_counters(facility_id,service_id,counter_date,last_number) VALUES(1,1,'2026-12-04',-1)", "23514");
});
test("Foreign-key RESTRICT protects user/catalogue/history", async () => {
  // PostgreSQL versions may distinguish RESTRICT violation (23001) from a
  // foreign-key violation (23503). Both must refuse deletion, never cascade.
  await rejected("DELETE FROM users WHERE id=1", ["23503", "23001"]); await rejected("DELETE FROM services WHERE id=1", ["23503", "23001"]);
  await rejected("DELETE FROM facilities WHERE id=1", ["23503", "23001"]); await rejected("DELETE FROM categories WHERE id=1", ["23503", "23001"]);
});
test("Graph self-edge/unknown endpoint/unsourced weight cannot be inserted", async () => {
  await rejected("INSERT INTO facility_connections(source_id,destination_id) VALUES(1,1)", "23514");
  await rejected("INSERT INTO facility_connections(source_id,destination_id) VALUES(1,999)", "23503");
  await rejected("UPDATE facility_connections SET distance_km=3 WHERE id=1", "23514");
});
test("Graph/BFS/DFS consume actual PostgreSQL relationship rows", async () => {
  const vertices = await db.query<{ id: string; name: string }>("SELECT id,name FROM facilities ORDER BY id");
  const edges = await db.query<{ source_id: string; destination_id: string }>("SELECT source_id,destination_id FROM facility_connections");
  for (const algorithm of ["bfs", "dfs"]) {
    const result = exploreRelationships(vertices.rows.map(r => ({ ...r, id: BigInt(r.id) })), edges.rows.map(r => ({ sourceId: BigInt(r.source_id), destinationId: BigInt(r.destination_id), distanceKm: null, sourceUrl: null, isDemo: true })), 1n, algorithm);
    assert.deepEqual(result.visitOrder, [1n, 2n]);
  }
});
test("Directory LinkedList consumes public-safe PostgreSQL fixture rows", async () => {
  const rows = await db.query<{ id: string; name: string; district: string; address: string; type: "klinik" | "puskesmas"; is_demo: boolean }>("SELECT id,name,district,address,type,is_demo FROM facilities ORDER BY id");
  const result = directory(rows.rows.map(r => ({ ...r, id: BigInt(r.id), isDemo: r.is_demo, services: [] })), filters({ district: "Taman" }));
  assert.equal(result.total, 1); assert.equal(result.facilities[0].id, 2n); assert.equal(result.engine, "LinkedList.searchAll");
});
test("Audit failure rolls back ticket and counter in same transaction", async () => {
  await db.exec("BEGIN");
  try {
    await db.exec("INSERT INTO queue_counters(id,facility_id,service_id,counter_date,last_number) VALUES(40,1,1,'2026-12-05',1)");
    await db.exec("INSERT INTO queues(id,user_id,facility_id,service_id,queue_date,queue_number) VALUES(40,1,1,1,'2026-12-05',1)");
    await rejected("INSERT INTO activity_logs(user_id,activity,description) VALUES(999,'queue.book','test')", "23503");
  } finally { await db.exec("ROLLBACK"); }
  const result = await db.query<{ count: string }>("SELECT COUNT(*) FROM queues WHERE id=40 UNION ALL SELECT COUNT(*) FROM queue_counters WHERE id=40");
  assert.deepEqual(result.rows.map(r => Number(r.count)), [0, 0]);
});
test("Undo flag requires own catalogue update snapshot contract in SQL", async () => {
  await rejected("INSERT INTO activity_logs(user_id,activity,description,is_undoable) VALUES(3,'queue.book','test',true)", "23514");
});
test("Sessions require hash rather than raw token and valid expiry", async () => {
  await rejected("INSERT INTO sessions(token_hash,user_id,session_version,expires_at) VALUES('rawtoken',1,1,now()+interval '8 hours')", "23514");
  await rejected("INSERT INTO sessions(token_hash,user_id,session_version,expires_at) VALUES(repeat('a',64),1,1,now()-interval '1 second')", "23514");
});
test("Rate limiter attempts cannot become negative", async () => {
  await rejected("INSERT INTO auth_rate_limits(key_hash,attempts,expires_at) VALUES(repeat('b',64),-1,now())", "23514");
});
