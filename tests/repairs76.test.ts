import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nextSteps } from "@/lib/brief/next";
import { unmatchedSums } from "@/lib/brief/sums";
import { unknownsOf } from "@/lib/brief/unknowns";
import { sumsRead } from "@/lib/report/sums";
import { HN_MIN_ABOUT, type Report } from "@/lib/report/types";
import { namesTopic } from "@/lib/brief/topicWords";
import { countVoice } from "@/lib/day0/voice";
import { voiceWithoutCountedTexts } from "@/lib/report/publish";
import type { SavedText, Tag } from "@/lib/day0/types";

const AT = "2026-01-05T00:00:00.000Z";
const text = (id: string, body: string, date: string): SavedText => ({ id, url: `https://example.com/review/${id}`, body, text: body, date, rating: 2 });
const tag = (textId: string): Tag => ({ textId, about: true, sentiment: "negative", topics: ["speed"] });

describe("a count of reviews can be checked", () => {
  const read = [
    text("a", "Great on the go, I listen to my calls while walking.", "2026-01-04"),
    text("b", "Awful playback speed controls, I cannot find them anywhere.", "2026-01-03"),
    text("c", "Very slow to load every single time I open a call.", "2026-01-02"),
    text("d", "The reports load so slowly that I gave up on them.", "2026-01-01"),
  ];
  const counted = countVoice("appstore", "Example Co", read, read.map((t) => tag(t.id)), AT);
  const speed = counted.topics.find((t) => t.topic === "speed")!;

  it("keeps the words and address of every review it counts, the poorest and then the newest first", () => {
    expect(speed.count).toBe(4);
    expect(speed.each!.map((one) => one.url)).toEqual(read.map((t) => t.url));
    expect(speed.each![1]).toEqual({ url: read[1]!.url, rating: 2, date: read[1]!.date, quote: read[1]!.body });
  });

  it("takes those words out of anything published", () => {
    const published = voiceWithoutCountedTexts([{ counts: [counted] }]);
    expect(JSON.stringify(published)).not.toContain('"each"');
    expect(JSON.stringify(published)).not.toContain("I cannot find them anywhere");
  });

  it("gives as examples the reviews whose own words name the topic", () => {
    expect(speed.examples.map((e) => e.sourceUrl)).toEqual([read[2]!.url, read[3]!.url]);
  });

  it("says which words do not name their topic", () => {
    expect(namesTopic("speed", "Great UI for adjusting playback speed.")).toBe(false);
    expect(namesTopic("ease of use", "All of the functionality that I need!")).toBe(false);
    expect(namesTopic("support", "Chorus helps with coaching everyone on the team.")).toBe(false);
    expect(namesTopic("support", "HIDDEN SUPPORT option!")).toBe(true);
    expect(namesTopic("other", "Anything at all.")).toBe(true);
  });
});

describe("sums a page printed that name no plan", () => {
  const page = { kind: "pricing" as const, url: "https://example.com/pricing", capturedAt: AT, text: "Plans\nRegular price: £33/month Introductory price £16.50 /month\nPro £5 per month then £39 per month" };

  it("keeps the page's own words, with the usual price printed before an introductory one, and no plan", () => {
    const sums = sumsRead(
      "Example Co",
      [
        { reason: "plan_not_in_quote", quote: "Introductory price £16.50 /month" },
        { reason: "plan_not_in_quote", quote: "£5 per month then £39 per month" },
        { reason: "plan_not_in_quote", quote: "£99 a month, a sum no page holds" },
        { reason: "number_not_in_quote", quote: "Plans Regular price: £33/month" },
      ],
      [page],
    );
    expect(sums.map((s) => s.quote)).toEqual(["Regular price: £33/month Introductory price £16.50 /month", "£5 per month then £39 per month"]);
    expect(sums[0]).toMatchObject({ competitor: "Example Co", sourceUrl: page.url, capturedAt: AT });
  });

  const uk = (JSON.parse(readFileSync("public/samples/uk-mtd-bookkeeping.json", "utf8")) as { report: Report }).report;

  it("gives a founder three companies' own prices in the UK sample, and says no plan was matched", () => {
    expect(unmatchedSums(uk).map((s) => s.name)).toEqual(["FreeAgent Accounting", "Xero Accounting"]);
    const price = nextSteps(uk).find((s) => s.id === "price")!;
    expect(price.text).toContain("sums on their own pages that name no plan");
    expect(price.text).toContain("KashFlow Accounting from £97 a year");
    expect(price.text).not.toContain("Too little was found");
    // Companies whose pages showed sums are not listed as having nothing found.
    expect(price.text).toContain("Look up what QuickBooks Self-Employed and Sage Business Cloud Accounting charge");
    expect(price.sums!.flatMap((s) => s.sums.map((one) => one.quote))).toContain("£7 per month excl. VAT for the first 6 months Then £70 per month");
    expect(unknownsOf(uk).find((u) => u.id === "sums")!.text).toContain("FreeAgent Accounting and Xero Accounting");
  });
});

describe("the samples list what each count counts", () => {
  it("has as many entries as the count, as many poor ones as it says, the examples among them, and no review's words", () => {
    for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
      const report = (JSON.parse(readFileSync(`public/samples/${id}.json`, "utf8")) as { report: Report }).report;
      for (const row of report.voice) {
        for (const counts of row.counts.filter((c) => c.source === "appstore" || c.tagged >= HN_MIN_ABOUT)) {
          for (const topic of counts.topics) {
            const where = `${id} ${row.competitor} ${counts.source} ${topic.topic}`;
            expect(topic.each, where).toHaveLength(topic.count);
            if (topic.lowStar !== null) expect(topic.each!.filter((one) => one.rating! <= 2), where).toHaveLength(topic.lowStar);
            const urls = topic.each!.map((one) => one.url);
            for (const example of topic.examples) expect(urls, where).toContain(example.sourceUrl);
            expect(topic.each!.some((one) => one.quote !== undefined), where).toBe(false);
          }
        }
      }
    }
  });
});
