/** Match a section boundary, never a similarly named neighbouring route. */
export function isNavigationActive(pathname: string | null, href: string, exact = false): boolean {
  if (!pathname) return false;
  return pathname === href || (!exact && href !== "/" && pathname.startsWith(href + "/"));
}
