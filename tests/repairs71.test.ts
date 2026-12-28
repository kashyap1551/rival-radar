import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import config from "../next.config";
import { Answer } from "@/app/run/[id]/Answer";
import { Battlecards } from "@/app/run/[id]/Battlecards";
import { Brief } from "@/app/run/[id]/Brief";
import { BRIEF_VIEW, REPORT_VIEW, UNKNOWN_VIEW } from "@/app/wording";
import { buildBrief, sellingUnproven } from "@/lib/brief/brief";
import { priceConflicts } from "@/lib/brief/money";
import { hasEarlierCopy, nothingAbout, reasonAfter, thinSentence, unknownsOf } from "@/lib/brief/unknowns";
import { savedSamples } from "@/lib/home/samples";
import { bodyOf } from "@/lib/intake/serve";
import { parseReportFile } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import type { Report } from "@/lib/report/types";
import { createRunner, newRun, type Executors, type Lock } from "@/lib/run/runner";
import { createMemoryStore, keepingStore, readRecord } from "@/lib/run/store";
import { SAMPLES } from "@/lib/samples/list";
import { INVENTED, inventedFile, type InventedName } from "./helpers/inventedReports";

// RR-71: one test for each repair of behaviour from the walks and the breaking (docs/rounds/RR-68-issues.md; the numbers below are its numbers). The data is the three saved samples and
// the three invented reports of tests/helpers.

