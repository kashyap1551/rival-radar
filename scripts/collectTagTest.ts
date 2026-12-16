import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createAppStoreClient, reviewsPageUrl } from "../src/lib/sources/appstore";
import { createHnClient } from "../src/lib/sources/hn";
import { pickTexts, type Candidate } from "../src/lib/tagtest/pick";
import { buildSheet } from "../src/lib/tagtest/sheet";

// RR-54: collects the fresh tag test set. It reads two public feeds that the site already reads (Apple's reviews feed and Hacker News search), with the site's own clients, no key and no AI.
// It writes three files in private/ (git ignores them): the texts, the label sheet, and the key. Nothing is tuned. Run once: `npx tsx scripts/collectTagTest.ts`.

const PRIVATE = "private";
const SEED = 54;
/** Products that are in no saved sample and no earlier run. Each is found by its name and its own web address, like any competitor. */
const PRODUCTS: { name: string; domain: string }[] = [
  { name: "Todoist", domain: "todoist.com" },
  { name: "Trello", domain: "trello.com" },
  { name: "Asana", domain: "asana.com" },
  { name: "Calendly", domain: "calendly.com" },
  { name: "Evernote", domain: "evernote.com" },
  { name: "Notion", domain: "notion.so" },
  { name: "Miro", domain: "miro.com" },
  { name: "Slack", domain: "slack.com" },
  { name: "Airtable", domain: "airtable.com" },
  { name: "Basecamp", domain: "basecamp.com" },
  { name: "Linear", domain: "linear.app" },
  { name: "Superhuman", domain: "superhuman.com" },
];

const hosts = new Set<string>();
const fetcher: typeof fetch = (input, init) => {
  hosts.add(new URL(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url).host);
  return fetch(input, init);
};

/** Every number of seven digits or more in the files of earlier runs and saved samples: review and comment ids. More than needed on purpose: a text that might have been used is left out. */
function usedIds(): Set<string> {
  const files: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(json|md|txt)$/.test(name)) files.push(path);
    }
  };
  for (const dir of ["public/samples", "day0", "docs/evals"]) walk(dir);
  const ids = new Set<string>();
  for (const file of files) for (const m of readFileSync(file, "utf8").matchAll(/\d{7,}/g)) ids.add(m[0]);
  return ids;
}

/** The names of every product that a saved sample or an earlier run was about, in lower case. */
function usedProducts(): Set<string> {
  const names = new Set<string>();
  for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
    const report = JSON.parse(readFileSync(`public/samples/${id}.json`, "utf8")).report as { competitors: { name: string }[] };
    for (const c of report.competitors) names.add(c.name.toLowerCase());
  }
  for (const file of readdirSync("docs/evals").filter((f) => f.endsWith(".md"))) {
    for (const m of readFileSync(join("docs/evals", file), "utf8").matchAll(/Competitors confirmed: ([^\n]+)/g)) for (const n of m[1].split(/,\s*|\.$/)) if (n.trim()) names.add(n.trim().toLowerCase());
  }
  return names;
}

async function main() {
  const excludeIds = usedIds();
  const excludeProducts = usedProducts();
  console.log(`Excluded: ${excludeIds.size} ids and ${excludeProducts.size} products (${[...excludeProducts].join(", ")}).`);
  const clash = PRODUCTS.filter((p) => excludeProducts.has(p.name.toLowerCase()));
  if (clash.length) throw new Error(`These products were used before: ${clash.map((p) => p.name).join(", ")}`);

  const store = createAppStoreClient({ fetcher });
  const hn = createHnClient({ fetcher });
  const candidates: Candidate[] = [];
  const notes: string[] = [];
  for (const product of PRODUCTS) {
    const found = await store.findApp(product, "US");
    if (found.status === "found") {
      const read = await store.readReviews(found.app.id, "US", 100);
      for (const r of read.reviews) {
        candidates.push({ id: `appstore:${r.id}`, source: "appstore", product: product.name, url: `${reviewsPageUrl("US", found.app.id)}#review-${r.id}`, text: `${r.title}\n${r.text}`, stars: r.rating });
      }
      notes.push(`${product.name}: ${read.reviews.length} reviews${read.problem ? ` (${read.problem})` : ""}`);
    } else notes.push(`${product.name}: no app (${found.status})`);
    const mentions = await hn.findMentions(product, { from: new Date("2022-01-01"), to: new Date(), max: 60, kind: "comment" });
    for (const item of mentions.items) candidates.push({ id: `hn:${item.id}`, source: "hn", product: product.name, url: item.url, text: item.text, stars: null });
    notes.push(`${product.name}: ${mentions.items.length} comments${mentions.problems.length ? ` (${mentions.problems.join("; ")})` : ""}`);
  }
  console.log(notes.join("\n"));

  // An id is also "used" when its bare number is in an earlier file.
  const bare = new Set([...excludeIds].flatMap((id) => [id, `appstore:${id}`, `hn:${id}`]));
  const { picked, refused, problems } = pickTexts(candidates, { excludeIds: bare, excludeProducts, perSource: 20, maxPerProduct: 6, minProducts: 8, seed: SEED });
  console.log(`Read ${candidates.length} texts; refused ${refused.length} (${[...new Set(refused.map((r) => r.why))].map((w) => `${w}: ${refused.filter((r) => r.why === w).length}`).join(", ")}).`);
  if (problems.length) console.log(`Problems: ${problems.join("; ")}`);

  // The sheet's order is a second shuffle of the picked texts, so that a source is not in a block.
  const order = [...picked].map((c, i) => ({ c, r: Math.sin(SEED * 9973 + i * 7919) })).sort((a, b) => a.r - b.r).map((x) => x.c);
  const keyed = order.map((c, i) => ({ ...c, key: `t${String(i + 1).padStart(2, "0")}` }));
  mkdirSync(PRIVATE, { recursive: true });
  writeFileSync(join(PRIVATE, "tag-test-2.json"), JSON.stringify({ madeAt: new Date().toISOString(), seed: SEED, items: keyed, problems }, null, 1));
  writeFileSync(join(PRIVATE, "tag-labels-2.key.json"), JSON.stringify(keyed.map(({ key, id, source, product, url, stars }) => ({ key, id, source, product, url, stars })), null, 1));
  writeFileSync(join(PRIVATE, "tag-labels-2.html"), buildSheet(keyed.map((c) => ({ key: c.key, product: c.product, stars: c.stars ?? null, text: c.text }))));

  const table = new Map<string, number>();
  for (const c of picked) table.set(`${c.product} (${c.source})`, (table.get(`${c.product} (${c.source})`) ?? 0) + 1);
  console.log(`Kept ${picked.length}: ${picked.filter((c) => c.source === "appstore").length} reviews, ${picked.filter((c) => c.source === "hn").length} comments, ${new Set(picked.map((c) => c.product)).size} products.`);
  console.log([...table].map(([k, v]) => `  ${k}: ${v}`).join("\n"));
  console.log(`Hosts called: ${[...hosts].sort().join(", ")}. No AI call, no key, no tokens.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
