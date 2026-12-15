import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import type { RunRecord } from "../src/lib/run/types";
import { withoutOtherNameComments, type SavedVoice } from "../src/lib/samples/commentFit";
import { withCountWordsRight } from "../src/lib/samples/countWords";
import { withCompanyRolesSaid } from "../src/lib/samples/careersFit";
import { withQuoteLanguages } from "../src/lib/samples/languageFit";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import type { SavedCompetitor } from "../src/lib/samples/priceFit";

// The five things RR-46 saw and left (RR-49), put right in the saved samples from their saved runs (.cache/samples, never committed): no network, no AI, no key.
//
//   npx tsx scripts/leftovers.ts           says what it would change, and writes nothing
//   npx tsx scripts/leftovers.ts --write   also writes the files that change

const write = process.argv.includes("--write");

for (const sample of SAMPLES) {
  const path = `public${sampleFile(sample.id)}`;
  const text = readFileSync(path, "utf8");
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
  const file = JSON.parse(text) as { report: Report };
  const cache = `.cache/samples/${sample.id}.json`;
  if (!existsSync(cache)) throw new Error(`${cache} is needed: it holds the saved texts of this sample.`);
  const { run } = JSON.parse(readFileSync(cache, "utf8")) as { run: RunRecord };

  let report = file.report;
  console.log(`\n${sample.id}`);

  // 1. Hacker News comments about another product with the same name.
  const voice: Record<string, SavedVoice> = {};
  for (const c of run.confirmed ?? []) {
    const audience = run.evidence?.facts[c.domain]?.claims.find((claim) => claim.field === "audience")?.text ?? "";
    voice[c.product] = { company: c.company, domain: c.domain, audience, texts: run.evidence?.reviews?.[c.domain]?.texts ?? [], tags: run.evidence?.voice?.[c.domain]?.tags ?? [] };
  }
  const comments = withoutOtherNameComments(report, voice);
  for (const c of comments.setAside) console.log(`  comment   ${c.competitor} | ${c.id} | ${c.text.slice(0, 90).replace(/\s+/g, " ")}`);
  report = comments.report;

  // 3. A quote from a page in another language says its language.
  const pages: Record<string, SavedCompetitor> = {};
  for (const c of run.confirmed ?? []) pages[c.product] = { company: c.company, pages: run.evidence?.pages[c.domain]?.pages ?? [] };
  const noted = withQuoteLanguages(report, pages);
  for (const n of noted.noted) console.log(`  language  ${n.competitor} | ${n.id} | the quote is in ${n.language}`);
  report = noted.report;

  // 4. Open roles that are the whole company's say so.
  const companies: Record<string, { company: string }> = {};
  for (const c of run.confirmed ?? []) companies[c.product] = { company: c.company };
  const careers = withCompanyRolesSaid(report, companies);
  for (const name of careers.noted) console.log(`  roles     ${name} | the open roles are the company's`);
  report = careers.report;

  // 5. Counted sentences read right in the singular (RR-50).
  const words = withCountWordsRight(report);
  for (const w of words.changed) console.log(`  count     ${w.id} | ${w.before.slice(0, 70)} -> ${w.after.slice(0, 70)}`);
  report = words.report;

  const changed = JSON.stringify(report) !== JSON.stringify(file.report);
  console.log(changed ? "  changes" : "  nothing changes");
  if (write && changed) {
    writeFileSync(path, `${JSON.stringify({ ...file, report }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
console.log("\nTokens used: 0 (no AI, no network).");
