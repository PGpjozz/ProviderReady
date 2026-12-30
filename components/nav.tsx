"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon, type IconName } from "./icons";
const on = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
type Item = [string, string, IconName];
export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const main: Item[] = [["/", "Home", "home"], ["/groups", "Groups", "groups"], ...(admin ? [["/learners", "Learners", "learners"]] as Item[] : []), ["/evidence", "Monitoring", "shield"]];
  const rest: Item[] = [["/calendar", "Calendar", "calendar"], ...(admin ? [["/settings", "Settings", "settings"]] as Item[] : [])];
  // Phones show four or five tabs. Everything else is behind More.
  const link = ([h, t, i]: Item, cls = "", here = on(path, h)) => <Link key={h} href={h} className={cls} aria-current={here ? "page" : undefined}><Icon name={i} /><span>{t}</span></Link>;
  return <nav className="nav" aria-label="Main">{main.map((x) => link(x))}{rest.map((x) => link(x, "wide-only"))}{link(["/more", "More", "more"], "phone-only", on(path, "/more") || rest.some(([h]) => on(path, h)))}</nav>;
}
export function Tabs({ base, items }: { base: string; items: [string, string][] }) {
  const path = usePathname(), bar = useRef<HTMLElement>(null);
  useEffect(() => { const b = bar.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2; }, [path]);
  return <nav ref={bar} className="tabs" aria-label="Group">{items.map(([k, t]) => { const h = base + (k && "/" + k); return <Link key={k} href={h} aria-current={(k ? on(path, h) : path === base || path.startsWith(base + "/learners") || path.endsWith("/import")) ? "page" : undefined}>{t}</Link>; })}</nav>;
}
