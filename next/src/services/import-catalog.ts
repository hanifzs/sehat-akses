import { DomainError } from "../domain/errors";
import { facilityData, categoryData, serviceData, id, version, type Input } from "../domain/validation";
import { categoryOutline, safeSourceUrl } from "../domain/catalog";
import { transaction, type DB } from "./shared";

type Row = Record<string, string | number | null>;
export type CatalogExport = { format: "sehat-akses-catalog-v1"; timezone: "Asia/Jakarta"; facilities: Row[]; categories: Row[]; services: Row[]; facility_connections: Row[] };
function input(row: Row): Input { return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value === null ? "" : String(value)])); }
export function mysqlTime(value: string | number | null): Date {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/.test(value)) throw new DomainError("Timestamp MySQL harus waktu dinding Asia/Jakarta yang valid.");
  const date = new Date(value.replace(" ", "T") + "+07:00");
  if (!Number.isFinite(date.getTime()) || new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 19) !== value.slice(0, 19).replace(" ", "T")) throw new DomainError("Timestamp MySQL tidak valid.");
  return date;
}
function metadata(row: Row) { return { id: id(String(row.id)), rowVersion: version(String(row.row_version)), createdAt: mysqlTime(row.created_at), updatedAt: mysqlTime(row.updated_at) }; }
function evidence(row: Row) {
  return { ...input(row), verified_at: typeof row.verified_at === "string" ? row.verified_at.slice(0, 10) : "", coordinates_verified_at: typeof row.coordinates_verified_at === "string" ? row.coordinates_verified_at.slice(0, 10) : "", coordinate_confirmed: "1" };
}
export function validateCatalog(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new DomainError("Format export tidak valid.");
  const source = value as CatalogExport;
  if (source.format !== "sehat-akses-catalog-v1" || source.timezone !== "Asia/Jakarta") throw new DomainError("Versi format atau zona waktu export tidak didukung.");
  for (const key of ["facilities", "categories", "services", "facility_connections"] as const) {
    if (!Array.isArray(source[key]) || source[key].length > 100000 || source[key].some(row => !row || typeof row !== "object" || Array.isArray(row) || Object.values(row).some(item => item !== null && typeof item !== "string" && typeof item !== "number"))) throw new DomainError("Baris export tidak valid.");
    const ids = source[key].map(row => id(String(row.id)).toString());
    if (new Set(ids).size !== ids.length) throw new DomainError("ID export duplikat.");
  }
  const facilities = source.facilities.map(row => ({ ...facilityData(evidence(row)), ...metadata(row),
    verifiedAt: row.verified_at ? mysqlTime(row.verified_at) : null, coordinatesVerifiedAt: row.coordinates_verified_at ? mysqlTime(row.coordinates_verified_at) : null }));
  const categories = source.categories.map(row => ({ ...categoryData(input(row)), ...metadata(row) }));
  const ordered = categoryOutline(categories);
  const categoryMap = new Map(categories.map(row => [row.id, row]));
  const facilityMap = new Map(facilities.map(row => [row.id, row]));
  const services = source.services.map(row => {
    const data = { ...serviceData(evidence(row)), ...metadata(row), verifiedAt: row.verified_at ? mysqlTime(row.verified_at) : null };
    const facility = facilityMap.get(data.facilityId), category = categoryMap.get(data.categoryId);
    if (!facility || !category || (!data.isDemo && (facility.isDemo || category.isDemo))) throw new DomainError("Referensi kategori data layanan tidak konsisten.");
    return data;
  });
  const connections = source.facility_connections.map(row => {
    const sourceId = id(String(row.source_id)), destinationId = id(String(row.destination_id));
    const distanceKm = row.distance_km === null ? null : String(row.distance_km), sourceUrl = row.source_url === null ? null : String(row.source_url);
    if (!facilityMap.has(sourceId) || !facilityMap.has(destinationId) || sourceId === destinationId || (distanceKm !== null && (!Number.isFinite(Number(distanceKm)) || Number(distanceKm) <= 0 || !safeSourceUrl(sourceUrl)))) throw new DomainError("Hubungan fasilitas tidak valid.");
    if (![0, 1, "0", "1"].includes(row.is_demo!)) throw new DomainError("Flag kategori data koneksi tidak valid.");
    return { id: id(String(row.id)), sourceId, destinationId, distanceKm, sourceUrl, isDemo: String(row.is_demo) === "1", createdAt: mysqlTime(row.created_at) };
  });
  const unique = (keys: string[]) => { if (new Set(keys).size !== keys.length) throw new DomainError("Nama/koneksi bertabrakan setelah case-fold PostgreSQL."); };
  unique(facilities.map(row => `${row.district.toLowerCase()}:${row.name.toLowerCase()}`));
  unique(categories.map(row => `${row.parentId ?? 0n}:${row.name.toLowerCase()}`));
  unique(services.map(row => `${row.facilityId}:${row.name.toLowerCase()}`));
  unique(connections.map(row => `${row.sourceId}:${row.destinationId}`));
  return { facilities, categories: ordered.map(row => categoryMap.get(row.id)!), services, connections };
}
/** Destination must be freshly migrated and completely empty; source is never touched. */
export async function importCatalog(db: DB, source: unknown) {
  const data = validateCatalog(source);
  return transaction(db, async tx => {
    const tables = ["users", "facilities", "categories", "services", "queue_counters", "queues", "activity_logs", "facility_connections", "facility_staff", "auth_rate_limits", "sessions"] as const;
    // Identifier strings are a fixed internal allowlist, never input/file values.
    for (const table of tables) {
      const rows = await tx.$queryRawUnsafe<{ count: bigint }[]>(`SELECT COUNT(*) AS count FROM "${table}"`);
      if (BigInt(rows[0].count) !== 0n) throw new DomainError("Import ditolak: database tujuan tidak kosong. Tidak ada reset/overwrite otomatis.", 409);
    }
    for (const row of data.facilities) await tx.facility.create({ data: row });
    for (const row of data.categories) await tx.category.create({ data: row });
    for (const row of data.services) await tx.healthService.create({ data: row });
    for (const row of data.connections) await tx.facilityConnection.create({ data: row });
    for (const table of ["facilities", "categories", "services", "facility_connections"]) await tx.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('${table}','id'),COALESCE((SELECT MAX(id) FROM ${table}),1),EXISTS(SELECT 1 FROM ${table}))`);
    return { facilities: data.facilities.length, categories: data.categories.length, services: data.services.length, connections: data.connections.length };
  });
}
