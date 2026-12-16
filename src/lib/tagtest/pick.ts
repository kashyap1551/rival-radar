import { redact } from "../day0/redact";

// RR-54: choosing the texts of the fresh tag test set. Pure code: the script reads the feeds, and this decides which texts are kept. Nothing here calls the network or the AI.

export type Candidate = { id: string; source: "appstore" | "hn"; product: string; url: string; text: string; stars?: number | null };

export type PickOptions = {
  /** Ids that an earlier run or a saved sample used. */
  excludeIds: ReadonlySet<string>;
  /** Product names (lower case) that an earlier run or a saved sample used. */
  excludeProducts: ReadonlySet<string>;
  perSource: number;
  maxPerProduct: number;
  minProducts: number;
  seed: number;
};

export type Refused = { id: string; why: "used before" | "product in an earlier set" | "too short" | "too long" | "a copy" };

export const MIN_CHARS = 40;
export const MAX_CHARS = 600;

/** A small seeded generator, so that the same seed picks the same texts. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], next: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const same = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Keeps the usable texts, in the order given, and takes `perSource` of each source from as many products as there are, one at a time in turn, at most `maxPerProduct` from each.
 * What is kept has been through `redact`. `problems` says in words what could not be met.
 */
export function pickTexts(candidates: readonly Candidate[], options: PickOptions): { picked: Candidate[]; refused: Refused[]; problems: string[] } {
  const next = random(options.seed);
  const refused: Refused[] = [];
  const seen = new Set<string>();
  const usable: Candidate[] = [];
  for (const candidate of candidates) {
    const text = redact(candidate.text).replace(/\s+/g, " ").trim();
    const no = (why: Refused["why"]) => void refused.push({ id: candidate.id, why });
    if (options.excludeIds.has(candidate.id)) no("used before");
    else if (options.excludeProducts.has(candidate.product.toLowerCase())) no("product in an earlier set");
    else if (text.length < MIN_CHARS) no("too short");
    else if (text.length > MAX_CHARS) no("too long");
    else if (seen.has(same(text))) no("a copy");
    else {
      seen.add(same(text));
      usable.push({ ...candidate, text });
    }
  }

  const picked: Candidate[] = [];
  const problems: string[] = [];
  for (const source of ["appstore", "hn"] as const) {
    const byProduct = new Map<string, Candidate[]>();
    for (const c of usable.filter((u) => u.source === source)) byProduct.set(c.product, [...(byProduct.get(c.product) ?? []), c]);
    const queues = shuffle([...byProduct.values()], next).map((list) => shuffle(list, next).slice(0, options.maxPerProduct));
    const taken: Candidate[] = [];
    for (let round = 0; taken.length < options.perSource; round++) {
      let any = false;
      for (const queue of queues) {
        if (taken.length >= options.perSource) break;
        if (round < queue.length) {
          taken.push(queue[round]);
          any = true;
        }
      }
      if (!any) break;
    }
    if (taken.length < options.perSource) problems.push(`${source}: ${taken.length} of ${options.perSource}`);
    picked.push(...taken);
  }
  const products = new Set(picked.map((c) => c.product)).size;
  if (products < options.minProducts) problems.push(`products: ${products} of at least ${options.minProducts}`);
  return { picked, refused, problems };
}
