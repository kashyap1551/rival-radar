import type { FactPage } from "./rules";
import { PAGE_NAME } from "./types";

// Words about the pages read, shared by the code that finds facts and the page that shows them. Pure.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "6 December 2026", from an ISO date. */
export function dateInWords(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso.slice(0, 10) : `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "home page and pricing page"; a copy from the web archive says so. */
export function pagesInWords(pages: readonly FactPage[]): string {
  const names = pages.map((page) => `${PAGE_NAME[page.kind]}${page.fromArchive ? " (archive copy)" : ""}`);
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The line shown for something looked for and not found. Approved by the owner, 2026-12-09 (RR-23). */
export function notFoundText(what: string, pages: readonly FactPage[]): string {
  const latest = pages.map((p) => p.capturedAt).sort().at(-1) ?? "";
  return `Not found on the pages read: ${what} (${pagesInWords(pages)}, read on ${dateInWords(latest)}).`;
}

