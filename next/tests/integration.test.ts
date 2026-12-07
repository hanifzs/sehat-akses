import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { isolatedPostgres } from "./support/postgres";
import { register, login, resolveSession, logout, verifyPassword, limit } from "../src/services/auth";
import { saveCatalog, deleteCatalog, undoCatalog, catalogInput } from "../src/services/catalog";
import { book, cancelOwn, callNext, staffStatus } from "../src/services/queues";
import { manageAccount, updateProfile } from "../src/services/accounts";
import { jakartaToday, addDays } from "../src/domain/queue";
import { DomainError } from "../src/domain/errors";
import type { Actor } from "../src/services/shared";

let fixture: Awaited<ReturnType<typeof isolatedPostgres>>;
const secret = "Test" + randomBytes(18).toString("hex");
let admin: Actor, staff: Actor, patient: Actor, patient2: Actor, facilityId: bigint, categoryId: bigint, serviceId: bigint;
const facilityForm = (name: string) => ({ name, description: "Fiktif untuk pengujian", type: "klinik", district: "Sidoarjo", address: "DEMO — alamat tidak tersedia", is_demo: "1", is_active: "1" });
before(async () => {
  fixture = await isolatedPostgres(); const db = fixture.db, password = await hash(secret, 10);
  const users = await Promise.all(["admin", "petugas", "pasien", "pasien"].map((role, i) => db.user.create({ data: { name: "Fixture " + i, email: `fixture${i}@example.invalid`, password, role: role as "admin" | "petugas" | "pasien" } })));
  [admin, staff, patient, patient2] = users.map(user => ({ id: user.id, sessionVersion: user.sessionVersion }));
  facilityId = await saveCatalog(db, admin, "facilities", facilityForm("Fixture Clinic"), null);
  categoryId = await saveCatalog(db, admin, "categories", { name: "Fixture Category", is_demo: "1" }, null);
  serviceId = await saveCatalog(db, admin, "services", { name: "Fixture Service", is_demo: "1", is_active: "1", daily_capacity: "3", facility_id: String(facilityId), category_id: String(categoryId) }, null);
  await db.facilityStaff.create({ data: { userId: staff.id, facilityId } });
}, { timeout: 60000 });
after(async () => { if (fixture) await fixture.close(); });
async function denied(action: Promise<unknown>, status: number) { await assert.rejects(action, error => error instanceof DomainError && error.status === status); }

