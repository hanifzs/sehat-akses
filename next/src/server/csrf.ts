import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { DomainError } from "@/domain/errors";

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || Buffer.byteLength(value) < 32 || value.startsWith("REPLACE_")) throw new DomainError("Konfigurasi keamanan belum siap. Hubungi pengelola.", 503);
  return value;
}
export function signForm(seed: string, session: string, payload: string): string {
  return createHmac("sha256", secret()).update(`${seed}:${session}:${payload}`).digest("hex");
}
export async function formToken(): Promise<string> {
  const jar = await cookies(), seed = jar.get("sehat_akses_csrf")?.value ?? "";
  if (!/^[a-f0-9]{64}$/.test(seed)) throw new DomainError("Cookie keamanan belum tersedia. Muat ulang halaman.", 403);
  const body = `${Math.floor(Date.now() / 1000)}.${randomBytes(16).toString("hex")}`;
  return `${body}.${signForm(seed, jar.get("sehat_akses_session")?.value ?? "guest", body)}`;
}
export function verifyForm(token: string, seed: string, session: string) {
  if (!/^[a-f0-9]{64}$/.test(seed) || !/^[0-9]{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) throw new DomainError("Token formulir tidak valid. Muat ulang halaman.", 403);
  const [time, nonce, mac] = token.split(".");
  const age = Date.now() / 1000 - Number(time);
  if (age < -30 || age > 8 * 3600 || !timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(signForm(seed, session, `${time}.${nonce}`), "hex"))) throw new DomainError("Token formulir kedaluwarsa atau tidak sesuai.", 403);
}
