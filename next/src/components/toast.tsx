"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { motionEase, motionTokens } from "@/domain/motion";
import { usePrefersReducedMotion } from "./reduced-motion";

type Tone = "success" | "error";
type Notice = { id: number; tone: Tone; message: string };

const storeKey = "sehat_akses_notice";
const listeners = new Set<(notice: Notice) => void>();
let nextId = 1;

/** Safe outside the browser; notifications are only rendered by the viewport. */
export function notify(tone: Tone, message: string, persist = false) {
  const notice: Notice = { id: nextId++, tone, message };
  for (const listener of listeners) listener(notice);
  if (persist && typeof window !== "undefined") {
    try { window.sessionStorage.setItem(storeKey, JSON.stringify(notice)); } catch { /* storage may be blocked */ }
  }
}

export function ToastViewport() {
  const [items, setItems] = useState<Notice[]>([]);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const receive = (notice: Notice) => setItems(current => [...current.slice(-2), notice]);
    listeners.add(receive);
    try {
      const saved = window.sessionStorage.getItem(storeKey);
      if (saved) {
        window.sessionStorage.removeItem(storeKey);
        const notice: Notice = JSON.parse(saved);
        if (typeof notice.message === "string" && (notice.tone === "success" || notice.tone === "error")) receive({ ...notice, id: nextId++ });
      }
    } catch { /* private mode or malformed notice: skip silently */ }
    return () => { listeners.delete(receive); };
  }, []);

  useEffect(() => {
    if (!items.length) return;
    const timers = items.map(notice => window.setTimeout(
      () => setItems(current => current.filter(item => item.id !== notice.id)),
      motionTokens.toastHold,
    ));
    return () => timers.forEach(window.clearTimeout);
  }, [items]);

  return <div className="toast-viewport" role="status" aria-live="polite" aria-label="Notifikasi">
    <AnimatePresence initial={false}>{items.map(notice => reduced
      ? <div key={notice.id} className={`toast toast-${notice.tone}`}><span className="toast-mark" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span><span>{notice.message}</span></div>
      : <motion.div key={notice.id} className={`toast toast-${notice.tone}`}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.99 }}
          transition={{ duration: motionTokens.base, ease: motionEase }}>
          <span className="toast-mark" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span><span>{notice.message}</span>
        </motion.div>)}</AnimatePresence>
  </div>;
}
