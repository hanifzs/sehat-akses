import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Booking consent checks the selected details without claiming facility integration", async () => {
  const page = await readFile("src/app/antrean/konfirmasi/page.tsx", "utf8");
  const forms = await readFile("src/components/forms.tsx", "utf8");
  assert.ok(page.includes('<Confirm label="Saya memastikan fasilitas, layanan, dan tanggal yang dipilih sudah benar, serta menyetujui pendaftaran antrean." />'));
  assert.ok(!page.includes("QueueNotice") && page.includes("bukan kuota fasilitas"));
  assert.ok(forms.includes('type="checkbox" name="confirm" value="1" required'));
  assert.ok(page.includes('action="booking" token={await formToken()}'));
});
