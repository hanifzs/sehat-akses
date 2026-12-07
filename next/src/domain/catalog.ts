import { DomainError } from "./errors";
import { LinkedList } from "./structures/linked-list";
import { Recursion } from "./structures/recursion";
import { Tree, type CategoryRow } from "./structures/tree";

export const districts = ["Balongbendo", "Buduran", "Candi", "Gedangan", "Jabon", "Krembung", "Krian", "Porong", "Prambon", "Sedati", "Sidoarjo", "Sukodono", "Taman", "Tanggulangin", "Tarik", "Tulangan", "Waru", "Wonoayu"] as const;

/** Kecamatan represented by the sourced, active directory. Public filters show only these. */
export const searchDistricts = ["Sidoarjo", "Taman"] as const;
export const facilityTypes = ["puskesmas", "klinik", "rumah_sakit"] as const;
export type FacilityType = typeof facilityTypes[number];
export type SearchInput = Record<string, string | string[] | undefined>;
export type Filters = { q: string; district: string; type: string; page: number };

export function filters(input: SearchInput): Filters {
  function text(key: string, fallback = ""): string {
    const value = input[key] ?? fallback;
    if (typeof value !== "string" || /[\u0000-\u001f\u007f]/u.test(value)) throw new DomainError("Isi satu nilai teks untuk filter.");
    return value.trim();
  }
  const q = text("q"), district = text("district"), type = text("type"), page = text("page", "1");
  if ([...q].length > 120 || !/^[1-9][0-9]{0,5}$/.test(page)) throw new DomainError("Pencarian atau halaman tidak valid.");
  if (district && !districts.some(d => d === district)) throw new DomainError("Kecamatan tidak dikenal.");
  if (type && !facilityTypes.some(t => t === type)) throw new DomainError("Jenis fasilitas tidak dikenal.");
  return { q, district, type, page: Number(page) };
}

export type DirectoryRow = {
  id: bigint; name: string; type: FacilityType; district: string; address: string;
  isDemo: boolean; services: readonly { name: string }[];
};

/** Drops only sentences that describe the app itself as a demo/simulation.
 * Verified facts, sources and source URLs in the remaining sentences stay intact. */
export function displayDescription(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .split(/(?<=[.!?])\s+/)
    .filter(part => !/\b(DEMO|simulasi|akademik)\b|bukan kanal pendaftaran resmi|bukti kerja sama/i.test(part))
    .join(" ")
    .trim();
}

/** Editorial homepage order only, not a claim about distance or medical quality. */
export function featuredFacilities<T extends { id: bigint }>(rows: readonly T[], preferredId: bigint): T[] {
  return [...rows.filter(row => row.id === preferredId), ...rows.filter(row => row.id !== preferredId)];
}

/** Receives only active, public-safe records; query text is always literal. */
export function directory<T extends DirectoryRow>(rows: readonly T[], input: Filters) {
  const list = new LinkedList<T>();
  for (const row of rows) list.append(row);
  const term = input.q.toLocaleLowerCase("id-ID");
  const matched = list.searchAll(row =>
    (!input.district || row.district === input.district) &&
    (!input.type || row.type === input.type) &&
    (!term || row.name.toLocaleLowerCase("id-ID").includes(term) ||
      row.services.some(service => service.name.toLocaleLowerCase("id-ID").includes(term))),
  );
  return { facilities: matched.slice((input.page - 1) * 12, input.page * 12), total: matched.length,
    page: input.page, pages: Math.max(1, Math.ceil(matched.length / 12)), engine: "LinkedList.searchAll" as const };
}

export function categoryTree<T extends CategoryRow>(rows: readonly T[]): Tree<T> {
  return Tree.fromRows([...rows].sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }) || (a.id < b.id ? -1 : 1)));
}

export function categoryOutline<T extends CategoryRow>(rows: readonly T[]) {
  const paths = new Map<bigint, string>([[0n, ""]]);
  const depths = new Map<bigint, number>([[0n, -1]]);
  return Recursion.preorder(categoryTree(rows).root).flatMap(node => {
    if (!node.data) return [];
    const parent = node.data.parentId ?? 0n;
    const path = (parent ? `${paths.get(parent)} / ` : "") + node.data.name;
    const depth = depths.get(parent)! + 1;
    paths.set(node.id, path);
    depths.set(node.id, depth);
    return [{ ...node.data, path, depth }];
  });
}

export function assertCategoryParent<T extends CategoryRow>(rows: readonly T[], parentId: bigint | null, id: bigint | null): void {
  const tree = categoryTree(rows);
  if (parentId !== null && (parentId === id || !tree.find(parentId) || (id !== null && tree.containsInSubtree(id, parentId)))) {
    throw new DomainError("Parent kategori tidak ditemukan atau membentuk siklus.");
  }
  if (id === null) {
    const next = rows.reduce((max, row) => row.id > max ? row.id : max, 0n) + 1n;
    Tree.fromRows([...rows, { id: next, parentId, name: "Kategori baru" }]);
  } else {
    if (!tree.find(id)) throw new DomainError("Kategori tidak ditemukan.", 404);
    Tree.fromRows(rows.map(row => row.id === id ? { ...row, parentId } : row));
  }
}

export function safeSourceUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !!url.hostname ? value : null;
  } catch { return null; }
}
