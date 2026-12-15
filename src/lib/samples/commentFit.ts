import { countVoice } from "../day0/voice";
import { namesAnotherLine } from "../facts/fit";
import type { SavedText, Tag } from "../day0/types";
import { exampleTexts, voiceCountText, type TaggedText } from "../report/evidence";
import type { Report, VoiceCounts } from "../report/types";
import { categoryWords, isAboutProduct } from "../voice/about";

// A saved report's Hacker News comments put through the rule that a comment counts for a product only when it is about that product (RR-14, src/lib/voice/about.ts; RR-49: a name of
// two words written in full, and the thread's title, count too). The saved samples were made before the rule, so comments about another product with the same name were counted ("Chorus", a
// storage tool). Counted again here from the saved texts and the AI's own tags, with no new tag and no AI. Pure.
//
// What the saved texts cannot say: the links of a comment were never saved (a link in a person's words may carry their name), and nor was the title of its thread. A comment that holds the
// words "[link removed]" had a link, and may have been found by it, so it is kept, unless it names another product of the same company (RR-49). A thread's title is unknown, so nothing is rescued by it: a comment that only a title would have saved is left out here.

export type SavedVoice = {
  /** The competitor's company, as the sample's saved run has it. */
  company: string;
  /** The competitor's address, as the sample's saved run has it. */
  domain: string;
  /** What the competitor's pages say it is for (its audience fact), which with the idea gives the words for what it does. */
  audience: string;
  texts: readonly (SavedText & { source?: string })[];
  tags: readonly Tag[];
};

export type CommentsRecounted = { report: Report; setAside: { competitor: string; id: string; text: string }[] };

const LINK_WAS_HERE = "[link removed]";

/** The ids of the Hacker News comments that are about something else than the product. */
export function otherNameComments(name: string, saved: SavedVoice, idea: string): string[] {
  const target = { name, domain: saved.domain, company: saved.company };
  const words = categoryWords(idea, saved.audience, target);
  const another = (text: string) => namesAnotherLine(text, { product: name, company: saved.company, domain: saved.domain, idea });
  return saved.texts
    .filter((t) => t.id.startsWith("hn-"))
    // A comment that names another product of the company is set aside even if it had a link: the link was to that product's page, or it would have been named.
    .filter((t) => another(t.text) || (!t.text.includes(LINK_WAS_HERE) && !isAboutProduct({ text: t.text }, target, words)))
    .map((t) => t.id);
}

const stop = (what: string) => new Error(`${what}: stop and look at the report.`);

export function withoutOtherNameComments(report: Report, saved: Readonly<Record<string, SavedVoice>>): CommentsRecounted {
  const setAside: CommentsRecounted["setAside"] = [];
  const cited = new Set([...report.lessons.flatMap((l) => l.claimIds), ...report.market.players.flatMap((p) => p.claimIds), ...report.market.summary.flatMap((s) => s.claimIds)]);
  let counted = report.counted;

  const voice = report.voice.map((row) => {
    const own = saved[row.competitor];
    const old = row.counts.find((c) => c.source === "hn");
    if (!own || !old) return row;
    if (old.notTagged) throw stop(`${row.competitor}: some comments were never sent to the AI, so which were tagged is not known`);

    const texts = own.texts.filter((t) => t.id.startsWith("hn-"));
    const capturedAt = old.topics[0]?.examples[0]?.capturedAt ?? report.createdAt;
    const other = new Set(otherNameComments(row.competitor, own, report.idea));
    if (other.size === 0) return row;
    const without = (counts: VoiceCounts) => {
      const { topics: _topics, ...rest } = counts;
      return JSON.stringify(rest);
    };
    const asTagged = own.tags.map((t) => (other.has(t.textId) ? { ...t, about: false } : t));
    const recounted = countVoice("hn", row.competitor, texts, asTagged, capturedAt, new Set(), other);
    // Counted this way already: nothing to do (so that the pass can be run again).
    if (without(recounted) === without(old)) return row;
    // The saved counts must come out again from the saved tags, or what is saved is not what this function thinks it is. Topics are left out of the comparison: the samples were made
    // before the rule that counts no topic for fewer than 5 comments, so their small counts still list them (the screen hides them).
    if (without(countVoice("hn", row.competitor, texts, own.tags, capturedAt)) !== without(old)) throw stop(`${row.competitor}: the saved Hacker News counts cannot be made again from the saved tags`);
    // Only comments that were counted as about the product change anything.
    const tagged = new Set(own.tags.filter((t) => t.about).map((t) => t.textId));
    const moved = texts.filter((t) => other.has(t.id) && tagged.has(t.id));
    if (moved.length === 0) return row;
    for (const t of moved) setAside.push({ competitor: row.competitor, id: t.id, text: t.text });

    const next = recounted;

    // The counted sentence of this source, and the recent examples that rest on texts no longer counted. A sentence that a lesson cites is for a person to change.
    const taggedTexts: TaggedText[] = texts.flatMap((t) => {
      const tag = own.tags.find((x) => x.textId === t.id);
      return tag && !other.has(t.id) ? [{ id: t.id, source: "hn" as const, date: t.date, rating: null, text: t.text, topics: tag.topics, about: tag.about }] : [];
    });
    const oldExamples = counted.filter((n) => n.competitor === row.competitor && n.example && n.text.includes("a recent Hacker News comment about"));
    const keepExamples = new Set(exampleTexts(row.competitor, [next], taggedTexts).filter((text) => text.includes("a recent Hacker News comment about")));
    const gone = new Set(oldExamples.filter((n) => !keepExamples.has(n.text)).map((n) => n.id));
    const line = counted.find((n) => n.competitor === row.competitor && !n.example && n.text.includes("Hacker News comments about the product were tagged"));
    if (line && next.tagged === 0) gone.add(line.id);
    for (const id of gone) if (cited.has(id)) throw stop(`${row.competitor}: ${id} is cited by a lesson, a role or the summary`);
    if (line && next.tagged > 0 && cited.has(line.id)) throw stop(`${row.competitor}: ${line.id} is cited by a lesson, a role or the summary, and its numbers change`);
    counted = counted.filter((n) => !gone.has(n.id)).map((n) => (line && n.id === line.id && next.tagged > 0 ? { ...n, text: voiceCountText(row.competitor, next) } : n));

    return { ...row, counts: row.counts.map((c) => (c.source === "hn" ? next : c)) };
  });

  if (setAside.length === 0) return { report, setAside };
  return { report: { ...report, voice, counted }, setAside };
}
