import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

for (const path of ["css/app.css", "css/reference-theme.css", "css/patient.css", "images/logo.svg", "images/health-kit.svg", "vendor/bootstrap/bootstrap.min.css"]) {
  test(`Original visual asset retained byte-for-byte: ${path}`, async () => {
    const [oldAsset, newAsset] = await Promise.all([
      readFile(new URL(`../../public/assets/${path}`, import.meta.url)),
      readFile(new URL(`../public/assets/${path}`, import.meta.url)),
    ]);
    const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
    assert.equal(hash(newAsset), hash(oldAsset));
  });
}
