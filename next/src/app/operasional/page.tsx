import { requireUser } from "@/server/session-read";
import type { SearchInput } from "@/domain/catalog";
import { StaffDesk } from "@/components/staff-desk";

export const dynamic = "force-dynamic";
export default async function OperationsPage({ searchParams }: { searchParams: Promise<SearchInput> }) {
  const user = await requireUser("petugas");
  return <StaffDesk user={user} input={await searchParams} />;
}
