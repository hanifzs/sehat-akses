"use client";

import { useEffect } from "react";
import { motionTokens } from "@/domain/motion";

/** Marks a scrolled header for a restrained background/shadow transition. */
export function HeaderScroll() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!header) return;
    const update = () => header.toggleAttribute("data-scrolled", window.scrollY > motionTokens.scrollThreshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return null;
}
