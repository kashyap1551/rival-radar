import { existsSync, renameSync } from "node:fs";
import path from "node:path";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import { createAppStoreClient } from "../sources/appstore";
import { createFileCache } from "../sources/cache";
import { createHnClient } from "../sources/hn";
import { realClock, type Clock, type Fetcher } from "../sources/http";
import { createWaybackClient } from "../sources/wayback";
import { createWebsiteReader } from "../sources/website";
import { readJson, writeJson, writeText } from "./files";
import { withoutModelNames } from "./lessons";
import { renderDay0Report } from "./markdown";
import { MARKETS } from "./markets";
import { newState, runMarket } from "./pipeline";
import { assemble, type MarketResult } from "./results";
import type { Market, MarketState } from "./types";

// Puts the Day 0 test together: the real adapters, the Groq client with the round's token caps, the files. The network, the
// clock, chance and the folder are handed in, so that the whole of it can be tried in a test without any of them.

/** The owner's go of 2026-12-06 (docs/rounds/RR-00.md). Counted over every run: the ledger is never started again. */
export const CAPS = { perMarket: 160_000, total: 400_000 };

export type RunOptions = {
  apiKey: string;
  resume: boolean;
  only?: Market["id"];
  directory: string;
  cacheDirectory: string;
  fetcher?: Fetcher;
  clock?: Clock;
  random?: () => number;
  log: (line: string) => void;
};

export type RunOutcome = { stopped: string | null; incomplete: boolean; results: MarketResult[] };

export async function runDay0(options: RunOptions): Promise<RunOutcome> {
  const { directory, log } = options;
  const clock = options.clock ?? realClock;
  const raw = path.join(directory, "raw");
  const ledgerFile = path.join(raw, "ledger.json");
  const ledgers = readJson<Record<string, LedgerData>>(ledgerFile) ?? {};
  const resultFile = (id: string) => path.join(directory, `${id}.json`);
  let stopped: string | null = null;
  let incomplete = false;

  for (const market of MARKETS.filter((m) => !options.only || m.id === options.only)) {
    const stateFile = path.join(raw, market.id, "state.json");
    if (!options.resume && existsSync(stateFile)) {
      // A fresh start keeps the old run aside.
      renameSync(stateFile, path.join(raw, market.id, `state-before-${clock.now()}.json`));
    }
    const state = readJson<MarketState>(stateFile) ?? newState(market, new Date(clock.now()));

    const ledger = new Ledger(ledgers[market.id]);
    const saveLedger = () => {
      ledgers[market.id] = ledger.toJSON();
      writeJson(ledgerFile, ledgers);
    };
    const everywhere = () =>
      Object.entries(ledgers)
        .filter(([id]) => id !== market.id)
        .reduce((sum, [, data]) => sum + tokensOf(new Ledger(data).total()), tokensOf(ledger.total()));
    const budget = createBudget([
      { label: `the market "${market.id}"`, limit: CAPS.perMarket, used: () => tokensOf(ledger.total()) },
      { label: "the whole Day 0 test", limit: CAPS.total, used: everywhere },
    ]);

    const net = { fetcher: options.fetcher, clock };
    const ai = createGroqClient({ apiKey: options.apiKey, ...net, ledger, budget, onUsage: saveLedger, onWait: (message) => log(withoutModelNames(message)) });
    log(`== ${market.name} ==${options.resume ? " (continuing)" : ""}`);
    const outcome = await runMarket(market, state, {
      ai,
      web: createWebsiteReader(net),
      wayback: createWaybackClient({ ...net, cache: createFileCache(path.join(options.cacheDirectory, "wayback")) }),
      appStore: createAppStoreClient(net),
      hn: createHnClient(net),
      clock,
      random: options.random ?? Math.random,
      tokensUsed: () => tokensOf(ledger.total()),
      save: (current) => writeJson(stateFile, current),
      log,
    });
    saveLedger();

    const problems = [...outcome.failures, ...(outcome.stopped ? [{ what: "run stopped", reason: outcome.stopped }] : [])];
    const result = assemble(market, state, ledger.toJSON(), problems, problems.length === 0);
    writeJson(resultFile(market.id), result);
    log(`Tokens used for "${market.id}" (all runs):`);
    for (const line of ledger.lines()) log(`  ${line}`);
    log(`Time for "${market.id}" (all runs): ${result.minutes.toFixed(1)} minutes`);
    for (const bar of result.passBars) log(`  bar ${bar.n}: ${bar.result} - ${bar.detail}`);
    if (problems.length > 0) incomplete = true;
    if (outcome.stopped) {
      stopped = outcome.stopped;
      break;
    }
  }

  const results = MARKETS.flatMap((m) => readJson<MarketResult>(resultFile(m.id)) ?? []);
  writeText(path.join(directory, "DAY0-REPORT.md"), renderDay0Report(results));
  const all = Object.values(ledgers).reduce((sum, data) => sum + tokensOf(new Ledger(data).total()), 0);
  log(`Tokens used by the Day 0 test in all: ${all} of ${CAPS.total}`);
  return { stopped, incomplete, results };
}
