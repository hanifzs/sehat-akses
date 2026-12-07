import { redirect } from "next/navigation";
import { requireUser } from "@/server/session-read";
export default async function Dashboard() { const user = await requireUser(); redirect(`/dashboard/${user.role}`); }
