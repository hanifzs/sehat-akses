import { actor, type Actor, type DB } from "./shared";
import { DomainError } from "../domain/errors";
import type { SearchInput } from "../domain/catalog";
import { queueDate } from "../domain/queue";
import { id } from "../domain/validation";

export const historyStatuses = ["selesai", "dibatalkan"] as const;

/** Read-only history in current assignments, including retained inactive facilities. */
export async function readStaffHistory(db: DB, who: Actor, input: SearchInput) {
  await actor(db, who, "petugas");
  const pageText = input.page ?? "1", statusText = input.status ?? "";
  if (typeof pageText !== "string" || !/^[1-9][0-9]{0,5}$/.test(pageText) ||
    typeof statusText !== "string" || (statusText && !historyStatuses.some(status => status === statusText))) {
    throw new DomainError("Filter riwayat tidak valid.");
  }
  const page = Number(pageText), status = historyStatuses.find(value => value === statusText);
  const date = input.queue_date === undefined || input.queue_date === "" ? undefined : queueDate(input.queue_date);
  const facilityId = input.facility_id === undefined || input.facility_id === "" ? undefined : id(input.facility_id);
  const assigned = { assignments: { some: { userId: who.id } } };
  const facilities = await db.facility.findMany({ where: assigned,
    orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true, isActive: true } });
  if (facilityId && !facilities.some(row => row.id === facilityId)) throw new DomainError("Fasilitas di luar penugasan Anda.", 403);
  // Repeat assignment in the ticket query. URL filters never grant access to a facility.
  const rows = await db.queueTicket.findMany({
    where: { facilityId, queueDate: date ? new Date(date + "T00:00:00Z") : undefined,
      status: status ?? { in: [...historyStatuses] }, service: { facility: assigned } },
    orderBy: [{ queueDate: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 21,
    select: { id: true, queueDate: true, queueNumber: true, status: true,
      user: { select: { name: true } }, service: { select: { name: true, facility: { select: { name: true } } } } },
  });
  return { facilities, rows, page, date, status, facilityId };
}
