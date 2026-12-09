import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { FRAME, HOME, HOME_LOOK, PLANS, SAMPLES_VIEW, START } from "../src/app/wording";
import { SAMPLES } from "../src/lib/samples/list";

// npm run smoke:live (RR-29): the live site, read only. It opens the pages a visitor reaches first with plain GET requests, checks that each answers and shows the words of this repository's main, and that
// each saved sample on the site is byte for byte the one in public/samples. It presses nothing, sends no form, calls no AI and no paid service, and takes no code. It is not part of `npm run verify`.

const LIVE = process.env.LIVE_URL ?? "https://rival-radar-olive.vercel.app";
const failures: string[] = [];
const pass = (what: string) => console.log(`ok    ${what}`);
const fail = (what: string) => {
  failures.push(what);
  console.log(`FAIL  ${what}`);
};

/** The text of a page's HTML, with tags and the entities that the pages use taken out, so that a sentence can be looked for. */
const plain = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/\s+/g, " ");

async function page(path: string, mustSay: string[]) {
  const started = Date.now();
  const res = await fetch(`${LIVE}${path}`, { redirect: "follow", headers: { "user-agent": "rival-radar-smoke-live" } });
  const ms = Date.now() - started;
  if (res.status !== 200) return fail(`${path} answered ${res.status}`);
  const text = plain(await res.text());
  const missing = mustSay.filter((s) => !text.includes(s.replace(/\s+/g, " ")));
  if (missing.length) return fail(`${path} does not say: ${missing.map((m) => JSON.stringify(m.slice(0, 60))).join(", ")}`);
  pass(`${path} answers 200 in ${ms} ms and says ${mustSay.length} sentence${mustSay.length === 1 ? "" : "s"} of the current wording`);
}

async function main() {
  await page("/", [HOME.headline, HOME.lead, HOME.freeBrief, HOME.sample, HOME.fullTitle, HOME_LOOK.eyebrow, HOME_LOOK.catches, HOME_LOOK.readyTitle, HOME_LOOK.footer]);
  await page("/samples", [SAMPLES_VIEW.title, SAMPLES_VIEW.intro, ...SAMPLES.map((s) => s.title), FRAME.plans]);
  await page("/plans", [PLANS.title, PLANS.intro, PLANS.note, ...PLANS.plans.map((p) => p.name)]);
  await page("/start", [START.title, START.intro]);

  // A saved sample is served from /samples/<id> by the page itself; the data it shows is the file in public/samples.
  for (const sample of SAMPLES) {
    const res = await fetch(`${LIVE}/samples/${sample.id}.json`, { headers: { "user-agent": "rival-radar-smoke-live" } });
    if (res.status !== 200) {
      fail(`/samples/${sample.id}.json answered ${res.status}`);
      continue;
    }
    const live = createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex");
    const here = createHash("sha256").update(readFileSync(`public/samples/${sample.id}.json`)).digest("hex");
    if (live === here) pass(`the sample ${sample.id} on the site is the one in public/samples (sha256 ${here.slice(0, 12)})`);
    else fail(`the sample ${sample.id} on the site differs from public/samples: live is behind main, or main is behind live`);
    await page(`/samples/${sample.id}`, [SAMPLES_VIEW.all]);
  }

  // A page that does not exist answers 404 with the owner-approved words, not a blank page.
  {
    const res = await fetch(`${LIVE}/this-page-does-not-exist`, { headers: { "user-agent": "rival-radar-smoke-live" } });
    const text = plain(await res.text());
    if (res.status === 404 && text.includes("This page was not found")) pass("a missing address answers 404 with the page's own words");
    else fail(`a missing address answered ${res.status} and ${text.includes("This page was not found") ? "" : "not "}the page's own words`);
  }

}

main().then(
  () => {
    console.log(failures.length ? `\nsmoke:live FAILED: ${failures.length} problem${failures.length === 1 ? "" : "s"}` : "\nsmoke:live OK");
    process.exit(failures.length ? 1 : 0);
  },
  (error) => {
    console.log(`smoke:live could not finish: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