const open = (text: string): Report => {
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const sample = (id: string) => open(readFileSync(`public/samples/${id}.json`, "utf8"));
const invented = (name: InventedName) => open(inventedFile(name));
const ALL: [string, Report][] = [...SAMPLES.map((s) => [s.id, sample(s.id)] as [string, Report]), ...(Object.keys(INVENTED) as InventedName[]).map((n) => [n, invented(n)] as [string, Report])];
const US = sample("us-meeting-notes");
/** The words of a drawn page, without its tags. */
const drawn = (element: React.ReactElement) => renderToStaticMarkup(element).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

describe("the cards of the brief (issues 1, 2, 13, 47, 51)", () => {
  it.each(ALL)("name as many companies as they count: %s", (_, report) => {
    for (const card of buildBrief(report).cards) {
      // "3 of 5 publish a price…: A, B, C": the number that opens the sentence is the number of names after it.
      if (card.id === "price") expect(card.links, card.source).toHaveLength(Number(card.source.split(" ")[0]));
      if (card.id === "buy") expect(card.links, card.value).toHaveLength(Number(card.value.split(" ")[0]));
      if (card.id === "free") for (const link of card.links) expect([BRIEF_VIEW.trialAndPlan, BRIEF_VIEW.trialOnly, BRIEF_VIEW.planOnly]).toContain(link.detail);
    }
  });

  it("says which plan each price is, that it is per seat, and that a year was made from a month", () => {
    const price = buildBrief(US).cards.find((c) => c.id === "price")!;
    expect(price.links.map((l) => l.label)).toContain("Avoma");
    expect(price.links.find((l) => l.label === "Avoma")!.detail).toMatch(/plan, per seat, monthly price times 12/i);
  });

  it("names a price it left out because no month or year is stated", () => {
    expect(buildBrief(sample("in-gst-billing")).cards.find((c) => c.id === "price")!.note).toContain("Busy GST (₹22,000)");
  });
});

describe("one plan with two prices (issue 4)", () => {
  it("is said, on the price card, the pricing section and the downloaded text", () => {
    const report = invented("contradict");
    expect(priceConflicts(report)).toEqual([{ competitor: "Shiftnook", plan: "Team", prices: ["$4", "$6"] }]);
    const said = BRIEF_VIEW.priceConflict("Shiftnook", "Team", "$4 and $6");
    expect(buildBrief(report).cards.find((c) => c.id === "price")!.note).toContain(said);
    expect(reportToMarkdown(report)).toContain("two prices for the Team plan");
  });

  it("is not said of a monthly and a yearly price of one plan, as the samples have", () => {
    for (const s of SAMPLES) expect(priceConflicts(sample(s.id)), s.id).toEqual([]);
  });
});

describe("what a report could not find out (issues 3, 5, 9, 14, 30, 52, 54)", () => {
  it("says it of a report where almost nothing could be read, with a next step", () => {
    const report = invented("thin");
    const ids = unknownsOf(report).map((u) => u.id);
    expect(ids).toContain("nothing");
    expect(ids).toContain("lessons");
    const page = drawn(createElement(Answer, { report, view: "brief" }));
    expect(page).toContain(UNKNOWN_VIEW.title);
    expect(page).toContain(UNKNOWN_VIEW.again);
  });

  it("says where prices may be for another country, and where no earlier copy was read", () => {
    const texts = unknownsOf(US).map((u) => u.text).join(" ");
    // Gong.io is not named: no price of its was found, so there is none to doubt (RR-89).
    expect(texts).toContain("No page for United States was found for Fireflies AI and Avoma");
    expect(texts).toContain("No earlier copy was read for Otter Business");
    expect(hasEarlierCopy(US, "Otter Business")).toBe(false);
    expect(reportToMarkdown(US)).toContain(REPORT_VIEW.noEarlierCopy);
  });

  it("gives a company with no price a sentence: how much was read and where to look", () => {
    expect(thinSentence(US, "Chorus")).toMatch(/^Chorus: \d+ of its pages and copies were read, .* Look it up at chorus\.ai\.$/);
    expect(thinSentence(US, "Fireflies AI")).toBeNull();
    expect(drawn(createElement(Battlecards, { report: US }))).toContain(thinSentence(US, "Chorus"));
  });

  it("does not say a price is on request for a company that nothing was found about", () => {
    const report = invented("thin");
    const { ladder } = buildBrief(report);
    expect(ladder.nothing).toEqual([...nothingAbout(report)]);
    for (const name of nothingAbout(report)) expect(ladder.onRequest).not.toContain(name);
    expect(drawn(createElement(Brief, { report }))).not.toContain("Price on request");
  });

  it("does not say the company's name twice", () => {
    expect(reasonAfter({ what: "Pages of Acme", reason: "Acme: pricing page: not found." })).toBe("pricing page: not found.");
    expect(reasonAfter({ what: "History of Acme", reason: "pricing page: not found." })).toBe("pricing page: not found.");
  });
});

describe("the brief view (issues 6, 7, 8)", () => {
  const page = drawn(createElement(Answer, { report: US, view: "brief" }));

  it("shows what matters for the idea and what was not found before the numbers", () => {
    const at = (words: string) => page.indexOf(words);
    expect(at(UNKNOWN_VIEW.mattersTitle)).toBeGreaterThan(-1);
    expect(at(UNKNOWN_VIEW.mattersTitle)).toBeLessThan(at(UNKNOWN_VIEW.title));
    expect(at(UNKNOWN_VIEW.title)).toBeLessThan(at("sources"));
  });

  it("writes each lesson of its first pages once", () => {
    const printed = drawn(createElement(Brief, { report: US }));
    for (const { text } of buildBrief(US).lessons) expect(printed.split(text).length - 1, text).toBe(1);
  });

  it("folds changes of wording away at the end and says how far back the copies go", () => {
    const html = renderToStaticMarkup(createElement(Answer, { report: US, view: "changes" }));
    const folded = html.slice(html.indexOf("<details", html.indexOf('id="changes"')));
    expect(folded).toContain("Changes of wording only (2)");
    expect(folded).toContain("advanced value");
    expect(html.slice(0, html.indexOf("Changes of wording only"))).not.toContain("advanced value");
    expect(html).toContain("Earlier copies from 1 December 2024 to 29 September 2026 were read.");
  });
});

describe("a saved file with an address that is not on the web (issue 65)", () => {
  it("is refused with a sentence", () => {
    const file = inventedFile("rich").replace("https://pawbook.example.com", "javascript:alert(1)//pawbook.example.com");
    expect(file).not.toBe(inventedFile("rich"));
    expect(parseReportFile(file)).toMatchObject({ ok: false });
  });
});

const run = (id: string, createdAt = 1) => newRun({ id, idea: "An invented idea about rotas", countries: ["US"], mode: "brief", now: createdAt });

describe("saved reports (issues 60, 61, 66)", () => {
  it("leaves out a record that is damaged or half-written, and keeps the others", () => {
    expect(readRecord(run("a"))).not.toBeNull();
    for (const broken of [null, "text", {}, { ...run("b"), steps: null }, { ...run("c"), proposals: undefined }, { ...run("d"), report: { idea: "half" } }]) expect(readRecord(broken)).toBeNull();
  });

  it("keeps a report in memory and says so when the browser's storage is full", async () => {
    let full = false;
    const behind = createMemoryStore();
    const browser = { ...behind, put: async (r: Parameters<typeof behind.put>[0]) => (full ? Promise.reject(new Error("full")) : behind.put(r)) };
    let told = 0;
    const store = keepingStore(browser, createMemoryStore(), () => (told += 1));
    await store.put(run("a"));
    full = true;
    await store.put({ ...run("a"), idea: "The newer words" });
    expect(told).toBe(1);
    expect((await store.get("a"))!.idea).toBe("The newer words");
    expect((await store.list()).map((r) => r.idea)).toEqual(["The newer words"]);
  });

  it("does not start a report that was never saved: the failure is passed on, as before", async () => {
    const memory = createMemoryStore();
    const store = keepingStore({ ...createMemoryStore(), put: async () => Promise.reject(new Error("full")) }, memory, () => {});
    await expect(store.put(run("b"))).rejects.toThrow("full");
    expect(await memory.list()).toEqual([]);
  });
});

describe("one report open in two tabs (issue 63)", () => {
  it("asks each step once: the second tab waits and goes on from what the first saved", async () => {
    const store = createMemoryStore();
    let calls = 0;
    const executors: Executors = { propose: async () => ((calls += 1), await new Promise((r) => setTimeout(r, 5)), { pause: true }) };
    // One lock for both runners, as the browser's is for both tabs.
    let held: Promise<unknown> = Promise.resolve();
    let busy = 0;
    const lock: Lock = (_, work) => {
      const waited = busy > 0;
      busy += 1;
      const next = held.then(() => work(waited)).finally(() => (busy -= 1));
      held = next;
      return next;
    };
    // Each tab has its own memory of what is going: the ids differ only so that the test's one module does not stand in for the lock.
    const start = run("two-tabs");
    await store.put(start);
    const first = createRunner({ store, executors, lock });
    const other = createRunner({ store: { ...store, get: async () => store.get("two-tabs") }, executors, lock });
    const [a, b] = await Promise.all([first.advance(start), other.advance({ ...start, id: "two-tabs-b" })]);
    expect(calls).toBe(1);
    expect(a.steps.propose.status).toBe("needs_you");
    expect(b.steps.propose.status).toBe("needs_you");
  });
});

describe("a lesson says how a company sells (walk finding 41)", () => {
  const rows = [
    { name: "Fireflies AI", buy: null },
    { name: "Acme", buy: { way: "self-serve", claimId: "c001", reading: false } },
  ] as unknown as Parameters<typeof sellingUnproven>[0];

  it("shows the doubt when no fact on how that company sells was found", () => {
    expect(sellingUnproven(rows, "Copy Fireflies' self-serve path: a free plan without a call.")).toBe("Fireflies AI");
    expect(sellingUnproven(rows, "Fireflies AI is sales-led, so start free.")).toBe("Fireflies AI");
  });

  it("stays silent when the fact was found, and when the lesson speaks of the founder's own product", () => {
    expect(sellingUnproven(rows, "Copy Acme's self-serve path.")).toBeNull();
    expect(sellingUnproven(rows, "Small teams are priced out of Fireflies AI, so a self-serve app has room.")).toBeNull();
  });

  it("says so in the US sample, under the lesson that copies a path nobody showed", () => {
    const us = savedSamples().find((s) => s.id === "us-meeting-notes")!.report;
    // RR-73: the first screen takes a lesson of the same kind that code has no doubt about, where there is one. The doubted one stays in the full list, with its doubt.
    expect(buildBrief(us).lessons.every((l) => l.unproven === null)).toBe(true);
    expect(reportToMarkdown(us)).toContain("No fact on how Fireflies AI’s customers buy was found.");
  });
});

describe("limits and headers (the plan's security bar)", () => {
  const schema = z.object({ idea: z.string() });
  const chunked = (text: string) =>
    new Request("http://localhost/x", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(text));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit);

  it("refuses a request that is too long, though it does not say how long it is", async () => {
    expect(chunked("x").headers.get("content-length")).toBeNull();
    expect(await bodyOf(chunked(JSON.stringify({ idea: "a".repeat(200) })), schema, 100)).toBeNull();
    expect(await bodyOf(chunked(JSON.stringify({ idea: "₹ short" })), schema, 100)).toEqual({ idea: "₹ short" });
  });

  it("sends the four headers with every page and answer", async () => {
    const [rule] = await config.headers!();
    expect(rule!.source).toBe("/:path*");
    const sent = Object.fromEntries(rule!.headers.map((h) => [h.key, h.value]));
    expect(sent["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(sent["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(sent["Content-Security-Policy"]).not.toContain("unsafe-eval");
    expect(sent).toMatchObject({ "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" });
  });

  it("writes no text as HTML anywhere but the one script of its own", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    const found = files.flatMap((f) => (readFileSync(`src/${f}`, "utf8").match(/dangerouslySetInnerHTML=\{\{ __html: \w+|\.innerHTML|insertAdjacentHTML|document\.write/g) ?? []).map((hit) => `${f}: ${hit}`));
    expect(found).toEqual(["app/layout.tsx: dangerouslySetInnerHTML={{ __html: THEME_SCRIPT"]);
  });
});
