import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRIEF_VIEW } from "../src/app/wording";
import { buildBrief } from "../src/lib/brief/brief";
import { unknownsOf } from "../src/lib/brief/unknowns";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// RR-89: what a fresh reader (an AI) rated big or found contradicting while reading the morning's last two repairs.

const load = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const card = (id: string, which: "price" | "free") => buildBrief(load(id)).cards.find((c) => c.id === which)!;

describe("what the reader of the morning's repairs found", () => {
  it("says on the big figure itself that the one price is an offer", () => {
    expect(card("uk-mtd-bookkeeping", "price").value).toBe(BRIEF_VIEW.offerFigure("£97"));
    // a span of two prices is named in its caption, as before
    expect(card("us-meeting-notes", "price").value).toBe("$120 to $468");
  });

  it.each(SAMPLES.map((s) => s.id))("%s: the free way in is as large as the list of companies under it", (id) => {
    const free = card(id, "free");
    expect(free.value).toBe(BRIEF_VIEW.of(free.links.length, buildBrief(load(id)).rows.length));
  });

  it("does not doubt the country of a price that was not found", () => {
    const line = unknownsOf(load("us-meeting-notes")).find((u) => u.id === "country")!.text;
    expect(line).not.toContain("Gong.io");
    expect(line).toContain("Fireflies AI");
  });
});
