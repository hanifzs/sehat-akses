import { test } from "node:test";
import assert from "node:assert/strict";
import { featuredFacilities } from "../src/domain/catalog";

test("Homepage priority puts chosen facility first without changing source records", () => {
  const rows = [{ id: 426n, name: "Klinik" }, { id: 424n, name: "Puskesmas" }, { id: 423n, name: "RSUD" }];
  const featured = featuredFacilities(rows, 423n);
  assert.deepEqual(featured.map(row => row.id), [423n, 426n, 424n]);
  assert.deepEqual(rows.map(row => row.id), [426n, 424n, 423n]);
  assert.equal(featured[0], rows[2]);
});
test("Homepage priority never invents missing or inactive records", () => {
  assert.deepEqual(featuredFacilities([{ id: 424n }], 423n), [{ id: 424n }]);
  assert.deepEqual(featuredFacilities([], 423n), []);
});
