export const roles = ["pasien", "petugas", "admin"] as const;
export type Role = typeof roles[number];
export const IDLE_SECONDS = 1800;
export const ABSOLUTE_SECONDS = 28800;
export type SessionState = {
  sessionVersion: number; createdAt: Date; lastSeenAt: Date; expiresAt: Date;
  user: { id: bigint; name: string; role: Role; isActive: boolean; sessionVersion: number };
};

export function sessionValid(session: SessionState, now = new Date()): boolean {
  const time = now.getTime();
  const created = session.createdAt.getTime(), seen = session.lastSeenAt.getTime(), expires = session.expiresAt.getTime();
  return [time, created, seen, expires].every(Number.isFinite) && created <= time && seen <= time &&
    expires > time && time - created < ABSOLUTE_SECONDS * 1000 && time - seen < IDLE_SECONDS * 1000 &&
    session.user.isActive && roles.includes(session.user.role) && session.sessionVersion === session.user.sessionVersion;
}
