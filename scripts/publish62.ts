import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseReportFile } from "../src/lib/report/file";
import { qualifyDenominators } from "../src/lib/report/denominator";
import type { Report } from "../src/lib/report/types";
import type { RunRecord } from "../src/lib/run/types";
import type { PageRecord } from "../src/lib/facts/types";
import { withoutOtherNameComments, type SavedVoice } from "../src/lib/samples/commentFit";
import { withCompanyRolesSaid } from "../src/lib/samples/careersFit";
import { withCountWordsRight } from "../src/lib/samples/countWords";
import { withoutDiscountPrices } from "../src/lib/samples/discounts";
import { withQuoteLanguages } from "../src/lib/samples/languageFit";
import { withoutOtherProductPrices, type SavedCompetitor } from "../src/lib/samples/priceFit";
import { withSeveralProductsMarked } from "../src/lib/samples/severalProducts";
import { containsQuote } from "../src/lib/evidence/verify";

// RR-62: the US sample made by `npm run eval -- rerun61` (.cache/rerun61) put through every rule that the published samples were put through after they were made (RR-45, 46, 49, 50, 55),
// and the new rule that a lesson says which competitors a tally counts. No AI, no key. The rerun kept only its report, not the pages it read; those pages are needed by the price rules, so
// they are read again for the one competitor whose pages the rerun changed (Otter) and written to a file with `--pages`; every quote of that competitor's claims must be found in them.
//
//   npx tsx scripts/publish62.ts --pages=<file>           says what it would change, and writes nothing
//   npx tsx scripts/publish62.ts --pages=<file> --write   also writes public/samples/us-meeting-notes.json

const ID = "us-meeting-notes";
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const write = process.argv.includes("--write");
const pagesFile = arg("pages");
if (!pagesFile || !existsSync(pagesFile)) throw new Error("--pages=<file> is needed: the pages of the competitor that the rerun changed, read again.");

const candidateText = readFileSync(".cache/rerun61/us-meeting-notes.json", "utf8");
const candidate = JSON.parse(candidateText) as { report: Report };
const { run: saved } = JSON.parse(readFileSync(`.cache/samples/${ID}.json`, "utf8")) as { run: RunRecord };
const fresh = (JSON.parse(readFileSync(pagesFile, "utf8")) as { pages: PageRecord[] }).pages;

// The quotes of the changed competitor's claims must be in the pages that the rules read.
const changed = "Otter Business";
const domain = (saved.confirmed ?? []).find((c) => c.product === changed)!.domain;
for (const claim of candidate.report.claims.filter((c) => c.competitor === changed)) {
  const page = fresh.find((p) => p.url === claim.sourceUrl);
  if (!page || !containsQuote(page.text, claim.quote)) throw new Error(`${claim.id}: its quote is not in the page read again.`);
}
const run: RunRecord = { ...saved, evidence: { ...saved.evidence!, pages: { ...saved.evidence!.pages, [domain]: { ...saved.evidence!.pages[domain], pages: fresh } } } };

const pages: Record<string, SavedCompetitor> = {};
for (const c of run.confirmed ?? []) pages[c.product] = { company: c.company, pages: run.evidence?.pages[c.domain]?.pages ?? [] };
const companies: Record<string, { company: string }> = {};
for (const c of run.confirmed ?? []) companies[c.product] = { company: c.company };
const voice: Record<string, SavedVoice> = {};
for (const c of run.confirmed ?? []) {
  const audience = run.evidence?.facts[c.domain]?.claims.find((claim) => claim.field === "audience")?.text ?? "";
  voice[c.product] = { company: c.company, domain: c.domain, audience, texts: run.evidence?.reviews?.[c.domain]?.texts ?? [], tags: run.evidence?.voice?.[c.domain]?.tags ?? [] };
}

let report = candidate.report;
const say = (what: string, n: number) => console.log(`  ${what}: ${n}`);

// RR-45: a price whose page does not name the product.
const prices = withoutOtherProductPrices(report, pages);
say("prices left out (RR-45)", prices.removed.length);
for (const c of prices.removed) console.log(`    ${c.id} ${c.text}`);
report = prices.report;

// RR-46: a price change that is a discount.
const discounts = withoutDiscountPrices(report);
say("changes left out as discounts (RR-46)", discounts.changes.length);
report = discounts.report;

// RR-49: comments about another product of the same name. A market player cites a count by its id only (no number of its own), so the ids it cites are set aside while the counts are made
// again and put back after; a lesson or the summary that cites a count that changes still stops this, as it does the saved samples.
const players = report.market.players;
const recounted = withoutOtherNameComments({ ...report, market: { ...report.market, players: players.map((p) => ({ ...p, claimIds: [] })) } }, voice);
say("Hacker News comments set aside (RR-49)", recounted.setAside.length);
for (const c of recounted.setAside) console.log(`    ${c.competitor} ${c.id} ${c.text.slice(0, 80).replace(/\s+/g, " ")}`);
report = { ...recounted.report, market: { ...recounted.report.market, players } };
const counted = new Set(report.counted.map((n) => n.id));
for (const p of players) for (const id of p.claimIds) if (id.startsWith("n") && !counted.has(id)) throw new Error(`${p.competitor} cites ${id}, which is gone.`);

const noted = withQuoteLanguages(report, pages);
say("quote languages noted (RR-49)", noted.noted.length);
report = noted.report;
const careers = withCompanyRolesSaid(report, companies);
say("open roles said to be the company's (RR-49)", careers.noted.length);
report = careers.report;
const words = withCountWordsRight(report);
say("counted sentences written again (RR-50)", words.changed.length);
report = words.report;

// RR-55: a price that may be for any of several products.
const several = withSeveralProductsMarked(report, pages);
say("prices marked as maybe several products (RR-55)", several.marked.length);
for (const m of several.marked) console.log(`    ${m.claimId} ${m.competitor} ${m.plan}`);
report = several.report;

// RR-62: a lesson that repeats a tally says which competitors it counts.
const lessons = qualifyDenominators(report.lessons, report.counted, report.competitors.length);
const summary = qualifyDenominators(report.market.summary, report.counted, report.competitors.length);
say("lessons and summary sentences that say which competitors a tally counts (RR-62)", lessons.filter((l, i) => l !== report.lessons[i]).length + summary.filter((s, i) => s !== report.market.summary[i]).length);
report = { ...report, lessons, market: { ...report.market, summary } };
for (const l of report.lessons) if (l.text.includes("whose pages could be read")) console.log(`    ${l.id}: ${l.text}`);

const out = `${JSON.stringify({ ...(candidate as object), report }, null, 2)}\n`;
const opened = parseReportFile(out);
if (!opened.ok) throw new Error(`the result does not open: ${opened.message}`);
console.log(write ? "\nwriting public/samples/us-meeting-notes.json" : "\nnothing written (add --write)");
if (write) writeFileSync(`public/samples/${ID}.json`, out);
console.log("Tokens used: 0 (no AI). Network: none (the pages were read before, with --pages).");
