"use client";

import { usePathname } from "next/navigation";
import { usePrefersReducedMotion } from "./reduced-motion";

/** Route-keyed fade. The key replays a CSS animation without an RSC refetch. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(), reduced = usePrefersReducedMotion();
  return <div className="page-transition" data-motion={reduced ? "off" : "on"} key={reduced ? undefined : pathname}>{children}</div>;
}
