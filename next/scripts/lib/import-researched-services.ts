import assert from "node:assert/strict";
import type { Category } from "../../src/generated/prisma/client";
import { researchedFacilities, reviewedAt, serviceCategories } from "../data/verified-services-20261206";
import { serviceData } from "../../src/domain/validation";
import { actor, audit, checkVersion, json, transaction, type Actor, type DB } from "../../src/services/shared";

/** Additive, idempotent import. Never edits existing services, facilities or history. */
export async function importResearchedServices(db: DB, who: Actor) {
  const expected = await db.facility.findMany({ where: { id: { in: researchedFacilities.map(f => f.id) } } });
  return transaction(db, async tx => {
    await actor(tx, who, "admin");
    assert.ok(new Date(reviewedAt) <= new Date(), "Research date must not be in the future");
    for (const source of researchedFacilities) {
      const row = await tx.facility.findUniqueOrThrow({ where: { id: source.id } });
      const before = expected.find(f => f.id === source.id); assert.ok(before);
      checkVersion(row, before.rowVersion);
      assert.equal(row.name, source.name); assert.equal(row.type, source.type);
      assert.ok(row.isActive && !row.isDemo, "Expected real active facility");
    }
    const rootName = "Pelayanan fasilitas";
    let root = await tx.category.findFirst({ where: { name: rootName, parentId: null } });
    if (!root) {
      root = await tx.category.create({ data: { name: rootName, description: "Pengelompokan editorial layanan direktori berdasarkan jenis pelayanan.", isDemo: false } });
      await audit(tx, who.id, "catalog.create", "categories", root.id, null, root);
    }
    assert.equal(root.isDemo, false);
    const categories = new Map<string, bigint>();
    for (const name of serviceCategories) {
      let category: Category | null = await tx.category.findFirst({ where: { parentId: root.id, name } });
      if (!category) {
        category = await tx.category.create({ data: { parentId: root.id, name, isDemo: false } });
        await audit(tx, who.id, "catalog.create", "categories", category.id, null, category);
      }
      assert.equal(category.isDemo, false); categories.set(name, category.id);
    }
    const pending = [];
    const existingServices = await tx.healthService.findMany({ where: { facilityId: { in: researchedFacilities.map(f => f.id) } } });
    for (const source of researchedFacilities) for (const item of source.services) {
      assert.ok(item.evidence.length > 0);
      const data = serviceData({ name: item.name, description: item.description, category_id: String(categories.get(item.category)), facility_id: String(source.id), daily_capacity: "", source_url: item.sourceUrl, verified_at: "2026-12-06", is_demo: "0", is_active: "1" });
      const existing = existingServices.find(row => row.facilityId === source.id && row.name === item.name);
      if (existing) {
        for (const key of Object.keys(data) as (keyof typeof data)[]) assert.deepEqual(json(existing[key]), json(data[key]), "Existing service differs; refuse overwrite");
      } else pending.push(data);
    }
    const created = pending.length ? await tx.healthService.createManyAndReturn({ data: pending }) : [];
    if (created.length) await tx.activityLog.createMany({ data: created.map(row => ({ userId: who.id, activity: "catalog.create", description: "Penambahan informasi layanan dengan sumber; tanpa kuota antrean.", entityType: "services", entityId: row.id, afterData: json(row), isUndoable: false })) });
    return { added: created.length, total: researchedFacilities.reduce((count, f) => count + f.services.length, 0), ids: created.map(row => row.id) };
  });
}
