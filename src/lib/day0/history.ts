import { containsQuote, normalize } from "../evidence/verify";
import type { HistoryAnswer } from "../report/types";
import type { DraftChange, PairResult, SavedPage } from "./types";

// Turning the AI's reading of two copies into dated changes. The dates and addresses are the copies' own; the AI gives neither.
// A "change" whose quotes do not show a change is set aside here, before the verifier looks the quotes up.

const currencies = (text: string) => new Set(text.match(/[$€£₹¥]|\b(usd|eur|gbp|inr|rs)\b/gi)?.map((c) => c.toLowerCase().replace(/^rs$|^inr$/, "₹").replace(/^usd$/, "$")) ?? []);

function whyNotAChange(change: HistoryAnswer["changes"][number], older: SavedPage, newer: SavedPage): string | null {
  if (normalize(change.before_quote) === normalize(change.after_quote)) return "both quotes say the same";
  if (containsQuote(newer.text, change.before_quote) && containsQuote(older.text, change.after_quote)) return "both quotes stand in both copies";
  if (change.field === "price" || change.field === "plans") {
    const before = currencies(change.before_quote);
    const after = currencies(change.after_quote);
    if (before.size > 0 && after.size > 0 && ![...before].some((c) => after.has(c))) return "the two copies show different currencies";
  }
  return null;
}

export function readChanges(answer: HistoryAnswer, older: SavedPage, newer: SavedPage): Pick<PairResult, "changes" | "setAside"> {
  const changes: DraftChange[] = [];
  const setAside: PairResult["setAside"] = [];
  for (const change of answer.changes) {
    const reason = whyNotAChange(change, older, newer);
    if (reason) {
      setAside.push({ text: change.text, reason });
      continue;
    }
    changes.push({
      field: change.field,
      text: change.text,
      quote: change.after_quote,
      sourceUrl: newer.url,
      capturedAt: newer.capturedAt,
      before: { quote: change.before_quote, sourceUrl: older.url, capturedAt: older.capturedAt },
    });
  }
  return { changes, setAside };
}

/** The archived copies and today's page, oldest first, as the pairs to compare. */
export function pairsOf(copies: readonly SavedPage[], today: SavedPage | null): [SavedPage, SavedPage][] {
  const versions = [...copies, ...(today ? [today] : [])].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  return versions.slice(1).map((newer, i) => [versions[i], newer]);
}
