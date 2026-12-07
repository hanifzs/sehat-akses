import { test } from "node:test";
import assert from "node:assert/strict";
import { mysqlTime, validateCatalog, importCatalog, type CatalogExport } from "../src/services/import-catalog";
import { isolatedPostgres } from "./support/postgres";

function source(): CatalogExport {
  return { format: "sehat-akses-catalog-v1", timezone: "Asia/Jakarta", categories: [], services: [], facility_connections: [], facilities: [{
    id: "426", name: "DEMO — Fixture", type: "klinik", district: "Sidoarjo", address: "DEMO", description: "Fiktif", is_demo: 1, is_active: 1,
    row_version: 2, created_at: "2026-12-01 00:00:00", updated_at: "2026-12-02 13:30:00", verified_at: null, source_url: null, latitude: null, longitude: null,
    phone: null, operating_hours: null, coordinate_source_url: null, coordinates_verified_at: null,
  }] };
}
test("MySQL DATETIME converts once from Jakarta wall-time to UTC", () => {
  assert.equal(mysqlTime("2026-12-04 00:00:00").toISOString(), "2026-12-03T17:00:00.000Z");
  assert.throws(() => mysqlTime("2026-02-30 00:00:00")); assert.throws(() => mysqlTime("2026-12-04T00:00:00Z"));
});
test("Catalog validator preserves IDs and never adds missing medical facts", () => {
  const data = validateCatalog(source()); assert.equal(data.facilities[0].id, 426n);
  assert.equal(data.facilities[0].phone, null); assert.equal(data.facilities[0].latitude, null); assert.equal(data.services.length, 0);
});
test("Catalog validator rejects duplicate IDs and dangling references", () => {
  const duplicate = source(); duplicate.facilities.push(duplicate.facilities[0]); assert.throws(() => validateCatalog(duplicate));
  const orphan = source(); orphan.categories = [{ id: 1, name: "Orphan", parent_id: 999, is_demo: 1, row_version: 1, created_at: "2026-12-01 00:00:00", updated_at: "2026-12-01 00:00:00" }];
  assert.throws(() => validateCatalog(orphan));
});
test("Catalog importer is atomic, syncs sequences, rejects any nonempty destination", async () => {
  const fixture = await isolatedPostgres();
  try {
    const counts = await importCatalog(fixture.db, source()); assert.equal(counts.facilities, 1);
    const created = await fixture.db.facility.create({ data: { name: "DEMO — Sequence", district: "Taman", address: "DEMO", description: "DEMO", type: "klinik" } });
    assert.equal(created.id, 427n);
    await assert.rejects(importCatalog(fixture.db, source())); assert.equal(await fixture.db.facility.count(), 2);
    assert.equal(await fixture.db.user.count(), 0);
  } finally { await fixture.close(); }
});
