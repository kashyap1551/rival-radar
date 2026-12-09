import { createHash, createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

// Part C of RR-03: a page's text is signed by the server that read it, so that the facts route can tell it is the text that was read
// for this report and was not changed on the way through the browser. The signature covers the report's id, the page's address, a hash
// of its text and the time it was read. The key is derived from the Groq key, so there is no new secret to keep; it is never sent,
// printed or stored.

/** The fixed label that makes this key different from every other use of the Groq key. Changing it makes every earlier signature fail. */
export const SIGNING_LABEL = "rival-radar page signature v1";

/** What a signature covers. `text` is hashed; the other three are used as they are. */
export type SignedFields = { reportId: string; url: string; text: string; capturedAt: string };

/** 32 bytes derived from the Groq key with HKDF (SHA-256, no salt, the fixed label as its `info`). */
export function signingKey(groqKey: string): Buffer {
  return Buffer.from(hkdfSync("sha256", groqKey, "", SIGNING_LABEL, 32));
}

/** The exact text that is signed. A JSON array in a fixed order, so that no field can run into the next. */
function message(fields: SignedFields): string {
  return JSON.stringify([fields.reportId, fields.url, createHash("sha256").update(fields.text, "utf8").digest("hex"), fields.capturedAt]);
}

/** The signature of one page: an HMAC with SHA-256, in hex. */
export function signPage(key: Buffer, fields: SignedFields): string {
  return createHmac("sha256", key).update(message(fields), "utf8").digest("hex");
}

/** True when `signature` is the signature of exactly these fields. Compared in constant time. */
export function pageIsAsRead(key: Buffer, fields: SignedFields, signature: string): boolean {
  const expected = Buffer.from(signPage(key, fields), "hex");
  const given = Buffer.from(signature, "hex");
  // A signature that is not 64 hex characters never matches (`Buffer.from` stops at the first bad character).
  return given.length === expected.length && /^[0-9a-f]{64}$/i.test(signature) && timingSafeEqual(given, expected);
}

/** True when every page is as the pages route read it, for this report. An empty list is as read. */
export function pagesAreAsRead(key: Buffer, reportId: string, pages: readonly { url: string; text: string; capturedAt: string; signature: string }[]): boolean {
  return pages.every((page) => pageIsAsRead(key, { reportId, url: page.url, text: page.text, capturedAt: page.capturedAt }, page.signature));
}

/** Approved by the owner, 2026-12-09 (RR-23): shown when the facts route finds text that no longer matches its signature. */
export const PAGE_CHANGED = "This page text was changed after it was read. Read the pages again.";

/** The fields of a review or a comment that its signature covers: the same four as a page's, so the same key and scheme are used (RR-04, part D). */
export const textIsAsRead = (key: Buffer, reportId: string, text: { url: string; text: string; date: string; signature: string }): boolean =>
  pageIsAsRead(key, { reportId, url: text.url, text: text.text, capturedAt: text.date }, text.signature);

/** Approved by the owner, 2026-12-09 (RR-23): shown when the tags route finds a text that no longer matches its signature. */
export const TEXT_CHANGED = "A review or comment was changed after it was read. Read the reviews and comments again.";
