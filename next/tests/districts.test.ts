import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { districts, filters, searchDistricts } from "../src/domain/catalog";

test("Public district choices are limited to the two represented kecamatan", () => {
  assert.deepEqual([...searchDistricts], ["Sidoarjo", "Taman"]);
  for (const district of searchDistricts) assert.ok(districts.some(item => item === district));
  assert.equal(searchDistricts.length, 2);
});

test("Validation still accepts every known kecamatan for retained records", () => {
  assert.equal(filters({ district: "Sidoarjo" }).district, "Sidoarjo");
  assert.equal(filters({ district: "Taman" }).district, "Taman");
  for (const district of districts) assert.equal(filters({ district }).district, district);
  assert.throws(() => filters({ district: "Jakarta" }));
});

test("Homepage and shared search form use the narrowed list", () => {
  for (const file of ["../src/app/page.tsx", "../src/components/catalog.tsx"]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.ok(source.includes("searchDistricts.map"), `${file} must use searchDistricts`);
    assert.equal(source.includes("districts.map"), false, `${file} must not render all kecamatan`);
  }
  const editor = readFileSync(new URL("../src/components/catalog-editor.tsx", import.meta.url), "utf8");
  assert.ok(editor.includes("districts.map"), "Admin catalogue editor keeps the full list for retained data");
});
