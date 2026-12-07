import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionValid, type SessionState, type Role } from "../src/domain/session";

const now = new Date("2026-12-04T04:00:00Z");
function sample(role: Role = "pasien"): SessionState {
  return { createdAt: new Date("2026-12-04T03:00:00Z"), lastSeenAt: new Date("2026-12-04T03:50:00Z"),
    expiresAt: new Date("2026-12-04T11:00:00Z"), sessionVersion: 1,
    user: { id: 1n, name: "Fixture", role, isActive: true, sessionVersion: 1 } };
}
test("Session recognizes all three roles from DB, not client", () => {
  for (const role of ["pasien", "petugas", "admin"] as const) assert.equal(sessionValid(sample(role), now), true);
});
test("Session rejects idle boundary 30 minutes", () => {
  assert.equal(sessionValid({ ...sample(), lastSeenAt: new Date("2026-12-04T03:30:00Z") }, now), false);
});
test("Session rejects absolute boundary 8 hours regardless of recent activity", () => {
  assert.equal(sessionValid({ ...sample(), createdAt: new Date("2026-12-03T20:00:00Z") }, now), false);
});
test("Session rejects expiry, invalid/future timestamps", () => {
  for (const change of [{ expiresAt: now }, { createdAt: new Date("invalid") }, { lastSeenAt: new Date("2028-01-01") }, { createdAt: new Date("2028-01-01") }]) {
    assert.equal(sessionValid({ ...sample(), ...change }, now), false);
  }
});
test("Session revoked immediately by inactive user or session version change", () => {
  const state = sample(); assert.equal(sessionValid({ ...state, user: { ...state.user, isActive: false } }, now), false);
  assert.equal(sessionValid({ ...state, user: { ...state.user, sessionVersion: 2 } }, now), false);
});
