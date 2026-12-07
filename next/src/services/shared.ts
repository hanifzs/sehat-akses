import { Prisma, type PrismaClient } from "../generated/prisma/client";
import { DomainError } from "../domain/errors";
import type { Role } from "../domain/session";

export type Actor = { id: bigint; sessionVersion: number };
export type Tx = Prisma.TransactionClient;
export type DB = PrismaClient;
export function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value, (_key, item) => typeof item === "bigint" ? item.toString() : item));
}
export async function audit(tx: Tx, actor: bigint, activity: string, entityType: string | null = null, entityId: bigint | null = null, before?: unknown, after?: unknown, undo = false) {
  return tx.activityLog.create({ data: { userId: actor, activity, description: "Aktivitas: " + activity, entityType, entityId,
    beforeData: before == null ? Prisma.DbNull : json(before), afterData: after == null ? Prisma.DbNull : json(after),
    isUndoable: undo, undoExpectedVersion: undo ? (after as { rowVersion: number }).rowVersion : null } });
}
/** One bounded advisory lock for academic write volume. All domain mutations use
 * the same lock, including account revocation. It prevents cross-feature lock
 * inversions and last-admin races; it is deliberately not a high-throughput design. */
export async function transaction<T>(db: DB, action: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(async tx => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(87125, 1)`;
        return action(tx);
      }, { maxWait: 15000, timeout: 20000 });
    } catch (error) {
      const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "";
      if (code === "P2034" && attempt < 2) continue;
      if (["P2002", "P2003", "P2025", "P2034"].includes(code)) throw new DomainError("Data berubah, nama sudah dipakai, atau masih memiliki relasi/riwayat. Muat ulang dahulu.", 409);
      throw error;
    }
  }
  throw new DomainError("Permintaan bersamaan belum dapat diproses.", 409);
}
export async function actor(tx: Tx, who: Actor, role?: Role) {
  const user = await tx.user.findUnique({ where: { id: who.id } });
  if (!user || !user.isActive || user.sessionVersion !== who.sessionVersion || (role && user.role !== role)) throw new DomainError("Akses akun telah berubah atau tidak diizinkan.", 403);
  return user;
}
export function checkVersion(row: { rowVersion: number } | null, expected: number) {
  if (!row) throw new DomainError("Data tidak ditemukan.", 404);
  if (row.rowVersion !== expected) throw new DomainError("Data berubah sejak formulir dibuka. Muat ulang dahulu.", 409);
}
