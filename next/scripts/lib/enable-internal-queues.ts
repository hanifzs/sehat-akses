import assert from "node:assert/strict";
import { researchedFacilities } from "../data/verified-services-20261206";
import { actor, checkVersion, json, transaction, type Actor, type DB } from "../../src/services/shared";

// Explicit application-owner decision, NOT a capacity obtained from facility sources.
export const internalDailyCapacity = 15;
export async function enableInternalQueues(db: DB, who: Actor) {
  const ids = researchedFacilities.map(f => f.id);
  const expected = await db.healthService.findMany({ where: { facilityId: { in: ids } } });
  return transaction(db, async tx => {
    await actor(tx, who, "admin");
    const facilities = await tx.facility.findMany({ where: { id: { in: ids } } });
    const rows = await tx.healthService.findMany({ where: { facilityId: { in: ids } } });
    const pending: typeof rows = [];
    assert.equal(rows.length, 53, "Refuse unexpected catalogue scope");
    for (const source of researchedFacilities) {
      const facility = facilities.find(row => row.id === source.id);
      assert.ok(facility && facility.name === source.name && facility.type === source.type && facility.isActive && !facility.isDemo);
      for (const item of source.services) {
        const row = rows.find(row => row.facilityId === source.id && row.name === item.name);
        assert.ok(row && row.isActive && !row.isDemo && row.sourceUrl === item.sourceUrl && row.description === item.description && row.verifiedAt && row.verifiedAt <= new Date(), "Refuse missing or changed source facts");
        const before = expected.find(old => old.id === row.id); assert.ok(before); checkVersion(row, before.rowVersion);
        assert.ok(row.dailyCapacity === null || row.dailyCapacity === internalDailyCapacity, "Refuse overwriting a different quota");
        if (row.dailyCapacity === null) pending.push(row);
      }
    }
    if (!pending.length) return { changed: 0, total: rows.length, capacity: internalDailyCapacity };
    const updated = await tx.healthService.updateMany({ where: { OR: pending.map(row => ({ id: row.id, rowVersion: row.rowVersion, dailyCapacity: null })) }, data: { dailyCapacity: internalDailyCapacity, rowVersion: { increment: 1 } } });
    assert.equal(updated.count, pending.length);
    const after = await tx.healthService.findMany({ where: { id: { in: pending.map(row => row.id) } } });
    await tx.activityLog.createMany({ data: after.map(row => ({ userId: who.id, activity: "catalog.update", description: "Batas internal Antrean Sehat Akses ditetapkan pengelola aplikasi: 15 pendaftaran per layanan per hari; bukan kuota resmi fasilitas.", entityType: "services", entityId: row.id, beforeData: json(pending.find(old => old.id === row.id)), afterData: json(row), isUndoable: false })) });
    return { changed: updated.count, total: rows.length, capacity: internalDailyCapacity };
  });
}
