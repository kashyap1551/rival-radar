"use client";

import { useSyncExternalStore } from "react";
import { viewHref, type View } from "@/lib/report/views";

// The address of a report, as the page follows it (RR-24, part B2). A change of view or of proof is written with the browser's own history, which loads nothing, so that Back
// returns to what was shown before. What an address means is worked out in src/lib/report/views.ts.

const CHANGED = "rr-address";

function subscribe(listener: () => void) {
  const events = ["popstate", "hashchange", CHANGED];
  events.forEach((e) => window.addEventListener(e, listener));
  return () => events.forEach((e) => window.removeEventListener(e, listener));
}

const now = () => `${window.location.search}${window.location.hash}`;

/** The part of the address after the path. */
export const useAddress = () => useSyncExternalStore(subscribe, now, () => "");

export function pushAddress(address: string, state: Record<string, unknown> = {}) {
  window.history.pushState(state, "", `${window.location.pathname}${address}`);
  window.dispatchEvent(new Event(CHANGED));
}

export function replaceAddress(address: string) {
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${address}`);
  window.dispatchEvent(new Event(CHANGED));
}

/** The heading of the view that is shown. */
export const viewHeading = () => document.querySelector<HTMLElement>("[data-report] .view:not(.view-off) :is(h1, h2)");

/** The top of the page, and the shown view's heading in focus, for a keyboard and a screen reader. */
export function showTop() {
  window.scrollTo(0, 0);
  const heading = viewHeading();
  heading?.setAttribute("tabindex", "-1");
  heading?.focus({ preventScroll: true });
}

export function goToView(view: View) {
  const same = new URLSearchParams(window.location.search).get("view") === view && !window.location.hash;
  if (!same) pushAddress(viewHref(view));
  // After the page has drawn the view. A view that changed is also seen by the report itself (ReportView.tsx), for Back.
  requestAnimationFrame(showTop);
}
