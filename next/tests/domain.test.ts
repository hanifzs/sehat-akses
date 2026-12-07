import { test } from "node:test";
import assert from "node:assert/strict";
import { filters, directory, safeSourceUrl, type DirectoryRow } from "../src/domain/catalog";
import { addDays, jakartaToday, queueDate, statuses, transition, nextWaiting } from "../src/domain/queue";
import { pendingStack, selectUndo, type UndoCandidate } from "../src/domain/undo";
import { markerEligible, type MapCandidate } from "../src/domain/map";
import { exploreRelationships } from "../src/domain/relationships";
import { postgresConnection } from "../src/server/environment";

const now = new Date("2026-12-03T18:00:00.000Z"); // already Dec 4 in Jakarta
test("Date rules use Asia/Jakarta across UTC midnight", () => assert.equal(jakartaToday(now), "2026-12-04"));
test("Booking accepts today and +7, rejects past and +8", () => {
  assert.equal(queueDate("2026-12-04", true, now), "2026-12-04"); assert.equal(queueDate("2026-12-11", true, now), "2026-12-11");
  assert.throws(() => queueDate("2026-12-03", true, now)); assert.throws(() => queueDate("2026-12-12", true, now));
});
test("Date rejects bad types/control/overflow, accepts real leap day", () => {
  for (const date of [null, [], 123, "2026-2-01", "2026-02-30", "2026-01-01\n", "2101-01-01", "2027-02-29"]) assert.throws(() => queueDate(date));
  assert.equal(queueDate("2028-02-29"), "2028-02-29"); assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});
for (const from of statuses) for (const to of statuses) test(`Queue transition ${from} → ${to}`, () => {
  const allowed = from === "menunggu" && ["dipanggil", "dibatalkan"].includes(to) || from === "dipanggil" && to === "selesai";
  if (allowed) assert.doesNotThrow(() => transition(from, to)); else assert.throws(() => transition(from, to));
});
test("FIFO decision uses whole ordered queue, not arbitrary expected ID", () => {
  const rows = [{ id: 4n, queueNumber: 2n }, { id: 10n, queueNumber: 5n }];
  assert.equal(nextWaiting(rows, 4n).id, 4n); assert.throws(() => nextWaiting(rows, 10n)); assert.throws(() => nextWaiting([], 4n));
  assert.throws(() => nextWaiting([...rows].reverse(), 10n));
});
const candidate = (id: bigint, userId = 1n): UndoCandidate => ({ id, userId, activity: "catalog.update", entityType: "facilities", isUndoable: true, undoneAt: null });
test("Undo Stack sorts LIFO and isolates actor", () => {
  const rows = [candidate(2n), candidate(8n, 2n), candidate(3n)];
  assert.deepEqual(pendingStack(rows, 1n).toArray().map(r => r.id), [3n, 2n]); assert.equal(selectUndo(rows, 1n, 3n).id, 3n);
  assert.throws(() => selectUndo(rows, 1n, 2n)); assert.throws(() => selectUndo(rows, 2n, 3n));
});
test("Undo excludes deleted/auth/queue/completed/irreversible actions", () => {
  const rows = [{ ...candidate(1n), activity: "queue.book" }, { ...candidate(2n), activity: "catalog.delete" },
    { ...candidate(3n), entityType: "categories" }, { ...candidate(4n), undoneAt: now }, { ...candidate(5n), isUndoable: false }];
  assert.equal(pendingStack(rows, 1n).count, 0);
});
test("Filters reject arrays, injection types and oversized input", () => {
  for (const input of [{ q: ["a"] }, { district: "Jakarta" }, { type: "unknown" }, { page: "0" }, { page: "9999999" }, { q: "a".repeat(121) }, { q: "x\n" }]) assert.throws(() => filters(input));
  assert.equal(filters({ q: "  puskesmas  " }).q, "puskesmas");
});
const facilities: DirectoryRow[] = [
  { id: 1n, name: "DEMO A", type: "klinik", address: "DEMO", district: "Sidoarjo", isDemo: true, services: [{ name: "Gigi" }] },
  { id: 2n, name: "DEMO B%_", type: "puskesmas", address: "DEMO", district: "Taman", isDemo: true, services: [] },
];
test("Directory LinkedList searches facility OR service and district", () => {
  assert.deepEqual(directory(facilities, filters({ q: "gIGi" })).facilities.map(r => r.id), [1n]);
  assert.equal(directory(facilities, filters({ q: "Gigi", district: "Taman" })).total, 0);
  assert.equal(directory(facilities, filters({ type: "puskesmas" })).total, 1);
});
test("Directory wildcards are literal and pagination is bounded", () => {
  assert.equal(directory(facilities, filters({ q: "%_" })).total, 1);
  assert.equal(directory(facilities, filters({ q: "' OR 1=1" })).total, 0);
  const result = directory(facilities, filters({ page: "2" })); assert.equal(result.total, 2); assert.equal(result.facilities.length, 0);
});
test("Source URL rejects dangerous schemes, credentials, whitespace", () => {
  for (const url of [null, "http://example.com", "javascript:alert(1)", "https://a:b@example.com/", "https://example.com/\n", "https://example.com/a b"]) assert.equal(safeSourceUrl(url), null);
  assert.equal(safeSourceUrl("https://example.com/source"), "https://example.com/source");
});
const marker: MapCandidate = { id: 1n, name: "test", isActive: true, latitude: -7, longitude: 112,
  coordinateSourceUrl: "https://example.com/location", coordinatesVerifiedAt: new Date("2026-12-01T00:00:00+07:00") };
