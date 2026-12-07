"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function StaffRefresh({ updatedAt }: { updatedAt: string }) {
  const router = useRouter(), [automatic, setAutomatic] = useState(false), [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => { if (host.current) host.current.dataset.enhanced = "true"; }, []);
  function refresh() {
    const desk = host.current?.closest(".staff-desk");
    if (!desk || document.visibilityState !== "visible" || pending) return;
    const dirty = [...desk.querySelectorAll<HTMLInputElement | HTMLSelectElement>("form input:not([type=hidden]), form select")].some(field => field instanceof HTMLSelectElement
      ? field.value !== ([...field.options].find(option => option.defaultSelected)?.value ?? field.options[0]?.value)
      : field.type === "checkbox" ? field.checked !== field.defaultChecked : field.value !== field.defaultValue);
    if (dirty || desk.querySelector("form:focus-within, form button[type=submit]:disabled, details[open], form [role=alert]")) {
      setMessage("Pembaruan dijeda. Terapkan filter atau selesaikan formulir dahulu."); return;
    }
    setMessage(""); startTransition(() => router.refresh());
  }
  // Keep the interval stable while using current pending/router state.
  const run = useRef(refresh); useEffect(() => { run.current = refresh; });
  useEffect(() => { if (!automatic) return; const timer = window.setInterval(() => run.current(), 30000); return () => window.clearInterval(timer); }, [automatic]);
  return <div className="desk-refresh" ref={host}>
    <div><button type="button" className="button secondary" onClick={refresh} disabled={pending}>{pending ? "Memperbarui…" : "Perbarui data"}</button><label><input type="checkbox" checked={automatic} onChange={event => { setAutomatic(event.target.checked); setMessage(""); }} /> Otomatis tiap 30 detik</label></div>
    <p aria-live="polite">{message || `Dibaca ${updatedAt} WIB · ${automatic ? "pembaruan berkala aktif" : "pembaruan manual"}`}</p>
    <noscript><p>Muat ulang halaman untuk memperbarui data. Filter dan tindakan tetap dapat digunakan melalui formulir.</p></noscript>
  </div>;
}
