import type { Proposal } from "../intake/types";
import { clean, IDEAS, passing, topFive, type EvalIdea, type IdeaResult, type ProposeEval } from "./propose";

// Propose check 2 (docs/evals/PROPOSE-2.md): the propose step of RR-02 (App Store candidates, the product page fallback, one more request
// for names) on 4 ideas, live. It runs through `runProposeEval` of check 1 with these ideas; this file holds the ideas, the pass bar and
// the results file.

export const TOKEN_CAP_2 = 15_000;

/** A well-known product that must be among the passing proposals of an idea: its name is looked for in the product, company and domain. */
export type MustHave = { label: string; words: readonly string[] };

export type Idea2 = EvalIdea & { mustHave: MustHave | null };

export const IDEAS_2: readonly Idea2[] = [
  { ...IDEAS[0], mustHave: { label: "Apollo or ZoomInfo", words: ["apollo", "zoominfo"] } },
  { ...IDEAS[1], mustHave: { label: "Splitwise", words: ["splitwise"] } },
  { ...IDEAS[2], mustHave: null },
  { n: 4, country: "IN", countryName: "India", idea: "A GST billing and invoicing app for small shops in India.", mustHave: { label: "Vyapar or myBillBook", words: ["vyapar", "mybillbook"] } },
];

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The passing proposal that is the product looked for, if there is one. */
export const findMustHave = (r: IdeaResult, must: MustHave): Proposal | undefined =>
  passing(r).find((p) => must.words.some((word) => squash(`${p.product} ${p.company} ${p.domain}`).includes(word)));

export type Bars2 = { passing: number; bar: boolean; must: boolean | null; both: boolean };

export function barsOf2(r: IdeaResult, idea: Idea2): Bars2 {
  const count = passing(r).length;
  const bar = count >= 5;
  const must = idea.mustHave ? !!findMustHave(r, idea.mustHave) : null;
  return { passing: count, bar, must, both: bar && must !== false };
}

const ratings = (n: number) => `${n.toLocaleString("en-US")} ratings`;

const originOf = (p: Proposal) => (p.origin === "app_store" ? "App Store only" : p.appStore ? "AI and App Store" : "AI");

const pageNote = (p: Proposal) => (p.check.ok && p.check.fallback ? (p.check.fallback === "link" ? "product page found from a link" : "home page used as product page") : "");

