import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { isolatedPostgres } from "./support/postgres";
import { book, callNext, staffStatus } from "../src/services/queues";
import { readStaffDesk } from "../src/services/staff-desk";
import { readStaffHistory } from "../src/services/staff-history";
import { DomainError } from "../src/domain/errors";
import { jakartaToday } from "../src/domain/queue";
import type { Actor } from "../src/services/shared";

let fixture: Awaited<ReturnType<typeof isolatedPostgres>>;
let staff: (Actor & { name: string })[], patients: (Actor & { name: string })[];
let facilities: { id: bigint; name: string }[], services: { id: bigint }[], tickets: bigint[];
before(async () => {
  fixture = await isolatedPostgres(); const db = fixture.db;
  const types = ["rumah_sakit", "klinik", "puskesmas"] as const;
  facilities = await db.facility.createManyAndReturn({ data: types.map(type => ({ name: `Scope ${type}`, type, district: "Sidoarjo", address: "Fixture only", description: "Fixture only" })) });
  const category = await db.category.create({ data: { name: "Separate Facility Scope" } });
  staff = await db.user.createManyAndReturn({ data: types.map(type => ({ name: `Staff ${type}`, email: `scope-staff-${type}@example.invalid`, password: "test-only-not-a-login-hash", role: "petugas" })) });
  patients = await db.user.createManyAndReturn({ data: types.map(type => ({ name: `Patient ${type}`, email: `scope-patient-${type}@example.invalid`, password: "test-only-not-a-login-hash" })) });
  services = await db.healthService.createManyAndReturn({ data: facilities.map(row => ({ facilityId: row.id, categoryId: category.id, name: "Same service name", dailyCapacity: 15 })) });
  await db.facilityStaff.createMany({ data: staff.map((row, index) => ({ userId: row.id, facilityId: facilities[index].id })) });
  tickets = [];
  for (let index = 0; index < staff.length; index++) tickets.push(await book(db, patients[index], services[index].id, jakartaToday()));
}, { timeout: 60000 });
after(async () => { if (fixture) await fixture.close(); });
const denied = (promise: Promise<unknown>) => assert.rejects(promise, error => error instanceof DomainError && error.status === 403);

test("Three staff accounts see only their facility's patients even when service names and queue numbers match", async () => {
  for (let index = 0; index < staff.length; index++) {
    const result = await readStaffDesk(fixture.db, staff[index], {});
    assert.equal(result.chosen?.facility.name, facilities[index].name);
    assert.equal(result.choices.length, 1); assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].user.name, patients[index].name);
    assert.equal(result.rows[0].queueNumber, 1n); assert.equal(result.counts.menunggu, 1);
    assert.equal(result.front?.id, tickets[index]);
    for (let other = 0; other < staff.length; other++) if (other !== index) {
      await denied(readStaffDesk(fixture.db, staff[index], { service_id: String(services[other].id) }));
      await denied(readStaffHistory(fixture.db, staff[index], { facility_id: String(facilities[other].id) }));
    }
  }
});
test("Forged calls, completion and cancellation cannot operate another facility's tickets", async () => {
  const db = fixture.db;
  const before = await db.queueTicket.findMany({ orderBy: { id: "asc" } }), logs = await db.activityLog.count();
  for (let index = 0; index < staff.length; index++) for (let other = 0; other < staff.length; other++) if (other !== index) {
    await denied(callNext(db, staff[index], services[other].id, jakartaToday(), tickets[other]));
    await denied(staffStatus(db, staff[index], tickets[other], "selesai"));
    await denied(staffStatus(db, staff[index], tickets[other], "dibatalkan"));
  }
  assert.deepEqual(await db.queueTicket.findMany({ orderBy: { id: "asc" } }), before);
  assert.equal(await db.activityLog.count(), logs);
});
test("Each facility's staff can handle its own queue, with isolated completed history", async () => {
  for (let index = 0; index < staff.length; index++) {
    await callNext(fixture.db, staff[index], services[index].id, jakartaToday(), tickets[index]);
    await staffStatus(fixture.db, staff[index], tickets[index], "selesai");
    const result = await readStaffHistory(fixture.db, staff[index], {});
    assert.equal(result.facilities.length, 1); assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].id, tickets[index]); assert.equal(result.rows[0].user.name, patients[index].name);
    assert.equal(result.rows[0].service.facility.name, facilities[index].name);
  }
});
