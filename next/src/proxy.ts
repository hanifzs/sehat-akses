import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}; style-src 'self' 'nonce-${nonce}'; style-src-attr 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`;
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce); headers.set("Content-Security-Policy", csp);
  const existing = request.cookies.get("sehat_akses_csrf")?.value;
  const canIssueCookie = request.method === "GET" && !request.headers.has("rsc") && !request.headers.has("next-router-prefetch");
  const seed = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
  if (seed !== existing && canIssueCookie) headers.set("cookie", `${request.headers.get("cookie") ?? ""}; sehat_akses_csrf=${seed}`);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "no-store, private");
  // A speculative RSC/prefetch request must NEVER race a navigation and replace
  // the cookie that signed its visible form. Mutations cannot mint a new seed.
  if (seed !== existing && canIssueCookie) response.cookies.set("sehat_akses_csrf", seed, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:" || process.env.VERCEL === "1", path: "/", maxAge: 28800 });
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|assets/|favicon.ico).*)"] };
