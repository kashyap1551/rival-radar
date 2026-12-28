import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Before } from "@/app/run/[id]/Before";
import { BEFORE_VIEW as WORDS } from "@/app/wording";
import { parseReportFile } from "@/lib/report/file";
import { foundIn, partsOfIdea, searchedFor, unseenOf, wordsOfTexts } from "@/lib/report/searched";
import type { Report } from "@/lib/report/types";
import { SAMPLES, sampleFile } from "@/lib/samples/list";
import { INVENTED, inventedFile, type InventedName } from "./helpers/inventedReports";

// RR-85: what nobody shows yet. The parts come from the idea's own words; a part is listed only when no word of it stands in anything that was read; and never one that a quote of the
// report names. The samples are the saved ones, and every other idea and page here is invented.

const open = (text: string): Report => {
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const sample = (id: string) => open(readFileSync(`public${sampleFile(id)}`, "utf8"));
const ALL: [string, Report][] = [...SAMPLES.map((s) => [s.id, sample(s.id)] as [string, Report]), ...(Object.keys(INVENTED) as InventedName[]).map((n) => [n, open(inventedFile(n))] as [string, Report])];
const quotes = (report: Report) => [...JSON.stringify(report).matchAll(/"quote":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string);
const page = (words: string) => `${words} ${"An invented line about nothing in particular. ".repeat(10)}`;
const shown = (report: Report) => renderToStaticMarkup(createElement(Before, { report })).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the parts of an idea", () => {
  it("are its own words, without what says nothing about which thing is meant", () => {
    expect(partsOfIdea("A GST billing and invoicing app for small shops in India, with e-way bills and payment reminders on WhatsApp.")).toEqual(["GST billing", "invoicing", "shops", "e-way bills", "payment reminders", "WhatsApp"]);
    expect(partsOfIdea("A tool that records sales calls and keeps digital records, without any long contract.")).toEqual(["sales calls", "digital records"]);
  });

  it("are none where the idea is too general", () => {
    for (const idea of ["An app that helps people get things done.", "Software for small businesses."]) expect(partsOfIdea(idea), idea).toEqual([]);
  });
});

describe("the search", () => {
  it("counts a part as found by any one of its words, in any ending", () => {
    const words = wordsOfTexts(["Send an invoice by WhatsApp. Grooming salons love it."]);
    for (const part of ["invoicing", "e-invoices", "WhatsApp", "dog groomers", "salon booking"]) expect(foundIn(part, words), part).toBe(true);
    for (const part of ["deposit", "e-way bills", "shift rota"]) expect(foundIn(part, words), part).toBe(false);
  });

  it("lists what no page and no other text names, and counts only pages with text", () => {
    const got = searchedFor("A booking app for dog groomers that takes a deposit and sends reminders.", [[page("Book a groom online."), "Loading"], ["Loading"]], ["We miss reminders."]);
    expect(got).toEqual({ parts: ["booking", "dog groomers", "deposit", "reminders"], missing: ["deposit"], pages: 1, companies: 1 });
  });
});

describe("what the report says", () => {
  it.each(ALL)("lists nothing for which a quote of the report exists: %s", (_, report) => {
    // Every part of the idea, taken as missing: whatever a quote names is left out again when it is shown.
    const parts = partsOfIdea(report.idea);
    const all = unseenOf({ ...report, searched: { parts, missing: parts, pages: 1, companies: 1 } })!;
    const words = wordsOfTexts(quotes(report));
    for (const part of all.missing) expect(foundIn(part, words), part).toBe(false);
    for (const part of unseenOf(report)?.missing ?? []) expect(foundIn(part, words), part).toBe(false);
  });

  it("leaves out a part that a quote names, however the saved search had it", () => {
    const uk = sample("uk-mtd-bookkeeping");
    const said = unseenOf({ ...uk, searched: { parts: ["HMRC", "hovercraft"], missing: ["HMRC", "hovercraft"], pages: 10, companies: 5 } })!;
    expect(said.missing).toEqual(["hovercraft"]);
  });

  it("names at most three, with what was searched and that not finding proves nothing", () => {
    const uk = sample("uk-mtd-bookkeeping");
    const text = shown({ ...uk, searched: { parts: ["hovercraft", "falconry", "origami", "beekeeping"], missing: ["hovercraft", "falconry", "origami", "beekeeping"], pages: 10, companies: 5 } });
    expect(text).toContain(`${WORDS.unseen("“hovercraft”, “falconry” and “origami”")} ${WORDS.unseenNot}`);
    expect(text).toContain(WORDS.unseenSearched(10, 5, 5));
    expect(text).not.toContain("beekeeping");
  });

  it.each(SAMPLES.map((s) => s.id))("says for the sample %s that every part was found", (id) => {
    const report = sample(id);
    expect(report.searched?.parts).toEqual(partsOfIdea(report.idea));
    expect(report.searched?.missing).toEqual([]);
    expect(shown(report)).toContain(WORDS.unseenAllWhy);
  });

  it("says that the idea is too general, and nothing where no page was searched or the report is older", () => {
    const uk = sample("uk-mtd-bookkeeping");
    expect(shown({ ...uk, searched: { parts: [], missing: [], pages: 3, companies: 1 } })).toContain(WORDS.unseenVague);
    for (const searched of [undefined, { parts: ["x"], missing: ["x"], pages: 0, companies: 0 }]) expect(shown({ ...uk, searched })).not.toContain(WORDS.unseenTitle);
  });
});
