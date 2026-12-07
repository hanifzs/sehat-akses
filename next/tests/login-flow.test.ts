import { test } from "node:test";
import assert from "node:assert/strict";
import { facilitySearchIntent, loginDestination } from "../src/domain/login-flow";

test("Homepage search intent preserves only valid keyword/district through login", () => {
  const intent = facilitySearchIntent({ tujuan: "fasilitas", q: " Poli & Umum ", district: "Taman", next: "https://evil.example.invalid" });
  assert.deepEqual(intent, { after_login: "fasilitas", q: "Poli & Umum", district: "Taman" });
  assert.equal(loginDestination("pasien", intent), "/fasilitas?q=Poli+%26+Umum&district=Taman");
});
test("Search continuation cannot send staff/admin into a patient page or external URL", () => {
  const intent = facilitySearchIntent({ tujuan: "fasilitas", q: "klinik" });
  assert.equal(loginDestination("admin", intent), "/dashboard/admin");
  assert.equal(loginDestination("petugas", intent), "/dashboard/petugas");
  assert.equal(loginDestination("pasien", null), "/dashboard/pasien");
  assert.throws(() => facilitySearchIntent({ tujuan: "https://evil.example.invalid" }));
});
test("Search continuation rejects duplicate, oversized and invented filters", () => {
  for (const query of [{ tujuan: ["fasilitas", "fasilitas"] }, { tujuan: "fasilitas", q: ["a", "b"] }, { tujuan: "fasilitas", q: "x".repeat(121) }, { tujuan: "fasilitas", district: "Kecamatan A" }]) assert.throws(() => facilitySearchIntent(query));
  assert.equal(facilitySearchIntent({}), null);
});
