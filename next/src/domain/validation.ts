import { DomainError } from "./errors";
import { districts, facilityTypes, safeSourceUrl } from "./catalog";
import { jakartaToday, queueDate } from "./queue";

export type Input = Record<string, string>;
export function text(input: Input, key: string, max: number, required = true): string {
  const value = (input[key] ?? "").trim();
  if ((required && !value) || [...value].length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)) throw new DomainError(`${key}: isi data yang valid, maksimal ${max} karakter.`);
  return value;
}
export function id(value: unknown): bigint {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) throw new DomainError("ID tidak valid.", 400);
  return BigInt(value);
}
export function version(value: string): number {
  const number = Number(id(value));
  if (!Number.isSafeInteger(number) || number > 2147483647) throw new DomainError("Versi tidak valid.");
  return number;
}
export function flag(input: Input, key: string): boolean {
  if (!["0", "1"].includes(input[key])) throw new DomainError(`${key}: pilih Ya atau Tidak.`);
  return input[key] === "1";
}
export function identity(input: Input) {
  const name = text(input, "name", 120), email = text(input, "email", 190).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new DomainError("Alamat email tidak valid.");
  return { name, email };
}
export function password(input: Input): string {
  const value = input.password ?? "";
  if ([...value].length < 10 || Buffer.byteLength(value, "utf8") > 72 || value.includes("\0") || !/[a-zA-Z]/.test(value) || !/[0-9]/.test(value)) throw new DomainError("Password minimal 10 karakter, memiliki huruf dan angka, maksimal 72 byte.");
  if (value !== input.password_confirmation) throw new DomainError("Konfirmasi password tidak sama.");
  return value;
}
export function confirmation(input: Input) {
  if (input.confirm !== "1") throw new DomainError("Centang konfirmasi sebelum melanjutkan.");
}
function source(input: Input, key: string) {
  const value = text(input, key, 2048, false);
  if (value && !safeSourceUrl(value)) throw new DomainError(`${key}: gunakan URL HTTPS tanpa username/password.`);
  return value || null;
}
function checked(input: Input, key: string): Date | null {
  if (!input[key]) return null;
  const value = queueDate(input[key]);
  if (value > jakartaToday()) throw new DomainError(`${key}: tanggal pemeriksaan tidak boleh di masa depan.`);
  return new Date(`${value}T00:00:00+07:00`);
}
function common(input: Input, entity: string) {
  const isDemo = flag(input, "is_demo");
  const name = text(input, "name", entity === "facilities" ? 180 : entity === "services" ? 150 : 120);
  const max = entity === "facilities" ? 180 : entity === "services" ? 150 : 120;
  if ([...name].length > max) throw new DomainError("Nama terlalu panjang.");
  return { name, description: text(input, "description", 4000, entity === "facilities") || null, isDemo };
}
function evidence(input: Input, isDemo: boolean) {
  const sourceUrl = source(input, "source_url"), verifiedAt = checked(input, "verified_at");
  if (!isDemo && (!sourceUrl || !verifiedAt)) throw new DomainError("Data terverifikasi memerlukan sumber dan tanggal pemeriksaan.");
  return { isActive: flag(input, "is_active"), sourceUrl, verifiedAt };
}
export function facilityData(input: Input) {
  const data = common(input, "facilities");
  if (!facilityTypes.some(t => t === input.type) || !districts.some(d => d === input.district)) throw new DomainError("Jenis fasilitas atau kecamatan tidak valid.");
  const lat = text(input, "latitude", 12, false), lng = text(input, "longitude", 12, false);
  if (!!lat !== !!lng) throw new DomainError("Latitude dan longitude harus berpasangan.");
  for (const [value, max] of [[lat, 90], [lng, 180]] as const) if (value && (!/^-?[0-9]{1,3}(?:\.[0-9]{1,7})?$/.test(value) || Math.abs(Number(value)) > max)) throw new DomainError("Koordinat tidak valid.");
  const coordinateSourceUrl = lat ? source(input, "coordinate_source_url") : null;
  const coordinatesVerifiedAt = lat ? checked(input, "coordinates_verified_at") : null;
  if (lat && (!coordinateSourceUrl || !coordinatesVerifiedAt || input.coordinate_confirmed !== "1")) throw new DomainError("Koordinat memerlukan sumber, tanggal, dan konfirmasi pemeriksaan.");
  const phone = text(input, "phone", 30, false) || null;
  if (phone && !/^[0-9+() .-]{3,30}$/.test(phone)) throw new DomainError("Nomor telepon tidak valid.");
  return { ...data, description: data.description!, ...evidence(input, data.isDemo), type: input.type as typeof facilityTypes[number], district: input.district,
    address: text(input, "address", 1000), phone, operatingHours: text(input, "operating_hours", 1000, false) || null,
    latitude: lat || null, longitude: lng || null, coordinateSourceUrl, coordinatesVerifiedAt };
}
export function categoryData(input: Input) {
  return { ...common(input, "categories"), parentId: input.parent_id ? id(input.parent_id) : null };
}
export function serviceData(input: Input) {
  const data = common(input, "services"), capacity = input.daily_capacity ? Number(input.daily_capacity) : null;
  if (capacity !== null && (!/^[1-9][0-9]{0,4}$/.test(input.daily_capacity) || capacity > 10000)) throw new DomainError("Kapasitas harus 1–10000, atau kosong untuk informasi layanan tanpa antrean.");
  return { ...data, ...evidence(input, data.isDemo), facilityId: id(input.facility_id), categoryId: id(input.category_id), dailyCapacity: capacity };
}
