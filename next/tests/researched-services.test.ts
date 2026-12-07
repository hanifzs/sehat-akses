import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { isolatedPostgres } from "./support/postgres";
import { researchedFacilities, serviceCategories } from "../scripts/data/verified-services-20261206";
import { importResearchedServices } from "../scripts/lib/import-researched-services";
import { DomainError } from "../src/domain/errors";
import { enableInternalQueues } from "../scripts/lib/enable-internal-queues";
import { book, cancelOwn, callNext, staffStatus } from "../src/services/queues";
import { jakartaToday } from "../src/domain/queue";

let fixture: Awaited<ReturnType<typeof isolatedPostgres>>;
let owner: { id: bigint; sessionVersion: number };
before(async () => {
  fixture = await isolatedPostgres();
  owner = await fixture.db.user.create({ data: { name: "Research Fixture Admin", email: "research-admin@example.invalid", password: "test-only-not-a-login-hash", role: "admin" } });
  for (const row of researchedFacilities) await fixture.db.facility.create({ data: { id: row.id, name: row.name, type: row.type, isDemo: false, sourceUrl: "https://example.invalid/fixture", verifiedAt: new Date("2026-12-04"), address: "Fixture only", district: "Sidoarjo", description: "Isolated fixture" } });
}, { timeout: 60000 });
after(async () => { if (fixture) await fixture.close(); });

test("Research manifest has 24 hospital, 23 public-health and 6 clinic services with first-party citations", () => {
  assert.deepEqual(researchedFacilities.map(f => f.services.length), [24, 23, 6]);
  for (const facility of researchedFacilities) {
    assert.equal(new Set(facility.services.map(row => row.name)).size, facility.services.length);
    for (const item of facility.services) {
      assert.ok(item.evidence && item.description);
      assert.ok(serviceCategories.includes(item.category));
      const url = new URL(item.sourceUrl);
      assert.equal(url.protocol, "https:");
      assert.ok(["rsudrtnotopuro.sidoarjokab.go.id", "puskesmastaman.sidoarjokab.go.id", "www.threads.com", "linktr.ee"].includes(url.hostname));
    }
  }
});
test("Research import rejects non-admin and changed facility identity", async () => {
  const db = fixture.db;
  const patient = await db.user.create({ data: { name: "Fixture Patient", email: "research-patient@example.invalid", password: "test-only-not-a-login-hash" } });
  await assert.rejects(importResearchedServices(db, patient), error => error instanceof DomainError && error.status === 403);
  await db.facility.update({ where: { id: 423n }, data: { name: "Unmatched Fixture" } });
  await assert.rejects(importResearchedServices(db, owner));
  assert.equal(await db.category.count(), 0);
  await db.facility.update({ where: { id: 423n }, data: { name: researchedFacilities[0].name } });
});
test("Research import rolls back new categories and services when transactional audit fails", async () => {
  const db = fixture.db;
  await db.$executeRawUnsafe(`CREATE FUNCTION fixture_research_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.entity_type='services' THEN RAISE EXCEPTION 'fixture audit failure'; END IF; RETURN NEW; END $$`);
  await db.$executeRawUnsafe("CREATE TRIGGER fixture_research_fail BEFORE INSERT ON activity_logs FOR EACH ROW EXECUTE FUNCTION fixture_research_fail()");
  try { await assert.rejects(importResearchedServices(db, owner)); } finally { await db.$executeRawUnsafe("DROP TRIGGER fixture_research_fail ON activity_logs"); await db.$executeRawUnsafe("DROP FUNCTION fixture_research_fail()"); }
  assert.equal(await db.category.count(), 0); assert.equal(await db.healthService.count(), 0); assert.equal(await db.activityLog.count(), 0);
});
test("Research import is additive and idempotent, with NULL capacity and audit for all 53 sourced services", async () => {
  const db = fixture.db;
  const before = await db.facility.findMany({ orderBy: { id: "asc" } });
  const result = await importResearchedServices(db, owner); assert.equal(result.added, 53);
  assert.equal(await db.category.count(), 8);
  const rows = await db.healthService.findMany();
  assert.ok(rows.every(row => row.dailyCapacity === null && !row.isDemo && row.isActive && row.sourceUrl && row.verifiedAt));
  assert.equal(await db.activityLog.count({ where: { entityType: "services", activity: "catalog.create" } }), 53);
  assert.equal((await importResearchedServices(db, owner)).added, 0);
  assert.deepEqual(await db.facility.findMany({ orderBy: { id: "asc" } }), before);
  const first = rows[0];
  await db.healthService.update({ where: { id: first.id }, data: { description: "Changed by fixture administrator" } });
  await assert.rejects(importResearchedServices(db, owner));
  assert.equal((await db.healthService.findUniqueOrThrow({ where: { id: first.id } })).description, "Changed by fixture administrator");
});