test("Prisma adapter executes SQL over actual PostgreSQL wire protocol", async () => {
  assert.equal(await fixture.db.facility.count(), 1); assert.ok(facilityId > 0n);
});
test("Public register ignores role spoof and stores bcrypt only", async () => {
  const id = await register(fixture.db, { name: "New Patient", email: "registered@example.invalid", password: secret, password_confirmation: secret, confirm: "1", role: "admin" }, "fixture-register");
  const row = await fixture.db.user.findUniqueOrThrow({ where: { id } });
  assert.equal(row.role, "pasien"); assert.notEqual(row.password, secret); assert.ok(await verifyPassword(secret, row.password));
});
test("PHP $2y$ bcrypt password verifies without re-exposing plaintext", async () => {
  const bcrypt = (await hash(secret, 10)).replace(/^\$2b\$/, "$2y$");
  assert.equal(await verifyPassword(secret, bcrypt), true); assert.equal(await verifyPassword("wrong", bcrypt), false);
});
test("Login rotates token, stores only digest, logout revokes", async () => {
  const a = await login(fixture.db, { email: "fixture2@example.invalid", password: secret }, "fixture-login");
  const b = await login(fixture.db, { email: "fixture2@example.invalid", password: secret }, "fixture-login", a.token);
  assert.notEqual(a.token, b.token); assert.equal(await resolveSession(fixture.db, a.token), null);
  assert.equal((await resolveSession(fixture.db, b.token))?.id, patient.id);
  assert.equal(await fixture.db.session.count({ where: { tokenHash: b.token } }), 0);
  await logout(fixture.db, b.token); assert.equal(await resolveSession(fixture.db, b.token), null);
});
test("Wrong password is generic 401, unknown/inactive behave consistently", async () => {
  await denied(login(fixture.db, { email: "fixture2@example.invalid", password: "wrong" }, "fixture-wrong"), 401);
  await denied(login(fixture.db, { email: "none@example.invalid", password: secret }, "fixture-wrong"), 401);
});
test("Persistent rate limiter rejects after exact threshold", async () => {
  await limit(fixture.db, "fixture-limit", 2); await limit(fixture.db, "fixture-limit", 2);
  await denied(limit(fixture.db, "fixture-limit", 2), 429);
});
test("Catalog writes refuse patient/staff even with forged admin UI input", async () => {
  await denied(saveCatalog(fixture.db, patient, "facilities", facilityForm("No"), null), 403);
  await denied(saveCatalog(fixture.db, staff, "facilities", facilityForm("No"), null), 403);
});
test("Catalog update versions and true LIFO undo predecessor chain", async () => {
  const db = fixture.db;
  let row = await db.facility.findUniqueOrThrow({ where: { id: facilityId } });
  const original = row.description;
  await saveCatalog(db, admin, "facilities", { ...catalogInput("facilities", row), description: "First update" }, facilityId);
  row = await db.facility.findUniqueOrThrow({ where: { id: facilityId } });
  await saveCatalog(db, admin, "facilities", { ...catalogInput("facilities", row), description: "Second update" }, facilityId);
  const logs = await db.activityLog.findMany({ where: { userId: admin.id, isUndoable: true, undoneAt: null }, orderBy: { id: "desc" } });
  await denied(undoCatalog(db, admin, logs[1].id), 409);
  await undoCatalog(db, admin, logs[0].id); await undoCatalog(db, admin, logs[1].id);
  const restored = await db.facility.findUniqueOrThrow({ where: { id: facilityId } });
  assert.equal(restored.description, original); assert.equal(restored.rowVersion, 5);
  await denied(saveCatalog(db, admin, "facilities", { ...facilityForm("Stale"), row_version: "1" }, facilityId), 409);
});
test("Undo refuses a foreign admin update and preserves newer state", async () => {
  const db = fixture.db;
  const admin2 = await db.user.create({ data: { name: "Other Admin", email: "other@example.invalid", password: await hash(secret, 10), role: "admin" } });
  let row = await db.facility.findUniqueOrThrow({ where: { id: facilityId } });
  await saveCatalog(db, admin, "facilities", { ...catalogInput("facilities", row), description: "Own change" }, facilityId);
  const log = await db.activityLog.findFirstOrThrow({ where: { isUndoable: true, userId: admin.id, undoneAt: null }, orderBy: { id: "desc" } });
  row = await db.facility.findUniqueOrThrow({ where: { id: facilityId } });
  await saveCatalog(db, admin2, "facilities", { ...catalogInput("facilities", row), description: "Other admin newer" }, facilityId);
  await denied(undoCatalog(db, admin, log.id), 409);
  assert.equal((await db.facility.findUniqueOrThrow({ where: { id: facilityId } })).description, "Other admin newer");
});
test("Category service rejects deep descendant cycle using Tree/Recursion", async () => {
  const child = await saveCatalog(fixture.db, admin, "categories", { name: "Child", parent_id: String(categoryId), is_demo: "1" }, null);
  await assert.rejects(saveCatalog(fixture.db, admin, "categories", { name: "Fixture Category", parent_id: String(child), is_demo: "1", row_version: "1" }, categoryId));
});
test("Booking ownership/duplicate/quota/monotonic cancellation and staff FIFO", async () => {
  const db = fixture.db, today = jakartaToday();
  const first = await book(db, patient, serviceId, today);
  await denied(book(db, patient, serviceId, today), 409);
  await denied(cancelOwn(db, patient2, first), 404);
  await cancelOwn(db, patient, first);
  const second = await book(db, patient, serviceId, today), third = await book(db, patient2, serviceId, today);
  assert.equal((await db.queueTicket.findUniqueOrThrow({ where: { id: second } })).queueNumber, 2n);
  await denied(callNext(db, staff, serviceId, today, third), 409);
  await callNext(db, staff, serviceId, today, second);
  await denied(callNext(db, staff, serviceId, today, third), 409);
  await staffStatus(db, staff, second, "selesai"); await callNext(db, staff, serviceId, today, third);
  await denied(cancelOwn(db, patient2, third), 409);
  await denied(staffStatus(db, staff, third, "dibatalkan"), 409);
  await staffStatus(db, staff, third, "selesai");
});
test("Unassigned staff and wrong role cannot operate queue", async () => {
  const other = await fixture.db.user.create({ data: { name: "Unassigned", email: "unassigned@example.invalid", password: await hash(secret, 10), role: "petugas" } });
  await denied(callNext(fixture.db, other, serviceId, jakartaToday(), 1n), 403);
  await denied(book(fixture.db, staff, serviceId, jakartaToday()), 403);
});
test("Booking today+7 allowed, past/+8 rejected", async () => {
  await book(fixture.db, patient, serviceId, addDays(jakartaToday(), 7));
  await denied(book(fixture.db, patient, serviceId, addDays(jakartaToday(), 8)), 422);
  await denied(book(fixture.db, patient, serviceId, addDays(jakartaToday(), -1)), 422);
});
test("Concurrent duplicate booking produces one ticket only", async () => {
  const date = addDays(jakartaToday(), 2), db = fixture.db;
  const results = await Promise.allSettled([book(db, patient, serviceId, date), book(db, patient, serviceId, date)]);
  assert.equal(results.filter(row => row.status === "fulfilled").length, 1);
  assert.equal(await db.queueTicket.count({ where: { userId: patient.id, serviceId, queueDate: new Date(date + "T00:00:00Z") } }), 1);
});
test("Audit insert failure rolls back real service ticket and counter", async () => {
  const db = fixture.db, date = addDays(jakartaToday(), 3);
  await db.$executeRawUnsafe(`CREATE FUNCTION fixture_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.activity='queue.book' THEN RAISE EXCEPTION 'fixture audit failure'; END IF; RETURN NEW; END $$`);
  await db.$executeRawUnsafe("CREATE TRIGGER fixture_fail BEFORE INSERT ON activity_logs FOR EACH ROW EXECUTE FUNCTION fixture_audit_fail()");
  try { await assert.rejects(book(db, patient, serviceId, date)); } finally { await db.$executeRawUnsafe("DROP TRIGGER fixture_fail ON activity_logs"); await db.$executeRawUnsafe("DROP FUNCTION fixture_audit_fail()"); }
  assert.equal(await db.queueTicket.count({ where: { serviceId, queueDate: new Date(date + "T00:00:00Z") } }), 0);
  assert.equal(await db.queueCounter.count({ where: { serviceId, counterDate: new Date(date + "T00:00:00Z") } }), 0);
});
test("Account management requires reauth and preserves historical role/user", async () => {
  const db = fixture.db, target = await db.user.findUniqueOrThrow({ where: { id: patient.id } });
  const input = { name: target.name, email: target.email, role: "admin", is_active: "1", row_version: String(target.rowVersion), current_password: secret, confirm: "1" };
  await denied(manageAccount(db, admin, "update", patient.id, input), 409);
  await denied(manageAccount(db, admin, "delete", patient.id, input), 409);
  await denied(manageAccount(db, admin, "create", null, { ...input, current_password: "wrong" }), 422);
  await denied(manageAccount(db, admin, "update", admin.id, input), 409);
});
test("Profile invalidates every session and rejects stale actor version", async () => {
  const db = fixture.db, target = await db.user.create({ data: { name: "Profile", email: "profile@example.invalid", password: await hash(secret, 10), role: "pasien" } });
  const session = await login(db, { email: target.email, password: secret }, "fixture-profile");
  await updateProfile(db, target, { name: "Profile Updated", email: target.email, row_version: "1", current_password: secret, confirm: "1" }, false);
  assert.equal(await resolveSession(db, session.token), null);
  await denied(book(db, target, serviceId, jakartaToday()), 403);
});
test("Catalog FK RESTRICT prevents deleting facility/service with queues", async () => {
  const row = await fixture.db.healthService.findUniqueOrThrow({ where: { id: serviceId } });
  await denied(deleteCatalog(fixture.db, admin, "services", serviceId, row.rowVersion), 409);
});
test("Concurrent last-slot bookings cannot oversubscribe service quota", async () => {
  const db = fixture.db;
  const one = await saveCatalog(db, admin, "services", { name: "One Slot", is_demo: "1", is_active: "1", daily_capacity: "1", facility_id: String(facilityId), category_id: String(categoryId) }, null);
  const date = addDays(jakartaToday(), 4);
  const results = await Promise.allSettled([book(db, patient, one, date), book(db, patient2, one, date)]);
  assert.equal(results.filter(row => row.status === "fulfilled").length, 1);
  assert.equal(await db.queueTicket.count({ where: { serviceId: one } }), 1);
});
test("Concurrent admin access changes preserve an active administrator", async () => {
  const db = fixture.db;
  const other = await db.user.findUniqueOrThrow({ where: { email: "other@example.invalid" } });
  const first = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
  const form = (user: typeof first) => ({ name: user.name, email: user.email, role: "admin", is_active: "0", current_password: secret, confirm: "1", row_version: String(user.rowVersion) });
  const results = await Promise.allSettled([manageAccount(db, first, "update", other.id, form(other)), manageAccount(db, other, "update", first.id, form(first))]);
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(await db.user.count({ where: { role: "admin", isActive: true } }), 1);
});
test("Admin account creation, assignment/revocation, deactivation and session invalidation", async () => {
  const db = fixture.db;
  const owner = await db.user.create({ data: { name: "Account Fixture Admin", email: "account-manager@example.invalid", role: "admin", password: await hash(secret, 10) } });
  const created = await manageAccount(db, owner, "create", null, { name: "Managed Staff", email: "managed@example.invalid", role: "petugas", is_active: "1", password: secret, password_confirmation: secret, current_password: secret, confirm: "1" });
  const common = { current_password: secret, confirm: "1", facility_id: String(facilityId) };
  await manageAccount(db, owner, "assign", created, { ...common, row_version: "1" });
  assert.equal(await db.facilityStaff.count({ where: { userId: created } }), 1);
  await denied(manageAccount(db, owner, "unassign", created, { ...common, row_version: "1" }), 409);
  await manageAccount(db, owner, "unassign", created, { ...common, row_version: "2" });
  assert.equal(await db.facilityStaff.count({ where: { userId: created } }), 0);
  const auth = await login(db, { email: "managed@example.invalid", password: secret }, "managed-login");
  assert.ok(await resolveSession(db, auth.token));
  await manageAccount(db, owner, "update", created, { ...common, row_version: "3", name: "Managed Staff", email: "managed@example.invalid", role: "petugas", is_active: "0" });
  assert.equal(await resolveSession(db, auth.token), null);
  await denied(login(db, { email: "managed@example.invalid", password: secret }, "managed-inactive"), 401);
});
test("Password change persists bcrypt, revokes old session and rejects old password", async () => {
  const db = fixture.db;
  const user = await db.user.create({ data: { name: "Password Test", email: "password-change@example.invalid", role: "pasien", password: await hash(secret, 10) } });
  const auth = await login(db, { email: user.email, password: secret }, "password-before");
  const next = "Changed" + randomBytes(18).toString("hex");
  await updateProfile(db, user, { row_version: "1", current_password: secret, password: next, password_confirmation: next, confirm: "1" }, true);
  assert.equal(await resolveSession(db, auth.token), null);
  await denied(login(db, { email: user.email, password: secret }, "password-old"), 401);
  const after = await login(db, { email: user.email, password: next }, "password-new");
  assert.equal((await resolveSession(db, after.token))?.id, user.id);
});
test("Login role cards validate intent but never grant a role chosen by the client", async () => {
  const db = fixture.db;
  for (const role of ["pasien", "petugas", "admin"] as const) {
    const user = await db.user.create({ data: { name: "Role Selection Fixture", email: `role-${role}@example.invalid`, password: await hash(secret, 10), role } });
    await denied(login(db, { email: user.email, password: secret, login_role: role === "admin" ? "pasien" : "admin", role: "admin" }, "role-selector-fixture"), 401);
    assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
    const auth = await login(db, { email: user.email, password: secret, login_role: role }, "role-selector-fixture");
    assert.equal(auth.role, role); assert.equal((await resolveSession(db, auth.token))?.role, role);
  }
  await denied(login(db, { email: "role-pasien@example.invalid", password: secret, login_role: "superadmin" }, "role-selector-fixture"), 422);
});

