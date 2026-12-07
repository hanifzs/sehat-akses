import { safeSourceUrl } from "./catalog";
import type { FacilityType } from "./catalog";

export type FacilityMarker = {
  id: string; name: string; type: FacilityType; address: string; district: string;
  latitude: number; longitude: number; sourceUrl: string; checkedAt: string;
};

export const mapTypes: Record<FacilityType, { label: string; symbol: string }> = {
  rumah_sakit: { label: "Rumah sakit", symbol: "RS" },
  klinik: { label: "Klinik", symbol: "K" },
  puskesmas: { label: "Puskesmas", symbol: "P" },
};

export type MapCandidate = {
  id: bigint; name: string; isActive: boolean;
  latitude: string | number | null; longitude: string | number | null;
  coordinateSourceUrl: string | null; coordinatesVerifiedAt: Date | null;
};
export function markerEligible(row: MapCandidate, now = new Date()): boolean {
  const lat = row.latitude === null || row.latitude === "" ? NaN : Number(row.latitude);
  const lng = row.longitude === null || row.longitude === "" ? NaN : Number(row.longitude);
  const checked = row.coordinatesVerifiedAt?.getTime() ?? NaN;
  return row.isActive && Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180 &&
    safeSourceUrl(row.coordinateSourceUrl) !== null && Number.isFinite(checked) &&
    checked >= new Date("2000-01-01T00:00:00+07:00").getTime() && checked <= now.getTime();
}
