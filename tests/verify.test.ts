import { describe, expect, it } from "vitest";
import { containsQuote, normalize, verifyClaims } from "@/lib/evidence/verify";

const PRICING = "Simple pricing\nTeam\n$19 per user a month, billed yearly.\nStart a 14-day free trial. “No card needed” — it’s true.\nUp to 15 users. Setup costs $1,500.";
const sources = new Map([
  ["https://notewell.example.com/pricing", PRICING],
  ["https://web.archive.org/web/20250611120000/https://notewell.example.com/pricing", "$15 per user a month, billed yearly."],
]);
const claim = (quote: string, sourceUrl = "https://notewell.example.com/pricing") => ({ id: quote, sourceUrl, quote });

describe("what counts as the same text", () => {
  it("ignores case and spacing", () => {
    expect(containsQuote(PRICING, "SIMPLE   PRICING\tteam")).toBe(true);
  });

  it("ignores the kind of quote mark", () => {
    expect(containsQuote(PRICING, `"No card needed"`)).toBe(true);
    expect(containsQuote(PRICING, "it's true")).toBe(true);
    expect(containsQuote("it's true", "it’s true")).toBe(true);
    expect(containsQuote("she said «never again» twice", 'said "never again" twice')).toBe(true);
  });

  it("ignores the kind of dash and the spaces around it", () => {
    expect(containsQuote(PRICING, "No card needed” - it’s")).toBe(true);
    expect(containsQuote(PRICING, "14‑day free trial")).toBe(true);
    expect(containsQuote("from 10 – 20 seats", "10-20 seats")).toBe(true);
  });

  it("ignores characters of no width and unusual spaces", () => {
    expect(containsQuote("per​ user a mon­th﻿", "per user a month")).toBe(true);
    expect(containsQuote("per user a month", "per user a month")).toBe(true);
    expect(normalize("  A\n\nB  ")).toBe("a b");
  });

  it("ignores nothing else", () => {
    expect(containsQuote(PRICING, "$19 per user per month")).toBe(false);
    expect(containsQuote(PRICING, "billed monthly")).toBe(false);
    expect(containsQuote(PRICING, "$19 ... billed yearly")).toBe(false);
    expect(containsQuote(PRICING, "Start a free trial")).toBe(false);
  });

  it("never cuts a number or a word in two", () => {
    expect(containsQuote(PRICING, "$19")).toBe(true);
    expect(containsQuote(PRICING, "$1")).toBe(false);
    expect(containsQuote(PRICING, "$1,5")).toBe(false);
    expect(containsQuote("only $1.50 today", "$1")).toBe(false);
    expect(containsQuote("only $1.50 today", "50 today")).toBe(false);
    expect(containsQuote(PRICING, "5 users")).toBe(false);
    expect(containsQuote(PRICING, "mple pricing")).toBe(false);
    expect(containsQuote("It costs $1. Then more.", "costs $1")).toBe(true);
  });

  it("does not ask for word edges in scripts written without spaces", () => {
    expect(containsQuote("料金プランは毎月です。無料で始められます。", "無料で始められます")).toBe(true);
  });

  it("accepts nothing too short to prove anything", () => {
    for (const quote of ["", "   ", "a", "Team", "pricing"]) expect(containsQuote(PRICING, quote)).toBe(false);
  });
});

describe("keeping and dropping claims", () => {
  it("keeps what is found, drops what is not, and gives the share dropped", () => {
    const result = verifyClaims(
      [claim("$19 per user a month"), claim("$29 per user a month"), claim("Team"), claim("billed yearly", "https://other.example.com/")],
      sources,
    );
    expect(result.kept.map((c) => c.id)).toEqual(["$19 per user a month"]);
    expect(result.dropped.map((d) => d.reason)).toEqual(["quote_not_found", "quote_too_short", "source_not_saved"]);
    expect(result.dropRate).toBe(0.75);
  });

  it("looks for a quote only in its own source", () => {
    expect(verifyClaims([claim("$15 per user a month")], sources).dropped[0].reason).toBe("quote_not_found");
  });

  it("asks both quotes of a change", () => {
    const old = "https://web.archive.org/web/20250611120000/https://notewell.example.com/pricing";
    const change = (before: string) => ({ ...claim("$19 per user a month"), before: { sourceUrl: old, quote: before } });
    expect(verifyClaims([change("$15 per user a month")], sources).kept).toHaveLength(1);
    expect(verifyClaims([change("$12 per user a month")], sources).dropped[0].reason).toBe("old_quote_not_found");
    expect(verifyClaims([{ ...change("$15 per user a month"), before: { sourceUrl: "https://nowhere.example.com/", quote: "$15 per user" } }], sources).dropped[0].reason).toBe(
      "source_not_saved",
    );
  });

  it("has nothing to drop when there are no claims", () => {
    expect(verifyClaims([], sources)).toEqual({ kept: [], dropped: [], dropRate: 0 });
  });
});
