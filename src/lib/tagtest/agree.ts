import type { Sentiment, Topic } from "../report/types";

// RR-54: how much two people agree when they label the same texts. If two careful people cannot agree on a label, no model can be marked against it.

export type Label = { about: boolean; sentiment: Sentiment; topics: Topic[] };
export type Labels = Record<string, Label>;

const share = (hits: number, of: number) => (of === 0 ? 0 : hits / of);

/** Cohen's kappa: agreement beyond what the two people's own habits would give by chance. 1 is the same answers, 0 is no better than chance. */
function kappa(pairs: [string, string][]): number {
  const n = pairs.length;
  if (n === 0) return 0;
  const observed = pairs.filter(([x, y]) => x === y).length / n;
  const values = [...new Set(pairs.flat())];
  const expected = values.reduce((sum, v) => sum + (pairs.filter(([x]) => x === v).length / n) * (pairs.filter(([, y]) => y === v).length / n), 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

const sameSet = (x: readonly string[], y: readonly string[]) => x.length === y.length && x.every((v) => y.includes(v));
const jaccard = (x: readonly string[], y: readonly string[]) => {
  const union = new Set([...x, ...y]);
  return union.size === 0 ? 1 : x.filter((v) => y.includes(v)).length / union.size;
};

const both = (a: Labels, b: Labels) => Object.keys(a).filter((id) => id in b).sort();

export function agreement(a: Labels, b: Labels) {
  const ids = both(a, b);
  const about = ids.map((id) => [String(a[id].about), String(b[id].about)] as [string, string]);
  const sentiment = ids.map((id) => [a[id].sentiment, b[id].sentiment] as [string, string]);
  return {
    texts: ids.length,
    about: { agree: share(about.filter(([x, y]) => x === y).length, ids.length), kappa: kappa(about) },
    sentiment: { agree: share(sentiment.filter(([x, y]) => x === y).length, ids.length), kappa: kappa(sentiment) },
    topics: {
      exact: share(ids.filter((id) => sameSet(a[id].topics, b[id].topics)).length, ids.length),
      jaccard: share(ids.reduce((sum, id) => sum + jaccard(a[id].topics, b[id].topics), 0), ids.length),
    },
  };
}

/** The texts where the two differ, and in which of the three answers, for the two people to settle. */
export function disagreements(a: Labels, b: Labels): { id: string; fields: ("about" | "sentiment" | "topics")[] }[] {
  return both(a, b).flatMap((id) => {
    const fields: ("about" | "sentiment" | "topics")[] = [];
    if (a[id].about !== b[id].about) fields.push("about");
    if (a[id].sentiment !== b[id].sentiment) fields.push("sentiment");
    if (!sameSet(a[id].topics, b[id].topics)) fields.push("topics");
    return fields.length > 0 ? [{ id, fields }] : [];
  });
}
