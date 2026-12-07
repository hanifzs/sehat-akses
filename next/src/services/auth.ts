import { createHash, randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { DomainError } from "../domain/errors";
import { identity, password, confirmation, type Input } from "../domain/validation";
import { sessionValid, ABSOLUTE_SECONDS, roles, type Role } from "../domain/session";
import { actor, audit, transaction, type Actor, type DB } from "./shared";

export const tokenHash = (value: string) => createHash("sha256").update(value).digest("hex");
export async function verifyPassword(value: string, stored: string): Promise<boolean> {
  if (!value || Buffer.byteLength(value, "utf8") > 72 || value.includes("\0") || !/^\$2[aby]\$[0-9]{2}\$/.test(stored)) return false;
  return compare(value, stored.replace(/^\$2y\$/, "$2b$"));
}
export async function limit(db: DB, key: string, max: number, seconds = 900) {
  const digest = tokenHash(key);
  const rows = await db.$queryRaw<{ attempts: number }[]>`INSERT INTO auth_rate_limits(key_hash,attempts,expires_at)
    VALUES (${digest},1,now()+${seconds}*interval '1 second') ON CONFLICT(key_hash) DO UPDATE
    SET attempts=CASE WHEN auth_rate_limits.expires_at<=now() THEN 1 ELSE auth_rate_limits.attempts+1 END,
    expires_at=CASE WHEN auth_rate_limits.expires_at<=now() THEN now()+${seconds}*interval '1 second' ELSE auth_rate_limits.expires_at END RETURNING attempts`;
  if (rows[0].attempts > max) throw new DomainError("Terlalu banyak percobaan. Tunggu sebelum mencoba kembali.", 429);
}
export async function register(db: DB, input: Input, address: string) {
  await limit(db, "register:" + address, 10, 3600);
  confirmation(input);
  const data = identity(input), secret = await hash(password(input), 12);
  return transaction(db, async tx => {
    const user = await tx.user.create({ data: { ...data, password: secret, role: "pasien" } });
    await audit(tx, user.id, "auth.register");
    return user.id;
  });
}
export async function login(db: DB, input: Input, address: string, oldToken?: string) {
  const email = (input.email ?? "").trim().toLowerCase();
  await limit(db, "login-ip:" + address, 40);
  await limit(db, "login-account:" + email, 8);
  const expectedRole = input.login_role;
  if (expectedRole !== undefined && !roles.includes(expectedRole as Role)) throw new DomainError("Pilih peran login yang valid.");
  return transaction(db, async tx => {
    const user = await tx.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    // Valid dummy bcrypt hash still incurs compare when email is not registered.
    const dummy = "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.";
    const verified = await verifyPassword(input.password ?? "", user?.password ?? dummy);
    // Role selection is an intent check, NEVER the source of session privileges.
    // Omitting it preserves existing API clients; user.role still comes from DB.
    if (!user || !user.isActive || !verified || (expectedRole !== undefined && user.role !== expectedRole)) throw new DomainError("Email, password, atau peran tidak sesuai.", 401);
    const token = randomBytes(32).toString("hex");
    if (oldToken) await tx.session.deleteMany({ where: { tokenHash: tokenHash(oldToken) } });
    await tx.session.create({ data: { tokenHash: tokenHash(token), userId: user.id, sessionVersion: user.sessionVersion,
      expiresAt: new Date(Date.now() + ABSOLUTE_SECONDS * 1000) } });
    await audit(tx, user.id, "auth.login");
    return { token, role: user.role };
  });
}
export async function resolveSession(db: DB, token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const digest = tokenHash(token);
  const state = await db.session.findUnique({ where: { tokenHash: digest }, include: { user: true } });
  if (!state || !sessionValid(state)) return null;
  // Throttled sliding idle timer. Absolute expiresAt is never extended.
  if (Date.now() - state.lastSeenAt.getTime() > 30_000) await db.session.updateMany({ where: { tokenHash: digest, sessionVersion: state.user.sessionVersion }, data: { lastSeenAt: new Date() } });
  return { id: state.user.id, name: state.user.name, email: state.user.email, role: state.user.role,
    rowVersion: state.user.rowVersion, sessionVersion: state.user.sessionVersion };
}
export async function logout(db: DB, token: string) {
  await transaction(db, async tx => {
    const session = await tx.session.findUnique({ where: { tokenHash: tokenHash(token) } });
    if (session) {
      await tx.session.delete({ where: { tokenHash: tokenHash(token) } });
      await audit(tx, session.userId, "auth.logout");
    }
  });
}
export async function reauth(db: DB, who: Actor, value: string, message = "Password akun Anda tidak sesuai.") {
  await limit(db, "reauth:" + who.id, 10);
  const user = await actor(db, who);
  if (!await verifyPassword(value, user.password)) throw new DomainError(message);
  return user;
}
