"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CardsIcon, FileIcon, LinkIcon, Mark, MenuIcon, MovedIcon, PlusIcon, TagIcon } from "./icons";
import { ReportPartsContext, type ReportParts } from "./reportNav";
import { ThemeSwitch } from "./ThemeSwitch";
import { ANSWER_VIEW, BRIEF_VIEW, FRAME, UI } from "./wording";

// The frame of every page but the home page (RR-16, part B.2; RR-18, part C): a sidebar on the grey canvas, with the parts of a report while one is shown, the places the site has and
// the Light, Dark and System switch. On a narrow screen the sidebar folds into a menu button. Print has no frame (globals.css).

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

const onHashChange = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

/** The parts of the report on the page, each a link to its place in it. The one that was gone to is marked; at first, the brief. */
function Parts({ parts, onGo }: { parts: ReportParts; onGo: () => void }) {
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash, () => "");
  const links = [
    { href: "#brief", label: BRIEF_VIEW.brief, Icon: FileIcon, count: null },
    { href: "#battlecards", label: BRIEF_VIEW.battlecards, Icon: CardsIcon, count: parts.battlecards },
    ...(parts.changes ? [{ href: "#changes", label: ANSWER_VIEW.changes, Icon: MovedIcon, count: null }] : []),
    { href: "#section-sources", label: ANSWER_VIEW.sources, Icon: LinkIcon, count: null },
  ];
  const at = links.some((l) => l.href === hash) ? hash : "#brief";
  return (
    <nav aria-label={ANSWER_VIEW.jump} className="side-nav">
      {links.map((part) => (
        <a key={part.href} href={part.href} className="navi" aria-current={part.href === at ? "location" : undefined} onClick={onGo}>
          <part.Icon />
          {part.label}
          {part.count ? <span className="navi-count">{part.count}</span> : null}
        </a>
      ))}
    </nav>
  );
}

export function Shell({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  // The menu is open for the page it was opened on, so that it is closed by going to another one.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [report, setReport] = useState<ReportParts | null>(null);
  const open = openedOn === pathname;
  const close = () => setOpenedOn(null);

  // A report is read from a file or from this browser after the page is shown, so an address that names a part of it is gone to once the part is there.
  useEffect(() => {
    if (report && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [report]);

  return (
    <ReportPartsContext.Provider value={setReport}>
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
            {report ? <Parts parts={report} onGo={close} /> : null}
            <nav aria-label={FRAME.nav} className="side-nav">
              {PLACES.map((place) => (
                // With a report on the page the marked place is a part of it.
                <Link key={place.href} href={place.href} className="navi" aria-current={report ? undefined : current(pathname, place)} onClick={close}>
                  <place.Icon />
                  {place.label}
                </Link>
              ))}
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
        <div className="panel">{children}</div>
      </div>
    </ReportPartsContext.Provider>
  );
}

export function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname === "/" ? children : <Shell pathname={pathname}>{children}</Shell>;
}
