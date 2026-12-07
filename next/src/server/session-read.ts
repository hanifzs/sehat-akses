import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect, forbidden } from "next/navigation";
import { database } from "./db";
import type { Role } from "@/domain/session";
import { resolveSession } from "@/services/auth";

export const currentUser = cache(async () => {
  const token = (await cookies()).get("sehat_akses_session")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return resolveSession(database(), token);
});

export async function requireUser(role?: Role) {
  const user = await currentUser();
  if (!user) redirect("/masuk");
  if (role && user.role !== role) forbidden();
  return user;
}
