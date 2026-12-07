import { DomainError } from "./errors";
import { Queue } from "./structures/queue";

export const statuses = ["menunggu", "dipanggil", "selesai", "dibatalkan"] as const;
export type QueueStatus = typeof statuses[number];

export function jakartaToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function addDays(date: string, days: number): string {
  const value = new Date(`${queueDate(date)}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function queueDate(value: unknown, booking = false, now = new Date()): string {
  if (typeof value !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) throw new DomainError("Tanggal wajib YYYY-MM-DD.");
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value || value < "2000-01-01" || value > "2100-12-31") throw new DomainError("Tanggal tidak valid.");
  if (booking) {
    const today = jakartaToday(now);
    if (value < today || value > addDays(today, 7)) throw new DomainError("Booking hanya hari ini sampai +7 (Asia/Jakarta).");
  }
  return value;
}
export function transition(from: QueueStatus, to: QueueStatus): void {
  if (!((from === "menunggu" && (to === "dipanggil" || to === "dibatalkan")) || (from === "dipanggil" && to === "selesai"))) {
    throw new DomainError("Status berubah atau transisi tidak diizinkan.", 409);
  }
}
export type WaitingTicket = { id: bigint; queueNumber: bigint };

/** Caller must load the WHOLE locked service/date scope, not one paginated page. */
export function nextWaiting<T extends WaitingTicket>(orderedRows: readonly T[], expectedId: bigint): T {
  const fifo = new Queue<T>();
  let last = 0n;
  for (const row of orderedRows) {
    if (row.queueNumber <= last) throw new DomainError("Urutan FIFO tidak valid.", 409);
    last = row.queueNumber;
    fifo.enqueue(row);
  }
  if (fifo.isEmpty || fifo.front().id !== expectedId) throw new DomainError("Antrean terdepan berubah. Muat ulang.", 409);
  return fifo.dequeue();
}
