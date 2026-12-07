import { NextRequest, NextResponse } from "next/server";
import { database } from "@/server/db";
import { verifyForm } from "@/server/csrf";
import { DomainError } from "@/domain/errors";
import { id, version, confirmation, type Input } from "@/domain/validation";
import { resolveSession, login, register, logout, limit } from "@/services/auth";
import { saveCatalog, deleteCatalog, undoCatalog, entity } from "@/services/catalog";
import { book, callNext, cancelOwn, staffStatus } from "@/services/queues";
import { manageAccount, updateProfile } from "@/services/accounts";
import { facilitySearchIntent, loginDestination } from "@/domain/login-flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowed = ["masuk", "daftar", "keluar", "katalog-simpan", "katalog-hapus", "undo", "booking", "batal", "panggil", "selesai", "batal-petugas", "akun", "profil", "password"];
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));

async function input(request: Request): Promise<Input> {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) throw new DomainError("Format formulir tidak didukung.", 415);
  if (Number(request.headers.get("content-length") ?? 0) > 32768) throw new DomainError("Formulir terlalu besar.", 413);
  const reader = request.body?.getReader(), chunks: Uint8Array[] = []; let length = 0;
  if (!reader) throw new DomainError("Formulir kosong.");
  while (true) { const part = await reader.read(); if (part.done) break; length += part.value.length; if (length > 32768) { await reader.cancel(); throw new DomainError("Formulir terlalu besar.", 413); } chunks.push(part.value); }
  const params = new URLSearchParams(Buffer.concat(chunks).toString("utf8")), result: Input = {};
  for (const [key, value] of params) { if (key in result || ["__proto__", "constructor", "prototype"].includes(key)) throw new DomainError("Gunakan satu nilai per kolom."); result[key] = value; }
  return result;
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const wantsJson = request.headers.get("accept")?.includes("application/json");
  let clear = false, issued: string | null = null;
  try {
    const { action } = await params;
    if (!allowed.includes(action)) throw new DomainError("Aksi tidak ditemukan.", 404);
    const origin = request.headers.get("origin"), expected = process.env.APP_URL;
    if (!expected || !origin || new URL(expected).origin !== origin || request.headers.get("sec-fetch-site") === "cross-site") throw new DomainError("Origin permintaan tidak sesuai.", 403);
    const form = await input(request), token = request.cookies.get("sehat_akses_session")?.value;
    verifyForm(form._csrf ?? "", request.cookies.get("sehat_akses_csrf")?.value ?? "", token ?? "guest");
    if (action === "keluar") {
      try { if (token) await logout(database(), token); } catch { /* local cookie must be removed even if database/config is unavailable */ }
      const response = wantsJson ? NextResponse.json({ redirect: "/" }) : NextResponse.redirect(new URL("/", request.url), 303);
      response.cookies.set("sehat_akses_session", "", { path: "/", httpOnly: true, secure: new URL(expected).protocol === "https:" || process.env.VERCEL === "1", sameSite: "lax", maxAge: 0 });
      response.headers.set("Cache-Control", "no-store, private");
      return response;
    }
    const db = database(); let destination = "/";
    // Vercel supplies its own trusted forwarding header. Else use a global bucket,
    // never trust arbitrary X-Forwarded-For to bypass rate limits on shared hosts.
    const address = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for") ?? "unknown" : "local";
    if (action === "masuk") {
      const intent = facilitySearchIntent({ tujuan: form.after_login, q: form.q, district: form.district });
      const auth = await login(db, form, address, token); issued = auth.token; destination = loginDestination(auth.role, intent);
    } else if (action === "daftar") {
      await register(db, form, address); destination = "/masuk?terdaftar=1";
    } else {
      const user = await resolveSession(db, token);
      if (!user) throw new DomainError("Sesi berakhir. Silakan masuk kembali.", 401);
      await limit(db, `write:${user.id}`, 90, 60);
      if (action.startsWith("katalog-")) {
        const kind = entity(form.entity);
        if (action === "katalog-simpan") await saveCatalog(db, user, kind, form, form.id ? id(form.id) : null);
        else { confirmation(form); await deleteCatalog(db, user, kind, id(form.id), version(form.row_version)); }
        destination = `/kelola/${kind}`;
      } else if (action === "undo") { await undoCatalog(db, user, id(form.log_id)); destination = "/aktivitas"; }
      else if (action === "booking") { confirmation(form); const ticket = await book(db, user, id(form.service_id), form.queue_date); destination = `/antrean/detail?id=${ticket}`; }
      else if (action === "batal") { confirmation(form); await cancelOwn(db, user, id(form.id)); destination = "/antrean"; }
      else if (action === "panggil") { await callNext(db, user, id(form.service_id), form.queue_date, id(form.expected_id)); destination = `/operasional?service_id=${id(form.service_id)}`; }
      else if (action === "selesai" || action === "batal-petugas") { confirmation(form); await staffStatus(db, user, id(form.id), action === "selesai" ? "selesai" : "dibatalkan"); destination = "/operasional"; }
      else if (action === "akun") { await manageAccount(db, user, form.action, form.id ? id(form.id) : null, form); destination = form.action === "password" ? "/kelola/akun?password_diperbarui=1" : "/kelola/akun"; }
      else if (action === "profil" || action === "password") { await updateProfile(db, user, form, action === "password"); clear = true; destination = "/masuk?diperbarui=1"; }
    }
    const response = wantsJson ? NextResponse.json({ redirect: destination }) : NextResponse.redirect(new URL(destination, request.url), 303);
    response.headers.set("Cache-Control", "no-store, private");
    const secure = new URL(process.env.APP_URL!).protocol === "https:" || process.env.VERCEL === "1";
    if (issued || clear) response.cookies.set("sehat_akses_session", issued ?? "", { path: "/", httpOnly: true, secure, sameSite: "lax", maxAge: clear ? 0 : 28800 });
    return response;
  } catch (error) {
    const status = error instanceof DomainError ? error.status : 503;
    const message = error instanceof DomainError ? error.message : "Data sementara tidak tersedia. Tidak ada perubahan parsial yang disimpan.";
    const headers = { "Cache-Control": "no-store, private" };
    return wantsJson ? NextResponse.json({ error: message }, { status, headers }) : new NextResponse(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Permintaan belum berhasil — Sehat Akses</title><h1>Permintaan belum berhasil</h1><p>${escapeHtml(message)}</p><p><a href="/">Kembali ke Sehat Akses</a></p></html>`, { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  }
}
