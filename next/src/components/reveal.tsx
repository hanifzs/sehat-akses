"use client";

import { createElement } from "react";
import { motion } from "motion/react";
import { motionEase, motionTokens } from "@/domain/motion";
import { usePrefersReducedMotion } from "./reduced-motion";

type RevealTag = "div" | "section" | "article" | "aside" | "footer" | "figure" | "li" | "h2" | "p";

/**
 * Keeps the exact element and class name of the server markup. Reduced motion
 * renders the final readable state; the CSS layer also guards the pre-hydration frame.
 */
export function Reveal({ as = "div", className = "", delay = 0, children }: {
  as?: RevealTag; className?: string; delay?: number; children?: React.ReactNode;
}) {
  const reduced = usePrefersReducedMotion();
  const Component = motion[as] as React.ElementType;
  return createElement(Component, {
    className,
    "data-reveal": reduced ? "off" : "pending",
    initial: reduced ? false : { opacity: 0, y: motionTokens.lift },
    whileInView: reduced ? undefined : { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.12 },
    transition: { duration: motionTokens.reveal, delay, ease: motionEase },
  }, children);
}
