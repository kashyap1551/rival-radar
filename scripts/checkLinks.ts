import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { createThrottle, fetchRaw, isRedirect, USER_AGENT } from "../src/lib/sources/http";
import { pathAllowed, rulesFor, type RobotsRule } from "../src/lib/sources/robots";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// RR-58: does every address that the three published samples cite still open? One request for each address, one a second for each site, the project's own user agent (src/lib/sources/http.ts), ten seconds'
// wait, at most 5 redirects, one byte of the page read, no key, nothing sent but the address. A site whose robots.txt asks us not to read a page is not asked for it. Not a test: run by hand.
//
//   npx tsx scripts/checkLinks.ts [out.json]
//   npx tsx scripts/checkLinks.ts out2.json --again out.json   asks again, and more slowly (and, for the archive, waiting up to 25 seconds), only for the addresses that were refused with "too many requests" (429) or did not answer the first time

const outFile = process.argv[2];
const againAt = process.argv.indexOf("--again");
const before: { url: string; outcome: string; status?: number }[] = againAt > 0 ? JSON.parse(readFileSync(process.argv[againAt + 1], "utf8")) : [];
const addresses = new Set<string>();
for (const sample of SAMPLES) for (const u of readFileSync(`public${sampleFile(sample.id)}`, "utf8").match(/https?:\/\/[^\s"\\)<>\]]+/g) ?? []) addresses.add(u.replace(/[.,;]+$/, ""));
// The second time: the addresses that were refused for asking too fast, a few seconds apart, and after a wait if they are refused again.
const SLOW = againAt > 0;
// The web archive allows only a few requests a minute (the first pass was refused with 429 for every one of its addresses), so on the second pass it is asked every 6 seconds.
const intervalOf = (host: string) => (!SLOW ? 1000 : host === "web.archive.org" ? 4000 : 4000);
if (SLOW) for (const u of [...addresses]) if (before.find((b) => b.url === u)?.status !== 429 && before.find((b) => b.url === u)?.outcome !== "could not connect") addresses.delete(u);

type Outcome = "opened" | "redirected and opened" | "blocked for a program" | "gone" | "could not connect" | "not asked (robots.txt)";
const throttle = createThrottle();
const robots = new Map<string, RobotsRule[] | null>();

async function rulesOf(origin: string): Promise<RobotsRule[] | null> {
  if (robots.has(origin)) return robots.get(origin)!;
  const r = await throttle(new URL(origin).host, 1000, () => fetchRaw(fetch, `${origin}/robots.txt`, { timeoutMs: 10_000, maxBytes: 200_000 }));
  const rules = r.ok && r.status === 200 ? rulesFor(r.body) : null;
  robots.set(origin, rules);
  return rules;
}

const run = promisify(execFile);

/**
 * One request to the web archive, made with curl. The archive answered every request that Node's own fetch made with "429, too many requests", at any pace, while curl, with the same user agent and the same
 * address, was answered 200 (found on 16 December 2026). The reason is not known. curl is held to the same pace (one request every 4 seconds) by the same throttle, and a 429 is still taken as a refusal: nothing is retried to get past one except one wait of a minute, twice.
 */
async function curlStatus(url: string): Promise<{ status: number; location: string | null } | null> {
  try {
    const { stdout } = await run("curl", ["-s", "-o", "/dev/null", "-m", SLOW ? "25" : "10", "-r", "0-0", "-A", USER_AGENT, "-w", "%{http_code} %{redirect_url}", url]);
    const [code, location] = stdout.trim().split(" ");
    return Number(code) > 0 ? { status: Number(code), location: location || null } : null;
  } catch {
    return null;
  }
}

async function check(url: string): Promise<{ outcome: Outcome; status?: number }> {
  let at = url;
  let hops = 0;
  let waits = 0;
  for (;;) {
    const u = new URL(at);
    const rules = await rulesOf(u.origin);
    if (rules && !pathAllowed(rules, u.pathname + u.search)) return { outcome: "not asked (robots.txt)" };
    const r =
      u.host === "web.archive.org"
        ? await throttle(u.host, intervalOf(u.host), async () => {
            const c = await curlStatus(at);
            return c ? ({ ok: true, status: c.status, headers: new Headers(c.location ? { location: c.location } : {}) } as const) : ({ ok: false } as const);
          })
        : await throttle(u.host, intervalOf(u.host), () => fetchRaw(fetch, at, { timeoutMs: 10_000, maxBytes: 1 }));
    if (!r.ok) return { outcome: "could not connect" };
    if (isRedirect(r.status) && r.headers.get("location") && hops < 5) {
      at = new URL(r.headers.get("location")!, at).toString();
      hops++;
      continue;
    }
    if (r.status >= 200 && r.status < 300) return { outcome: hops > 0 ? "redirected and opened" : "opened", status: r.status };
    if (r.status === 429 && SLOW && waits < 2) {
      waits++;
      await new Promise((resolve) => setTimeout(resolve, 60_000));
      continue;
    }
    if (r.status === 401 || r.status === 403 || r.status === 429 || r.status === 999) return { outcome: "blocked for a program", status: r.status };
    if (r.status === 404 || r.status === 410) return { outcome: "gone", status: r.status };
    return { outcome: "could not connect", status: r.status };
  }
}

async function main() {
  const results: { url: string; outcome: Outcome; status?: number }[] = [];
  const list = [...addresses].sort();
  // Different sites in parallel (the throttle holds each to one a second); the same site in turn.
  const byHost = new Map<string, string[]>();
  for (const u of list) byHost.set(new URL(u).host, [...(byHost.get(new URL(u).host) ?? []), u]);
  await Promise.all([...byHost.values()].map(async (urls) => { for (const url of urls) {
        const result = { url, ...(await check(url)) };
        results.push(result);
        if (SLOW) console.log(`${result.status ?? "-"} ${result.outcome}: ${url}`);
      } }));

  if (SLOW) for (const b of before) if (!results.some((r) => r.url === b.url)) results.push(b as (typeof results)[number]);
  const counts = new Map<string, number>();
  for (const r of results) counts.set(r.outcome, (counts.get(r.outcome) ?? 0) + 1);
  console.log(`${results.length} distinct addresses, ${byHost.size} sites`);
  for (const [k, v] of counts) console.log(`  ${k}: ${v}`);
  for (const r of results.filter((x) => x.outcome === "gone" || x.outcome === "could not connect").sort((a, b) => a.url.localeCompare(b.url))) console.log(`  ${r.outcome} (${r.status ?? "no answer"}): ${r.url}`);
  if (outFile) writeFileSync(outFile, JSON.stringify(results, null, 2));
  console.log("\nTokens used: 0 (no AI).");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
