import { actor, type Actor, type DB } from "./shared";
import { DomainError } from "../domain/errors";
import { jakartaToday, queueDate, statuses, type QueueStatus } from "../domain/queue";
import { safeSourceUrl, type SearchInput } from "../domain/catalog";
import { id } from "../domain/validation";
import type { Prisma } from "../generated/prisma/client";

/** Read-only projection. Never changes FIFO or grants an assignment from a URL. */
export async function readStaffDesk(db: DB, who: Actor, input: SearchInput) {
  await actor(db, who, "petugas");
  const date = queueDate(input.queue_date ?? jakartaToday());
  const pageText = input.page ?? "1", statusText = input.status ?? "";
  if (typeof pageText !== "string" || !/^[1-9][0-9]{0,5}$/.test(pageText) || typeof statusText !== "string" || (statusText && !statuses.some(s => s === statusText))) throw new DomainError("Filter antrean tidak valid.");
  const page = Number(pageText), status = statusText ? statusText as QueueStatus : undefined;
  const requested = input.service_id === undefined || input.service_id === "" ? undefined : id(input.service_id);
  const assigned = { assignments: { some: { userId: who.id } } };
  // Operational choices exclude archived facilities; retained records remain in Riwayat.
  const activeAssigned = { ...assigned, isActive: true };
  const choices = await db.healthService.findMany({ where: { facility: activeAssigned }, orderBy: { id: "asc" }, select: {
    id: true, name: true, facilityId: true, isActive: true, isDemo: true, dailyCapacity: true, sourceUrl: true, verifiedAt: true,
    facility: { select: { name: true, isActive: true } },
  } });
  if (requested && !choices.some(row => row.id === requested)) throw new DomainError("Layanan tidak tersedia atau di luar penugasan Anda.", 403);
  // Default to an active assigned service with waiting/called tickets, not an archive.
  const open = requested ? null : await db.queueTicket.findFirst({ where: {
    queueDate: new Date(date + "T00:00:00Z"), status: { in: ["menunggu", "dipanggil"] },
    service: { isActive: true, facility: activeAssigned },
  }, orderBy: [{ queueNumber: "asc" }, { id: "asc" }], select: { serviceId: true } });
  const selected = requested ?? open?.serviceId ?? choices.find(row => row.isActive && row.facility.isActive && row.dailyCapacity !== null)?.id ?? choices[0]?.id;
  const chosen = choices.find(row => row.id === selected);
  // Repeat assignment in every patient/count query, including summary and first-in-line.
  const scope: Prisma.QueueTicketWhereInput = { serviceId: selected ?? -1n, queueDate: new Date(date + "T00:00:00Z"), service: { facility: activeAssigned } };
  const [rows, front, called, grouped] = await Promise.all([
    db.queueTicket.findMany({ where: { ...scope, status }, orderBy: [{ queueNumber: "asc" }, { id: "asc" }], skip: (page - 1) * 20, take: 21, select: { id: true, serviceId: true, queueNumber: true, status: true, createdAt: true, user: { select: { name: true } } } }),
    db.queueTicket.findFirst({ where: { ...scope, status: "menunggu" }, orderBy: [{ queueNumber: "asc" }, { id: "asc" }], select: { id: true, serviceId: true, queueNumber: true, user: { select: { name: true } } } }),
    db.queueTicket.findMany({ where: { ...scope, status: "dipanggil" }, orderBy: { queueNumber: "asc" }, select: { id: true, queueNumber: true, user: { select: { name: true } } } }),
    db.queueTicket.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(statuses.map(s => [s, grouped.find(g => g.status === s)?._count._all ?? 0])) as Record<QueueStatus, number>;
  const today = date === jakartaToday();
  const operational = !!chosen && chosen.isActive && chosen.facility.isActive && (chosen.isDemo || (!!safeSourceUrl(chosen.sourceUrl) && !!chosen.verifiedAt && chosen.verifiedAt <= new Date()));
  return { date, page, status, choices, selected, chosen, rows, front, called, counts, today, canAct: today && operational };
}
