import { DomainError } from "../domain/errors";
import { assertCategoryParent } from "../domain/catalog";
import { facilityData, categoryData, serviceData, version, type Input } from "../domain/validation";
import { jakartaToday } from "../domain/queue";
import { selectUndo } from "../domain/undo";
import { actor, audit, checkVersion, json, transaction, type Actor, type DB, type Tx } from "./shared";

/** Services shown in the public directory: active, sourced and verified (or internal demo fixtures). */
export const publicServiceWhere = { isActive: true, OR: [{ isDemo: true }, { sourceUrl: { not: null }, verifiedAt: { not: null } }] };

export const entities = ["facilities", "categories", "services"] as const;
export type Entity = typeof entities[number];
export function entity(value: string): Entity {
  if (!entities.some(item => item === value)) throw new DomainError("Jenis katalog tidak dikenal.", 400);
  return value as Entity;
}
const fields: Record<Entity, Record<string, string>> = {
  facilities: { name: "name", description: "description", type: "type", district: "district", address: "address", phone: "phone", operatingHours: "operating_hours", isActive: "is_active", isDemo: "is_demo", sourceUrl: "source_url", verifiedAt: "verified_at", latitude: "latitude", longitude: "longitude", coordinateSourceUrl: "coordinate_source_url", coordinatesVerifiedAt: "coordinates_verified_at" },
  categories: { name: "name", description: "description", isDemo: "is_demo", parentId: "parent_id" },
  services: { name: "name", description: "description", isActive: "is_active", isDemo: "is_demo", sourceUrl: "source_url", verifiedAt: "verified_at", facilityId: "facility_id", categoryId: "category_id", dailyCapacity: "daily_capacity" },
};
export function catalogInput(kind: Entity, value: unknown): Input {
  const row = json(value) as Record<string, unknown>;
  const input: Input = { coordinate_confirmed: "1" };
  for (const [key, field] of Object.entries(fields[kind])) {
    const item = row[key];
    input[field] = item == null ? "" : typeof item === "boolean" ? item ? "1" : "0" : key.endsWith("At") ? jakartaToday(new Date(String(item))) : String(item);
  }
  if (row.rowVersion) input.row_version = String(row.rowVersion);
  return input;
}
async function find(tx: Tx, kind: Entity, id: bigint) {
  if (kind === "facilities") return tx.facility.findUnique({ where: { id } });
  if (kind === "categories") return tx.category.findUnique({ where: { id } });
  return tx.healthService.findUnique({ where: { id } });
}
async function save(tx: Tx, kind: Entity, input: Input, id: bigint | null) {
  if (kind === "facilities") {
    const data = facilityData(input);
    return id ? tx.facility.update({ where: { id }, data: { ...data, rowVersion: { increment: 1 } } }) : tx.facility.create({ data });
  }
  if (kind === "categories") {
    const data = categoryData(input), rows = await tx.category.findMany({ orderBy: { id: "asc" } });
    assertCategoryParent(rows, data.parentId, id);
    return id ? tx.category.update({ where: { id }, data: { ...data, rowVersion: { increment: 1 } } }) : tx.category.create({ data });
  }
  const data = serviceData(input);
  const facility = await tx.facility.findUnique({ where: { id: data.facilityId } });
  const category = await tx.category.findUnique({ where: { id: data.categoryId } });
  if (!facility || !category) throw new DomainError("Fasilitas atau kategori tidak ditemukan.");
  if (!data.isDemo && (facility.isDemo || category.isDemo)) throw new DomainError("Kategori data layanan harus mengikuti fasilitas dan kategorinya.");
  return id ? tx.healthService.update({ where: { id }, data: { ...data, rowVersion: { increment: 1 } } }) : tx.healthService.create({ data });
}
export async function saveCatalog(db: DB, who: Actor, kind: Entity, input: Input, id: bigint | null) {
  return transaction(db, async tx => {
    await actor(tx, who, "admin");
    const before = id ? await find(tx, kind, id) : null;
    if (id) checkVersion(before, version(input.row_version));
    const after = await save(tx, kind, input, id);
    await audit(tx, who.id, id ? "catalog.update" : "catalog.create", kind, after.id, before, after, !!id && kind !== "categories");
    return after.id;
  });
}
export async function deleteCatalog(db: DB, who: Actor, kind: Entity, id: bigint, expected: number) {
  return transaction(db, async tx => {
    await actor(tx, who, "admin");
    const before = await find(tx, kind, id); checkVersion(before, expected);
    if (kind === "facilities") await tx.facility.delete({ where: { id } });
    else if (kind === "categories") await tx.category.delete({ where: { id } });
    else await tx.healthService.delete({ where: { id } });
    await audit(tx, who.id, "catalog.delete", kind, id, before, null);
  });
}
function sameState(kind: Entity, left: unknown, right: unknown) {
  const a = json(left) as Record<string, unknown>, b = json(right) as Record<string, unknown>;
  return [...Object.keys(fields[kind]), "id", "createdAt"].every(key => key in a && key in b && a[key] === b[key]);
}
export async function undoCatalog(db: DB, who: Actor, expectedId: bigint) {
  return transaction(db, async tx => {
    await actor(tx, who, "admin");
    const pending = await tx.activityLog.findMany({ where: { userId: who.id, isUndoable: true, undoneAt: null }, orderBy: { id: "desc" } });
    const entry = selectUndo(pending, who.id, expectedId);
    if (!entry.entityId || !entry.beforeData || !entry.afterData || !["facilities", "services"].includes(entry.entityType ?? "")) throw new DomainError("Snapshot undo tidak valid.", 409);
    const kind = entity(entry.entityType!);
    const before = entry.beforeData as Record<string, unknown>;
    const current = await find(tx, kind, entry.entityId);
    if (!current || current.rowVersion !== entry.undoExpectedVersion || !sameState(kind, current, entry.afterData) || before.id !== entry.entityId.toString()) throw new DomainError("Data berubah atau snapshot tidak sesuai. Undo ditolak.", 409);
    const input = catalogInput(kind, before);
    const after = await save(tx, kind, input, entry.entityId);
    if (!sameState(kind, after, before)) throw new DomainError("Snapshot lama memerlukan normalisasi; undo dibatalkan tanpa perubahan.", 409);
    await tx.activityLog.update({ where: { id: entry.id }, data: { undoneAt: new Date() } });
    await audit(tx, who.id, "catalog.undo", kind, entry.entityId, current, after);
    const predecessor = pending.find(row => row.id < entry.id && row.entityType === kind && row.entityId === entry.entityId);
    if (predecessor && predecessor.undoExpectedVersion === before.rowVersion && predecessor.afterData && sameState(kind, after, predecessor.afterData)) {
      await tx.activityLog.update({ where: { id: predecessor.id }, data: { undoExpectedVersion: after.rowVersion } });
    }
    return after.id;
  });
}
