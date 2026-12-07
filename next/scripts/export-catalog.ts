import { createConnection, type RowDataPacket } from "mysql2/promise";
import { writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { validateCatalog } from "../src/services/import-catalog";
import { DomainError } from "../src/domain/errors";

async function main() {
  const source = process.argv[2], output = process.argv[3];
  if (!source || !/^[a-zA-Z0-9_]+$/.test(source) || !output) throw new Error("Usage: export-catalog <explicit-source-db> <private-output.json>");
  const path = resolve(output);
  if (path.toLowerCase().includes("\\public\\") || path.includes("/public/")) throw new Error("Export tidak boleh berada di public/.");
  const host = process.env.SOURCE_MYSQL_HOST ?? "127.0.0.1";
  if (!["127.0.0.1", "localhost"].includes(host)) throw new Error("Exporter ini khusus sumber MySQL lokal; tidak memakai credential hosting lama.");
  const connection = await createConnection({ host, port: Number(process.env.SOURCE_MYSQL_PORT ?? 3307), user: process.env.SOURCE_MYSQL_USER ?? "root", password: process.env.SOURCE_MYSQL_PASSWORD ?? "", database: source, dateStrings: true, supportBigNumbers: true, bigNumberStrings: true });
  try {
    await connection.query("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await connection.query("SET TRANSACTION READ ONLY");
    await connection.query("START TRANSACTION WITH CONSISTENT SNAPSHOT");
    const data: Record<string, unknown> = { format: "sehat-akses-catalog-v1", timezone: "Asia/Jakarta", exportedAt: new Date().toISOString() };
    const columns = {
      facilities: "id,name,type,address,district,phone,operating_hours,latitude,longitude,description,is_active,is_demo,source_url,verified_at,coordinate_source_url,coordinates_verified_at,row_version,created_at,updated_at",
      categories: "id,parent_id,name,description,is_demo,row_version,created_at,updated_at",
      services: "id,facility_id,category_id,name,description,daily_capacity,source_url,verified_at,row_version,is_active,is_demo,created_at,updated_at",
      facility_connections: "id,source_id,destination_id,distance_km,is_demo,source_url,created_at",
    };
    for (const [table, fields] of Object.entries(columns)) { const [rows] = await connection.query<RowDataPacket[]>(`SELECT ${fields} FROM ${table} ORDER BY id`); data[table] = rows; }
    validateCatalog(data);
    await connection.rollback(); // Explicit end of read-only snapshot, never writes source.
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(data, null, 2), { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify({ status: "read-only catalog export complete", counts: Object.fromEntries(Object.keys(columns).map(key => [key, (data[key] as unknown[]).length])), accountsExported: false }));
  } finally { await connection.end(); }
}
main().catch(error => { const code = error && typeof error === "object" && "code" in error ? String(error.code).replace(/[^A-Z0-9_]/g, "") : "VALIDATION"; console.error(error instanceof DomainError ? error.message : `Export belum berhasil (${code}). Periksa akses MySQL lokal/path output. Tidak ada perubahan sumber atau credential ditampilkan.`); process.exitCode = 1; });
