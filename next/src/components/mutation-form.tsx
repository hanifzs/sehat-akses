"use client";
import { useEffect, useRef, useState } from "react";
import { notify } from "./toast";
import { failureMessage, successMessage } from "@/domain/motion";

export function MutationForm({ action, token, children, className = "", submit = "Simpan" }: {
  action: string; token: string; children?: React.ReactNode; className?: string; submit?: string;
}) {
  const [error, setError] = useState(""), [pending, setPending] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (formRef.current) formRef.current.dataset.enhanced = "true"; }, []);
  return <form ref={formRef} action={`/api/aksi/${action}`} method="post" className={`mutation-form ${className}`} onSubmit={async event => {
    event.preventDefault(); if (pending) return;
    setPending(true); setError("");
    try {
      const body = new URLSearchParams(); new FormData(event.currentTarget).forEach((value, key) => { if (typeof value === "string") body.append(key, value); });
      const response = await fetch(`/api/aksi/${action}`, { method: "POST", headers: { Accept: "application/json" }, body, credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Permintaan gagal.");
      // Carried in sessionStorage so the confirmation survives the full redirect.
      notify("success", successMessage(action), true);
      window.location.assign(result.redirect);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Koneksi terputus. Coba kembali.");
      notify("error", failureMessage);
      setPending(false); requestAnimationFrame(() => summary.current?.focus());
    }
  }}>
    <input type="hidden" name="_csrf" value={token} />
    {error && <div className="alert alert-danger" tabIndex={-1} role="alert" ref={summary}><strong>Perubahan belum disimpan.</strong><p>{error}</p></div>}
    {children}<button className="button primary" type="submit" disabled={pending}>{pending && <span className="button-spinner" aria-hidden="true" />}{pending ? "Memproses…" : submit}</button>
  </form>;
}
