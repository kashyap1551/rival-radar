"use client";

import { useEffect, useRef } from "react";

// The report's list of parts (RR-35): eleven names that do not fit one line, so the list is one line that scrolls sideways. It shows a fade at an edge only while there is more
// beyond that edge, and it puts the part shown in view when the part changes, so that "8. Sources and limits" is never off-screen when it is the page.
export function ScrollingTabs({ label, current, children }: { label: string; current: string; children: React.ReactNode }) {
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const edges = () => {
      el.dataset.left = String(el.scrollLeft > 1);
      el.dataset.right = String(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    const shown = el.querySelector<HTMLElement>("[aria-current]");
    if (shown) {
      const room = el.clientWidth - shown.offsetWidth;
      el.scrollLeft = Math.max(0, shown.offsetLeft - room / 2);
    }
    edges();
    el.addEventListener("scroll", edges, { passive: true });
    window.addEventListener("resize", edges);
    return () => {
      el.removeEventListener("scroll", edges);
      window.removeEventListener("resize", edges);
    };
  }, [current]);

  return (
    <nav ref={nav} aria-label={label} className="no-print view-tabs" data-left="false" data-right="false">
      {children}
    </nav>
  );
}