async function passwordResetFixture() {
  const db = fixture.db, suffix = randomBytes(8).toString("hex");
  const owner = await db.user.create({ data: { name: "Reset Admin", email: `reset-admin-${suffix}@example.invalid`, role: "admin", password: await hash(secret, 10) } });
  const user = await db.user.create({ data: { name: "Reset Patient", email: `reset-patient-${suffix}@example.invalid`, role: "pasien", password: await hash(secret, 10) } });
  const next = "Reset" + randomBytes(18).toString("hex");
  const input = { row_version: "1", current_password: secret, password: next, password_confirmation: next, confirm: "1" };
  return { db, owner, user, next, input };
}
test("Admin resets another password with bcrypt, session revocation, private audit and retained history", async () => {
  const { db, owner, user, next, input } = await passwordResetFixture();
  const auth = await login(db, { email: user.email, password: secret }, "reset-before");
  const adminAuth = await login(db, { email: owner.email, password: secret }, "reset-admin-before");
  const ticket = await book(db, user, serviceId, addDays(jakartaToday(), 5));
  await manageAccount(db, owner, "password", user.id, { ...input, role: "admin", is_active: "0", name: "Forged", email: "forged@example.invalid" });
  const changed = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.ok(await verifyPassword(next, changed.password)); assert.notEqual(changed.password, next);
  assert.equal(changed.rowVersion, 2); assert.equal(changed.sessionVersion, 2);
  assert.equal(changed.name, user.name); assert.equal(changed.email, user.email); assert.equal(changed.role, "pasien"); assert.equal(changed.isActive, true);
  assert.equal(await resolveSession(db, auth.token), null); assert.ok(await resolveSession(db, adminAuth.token));
  assert.ok(await db.queueTicket.findUnique({ where: { id: ticket } }));
  await denied(login(db, { email: user.email, password: secret }, "reset-old"), 401);
  assert.equal((await login(db, { email: user.email, password: next }, "reset-new")).role, "pasien");
  const audit = await db.activityLog.findFirstOrThrow({ where: { userId: owner.id, activity: "account.password", entityId: user.id } });
  const saved = JSON.stringify(audit, (_, value) => typeof value === "bigint" ? String(value) : value);
  assert.equal(saved.includes(next), false); assert.equal(saved.includes(changed.password), false); assert.equal(audit.isUndoable, false);
});
test("Password reset refuses patient/staff, wrong admin confirmation and own account", async () => {
  const { db, owner, user, input } = await passwordResetFixture();
  await denied(manageAccount(db, patient, "password", user.id, input), 403);
  await denied(manageAccount(db, staff, "password", user.id, input), 403);
  await assert.rejects(manageAccount(db, owner, "password", user.id, { ...input, current_password: "wrong" }), /Password admin yang sedang masuk tidak sesuai/);
  await denied(manageAccount(db, owner, "password", owner.id, input), 409);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: user.id } })).password, user.password);
});
test("Password reset requires confirmation, strength, matching passwords and a different password", async () => {
  const { db, owner, user, input } = await passwordResetFixture();
  for (const patch of [{ confirm: "0" }, { password: "short", password_confirmation: "short" }, { password_confirmation: "different" }, { password: secret, password_confirmation: secret }]) await denied(manageAccount(db, owner, "password", user.id, { ...input, ...patch }), 422);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: user.id } })).rowVersion, 1);
});
test("Concurrent password resets reject stale versions without a second audit", async () => {
  const { db, owner, user, input } = await passwordResetFixture();
  const results = await Promise.allSettled([manageAccount(db, owner, "password", user.id, input), manageAccount(db, owner, "password", user.id, input)]);
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  const failed = results.find(result => result.status === "rejected") as PromiseRejectedResult;
  assert.ok(failed.reason instanceof DomainError && failed.reason.status === 409);
  assert.equal(await db.activityLog.count({ where: { activity: "account.password", entityId: user.id } }), 1);
});
test("Password reset audit failure rolls back hash, versions and session deletion", async () => {
  const { db, owner, user, input } = await passwordResetFixture();
  const auth = await login(db, { email: user.email, password: secret }, "reset-rollback");
  await db.$executeRawUnsafe(`CREATE FUNCTION fixture_reset_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.activity='account.password' THEN RAISE EXCEPTION 'fixture audit failure'; END IF; RETURN NEW; END $$`);
  await db.$executeRawUnsafe("CREATE TRIGGER fixture_reset_fail BEFORE INSERT ON activity_logs FOR EACH ROW EXECUTE FUNCTION fixture_reset_audit_fail()");
  try { await assert.rejects(manageAccount(db, owner, "password", user.id, input)); } finally { await db.$executeRawUnsafe("DROP TRIGGER fixture_reset_fail ON activity_logs"); await db.$executeRawUnsafe("DROP FUNCTION fixture_reset_audit_fail()"); }
  const unchanged = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(unchanged.password, user.password); assert.equal(unchanged.rowVersion, 1); assert.equal(unchanged.sessionVersion, 1);
  assert.ok(await resolveSession(db, auth.token));
});

