import { readMarkers } from "@/server/catalog-read";
import { privateHeaders, safeFailure } from "@/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  try { const markers = await readMarkers(); return Response.json({ markers, limit: 200 }, { headers: privateHeaders }); }
  catch (error) { return safeFailure(error); }
}
