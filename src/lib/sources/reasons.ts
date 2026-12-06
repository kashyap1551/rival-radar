import type { PageFailure } from "./website";

// Why a page could not be read, in words a user sees. One list, used by the Day 0 report and by the competitor check.

export const FAILURE_REASON: Record<PageFailure, string> = {
  unsafe_address: "not an ordinary public web address",
  robots: "its robots.txt asks us not to read it",
  blocked: "the site turned our reader away",
  not_found: "the page was not found",
  http_error: "the site answered with an error",
  timeout: "no answer within 10 seconds",
  network: "the site could not be reached",
  not_html: "the answer was not a web page",
  too_many_redirects: "too many redirects",
};

export const NOT_A_USABLE_DOMAIN = "not a usable domain";
