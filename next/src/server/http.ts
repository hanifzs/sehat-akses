import "server-only";
import { DomainError } from "@/domain/errors";

export const privateHeaders = { "Cache-Control": "no-store, private" };
export function safeFailure(error: unknown): Response {
  if (error instanceof DomainError) return Response.json({ error: error.message }, { status: error.status, headers: privateHeaders });
  // Do not log raw Prisma errors/connection URLs/SQL parameters to provider logs.
  return Response.json({ error: "Data sementara tidak tersedia. Periksa konfigurasi melalui pengelola." }, { status: 503, headers: privateHeaders });
}
