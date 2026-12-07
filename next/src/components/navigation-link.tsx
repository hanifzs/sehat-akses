"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavigationActive } from "@/domain/navigation";

export function NavigationLink({ href, children, className, exact = false }: {
  href: string; children: React.ReactNode; className?: string; exact?: boolean;
}) {
  const active = isNavigationActive(usePathname(), href, exact);
  return <Link href={href} className={className} aria-current={active ? "page" : undefined}>{children}</Link>;
}
