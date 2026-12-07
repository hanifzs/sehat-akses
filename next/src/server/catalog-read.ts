import "server-only";
import { database } from "./db";
import { categoryOutline, directory, type Filters } from "@/domain/catalog";
import { markerEligible } from "@/domain/map";
import { Prisma } from "@/generated/prisma/client";
import { publicServiceWhere } from "@/services/catalog";

const visibleService: Prisma.HealthServiceWhereInput = publicServiceWhere;

export async function readDirectory(input: Filters) {
  const rows = await database().facility.findMany({
    where: { isActive: true }, orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, type: true, address: true, district: true, isDemo: true,
      services: { where: visibleService, select: { name: true }, orderBy: { name: "asc" } } },
  });
  return directory(rows, input);
}

export async function readFacility(id: bigint) {
  return database().facility.findFirst({
    where: { id, isActive: true },
    select: { id: true, name: true, type: true, address: true, district: true, phone: true,
      operatingHours: true, description: true, isDemo: true, sourceUrl: true, verifiedAt: true,
      services: { where: visibleService, orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { id: true, name: true, description: true, isDemo: true, dailyCapacity: true, sourceUrl: true, verifiedAt: true } } },
  });
}

export async function readServices(input: Filters) {
  // The current catalogue is academic/small. Filter literally, never SQL wildcards.
  const [rows, categories] = await Promise.all([
    database().healthService.findMany({ where: { ...visibleService, facility: { isActive: true } },
      orderBy: [{ name: "asc" }, { id: "asc" }], select: {
        id: true, name: true, description: true, isDemo: true, categoryId: true, dailyCapacity: true, sourceUrl: true, verifiedAt: true,
        facility: { select: { id: true, name: true, district: true, type: true, isDemo: true } },
        category: { select: { isDemo: true } },
      } }),
    database().category.findMany({ orderBy: { id: "asc" } }),
  ]);
  const outline = categoryOutline(categories);
  const paths = new Map(outline.map(row => [row.id, row.path]));
  const term = input.q.toLocaleLowerCase("id-ID");
  const matched = rows.filter(row => (!input.district || row.facility.district === input.district) &&
    (!input.type || row.facility.type === input.type) && (!term || `${row.name} ${row.facility.name}`.toLocaleLowerCase("id-ID").includes(term)));
  return { services: matched.slice((input.page - 1) * 12, input.page * 12).map(row => ({ ...row,
    effectiveDemo: row.isDemo || row.facility.isDemo || row.category.isDemo,
    categoryPath: paths.get(row.categoryId) ?? "Kategori tidak tersedia" })), total: matched.length,
    page: input.page, pages: Math.max(1, Math.ceil(matched.length / 12)), outline };
}

export async function readMarkers() {
  const rows = await database().facility.findMany({ where: { isActive: true, isDemo: false, latitude: { not: null }, longitude: { not: null } },
    orderBy: { id: "asc" }, select: { id: true, name: true, type: true, address: true, district: true, isActive: true, latitude: true, longitude: true,
      coordinateSourceUrl: true, coordinatesVerifiedAt: true } });
  return rows.flatMap(row => {
    const candidate = { ...row, latitude: row.latitude?.toString() ?? null, longitude: row.longitude?.toString() ?? null };
    return markerEligible(candidate) ? [{ id: row.id.toString(), name: row.name,
      type: row.type, address: row.address, district: row.district, sourceUrl: row.coordinateSourceUrl!, checkedAt: row.coordinatesVerifiedAt!.toISOString(),
      latitude: Number(candidate.latitude), longitude: Number(candidate.longitude) }] : [];
  }).slice(0, 200);
}
