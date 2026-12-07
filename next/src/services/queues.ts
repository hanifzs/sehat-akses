import { DomainError } from "../domain/errors";
import { queueDate, jakartaToday, transition, nextWaiting, type QueueStatus } from "../domain/queue";
import { safeSourceUrl } from "../domain/catalog";
import { actor, audit, transaction, type Actor, type DB, type Tx } from "./shared";

const asDate = (date: string) => new Date(queueDate(date) + "T00:00:00Z");
async function service(tx: Tx, id: bigint, active: boolean) {
  const row = await tx.healthService.findUnique({ where: { id }, include: { facility: true, category: true } });
  if (!row) throw new DomainError("Layanan tidak ditemukan.", 404);
  if (active && (!row.isActive || !row.facility.isActive || (!row.isDemo && (!safeSourceUrl(row.sourceUrl) || !row.verifiedAt || row.verifiedAt > new Date())))) throw new DomainError("Layanan tidak aktif atau sumbernya belum memenuhi syarat.", 409);
  return row;
}
async function assigned(tx: Tx, who: bigint, facilityId: bigint) {
  if (!await tx.facilityStaff.findUnique({ where: { userId_facilityId: { userId: who, facilityId } } })) throw new DomainError("Fasilitas di luar penugasan Anda.", 403);
}
export async function book(db: DB, who: Actor, serviceId: bigint, date: string) {
  queueDate(date, true);
  return transaction(db, async tx => {
    await actor(tx, who, "pasien");
    const row = await service(tx, serviceId, true), queueDate = asDate(date);
    if (row.dailyCapacity === null) throw new DomainError("Antrean melalui Sehat Akses belum tersedia untuk layanan ini. Hubungi fasilitas melalui sumber resminya.", 409);
    if (await tx.queueTicket.findFirst({ where: { userId: who.id, serviceId, queueDate, status: { in: ["menunggu", "dipanggil"] } } })) throw new DomainError("Anda sudah memiliki antrean aktif untuk layanan dan tanggal ini.", 409);
    const scope = { facilityId: row.facilityId, serviceId, queueDate };
    const used = await tx.queueTicket.count({ where: { ...scope, status: { not: "dibatalkan" } } });
    if (used >= row.dailyCapacity) throw new DomainError("Kuota tanggal ini sudah penuh.", 409);
    const counter = await tx.queueCounter.upsert({ where: { facilityId_serviceId_counterDate: { facilityId: row.facilityId, serviceId, counterDate: queueDate } },
      create: { facilityId: row.facilityId, serviceId, counterDate: queueDate }, update: {} });
    const highest = await tx.queueTicket.aggregate({ where: scope, _max: { queueNumber: true } });
    const last = counter.lastNumber > (highest._max.queueNumber ?? 0n) ? counter.lastNumber : highest._max.queueNumber ?? 0n;
    if (last >= 4294967295n) throw new DomainError("Batas nomor antrean telah tercapai.", 409);
    await tx.queueCounter.update({ where: { id: counter.id }, data: { lastNumber: last + 1n } });
    const ticket = await tx.queueTicket.create({ data: { ...scope, userId: who.id, queueNumber: last + 1n } });
    await audit(tx, who.id, "queue.book", "queues", ticket.id, null, ticket);
    return ticket.id;
  });
}
export async function cancelOwn(db: DB, who: Actor, id: bigint) {
  return transaction(db, async tx => {
    await actor(tx, who, "pasien");
    const row = await tx.queueTicket.findFirst({ where: { id, userId: who.id } });
    if (!row) throw new DomainError("Antrean tidak ditemukan.", 404);
    if (row.queueDate.toISOString().slice(0, 10) < jakartaToday()) throw new DomainError("Antrean lampau tidak dapat dibatalkan.", 409);
    transition(row.status, "dibatalkan");
    const after = await tx.queueTicket.update({ where: { id }, data: { status: "dibatalkan" } });
    await audit(tx, who.id, "queue.dibatalkan", "queues", id, row, after);
  });
}
export async function callNext(db: DB, who: Actor, serviceId: bigint, date: string, expectedId: bigint) {
  if (queueDate(date) !== jakartaToday()) throw new DomainError("Operasi petugas hanya untuk hari ini (Asia/Jakarta).", 409);
  return transaction(db, async tx => {
    await actor(tx, who, "petugas");
    const row = await service(tx, serviceId, true); await assigned(tx, who.id, row.facilityId);
    const scope = { serviceId, facilityId: row.facilityId, queueDate: asDate(date) };
    if (await tx.queueTicket.count({ where: { ...scope, status: "dipanggil" } })) throw new DomainError("Selesaikan antrean yang sedang dipanggil dahulu.", 409);
    const waiting = await tx.queueTicket.findMany({ where: { ...scope, status: "menunggu" }, orderBy: [{ queueNumber: "asc" }, { id: "asc" }] });
    const before = nextWaiting(waiting, expectedId);
    const after = await tx.queueTicket.update({ where: { id: before.id }, data: { status: "dipanggil" } });
    await audit(tx, who.id, "queue.dipanggil", "queues", after.id, before, after);
    return after.id;
  });
}
export async function staffStatus(db: DB, who: Actor, id: bigint, to: QueueStatus) {
  if (!["selesai", "dibatalkan"].includes(to)) throw new DomainError("Aksi tidak dikenal.");
  return transaction(db, async tx => {
    await actor(tx, who, "petugas");
    const before = await tx.queueTicket.findUnique({ where: { id } });
    if (!before) throw new DomainError("Antrean tidak ditemukan.", 404);
    await assigned(tx, who.id, before.facilityId);
    if (before.queueDate.toISOString().slice(0, 10) !== jakartaToday()) throw new DomainError("Operasi petugas hanya untuk hari ini.", 409);
    transition(before.status, to);
    const after = await tx.queueTicket.update({ where: { id }, data: { status: to } });
    await audit(tx, who.id, "queue." + to, "queues", id, before, after);
  });
}