export function renderResults2(run: ProposeEval, ideas: readonly Idea2[] = IDEAS_2): string {
  const lines: string[] = [
    "# Propose check 2: results",
    "",
    "Written by `npm run eval -- propose2`. The ideas, the bar and the token cap are in `docs/evals/PROPOSE-2.md`, written before the run. Names, domains and reasons are the AI's or the App Store's; each proposal was then checked by code. No page texts are kept here.",
    "",
    `Search candidates (Tavily): ${run.searchUsed ? "used" : "not used (no key was set, or the search failed)"}.`,
    ...(run.stopped ? ["", `STOPPED: ${run.stopped}`] : []),
    "",
    "## Pass bars",
    "",
    "| Idea | Country | Proposals | Passed all checks | Bar: at least 5 pass | Name that had to be among them | Found |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const idea of ideas) {
    const r = run.results.find((x) => x.n === idea.n);
    if (!r || !r.output) {
      lines.push(`| ${idea.n} | ${idea.countryName} | 0 | 0 | not run | ${idea.mustHave?.label ?? "none"} | not run |`);
      continue;
    }
    const bars = barsOf2(r, idea);
    lines.push(`| ${idea.n} | ${idea.countryName} | ${r.output.proposals.length} | ${bars.passing} | ${bars.bar ? "PASS" : "FAIL"} | ${idea.mustHave?.label ?? "none"} | ${bars.must === null ? "-" : bars.must ? "PASS" : "FAIL"} |`);
  }

  lines.push("", "## Tokens and time", "", "| Idea | Tokens | Seconds | Times the AI was asked | App Store candidates found |", "|---|---|---|---|---|");
  for (const r of run.results) lines.push(`| ${r.n} | ${r.tokens} | ${r.seconds.toFixed(1)} | ${r.output?.asked ?? 0} | ${r.output?.appStoreCandidates ?? 0} |`);
  const total = Object.values(run.ledger).reduce((sum, u) => sum + u.promptTokens + u.completionTokens, 0);
  lines.push(`| all | ${total} of ${TOKEN_CAP_2} allowed | ${run.results.reduce((sum, r) => sum + r.seconds, 0).toFixed(1)} | | |`);
  for (const [model, u] of Object.entries(run.ledger)) lines.push("", `${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens.`);

  for (const idea of ideas) {
    const r = run.results.find((x) => x.n === idea.n);
    lines.push("", `## Idea ${idea.n} (${idea.countryName})`, "", `Idea: ${clean(idea.idea)}`);
    if (!r || !r.output) {
      lines.push("", `Not run: ${r?.stopped ?? "the token cap or an earlier stop"}.`);
      continue;
    }
    const all = r.output.proposals;
    const ok = passing(r);
    const count = (list: Proposal[], origin: Proposal["origin"]) => list.filter((p) => p.origin === origin).length;
    lines.push(
      "",
      `Where the proposals came from: ${count(all, "ai")} named by the AI (${all.filter((p) => p.origin === "ai" && p.appStore).length} of them also found in the App Store) and ${count(all, "app_store")} found only in the App Store. Of the ${ok.length} that passed, ${count(ok, "app_store")} were found only in the App Store, ${ok.filter((p) => p.check.ok && p.check.fallback === "link").length} used a product page found from a link and ${ok.filter((p) => p.check.ok && p.check.fallback === "home").length} used the home page.`,
    );
    for (const note of r.output.notes) lines.push("", `Note: ${clean(note)}`);
    if (idea.mustHave) {
      const found = findMustHave(r, idea.mustHave);
      lines.push("", `Name that had to be among the passing proposals (${idea.mustHave.label}): ${found ? `found, ${clean(found.product)} (${found.domain})` : "not found among the passing proposals"}.`);
    }

    const top = topFive(r);
    lines.push("", "### Top 5 for the owner to judge", "");
    if (top.length === 0) lines.push("None passed.");
    else lines.push(top.length < 5 ? `Only ${top.length} passed, so there are not 5 to judge. Would you name these ${top.length}? [ ] yes  [ ] no` : "Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no", "");
    top.forEach((p, i) =>
      lines.push(
        `${i + 1}. **${clean(p.product)}** by ${clean(p.company)}, ${p.domain}. Product page: ${p.productPage}. ${originOf(p)}${p.appStore ? `, ${ratings(p.appStore.ratingCount)}` : ""}. ${clean(p.reason)}${pageNote(p) ? ` (${pageNote(p)})` : ""}`,
      ),
    );
    const rest = all.filter((p) => !top.includes(p));
    if (rest.length > 0) {
      lines.push("", "### The other proposals", "", "| Product | Company | Domain | From | Product page tried | Result |", "|---|---|---|---|---|---|");
      for (const p of rest) {
        const result = p.check.ok ? `passed${pageNote(p) ? ` (${pageNote(p)})` : ""}${p.check.note ? ` (${clean(p.check.note)})` : ""}` : `${p.check.where}: ${clean(p.check.reason)}`;
        lines.push(`| ${clean(p.product)} | ${clean(p.company)} | ${p.domain} | ${originOf(p)} | ${clean(p.productPage)} | ${result} |`);
      }
    }
  }
  return `${lines.join("\n")}\n`;
}

/** What FACTS-1 needs from this run, for the UK idea: the passing proposals. Names, domains and addresses only. Saved under day0/raw, which is never committed. */
export const savedForFacts = (run: ProposeEval) =>
  run.results.map((r) => ({
    n: r.n,
    idea: r.idea,
    passing: passing(r).map(({ company, product, domain, productPage, origin }) => ({ company, product, domain, productPage, origin })),
  }));
