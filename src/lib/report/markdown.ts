import { REPORT_VIEW, VOICE_VIEW, UI } from "../../app/wording";
import { dateInWords } from "../facts/words";
import { COUNTRY_NAMES } from "../intake/types";
import type { Change, Claim, Report, VoiceCounts } from "./types";

// The report as Markdown (RR-05, part E2): the eight sections, every claim a link to its source with the words it rests on. It is for pasting into Notion or Google Docs, so it
// uses only headings, lists, links and quotes. Pure; the same words as the page (src/app/wording.ts, DRAFT).

const escape = (text: string) => text.replace(/([\\`*_[\]<>#|])/g, "\\$1").replace(/\s+/g, " ").trim();
const address = (url: string) => url.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\s/g, "%20");
const link = (label: string, url: string) => `[${escape(label)}](${address(url)})`;
/** "Read on 6 December 2026." as part of a sentence: "read on 6 December 2026". */
const readOn = (iso: string) => REPORT_VIEW.readOn(dateInWords(iso)).replace(/^Read/, "read").replace(/\.$/, "");
/** A bold label with a blank line either side, so that every tool that reads Markdown starts the list under it. */
const under = (label: string, lines: string[]) => ["", `**${label}.**`, "", ...lines];
const quote = (text: string, indent = "") => `${indent}> ${text.replace(/\s+/g, " ").trim()}`;

const SECTION = REPORT_VIEW.sections;

function claimLines(claim: Claim, indent = ""): string[] {
  const mark = claim.kind === "reading" ? ` **${REPORT_VIEW.reading}.**` : "";
  const lines = [`${indent}- ${escape(claim.text)}${mark} (${link(claim.sourceUrl, claim.sourceUrl)}, ${readOn(claim.capturedAt)})`, quote(claim.quote, `${indent}  `)];
  return lines;
}

function changeLines(change: Change, indent = ""): string[] {
  return [
    `${indent}- ${escape(change.text)} (${link(change.sourceUrl, change.sourceUrl)})`,
    quote(`${REPORT_VIEW.quoteBefore} ${change.before.quote}`, `${indent}  `),
    quote(`${REPORT_VIEW.quoteAfter} ${change.quote}`, `${indent}  `),
  ];
}

function voiceLines(counts: VoiceCounts): string[] {
  const out = [`- **${VOICE_VIEW.sourceTitle[counts.source]}.** ${VOICE_VIEW.readLine(counts.read, counts.tagged, counts.notAbout, counts.untagged)}`];
  if (counts.notTagged) out.push(`  ${VOICE_VIEW.newestOnly(counts.read - counts.notTagged, counts.read, counts.source)}`);
  if (counts.tagged > 0) out.push(`  ${VOICE_VIEW.toneLine(counts.sentiments.positive, counts.sentiments.mixed, counts.sentiments.negative)}`);
  if (counts.topics.length === 0) out.push(`  ${VOICE_VIEW.noTopics}`);
  for (const topic of counts.topics) {
    out.push(`  - ${VOICE_VIEW.topicLine(topic.topic, topic.count, counts.tagged)}${topic.lowStar !== null ? `, ${VOICE_VIEW.stars(topic.lowStar, topic.count)}` : ""}`);
    for (const example of topic.examples) out.push(`    - "${example.quote.replace(/\s+/g, " ").trim()}" (${link(example.sourceUrl, example.sourceUrl)})`);
  }
  return out;
}

export function reportToMarkdown(report: Report): string {
  const byId = new Map<string, { text: string; url: string | null }>();
  for (const claim of report.claims) byId.set(claim.id, { text: claim.text, url: claim.sourceUrl });
  for (const n of report.counted) byId.set(n.id, { text: n.text, url: null });
  const cited = (ids: readonly string[]) =>
    ids
      .map((id) => {
        const item = byId.get(id);
        if (!item) return REPORT_VIEW.unknownId(id);
        return item.url ? link(item.text, item.url) : `${escape(item.text)} (${REPORT_VIEW.counted.toLowerCase()})`;
      })
      .join("; ");

  const out: string[] = [
    `# ${UI.title}: ${escape(report.idea)}`,
    "",
    `${report.mode === "brief" ? "Free brief" : "Full report"} · ${report.countries.map((c) => COUNTRY_NAMES[c]).join(", ")} · ${REPORT_VIEW.madeOn(dateInWords(report.createdAt))}`,
    "",
    REPORT_VIEW.readingHelp,
    "",
    `## ${REPORT_VIEW.contents}`,
    "",
    ...Object.values(SECTION).map((name, i) => `${i + 1}. ${name}`),
    "",
    `## 1. ${SECTION.market}`,
    "",
    `### ${REPORT_VIEW.playersTitle}`,
    "",
    ...report.market.players.map((p) => `- **${escape(p.competitor)}:** ${p.role ? REPORT_VIEW.roles[p.role] : REPORT_VIEW.noRole}${p.claimIds.length ? `. ${REPORT_VIEW.citesTitle}: ${cited(p.claimIds)}` : ""}`),
    "",
    `### ${REPORT_VIEW.changingTitle}`,
    "",
    ...(report.market.summary.length === 0 ? [REPORT_VIEW.noChanging] : report.market.summary.map((s) => `- ${escape(s.text)} ${REPORT_VIEW.citesTitle}: ${cited(s.claimIds)}`)),
    "",
    `## 2. ${SECTION.positioning}`,
  ];

  for (const row of report.positioning) {
    out.push("", `### ${escape(row.competitor)}`);
    out.push(...under(REPORT_VIEW.audience, row.audience ? claimLines(row.audience) : [`- ${REPORT_VIEW.notFound}`]));
    out.push(...under(REPORT_VIEW.promise, row.promise ? claimLines(row.promise) : [`- ${REPORT_VIEW.notFound}`]));
    out.push(...under(REPORT_VIEW.changesTitle, [...(row.changes.length ? row.changes.flatMap((c) => changeLines(c)) : [`- ${REPORT_VIEW.noChanges}`]), ...row.notFound.map((text) => `- ${escape(text)}`)]));
  }

  out.push("", `## 3. ${SECTION.pricing}`, "", REPORT_VIEW.ownCurrency);
  for (const row of report.pricing) {
    out.push("", `### ${escape(row.competitor)}`);
    const plans = row.plans.map((p) => report.claims.find((c) => c.id === p.claimId)).filter((c): c is Claim => Boolean(c));
    out.push(...under(REPORT_VIEW.plansTitle, plans.length ? plans.flatMap((c) => claimLines(c)) : [`- ${REPORT_VIEW.noPlans}`]));
    const shown: string[] = [];
    for (const [label, value, id, older] of [[REPORT_VIEW.freeTier, row.freeTier, row.freeTierClaimId, row.olderFreeTier], [REPORT_VIEW.trial, row.trial, row.trialClaimId, row.olderTrial]] as const) {
      shown.push(`- **${label}:** ${value === "yes" ? REPORT_VIEW.shown : REPORT_VIEW.notFound}${older && value !== "yes" ? ` ${REPORT_VIEW.olderCopy(dateInWords(older))}` : ""}`);
      const claim = id ? report.claims.find((c) => c.id === id) : undefined;
      if (claim) shown.push(...claimLines(claim, "  "));
    }
    out.push("", ...shown, ...row.notFound.map((text) => `- ${escape(text)}`));
    out.push(...under(REPORT_VIEW.movesTitle, row.priceMoves.length ? row.priceMoves.flatMap((c) => changeLines(c)) : [`- ${REPORT_VIEW.noChanges}`]));
  }

  out.push("", `## 4. ${SECTION.offer}`, "", report.offer.length ? report.offer.map((f) => `- ${escape(f.name)}${f.onlyOne ? ` (${escape(f.onlyOne)} only)` : ""}`).join("\n") : REPORT_VIEW.notYet);
  out.push("", `## 5. ${SECTION.selling}`, "", report.selling.length ? report.selling.map((s) => `- ${escape(s.competitor)}: ${s.motion}`).join("\n") : REPORT_VIEW.notYet);

  out.push("", `## 6. ${SECTION.voice}`);
  for (const row of report.voice) {
    out.push("", `### ${escape(row.competitor)}`, "");
    for (const app of row.apps) out.push(`- ${VOICE_VIEW.appUsed(app.country, app.name, app.seller)} ${VOICE_VIEW.matched[app.matchedBy]} ${link(app.reviewsUrl, app.reviewsUrl)}`);
    for (const none of row.noApp) out.push(`- ${VOICE_VIEW.noApp(none.country)}`);
    if (report.mode === "brief") out.push(`- ${REPORT_VIEW.notInBrief}`);
    for (const counts of row.counts) out.push(...voiceLines(counts));
    for (const note of row.notes) out.push(`- ${escape(note)}`);
  }

  out.push("", `## 7. ${SECTION.lessons}`, "");
  if (report.lessons.length === 0) out.push(REPORT_VIEW.noLessons);
  else {
    if (report.lessons.length < 5) out.push(REPORT_VIEW.fewLessons(report.lessons.length), "");
    report.lessons.forEach((lesson, i) => {
      const reading = lesson.claimIds.some((id) => report.claims.find((c) => c.id === id)?.kind === "reading");
      out.push(`${i + 1}. **${REPORT_VIEW.lessonKind[lesson.kind]}.** ${escape(lesson.text)}${reading ? ` **${REPORT_VIEW.restsOnReading}.**` : ""}${lesson.reading ? ` **${REPORT_VIEW.lessonReading}.** ${REPORT_VIEW.lessonReadingHelp}` : ""}${lesson.ourSuggestion ? ` **${REPORT_VIEW.ourSuggestion}.** ${REPORT_VIEW.ourSuggestionHelp}` : ""}`, `   ${REPORT_VIEW.basedOn}: ${cited(lesson.claimIds)}`);
    });
  }

  out.push("", `## 8. ${SECTION.sources}`, "", `### ${REPORT_VIEW.usedTitle}`, "");
  for (const source of report.sources.used) out.push(`- ${escape(source.what)}: ${link(source.url, source.url)}, ${dateInWords(source.capturedAt)}${source.readFromArchive ? ` (${REPORT_VIEW.archive})` : ""}`);
  out.push("", `### ${REPORT_VIEW.couldNotReadTitle}`, "");
  if (report.sources.couldNotRead.length === 0) out.push(REPORT_VIEW.nothingMissed);
  for (const miss of report.sources.couldNotRead) out.push(`- ${escape(miss.what)}: ${escape(miss.reason)}`);
  out.push("", `### ${REPORT_VIEW.droppedTitle}`, "", `- ${REPORT_VIEW.claimsDropped(report.sources.claimsDropped)}`, `- ${REPORT_VIEW.lessonsDropped(report.sources.lessonsDropped.length)}`);
  for (const dropped of report.sources.lessonsDropped) out.push(`  - ${escape(dropped.text)} (${escape(dropped.reasons.join("; "))})`);
  out.push("", `### ${REPORT_VIEW.tokensTitle}`, "");
  const models = Object.entries(report.sources.tokens);
  if (models.length === 0) out.push(REPORT_VIEW.noTokens);
  for (const [model, u] of models) out.push(`- ${REPORT_VIEW.tokensLine(model, u.calls, u.promptTokens, u.completionTokens)}`);
  return `${out.join("\n")}\n`;
}
