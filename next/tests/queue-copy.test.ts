import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

async function sources(path: string): Promise<string[]> {
  const entries = await readdir(path, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? sources(join(path, entry.name)) : Promise.resolve(entry.name.endsWith(".tsx") ? [join(path, entry.name)] : [])))).flat();
}

test("All pages and components omit the removed long queue notice and operational footnote", async () => {
  for (const path of [...await sources("src/app"), ...await sources("src/components")]) {
    const source = await readFile(path, "utf8");
    assert.doesNotMatch(source, /QueueNotice|queue-notice|desk-footnote|Tanggal dan nomor di sini tidak menjamin|Ringkasan dihitung untuk seluruh antrean/, path);
  }
});
