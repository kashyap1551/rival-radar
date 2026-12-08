"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FileIcon, Mark, MenuIcon, PlusIcon, TagIcon } from "./icons";
import { FRAME, UI } from "./wording";

// The frame of every page but the home page (RR-16, part B.2): a sidebar with the places the site has, and the page in one panel. On a narrow screen the sidebar is a menu button.
// Print has no frame (globals.css).

/** A report being made or read (/run/...) belongs to "New brief". */
const PLACES = [
  { href: "/start", also: "/run", label: FRAME.newBrief, Icon: PlusIcon },
  { href: "/samples", also: null, label: FRAME.samples, Icon: FileIcon },
  { href: "/plans", also: null, label: FRAME.plans, Icon: TagIcon },
] as const;

const within = (pathname: string, place: string) => pathname === place || pathname.startsWith(`${place}/`);

/** Where the visitor is: "page" on the place itself, "true" on a page under it. */
function current(pathname: string, place: (typeof PLACES)[number]): "page" | "true" | undefined {
  if (pathname === place.href) return "page";
  return within(pathname, place.href) || (place.also && within(pathname, place.also)) ? "true" : undefined;
}

export function Shell({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  // The menu is open for the page it was opened on, so that it is closed by going to another one.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  return (
    <div className="shell">
      <header className="side" onKeyDown={(event) => (event.key === "Escape" ? setOpenedOn(null) : undefined)}>
        <div className="side-head">
          <Link href="/" className="brand">
            <span className="logo">
              <Mark />
            </span>
            {UI.title}
          </Link>
          <button type="button" className="menu-button" aria-expanded={open} aria-controls="places" aria-label={FRAME.menu} onClick={() => setOpenedOn(open ? null : pathname)}>
            <MenuIcon />
          </button>
        </div>
        <nav id="places" aria-label={FRAME.nav} className="side-nav" data-open={open ? "" : undefined}>
          {PLACES.map((place) => (
            <Link key={place.href} href={place.href} className="navi" aria-current={current(pathname, place)} onClick={() => setOpenedOn(null)}>
              <place.Icon />
              {place.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="panel">{children}</div>
    </div>
  );
}

export function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname === "/" ? children : <Shell pathname={pathname}>{children}</Shell>;
}