test("Internal quota configuration requires admin and refuses changed facts/other quota without partial writes", async () => {
  const db = fixture.db, patient = await db.user.findUniqueOrThrow({ where: { email: "research-patient@example.invalid" } });
  await assert.rejects(enableInternalQueues(db, patient), error => error instanceof DomainError && error.status === 403);
  await assert.rejects(enableInternalQueues(db, owner));
  for (const source of researchedFacilities) for (const item of source.services) await db.healthService.updateMany({ where: { facilityId: source.id, name: item.name }, data: { description: item.description } });
  const first = await db.healthService.findFirstOrThrow();
  await db.healthService.update({ where: { id: first.id }, data: { dailyCapacity: 7 } });
  await assert.rejects(enableInternalQueues(db, owner));
  assert.equal(await db.healthService.count({ where: { dailyCapacity: 15 } }), 0);
  await db.healthService.update({ where: { id: first.id }, data: { dailyCapacity: null } });
});
test("Internal quota audit failure rolls back all 53 capacities and row versions", async () => {
  const db = fixture.db, before = await db.healthService.findMany({ orderBy: { id: "asc" } });
  await db.$executeRawUnsafe(`CREATE FUNCTION fixture_quota_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.activity='catalog.update' THEN RAISE EXCEPTION 'fixture audit failure'; END IF; RETURN NEW; END $$`);
  await db.$executeRawUnsafe("CREATE TRIGGER fixture_quota_fail BEFORE INSERT ON activity_logs FOR EACH ROW EXECUTE FUNCTION fixture_quota_fail()");
  try { await assert.rejects(enableInternalQueues(db, owner)); } finally { await db.$executeRawUnsafe("DROP TRIGGER fixture_quota_fail ON activity_logs"); await db.$executeRawUnsafe("DROP FUNCTION fixture_quota_fail()"); }
  assert.deepEqual(await db.healthService.findMany({ orderBy: { id: "asc" } }), before);
});
test("Owner-approved internal quota enables 53 services at 15 with audit, idempotence and untouched facts", async () => {
  const db = fixture.db, before = await db.healthService.findMany({ orderBy: { id: "asc" } });
  assert.equal((await enableInternalQueues(db, owner)).changed, 53);
  const after = await db.healthService.findMany({ orderBy: { id: "asc" } });
  for (const [index, row] of after.entries()) {
    const { dailyCapacity, rowVersion, updatedAt, ...facts } = row;
    const { dailyCapacity: oldCapacity, rowVersion: oldVersion, updatedAt: oldUpdatedAt, ...oldFacts } = before[index];
    assert.equal(dailyCapacity, 15); assert.equal(rowVersion, oldVersion + 1); assert.deepEqual(facts, oldFacts);
  }
  assert.equal(await db.activityLog.count({ where: { activity: "catalog.update", entityType: "services", isUndoable: false } }), 53);
  assert.equal((await enableInternalQueues(db, owner)).changed, 0);
  assert.deepEqual(await db.healthService.findMany({ orderBy: { id: "asc" } }), after);
  assert.equal(await db.queueTicket.count(), 0);
});
test("15-slot internal queue enforces concurrent capacity, identity, no number reuse and assigned FIFO", async () => {
  const db = fixture.db, date = jakartaToday(), service = await db.healthService.findFirstOrThrow();
  const patients = await db.user.createManyAndReturn({ data: Array.from({ length: 16 }, (_, i) => ({ name: `Fictional Quota Patient ${i}`, email: `quota-${i}@example.invalid`, password: "test-only-not-a-login-hash" })) });
  const results = await Promise.allSettled(patients.map(patient => book(db, patient, service.id, date)));
  assert.equal(results.filter(row => row.status === "fulfilled").length, 15);
  const rejected = results.filter(row => row.status === "rejected"); assert.equal(rejected.length, 1);
  assert.ok(rejected[0].reason instanceof DomainError && rejected[0].reason.status === 409);
  const scope = { serviceId: service.id, queueDate: new Date(date + "T00:00:00Z") };
  const rows = await db.queueTicket.findMany({ where: scope, orderBy: { queueNumber: "asc" }, include: { user: true } });
  assert.deepEqual(rows.map(row => row.queueNumber), Array.from({ length: 15 }, (_, i) => BigInt(i + 1)));
  for (const row of rows) assert.equal(row.user.name, patients.find(p => p.id === row.userId)!.name);
  const firstPatient = patients.find(p => p.id === rows[0].userId)!;
  await assert.rejects(book(db, firstPatient, service.id, date), error => error instanceof DomainError && error.status === 409);
  await cancelOwn(db, firstPatient, rows[0].id);
  const waitingPatient = patients[results.findIndex(row => row.status === "rejected")];
  const next = await book(db, waitingPatient, service.id, date);
  assert.equal((await db.queueTicket.findUniqueOrThrow({ where: { id: next } })).queueNumber, 16n);
  assert.equal(await db.queueTicket.count({ where: { ...scope, status: { not: "dibatalkan" } } }), 15);
  const staff = await db.user.create({ data: { name: "Quota Fixture Staff", email: "quota-staff@example.invalid", role: "petugas", password: "test-only-not-a-login-hash" } });
  await assert.rejects(callNext(db, staff, service.id, date, rows[1].id), error => error instanceof DomainError && error.status === 403);
  await db.facilityStaff.create({ data: { userId: staff.id, facilityId: service.facilityId } });
  await assert.rejects(callNext(db, staff, service.id, date, rows[2].id), error => error instanceof DomainError && error.status === 409);
  assert.equal(await callNext(db, staff, service.id, date, rows[1].id), rows[1].id);
  await staffStatus(db, staff, rows[1].id, "selesai");
  assert.equal((await db.queueTicket.findUniqueOrThrow({ where: { id: rows[1].id } })).status, "selesai");
});