test("Information-only service has no invented quota and refuses booking without ticket/counter writes", async () => {
  const db = fixture.db, owner = await db.user.create({ data: { name: "Information Admin", email: "info-admin@example.invalid", role: "admin", password: "test-only-not-a-login-hash" } });
  const service = await saveCatalog(db, owner, "services", { name: "Information Service", is_demo: "1", is_active: "1", facility_id: String(facilityId), category_id: String(categoryId), daily_capacity: "" }, null);
  assert.equal((await db.healthService.findUniqueOrThrow({ where: { id: service } })).dailyCapacity, null);
  await denied(book(db, patient, service, jakartaToday()), 409);
  assert.equal(await db.queueTicket.count({ where: { serviceId: service } }), 0);
  assert.equal(await db.queueCounter.count({ where: { serviceId: service } }), 0);
  const row = await db.healthService.findUniqueOrThrow({ where: { id: service } });
  await saveCatalog(db, owner, "services", { ...catalogInput("services", row), description: "Updated information" }, service);
  const log = await db.activityLog.findFirstOrThrow({ where: { userId: owner.id, isUndoable: true }, orderBy: { id: "desc" } });
  await undoCatalog(db, owner, log.id);
  assert.equal((await db.healthService.findUniqueOrThrow({ where: { id: service } })).dailyCapacity, null);
});
