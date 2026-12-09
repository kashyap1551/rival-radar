"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { placeOf, viewHref, type View } from "@/lib/report/views";
import { goToView, useAddress } from "./address";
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

/** The parts of the report on the page, each a view of it (RR-24). The one that is shown is marked; a section other than the sources is marked in the report's own list. */
function Parts({ parts, onGo }: { parts: ReportParts; onGo: () => void }) {
  const { view } = placeOf(useAddress(), parts.changes);
  const links: { to: View; label: string; Icon: () => React.ReactNode; count: number | null }[] = [
    { to: "brief", label: BRIEF_VIEW.brief, Icon: FileIcon, count: null },
    { to: "battlecards", label: BRIEF_VIEW.battlecards, Icon: CardsIcon, count: parts.battlecards },
    ...(parts.changes ? [{ to: "changes" as const, label: ANSWER_VIEW.changes, Icon: MovedIcon, count: null }] : []),
    { to: "sources", label: ANSWER_VIEW.sources, Icon: LinkIcon, count: null },
  ];
  const go = (event: React.MouseEvent, to: View) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onGo();
    goToView(to);
  };
  return (
    <nav aria-label={ANSWER_VIEW.jump} className="side-nav">
      {links.map((part) => (
        <a key={part.to} href={viewHref(part.to)} className="navi" aria-current={part.to === view ? "location" : undefined} onClick={(event) => go(event, part.to)}>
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