test("Map only returns bounded sourced coordinates with verified dates", () => {
  assert.equal(markerEligible(marker, now), true);
  for (const change of [{ latitude: null }, { longitude: null }, { latitude: "" }, { latitude: 91 }, { longitude: NaN }, { isActive: false },
    { coordinateSourceUrl: null }, { coordinateSourceUrl: "http://example.com" }, { coordinatesVerifiedAt: null },
    { coordinatesVerifiedAt: new Date("2028-01-01") }, { coordinatesVerifiedAt: new Date("invalid") }]) assert.equal(markerEligible({ ...marker, ...change }, now), false);
});
test("Graph service traverses directed connections and preserves unknown weights", () => {
  const result = exploreRelationships([{ id: 1n, name: "A" }, { id: 2n, name: "B" }],
    [{ sourceId: 1n, destinationId: 2n, distanceKm: 4, sourceUrl: null, isDemo: true }], 1n, "bfs");
  assert.deepEqual(result.visitOrder, [1n, 2n]); assert.equal(result.graph.neighbors(1n)[0].weight, null);
  assert.throws(() => exploreRelationships([], [], 1n, "dfs")); assert.throws(() => exploreRelationships([], [], null, "nearest"));
});
test("PostgreSQL connection rejects incomplete/non-TLS remote URLs without echoing credentials", () => {
  for (const url of [undefined, "mysql://user:secret@host/db", "postgresql://user:secret@host/db", "postgresql://host/db"]) {
    assert.throws(() => postgresConnection(url, true), error => error instanceof Error && !error.message.includes("secret"));
  }
});
test("PostgreSQL forces certificate verification and rejects local production", () => {
  const config = postgresConnection("postgresql://user:secret@ep-demo.neon.tech/db?sslmode=require&sslrootcert=bad", true);
  assert.deepEqual(config.ssl, { rejectUnauthorized: true }); assert.equal(new URL(config.connectionString).searchParams.has("sslmode"), false);
  assert.equal(new URL(config.connectionString).searchParams.has("sslrootcert"), false);
  assert.throws(() => postgresConnection("postgresql://user:secret@localhost/db", true));
  assert.equal(postgresConnection("postgresql://user:secret@localhost/db", false).ssl, false);
});
