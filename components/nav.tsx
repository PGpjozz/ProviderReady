"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const on = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname();
  return <nav aria-label="Main" style={{ flexWrap: "wrap" }}>{[["/", "Home"], ["/groups", "Groups"], ...(admin ? [["/learners", "Learners"]] : []), ["/evidence", "Monitoring"], ...(admin ? [["/settings", "Settings"]] : [])].map(([h, t]) =>
    <Link key={h} href={h} aria-current={on(path, h) ? "page" : undefined}>{t}</Link>)}</nav>;
}
export function Tabs({ base, items }: { base: string; items: [string, string][] }) {
  const path = usePathname();
  return <nav className="tabs" aria-label="Group">{items.map(([k, t]) => { const h = base + (k && "/" + k); return <Link key={k} href={h} aria-current={(k ? on(path, h) : path === base || path.startsWith(base + "/learners") || path.endsWith("/import")) ? "page" : undefined}>{t}</Link>; })}</nav>;
}
