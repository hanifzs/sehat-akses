import { test } from "node:test";
import assert from "node:assert/strict";
import { activityLabel, activityEntityLabel } from "../src/components/activity-labels";

test("Activity presentation uses feature names without exposing stored audit codes", () => {
  const expected = {
    "queue.book": "Pengambilan nomor antrean",
    "queue.dipanggil": "Pemanggilan pasien",
    "queue.selesai": "Penyelesaian antrean",
    "queue.dibatalkan": "Pembatalan antrean",
    "catalog.update": "Perubahan katalog",
    "catalog.undo": "Pemulihan perubahan katalog",
    "account.assign": "Penugasan petugas",
    "account.password": "Penggantian kata sandi akun",
    "auth.login": "Masuk ke akun",
    "profile.password": "Perubahan kata sandi",
  };
  for (const [code, label] of Object.entries(expected)) {
    assert.equal(activityLabel(code), label);
    assert.doesNotMatch(activityLabel(code), /\b(stack|queue|fifo|lifo|graph)\b/i);
  }
});

test("Unknown audit codes have safe neutral labels, not internal identifiers", () => {
  for (const code of ["queue.future", "constructor", "__proto__", "<script>", ""]) {
    assert.equal(activityLabel(code), "Aktivitas akun");
    assert.equal(activityEntityLabel(code), "Akun Anda");
  }
});

test("Activity entity labels describe facilities, categories, services and accounts", () => {
  assert.equal(activityEntityLabel("facilities"), "Fasilitas");
  assert.equal(activityEntityLabel("categories"), "Kategori layanan");
  assert.equal(activityEntityLabel("services"), "Layanan");
  assert.equal(activityEntityLabel("queues"), "Antrean pasien");
  assert.equal(activityEntityLabel("user"), "Akun");
  assert.equal(activityEntityLabel(null), "Akun Anda");
});
