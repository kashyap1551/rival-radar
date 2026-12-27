"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { hasSavedReports } from "@/lib/run/idb";
import { FileIcon, Mark, MenuIcon, PlusIcon, TagIcon } from "./icons";
import { ReportInFrameContext } from "./reportNav";
import { SiteFooter } from "./SiteFooter";
import { ThemeSwitch } from "./ThemeSwitch";
import { FRAME, NEXT_VIEW, UI } from "./wording";

// The frame of every page but the home page (RR-16, part B.2; RR-18, part C): a side menu with the places the site has and the Light, Dark and System switch. The parts of a report are not in it:
// a report has one list of its own parts, at the top of the report (RR-33). On a narrow screen the side menu folds into a menu button. Print has no frame (globals.css).

/** A report being made or read (/run/...) belongs to "New report". */
const PLACES = [
  { href: "/start", also: "/run", label: FRAME.newReport, Icon: PlusIcon },
  { href: "/samples", also: null, label: FRAME.samples, Icon: FileIcon },
  { href: "/plans", also: null, label: FRAME.plans, Icon: TagIcon },
] as const;

const within = (pathname: string, place: string) => pathname === place || pathname.startsWith(`${place}/`);

/** Where the visitor is: "page" on the place itself, "true" on a page under it. */
function current(pathname: string, place: (typeof PLACES)[number]): "page" | "true" | undefined {
  if (pathname === place.href) return "page";
  return within(pathname, place.href) || (place.also && within(pathname, place.also)) ? "true" : undefined;
}

/** Whether this browser keeps a report, asked again on each page: the menu then has a way back to them (RR-75). */
function useSavedReports(pathname: string): boolean {
  const [any, setAny] = useState(false);
  useEffect(() => {
    let alive = true;
    void hasSavedReports()
      .catch(() => false)
      .then((found) => (alive ? setAny(found) : undefined));
    return () => {
      alive = false;
    };
  }, [pathname]);
  return any;
}

export function Shell({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  // The menu is open for the page it was opened on, so that it is closed by going to another one.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [report, setReport] = useState(false);
  const saved = useSavedReports(pathname);
  const open = openedOn === pathname;
  const close = () => setOpenedOn(null);

  return (
    <ReportInFrameContext.Provider value={setReport}>
      <div className="shell">
        <header className="side" onKeyDown={(event) => (event.key === "Escape" ? close() : undefined)}>
          <div className="side-head">
            <Link href="/" className="brand">
              <span className="logo">
                <Mark />
              </span>
              {UI.title}
            </Link>
            <button type="button" className="menu-button" aria-expanded={open} aria-controls="side-body" aria-label={FRAME.menu} onClick={() => setOpenedOn(open ? null : pathname)}>
              <MenuIcon />
            </button>
          </div>
          <div id="side-body" className="side-body" data-open={open ? "" : undefined}>
            <nav aria-label={FRAME.nav} className="side-nav">
              {PLACES.map((place) => (
                <Link key={place.href} href={place.href} className="navi" aria-current={current(pathname, place)} onClick={close}>
                  <place.Icon />
                  {place.label}
                </Link>
              ))}
              {saved ? (
                <Link href="/start#your-reports" className="navi" onClick={close}>
                  <FileIcon />
                  {NEXT_VIEW.yourReports}
                </Link>
              ) : null}
            </nav>
            <div className="side-foot">
              {report ? (
                <div className="side-note">
                  <p className="font-semibold">{FRAME.sourceTitle}</p>
                  <p className="side-note-text mt-1 text-faint">{FRAME.sourceNote}</p>
                </div>
              ) : null}
              <ThemeSwitch />
            </div>
          </div>
        </header>
        <div className="panel">
          {children}
          <SiteFooter />
        </div>
      </div>
    </ReportInFrameContext.Provider>
  );
}

export function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname === "/" ? children : <Shell pathname={pathname}>{children}</Shell>;
}
