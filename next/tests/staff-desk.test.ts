import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { isolatedPostgres } from "./support/postgres";
import { readStaffDesk } from "../src/services/staff-desk";
import { DomainError } from "../src/domain/errors";
import { jakartaToday, addDays } from "../src/domain/queue";
import type { Actor } from "../src/services/shared";

let fixture: Awaited<ReturnType<typeof isolatedPostgres>>;
let staff: Actor, emptyStaff: Actor, admin: Actor, patient: Actor;
let serviceId: bigint, archiveId: bigint, foreignId: bigint;
before(async () => {
  fixture = await isolatedPostgres(); const db = fixture.db;
  const users = await db.user.createManyAndReturn({ data: ["petugas", "petugas", "admin", "pasien"].map((role, i) => ({ name: `Desk Fixture ${i}`, email: `desk-${i}@example.invalid`, password: "test-only-not-a-login-hash", role: role as "petugas" | "admin" | "pasien" })) });
  [staff, emptyStaff, admin, patient] = users;
  const archive = await db.facility.create({ data: { name: "Archived Desk Fixture", type: "klinik", district: "Sidoarjo", address: "Fixture only", description: "Fixture only", isActive: false } });
  const active = await db.facility.create({ data: { name: "Active Desk Fixture", type: "klinik", district: "Sidoarjo", address: "Fixture only", description: "Fixture only" } });
  const foreign = await db.facility.create({ data: { name: "Foreign Desk Fixture", type: "klinik", district: "Sidoarjo", address: "Fixture only", description: "Fixture only" } });
  const category = await db.category.create({ data: { name: "Desk Category" } });
  archiveId = (await db.healthService.create({ data: { facilityId: archive.id, categoryId: category.id, name: "Archive Service", dailyCapacity: 30 } })).id;
  serviceId = (await db.healthService.create({ data: { facilityId: active.id, categoryId: category.id, name: "Active Service", dailyCapacity: 30 } })).id;
  foreignId = (await db.healthService.create({ data: { facilityId: foreign.id, categoryId: category.id, name: "Foreign Service", dailyCapacity: 30 } })).id;
  await db.facilityStaff.createMany({ data: [{ userId: staff.id, facilityId: archive.id }, { userId: staff.id, facilityId: active.id }] });
  const patients = await db.user.createManyAndReturn({ data: Array.from({ length: 24 }, (_, i) => ({ name: `Desk Patient ${i}`, email: `desk-patient-${i}@example.invalid`, password: "test-only-not-a-login-hash" })) });
  await db.queueTicket.createMany({ data: patients.map((p, i) => ({ userId: p.id, facilityId: active.id, serviceId, queueDate: new Date(jakartaToday() + "T00:00:00Z"), queueNumber: BigInt(i + 1), status: i === 0 ? "dipanggil" : i === 22 ? "selesai" : i === 23 ? "dibatalkan" : "menunggu" })) });
  await db.queueTicket.create({ data: { userId: patient.id, facilityId: foreign.id, serviceId: foreignId, queueDate: new Date(jakartaToday() + "T00:00:00Z"), queueNumber: 1n } });
}, { timeout: 60000 });
after(async () => { if (fixture) await fixture.close(); });
const denied = (promise: Promise<unknown>, status: number) => assert.rejects(promise, error => error instanceof DomainError && error.status === status);

