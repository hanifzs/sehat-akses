import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { isolatedPostgres } from "./support/postgres";
import { readStaffHistory } from "../src/services/staff-history";
import { DomainError } from "../src/domain/errors";
import { jakartaToday, addDays } from "../src/domain/queue";
import type { Actor } from "../src/services/shared";

let fixture: Awaited<ReturnType<typeof isolatedPostgres>>;
let staff: Actor, emptyStaff: Actor, admin: Actor, patient: Actor;
let activeId: bigint, archiveId: bigint, foreignId: bigint;
const yesterday = addDays(jakartaToday(), -1);
before(async () => {
  fixture = await isolatedPostgres(); const db = fixture.db;
  [staff, emptyStaff, admin, patient] = await db.user.createManyAndReturn({ data: ["petugas", "petugas", "admin", "pasien"].map((role, i) => ({ name: `History Fixture ${i}`, email: `history-${i}@example.invalid`, password: "test-only-not-a-login-hash", role: role as "petugas" | "admin" | "pasien" })) });
  const facilities = await db.facility.createManyAndReturn({ data: ["Active", "Archive", "Foreign"].map((name, i) => ({ name: `${name} History Fixture`, type: "klinik", district: "Sidoarjo", address: "Fixture only", description: "Fixture only", isActive: i !== 1 })) });
  [activeId, archiveId, foreignId] = facilities.map(row => row.id);
  const category = await db.category.create({ data: { name: "History Category" } });
  const services = await db.healthService.createManyAndReturn({ data: facilities.map(row => ({ facilityId: row.id, categoryId: category.id, name: `${row.name} Service`, dailyCapacity: 30 })) });
  await db.facilityStaff.createMany({ data: [activeId, archiveId].map(facilityId => ({ userId: staff.id, facilityId })) });
  await db.queueTicket.createMany({ data: Array.from({ length: 24 }, (_, i) => ({ userId: patient.id, facilityId: activeId, serviceId: services[0].id, queueDate: new Date(yesterday + "T00:00:00Z"), queueNumber: BigInt(i + 1), status: i % 2 ? "dibatalkan" : "selesai" })) });
  await db.queueTicket.createMany({ data: [
    { userId: patient.id, facilityId: archiveId, serviceId: services[1].id, queueDate: new Date(yesterday + "T00:00:00Z"), queueNumber: 1n, status: "selesai" },
    { userId: patient.id, facilityId: foreignId, serviceId: services[2].id, queueDate: new Date(yesterday + "T00:00:00Z"), queueNumber: 1n, status: "selesai" },
    { userId: patient.id, facilityId: activeId, serviceId: services[0].id, queueDate: new Date(jakartaToday() + "T00:00:00Z"), queueNumber: 1n, status: "menunggu" },
  ] });
}, { timeout: 60000 });
after(async () => { if (fixture) await fixture.close(); });
const denied = (promise: Promise<unknown>, status: number) => assert.rejects(promise, error => error instanceof DomainError && error.status === status);

test("Staff history rejects wrong roles, stale/inactive users and unassigned facility filters", async () => {
  const db = fixture.db;
  for (const who of [admin, patient, { ...staff, sessionVersion: staff.sessionVersion + 1 }]) await denied(readStaffHistory(db, who, {}), 403);
  await denied(readStaffHistory(db, staff, { facility_id: String(foreignId) }), 403);
  await denied(readStaffHistory(db, emptyStaff, { facility_id: String(activeId) }), 403);
  await db.user.update({ where: { id: emptyStaff.id }, data: { isActive: false } });
  try { await denied(readStaffHistory(db, emptyStaff, {}), 403); } finally { await db.user.update({ where: { id: emptyStaff.id }, data: { isActive: true } }); }
});
test("History includes only final statuses within assignments, including retained archives, without private account fields", async () => {
  const result = await readStaffHistory(fixture.db, staff, {});
  assert.equal(result.rows.length, 21);
  assert.ok(result.facilities.some(row => row.id === archiveId && !row.isActive));
  assert.ok(!result.facilities.some(row => row.id === foreignId));
  assert.ok(result.rows.every(row => ["selesai", "dibatalkan"].includes(row.status) && row.service.facility.name !== "Foreign History Fixture" && !('email' in row.user) && !('password' in row.user)));
  assert.ok(result.rows.some(row => row.service.facility.name === "Archive History Fixture"));
});
test("History date, facility, status and pagination filters preserve scope and stable ordering", async () => {
  const first = await readStaffHistory(fixture.db, staff, { facility_id: String(activeId), queue_date: yesterday });
  const second = await readStaffHistory(fixture.db, staff, { facility_id: String(activeId), queue_date: yesterday, page: "2" });
  assert.equal(first.rows.length, 21); assert.equal(second.rows.length, 4);
  assert.ok(!second.rows.some(row => first.rows.slice(0, 20).some(previous => previous.id === row.id)));
  const done = await readStaffHistory(fixture.db, staff, { facility_id: String(activeId), status: "selesai", queue_date: yesterday });
  assert.equal(done.rows.length, 12); assert.ok(done.rows.every(row => row.status === "selesai"));
  const cancelled = await readStaffHistory(fixture.db, staff, { status: "dibatalkan" });
  assert.equal(cancelled.rows.length, 12); assert.ok(cancelled.rows.every(row => row.status === "dibatalkan"));
  assert.equal((await readStaffHistory(fixture.db, staff, { queue_date: jakartaToday() })).rows.length, 0);
});
test("History rejects invalid and duplicate filters instead of widening patient access", async () => {
  for (const input of [{ status: "menunggu" }, { status: ["selesai", "dibatalkan"] }, { page: "0" }, { page: ["1", "2"] }, { queue_date: "2026-02-31" }, { queue_date: [yesterday, yesterday] }, { facility_id: "0" }, { facility_id: [String(activeId), String(foreignId)] }]) {
    await denied(readStaffHistory(fixture.db, staff, input), input.facility_id ? 400 : 422);
  }
});
test("Empty/revoked assignments never expose former facility history", async () => {
  assert.equal((await readStaffHistory(fixture.db, emptyStaff, {})).rows.length, 0);
  await fixture.db.facilityStaff.delete({ where: { userId_facilityId: { userId: staff.id, facilityId: activeId } } });
  try {
    const result = await readStaffHistory(fixture.db, staff, {});
    assert.ok(result.rows.every(row => row.service.facility.name === "Archive History Fixture"));
    await denied(readStaffHistory(fixture.db, staff, { facility_id: String(activeId) }), 403);
  } finally { await fixture.db.facilityStaff.create({ data: { userId: staff.id, facilityId: activeId } }); }
});
test("History reads do not modify tickets, counters, users, assignments or audit records", async () => {
  const db = fixture.db;
  const snapshot = async () => ({ tickets: await db.queueTicket.findMany({ orderBy: { id: "asc" } }), counters: await db.queueCounter.findMany({ orderBy: { id: "asc" } }), users: await db.user.findMany({ orderBy: { id: "asc" } }), assignments: await db.facilityStaff.findMany({ orderBy: [{ userId: "asc" }, { facilityId: "asc" }] }), logs: await db.activityLog.count() });
  const before = await snapshot(); await readStaffHistory(db, staff, {}); await readStaffHistory(db, staff, { status: "dibatalkan" });
  assert.deepEqual(await snapshot(), before);
});
