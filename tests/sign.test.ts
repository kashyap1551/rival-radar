import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PAGE_CHANGED, SIGNING_LABEL, pageIsAsRead, signPage, signingKey, type SignedFields } from "@/lib/facts/sign";

// RR-03, part C: the signature that lets the facts route trust the text of a page it did not read itself. Invented keys only.

const GROQ_KEY = "invented-groq-key-for-tests";
const fields: SignedFields = { reportId: "report-1", url: "https://acme.example.com/pricing", text: "Starter\n$19 per month", capturedAt: "2026-12-06T10:00:00.000Z" };

describe("the signing key", () => {
  it("is 32 bytes made from the Groq key with HKDF (SHA-256, no salt) and the fixed label, as RFC 5869 defines it", () => {
    // HKDF computed here by hand: extract with a salt of 32 zero bytes, then one expand block with the label.
    const prk = createHmac("sha256", Buffer.alloc(32)).update(GROQ_KEY).digest();
    const expected = createHmac("sha256", prk).update(Buffer.concat([Buffer.from(SIGNING_LABEL), Buffer.from([1])])).digest();
    expect(signingKey(GROQ_KEY)).toHaveLength(32);
    expect(signingKey(GROQ_KEY).equals(expected)).toBe(true);
    expect(SIGNING_LABEL).toBe("rival-radar page signature v1");
  });

  it("is the same for the same key, and different for another one", () => {
    expect(signingKey(GROQ_KEY).equals(signingKey(GROQ_KEY))).toBe(true);
    expect(signingKey(GROQ_KEY).equals(signingKey(`${GROQ_KEY}2`))).toBe(false);
  });

  it("is not the Groq key, in any form", () => {
    const key = signingKey(GROQ_KEY);
    for (const form of ["utf8", "hex", "base64", "base64url"] as const) expect(key.toString(form)).not.toContain(GROQ_KEY);
  });
});

describe("a page's signature", () => {
  const key = signingKey(GROQ_KEY);
  const signature = signPage(key, fields);

  it("is 64 hex characters, and the same for the same fields", () => {
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    expect(signPage(key, { ...fields })).toBe(signature);
    expect(pageIsAsRead(key, fields, signature)).toBe(true);
  });

  it("changes with each of the four fields, and with one character of the text", () => {
    const changed: Partial<SignedFields>[] = [
      { reportId: "report-2" },
      { url: "https://acme.example.com/pricing/" },
      { text: "Starter\n$19 per montH" },
      { text: `${fields.text} ` },
      { capturedAt: "2026-12-06T10:00:01.000Z" },
    ];
    for (const change of changed) {
      const next = { ...fields, ...change };
      expect(signPage(key, next)).not.toBe(signature);
      expect(pageIsAsRead(key, next, signature)).toBe(false);
    }
  });

  it("does not let one field run into the next", () => {
    const a = signPage(key, { reportId: "ab", url: "c", text: "d", capturedAt: "e" });
    const b = signPage(key, { reportId: "a", url: "bc", text: "d", capturedAt: "e" });
    const c = signPage(key, { reportId: "a", url: "b", text: "cd", capturedAt: "e" });
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it("does not match under another key, or when it is not a whole signature", () => {
    expect(pageIsAsRead(signingKey("another-key"), fields, signature)).toBe(false);
    for (const bad of ["", "00", signature.slice(0, 63), `${signature}0`, signature.replace(/./, "g"), "x".repeat(64)]) expect(pageIsAsRead(key, fields, bad)).toBe(false);
  });

  it("has a wording for a refusal that is plain English", () => {
    expect(PAGE_CHANGED).toBe("This page text was changed after it was read. Read the pages again.");
  });
});
