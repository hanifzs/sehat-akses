import test from "node:test";
import assert from "node:assert/strict";
import { isNavigationActive as active } from "../src/domain/navigation";

test("Navigation marks exact current pages and never treats home as every page", () => {
  assert.ok(active("/", "/")); assert.ok(active("/dashboard/admin", "/dashboard/admin"));
  assert.equal(active("/kelola/antrean", "/"), false);
  assert.equal(active("/profil", "/dashboard/pasien"), false);
});
test("Nested ticket and facility pages keep their parent navigation active", () => {
  for (const path of ["/antrean", "/antrean/baru", "/antrean/detail", "/antrean/konfirmasi"]) assert.ok(active(path, "/antrean"));
  assert.ok(active("/fasilitas/detail", "/fasilitas"));
  assert.equal(active("/kelola/antrean", "/antrean"), false);
});
test("Navigation does not match similarly named neighbours or unavailable pathname", () => {
  assert.equal(active("/kelola/services-other", "/kelola/services"), false);
  assert.equal(active("/antrean-lain", "/antrean"), false);
  assert.equal(active(null, "/"), false);
  assert.equal(active("/profil/edit", "/profil", true), false);
});
test("Only the corresponding admin menu is active, independent of other sections", () => {
  const links = ["/dashboard/admin", "/kelola/facilities", "/kelola/categories", "/kelola/services", "/kelola/antrean", "/kelola/akun", "/kelola/laporan", "/aktivitas", "/struktur-data", "/hubungan", "/profil", "/fasilitas"];
  for (const path of links) assert.deepEqual(links.filter(href => active(path, href)), [path]);
});
test("Patient and staff menus never retain a previous page highlight", () => {
  for (const links of [["/dashboard/pasien", "/fasilitas", "/layanan", "/antrean", "/profil"], ["/dashboard/petugas", "/operasional", "/profil", "/riwayat"]]) {
    for (const path of links) assert.deepEqual(links.filter(href => active(path, href)), [path]);
  }
});
