import { filters, type SearchInput } from "./catalog";
import type { Role } from "./session";
import { DomainError } from "./errors";

export type FacilitySearchIntent = { after_login: "fasilitas"; q: string; district: string };

/** Only this fixed continuation is allowed. Never accept a user-supplied URL. */
export function facilitySearchIntent(input: SearchInput): FacilitySearchIntent | null {
  if (input.tujuan === undefined || input.tujuan === "") return null;
  if (input.tujuan !== "fasilitas") throw new DomainError("Tujuan pencarian tidak valid.");
  const parsed = filters({ q: input.q, district: input.district });
  return { after_login: "fasilitas", q: parsed.q, district: parsed.district };
}

export function loginDestination(role: Role, intent: FacilitySearchIntent | null): string {
  if (role !== "pasien" || !intent) return `/dashboard/${role}`;
  const query = new URLSearchParams();
  if (intent.q) query.set("q", intent.q);
  if (intent.district) query.set("district", intent.district);
  return query.size ? `/fasilitas?${query}` : "/fasilitas";
}
