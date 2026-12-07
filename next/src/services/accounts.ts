import { hash } from "bcryptjs";
import { DomainError } from "../domain/errors";
import { roles, type Role } from "../domain/session";
import { identity, password, flag, version, id, confirmation, type Input } from "../domain/validation";
import { actor, audit, transaction, checkVersion, type Actor, type DB } from "./shared";
import { reauth, verifyPassword } from "./auth";

function access(input: Input) {
  if (!roles.includes(input.role as Role)) throw new DomainError("Peran tidak valid.");
  return { role: input.role as Role, isActive: flag(input, "is_active") };
}
export async function manageAccount(db: DB, who: Actor, action: string, targetId: bigint | null, input: Input) {
  await actor(db, who, "admin");
  await reauth(db, who, input.current_password ?? "", "Password admin yang sedang masuk tidak sesuai. Gunakan password admin Anda, bukan password akun yang dikelola."); confirmation(input);
  const nextPassword = action === "create" || action === "password" ? password(input) : null;
  const secret = nextPassword ? await hash(nextPassword, 12) : null;
  return transaction(db, async tx => {
    await actor(tx, who, "admin");
    if (action === "create") {
      const user = await tx.user.create({ data: { ...identity(input), ...access(input), password: secret! } });
      await audit(tx, who.id, "account.create", "user", user.id, null, { id: user.id, role: user.role, isActive: user.isActive });
      return user.id;
    }
    if (!targetId || targetId === who.id) throw new DomainError("Kelola akun sendiri melalui Profil; akses sendiri tidak dapat diubah.", 409);
    const before = await tx.user.findUnique({ where: { id: targetId } });
    checkVersion(before, version(input.row_version));
    if (!before) throw new DomainError("Akun tidak ditemukan.", 404);
    const minimal = { id: before.id, role: before.role, isActive: before.isActive };
    if (action === "update" || action === "delete") {
      const data = action === "update" ? { ...identity(input), ...access(input) } : { role: before.role, isActive: false };
      if (before.role === "admin" && before.isActive && (data.role !== "admin" || !data.isActive) && await tx.user.count({ where: { role: "admin", isActive: true } }) <= 1) throw new DomainError("Minimal satu admin aktif harus dipertahankan.", 409);
      if (action === "delete") await tx.user.delete({ where: { id: targetId } });
      else {
        if (before.role !== data.role && (await tx.queueTicket.count({ where: { userId: targetId } }) || await tx.facilityStaff.count({ where: { userId: targetId } }))) throw new DomainError("Akun memiliki antrean/penugasan. Riwayat harus dipertahankan.", 409);
        await tx.user.update({ where: { id: targetId }, data: { ...data, rowVersion: { increment: 1 }, sessionVersion: { increment: 1 } } });
        await tx.session.deleteMany({ where: { userId: targetId } });
      }
      await audit(tx, who.id, "account." + action, "user", targetId, minimal, action === "delete" ? null : { id: targetId, role: data.role, isActive: data.isActive });
    } else if (action === "password") {
      if (await verifyPassword(nextPassword!, before.password)) throw new DomainError("Gunakan password baru yang berbeda.");
      await tx.user.update({ where: { id: targetId }, data: { password: secret!, rowVersion: { increment: 1 }, sessionVersion: { increment: 1 } } });
      await tx.session.deleteMany({ where: { userId: targetId } });
      await audit(tx, who.id, "account.password", "user", targetId, minimal, { ...minimal, passwordChanged: true });
    } else if (action === "assign" || action === "unassign") {
      if (before.role !== "petugas") throw new DomainError("Penugasan hanya untuk petugas.", 409);
      const facilityId = id(input.facility_id), facility = await tx.facility.findUnique({ where: { id: facilityId } });
      if (!facility) throw new DomainError("Fasilitas tidak ditemukan.", 404);
      if (action === "assign") {
        if (!before.isActive || !facility.isActive) throw new DomainError("Aktifkan petugas dan fasilitas dahulu.", 409);
        await tx.facilityStaff.create({ data: { userId: targetId, facilityId } });
      } else {
        const removed = await tx.facilityStaff.deleteMany({ where: { userId: targetId, facilityId } });
        if (removed.count !== 1) throw new DomainError("Penugasan sudah dicabut.", 409);
      }
      await tx.user.update({ where: { id: targetId }, data: { rowVersion: { increment: 1 } } });
      await audit(tx, who.id, "account." + action, "user", targetId, null, { id: targetId, facilityId, assigned: action === "assign" });
    } else throw new DomainError("Operasi akun tidak dikenal.", 400);
    return targetId;
  });
}
export async function updateProfile(db: DB, who: Actor, input: Input, passwordOnly: boolean) {
  await reauth(db, who, input.current_password ?? ""); confirmation(input);
  const nextPassword = passwordOnly ? password(input) : null;
  const secret = nextPassword ? await hash(nextPassword, 12) : null;
  return transaction(db, async tx => {
    const user = await actor(tx, who); checkVersion(user, version(input.row_version));
    if (nextPassword && await verifyPassword(nextPassword, user.password)) throw new DomainError("Gunakan password baru yang berbeda.");
    await tx.user.update({ where: { id: who.id }, data: { ...(secret ? { password: secret } : identity(input)), rowVersion: { increment: 1 }, sessionVersion: { increment: 1 } } });
    await tx.session.deleteMany({ where: { userId: who.id } });
    await audit(tx, who.id, passwordOnly ? "profile.password" : "profile.update", "user", who.id, null, { id: who.id, passwordChanged: passwordOnly });
  });
}
