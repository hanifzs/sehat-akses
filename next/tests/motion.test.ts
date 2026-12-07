import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { failureMessage, motionEase, motionTokens, revealDelay, successMessage } from "../src/domain/motion";

const css = readFileSync(new URL("../public/assets/css/motion.css", import.meta.url), "utf8");

test("Motion budget stays short, small and free of bounce", () => {
  assert.ok(motionTokens.fast <= 0.2 && motionTokens.base <= 0.3);
  assert.ok(motionTokens.enter <= 0.5 && motionTokens.reveal <= 0.5);
  assert.ok(motionTokens.lift <= 12);
  assert.ok(motionTokens.stagger <= 0.1 && motionTokens.toastHold <= 5000);
  assert.deepEqual([...motionEase], [0.2, 0.7, 0.2, 1]);
  assert.ok(motionEase.every(value => value >= 0 && value <= 1));
});

test("Stagger is capped so late cards never feel laggy", () => {
  assert.equal(revealDelay(0), 0);
  assert.equal(revealDelay(2), motionTokens.stagger * 2);
  assert.equal(revealDelay(50), motionTokens.stagger * 3);
  assert.equal(revealDelay(-2), 0);
});

test("Confirmation text is product language with no implementation detail", () => {
  for (const action of ["masuk", "daftar", "keluar", "profil", "password", "booking", "batal", "batal-petugas", "panggil", "selesai", "undo", "akun", "katalog-simpan", "katalog-hapus", "unknown"]) {
    const message = successMessage(action);
    assert.ok(message.length > 0 && message.length < 90);
    assert.equal(/\b(csrf|prisma|postgres|typescript|stack|queue|fifo|lifo|graph|tree|recursion|bfs|dfs)\b/i.test(message), false);
  }
  assert.match(successMessage("booking"), /nomor antrean/i);
  assert.match(successMessage("masuk"), /berhasil masuk/i);
  assert.equal(failureMessage.includes("gagal"), true);
});

test("Every declared motion name has matching keyframes", () => {
  const declared = new Set([...css.matchAll(/@keyframes\s+(sa-[a-z-]+)/g)].map(match => match[1]));
  const used = new Set([...css.matchAll(/animation:\s*(sa-[a-z-]+)/g)].map(match => match[1]));
  assert.ok(declared.size >= 6);
  for (const name of used) assert.ok(declared.has(name), `${name} has no keyframes`);
});

test("Reduced motion is guarded and the ambient pulse is slow", () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /\[data-reveal="pending"\]\s*\{\s*opacity:\s*1/);
  assert.match(css, /animation:\s*sa-pulse\s+3s/);
  assert.match(css, /animation:\s*sa-float\s+6s/);
  assert.equal(/animation:\s*sa-[a-z-]+\s+(?:[0-4]?\.?\d+s)(?![a-z])/.test(css.replace(/sa-pulse\s+3s|sa-float\s+6s/g, "")), false);
});

test("Hover feedback is limited to hover-capable devices", () => {
  assert.match(css, /@media\s*\(hover:\s*hover\)/);
  assert.equal(/:hover\s*\{[^}]*transform/.test(css.split("@media (hover: hover)")[0]), false);
  assert.match(css, /\.button:active:not\(:disabled\)/);
  assert.match(css, /:focus\s*\{[^}]*box-shadow/);
});
