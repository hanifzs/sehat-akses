import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PatientHomeCards } from "../src/components/patient-home-cards";
import type { QueueStatus } from "../src/domain/queue";

const ticket = { id: 7n, queueNumber: 12n, queueDate: new Date("2026-12-10T00:00:00Z"), status: "menunggu" as QueueStatus, service: { name: "Layanan fixture panjang untuk pemeriksaan tampilan", facility: { name: "Fasilitas fixture" } } };
const render = (status: QueueStatus) => renderToStaticMarkup(createElement(PatientHomeCards, { ticket: { ...ticket, status }, patientName: "Nama <Pasien>" }));

test("Active ticket shows actual number, Jakarta date, service, account identity and links", () => {
  const html = render("menunggu");
  for (const text of ["012", "10 Desember 2026", "Fasilitas fixture", ticket.service.name, "Nama &lt;Pasien&gt;", 'href="/antrean/detail?id=7"', 'href="/antrean"', 'href="/cara-kerja"']) assert.ok(html.includes(text), text);
  assert.equal(html.includes("Thalita"), false); assert.equal(html.includes("14 Desember 2026"), false);
});
test("Waiting stage is current without implying the patient was already called or finished", () => {
  const html = render("menunggu"), progress = html.match(/<ol[\s\S]*?<\/ol>/)?.[0] ?? "";
  assert.ok(html.includes("patient-ticket-badge-menunggu"));
  assert.equal((progress.match(/is-complete/g) ?? []).length, 1);
  assert.equal((progress.match(/aria-current="step"/g) ?? []).length, 1);
  assert.match(progress, /aria-current="step"[\s\S]*?patient-step-label">Menunggu/);
});
test("Called stage moves the current indicator but leaves completion pending", () => {
  const html = render("dipanggil"), progress = html.match(/<ol[\s\S]*?<\/ol>/)?.[0] ?? "";
  assert.ok(html.includes("patient-ticket-badge-dipanggil"));
  assert.equal((progress.match(/is-complete/g) ?? []).length, 2);
  assert.match(progress, /aria-current="step"[\s\S]*?patient-step-label">Dipanggil/);
});
test("Empty home never invents a ticket, date, number, badge or progress", () => {
  const html = renderToStaticMarkup(createElement(PatientHomeCards, { ticket: null, patientName: "Nama pasien" }));
  assert.ok(html.includes("Belum ada antrean aktif") && html.includes("Butuh panduan?"));
  assert.doesNotMatch(html, /class="patient-ticket-number"|<time|<ol|patient-ticket-badge-|href="\/antrean\/detail/);
});
test("Final states never misrepresent cancellation as a completed queue", () => {
  const completed = render("selesai"), cancelled = render("dibatalkan");
  assert.equal((completed.match(/is-complete/g) ?? []).length, 4);
  assert.ok(cancelled.includes("patient-ticket-badge-dibatalkan"));
  assert.equal(cancelled.includes("<ol"), false);
});