test("Staff desk read rejects wrong role, stale session and unassigned service", async () => {
  const db = fixture.db;
  await denied(readStaffDesk(db, admin, {}), 403); await denied(readStaffDesk(db, patient, {}), 403);
  await denied(readStaffDesk(db, { ...staff, sessionVersion: staff.sessionVersion + 1 }, {}), 403);
  await denied(readStaffDesk(db, staff, { service_id: String(foreignId) }), 403);
  await denied(readStaffDesk(db, emptyStaff, { service_id: String(serviceId) }), 403);
});
test("Desk prefers active assigned queue over archived IDs and counts all pages without foreign patients", async () => {
  const result = await readStaffDesk(fixture.db, staff, {});
  assert.equal(result.selected, serviceId); assert.equal(result.canAct, true);
  assert.ok(result.choices.every(row => row.facility.isActive));
  assert.equal(result.choices.some(row => row.id === archiveId), false);
  assert.deepEqual(result.counts, { menunggu: 21, dipanggil: 1, selesai: 1, dibatalkan: 1 });
  assert.equal(result.rows.length, 21); assert.equal(result.front?.queueNumber, 2n); assert.equal(result.called[0].queueNumber, 1n);
  assert.ok(result.rows.every(row => row.serviceId === serviceId && !('email' in row.user) && !('password' in row.user)));
  const second = await readStaffDesk(fixture.db, staff, { page: "2" });
  assert.equal(second.rows.length, 4); assert.deepEqual(second.counts, result.counts); assert.equal(second.front?.id, result.front?.id);
});
test("Status filter never changes summary, current call or first-in-line across pagination", async () => {
  const result = await readStaffDesk(fixture.db, staff, { status: "selesai" });
  assert.equal(result.rows.length, 1); assert.equal(result.rows[0].status, "selesai");
  assert.equal(result.counts.menunggu, 21); assert.equal(result.front?.queueNumber, 2n); assert.equal(result.called[0].queueNumber, 1n);
  const page = await readStaffDesk(fixture.db, staff, { status: "menunggu", page: "2" });
  assert.equal(page.rows.length, 1); assert.equal(page.front?.queueNumber, 2n);
});
test("Empty assignment, inactive service/facility and historical/future dates never offer actions", async () => {
  const empty = await readStaffDesk(fixture.db, emptyStaff, {});
  assert.equal(empty.rows.length, 0); assert.equal(empty.choices.length, 0); assert.equal(empty.canAct, false); assert.equal(empty.front, null);
  await denied(readStaffDesk(fixture.db, staff, { service_id: String(archiveId) }), 403);
  for (const day of [-1, 1]) { const result = await readStaffDesk(fixture.db, staff, { service_id: String(serviceId), queue_date: addDays(jakartaToday(), day) }); assert.equal(result.canAct, false); assert.equal(result.rows.length, 0); }
  await fixture.db.healthService.update({ where: { id: serviceId }, data: { isActive: false } });
  try { assert.equal((await readStaffDesk(fixture.db, staff, { service_id: String(serviceId) })).canAct, false); } finally { await fixture.db.healthService.update({ where: { id: serviceId }, data: { isActive: true } }); }
  const service = await fixture.db.healthService.findUniqueOrThrow({ where: { id: serviceId } });
  await fixture.db.facility.update({ where: { id: service.facilityId }, data: { isActive: false } });
  try {
    const inactive = await readStaffDesk(fixture.db, staff, {});
    assert.equal(inactive.choices.length, 0); assert.equal(inactive.rows.length, 0); assert.equal(inactive.canAct, false);
  } finally { await fixture.db.facility.update({ where: { id: service.facilityId }, data: { isActive: true } }); }
});
test("Desk validates duplicate/invalid service, date, status and page filters", async () => {
  for (const input of [{ service_id: [String(serviceId), String(foreignId)] }, { service_id: "0" }, { queue_date: "2026-02-31" }, { status: ["menunggu", "selesai"] }, { status: "invented" }, { page: "-1" }, { page: ["1", "2"] }]) await denied(readStaffDesk(fixture.db, staff, input), input.service_id ? 400 : 422);
});
test("Desk summary/list reads do not mutate tickets, counters, users or audit history", async () => {
  const db = fixture.db;
  const snapshot = async () => ({ tickets: await db.queueTicket.findMany({ orderBy: { id: "asc" } }), counters: await db.queueCounter.findMany({ orderBy: { id: "asc" } }), users: await db.user.findMany({ orderBy: { id: "asc" } }), logs: await db.activityLog.count() });
  const before = await snapshot(); await readStaffDesk(db, staff, {}); await readStaffDesk(db, staff, { status: "dibatalkan" });
  assert.deepEqual(await snapshot(), before);
});
