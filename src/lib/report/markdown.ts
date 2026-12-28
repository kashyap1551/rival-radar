import { BRIEF_VIEW, CARE_VIEW, RECHECK_VIEW, REPORT_VIEW, VOICE_VIEW, UI } from "../../app/wording";
import { priceConflicts } from "../brief/money";
import { hasEarlierCopy } from "../brief/unknowns";
import { motionShown } from "../brief/profile";
import { dateInWords } from "../facts/words";
import { COUNTRY_NAMES } from "../intake/types";
import { statusOf } from "../recheck/status";
import { playerLabel } from "./players";
import { HN_MIN_ABOUT, type Change, type Claim, type Recheck, type Report, type VoiceCounts } from "./types";
import { countedShown } from "./denominator";
import { lessonDoubt, printedNames, reviewedBy } from "../brief/brief";
import { checkedReport } from "./unsupported";
import { profilesOf } from "../brief/profile";
import { unmatchedSums } from "../brief/sums";
import { lessonLabel } from "./shownWords";

// The report as Markdown (RR-05, part E2): the eight sections, every claim a link to its source with the words it rests on. It is for pasting into Notion or Google Docs, so it
// uses only headings, lists, links and quotes. Pure; the same words as the page (src/app/wording.ts).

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
  const lines = [`${indent}- ${escape(claim.text)}${mark} (${link(claim.sourceUrl, claim.sourceUrl)}, ${readOn(claim.capturedAt)}${claim.quoteLanguage ? `, ${REPORT_VIEW.quoteLanguage(claim.quoteLanguage).replace(/^The/, "the").replace(/\.$/, "")}` : ""})`, quote(claim.quote, `${indent}  `)];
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
  const byCode = counts.byCode ?? 0;
  const tooFew = counts.source === "hn" && counts.tagged < HN_MIN_ABOUT;
  if (byCode > 0) out.push(`  ${VOICE_VIEW.setAside(byCode)}`);
  if (counts.notTagged) out.push(`  ${VOICE_VIEW.newestOnly(counts.read - counts.notTagged - byCode, counts.read - byCode, counts.source)}`);
  if (counts.tagged > 0 && !tooFew) out.push(`  ${VOICE_VIEW.toneLine(counts.sentiments.positive, counts.sentiments.mixed, counts.sentiments.negative)}`);
  if (tooFew) out.push(`  ${VOICE_VIEW.tooFewTalk}`);
  else if (counts.topics.length === 0) out.push(`  ${VOICE_VIEW.noTopics}`);
  for (const topic of tooFew ? [] : counts.topics) {
    out.push(`  - ${VOICE_VIEW.topicLine(topic.topic, topic.count, counts.tagged)}${topic.lowStar !== null ? `, ${VOICE_VIEW.stars(topic.lowStar, topic.count)}` : ""}`);
    for (const example of topic.examples) out.push(`    - "${example.quote.replace(/\s+/g, " ").trim()}" (${link(example.sourceUrl, example.sourceUrl)})`);
  }
  return out;
}

/** The last re-check (RR-20): the changed lines as they are written, with both days and the address. Nothing about what they mean. */
function recheckLines(recheck: Recheck): string[] {
  const out = [`## ${RECHECK_VIEW.title}`, "", RECHECK_VIEW.checkedOn(dateInWords(recheck.checkedAt))];
  for (const { competitor, pages } of recheck.competitors) {
    out.push("", `### ${escape(competitor)}`, "");
    if (pages.length === 0) out.push(RECHECK_VIEW.noPages);
    for (const page of pages) {
      const head = `- **${RECHECK_VIEW.page[page.page]}** (${link(page.url, page.url)})`;
      const status = statusOf(page);
      if (status === "unread") out.push(`${head}: ${escape(page.problem!)}`);
      else if (status === "same") out.push(`${head}: ${RECHECK_VIEW.noChange(dateInWords(page.savedAt!))}`);
      else out.push(head);
      if (page.cut) out.push(`  ${RECHECK_VIEW.cut}`);
      for (const line of page.lines) {
        out.push(`  - **${RECHECK_VIEW.changed}.**`);
        out.push(`    - ${RECHECK_VIEW.before(dateInWords(page.savedAt!))}:`, line.before === null ? `      ${RECHECK_VIEW.notThen}` : quote(line.before, "      "));
        out.push(`    - ${RECHECK_VIEW.after(dateInWords(page.readAt!))}:`, line.after === null ? `      ${RECHECK_VIEW.notNow}` : quote(line.after, "      "));
      }
      if (page.otherLines > 0) out.push(`  - ${RECHECK_VIEW.others(page.otherLines)}`);
    }
  }
  return [...out, ""];
}

export function reportToMarkdown(saved: Report): string {
  const report = checkedReport(saved);
  const byId = new Map<string, { text: string; url: string | null; label?: string }>();
  for (const claim of report.claims) byId.set(claim.id, { text: claim.text, url: claim.sourceUrl });
  for (const n of report.counted) byId.set(n.id, { text: countedShown(n, report.competitors.length), url: null, label: (n.example ? REPORT_VIEW.picked : REPORT_VIEW.counted).toLowerCase() });
  const cited = (ids: readonly string[]) =>
    ids
      .map((id) => {
        const item = byId.get(id);
        if (!item) return REPORT_VIEW.unknownId(id);
        return item.url ? link(item.text, item.url) : `${escape(item.text)} (${item.label})`;
      })
      .join("; ");

  const out: string[] = [
    `# ${UI.title}: ${escape(report.idea)}`,
    "",
    `${report.mode === "brief" ? "Free brief" : "Full report"} · ${report.countries.map((c) => COUNTRY_NAMES[c]).join(", ")} · ${REPORT_VIEW.madeOn(dateInWords(report.createdAt))}`,
    "",
    REPORT_VIEW.readingHelp,
    "",
    ...(report.recheck ? recheckLines(report.recheck) : []),
    `## ${REPORT_VIEW.contents}`,
    "",
    ...Object.values(SECTION).map((name, i) => `${i + 1}. ${name}`),
    "",
    `## 1. ${SECTION.market}`,
    "",
    `### ${REPORT_VIEW.playersTitle}`,
    "",
    ...report.market.players.map((p) => `- **${escape(p.competitor)}:** ${playerLabel(report, p)}${p.claimIds.length ? `. ${REPORT_VIEW.citesTitle}: ${cited(p.claimIds)}` : ""}`),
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
    out.push(...under(REPORT_VIEW.changesTitle, [...(row.changes.length ? row.changes.flatMap((c) => changeLines(c)) : [`- ${hasEarlierCopy(report, row.competitor) ? REPORT_VIEW.noChanges : REPORT_VIEW.noEarlierCopy}`]), ...row.notFound.map((text) => `- ${escape(text)}`)]));
  }

  out.push("", `## 3. ${SECTION.pricing}`, "", REPORT_VIEW.ownCurrency);
  const unmatched = new Map(unmatchedSums(report).map((s) => [s.name, s.sums]));
  for (const row of report.pricing) {
    out.push("", `### ${escape(row.competitor)}`);
    const plans = row.plans.map((p) => report.claims.find((c) => c.id === p.claimId)).filter((c): c is Claim => Boolean(c));
    out.push(...under(REPORT_VIEW.plansTitle, [...(row.severalProducts ? [`- **${REPORT_VIEW.severalProducts}**`] : []), ...priceConflicts(report).filter((c) => c.competitor === row.competitor).map((c) => `- **${escape(BRIEF_VIEW.priceConflict(c.competitor, c.plan, c.prices.join(BRIEF_VIEW.and)))}**`), ...(plans.length ? plans.flatMap((c) => claimLines(c)) : [`- ${REPORT_VIEW.noPlans}`])]));
    const shown: string[] = [];
    for (const [label, value, id, older] of [[REPORT_VIEW.freeTier, row.freeTier, row.freeTierClaimId, row.olderFreeTier], [REPORT_VIEW.trial, row.trial, row.trialClaimId, row.olderTrial]] as const) {
      shown.push(`- **${label}:** ${value === "yes" ? REPORT_VIEW.shown : REPORT_VIEW.notFound}${older && value !== "yes" ? ` ${REPORT_VIEW.olderCopy(dateInWords(older))}` : ""}`);
      const claim = id ? report.claims.find((c) => c.id === id) : undefined;
      if (claim) shown.push(...claimLines(claim, "  "));
    }
    const sums = unmatched.get(row.competitor) ?? [];
    out.push("", ...shown, ...row.notFound.filter((text) => sums.length === 0 || !/published plan prices/i.test(text)).map((text) => `- ${escape(text)}`));
    if (sums.length > 0) out.push(...under(CARE_VIEW.sumsTitle, sums.map((sum) => `- "${escape(sum.quote)}" (${link(sum.sourceUrl, sum.sourceUrl)}, ${CARE_VIEW.sumsRead} ${dateInWords(sum.capturedAt)})`)));
    out.push(...under(REPORT_VIEW.movesTitle, row.priceMoves.length ? row.priceMoves.flatMap((c) => changeLines(c)) : [`- ${hasEarlierCopy(report, row.competitor) ? REPORT_VIEW.noChanges : REPORT_VIEW.noEarlierCopy}`]));
  }

  out.push("", `## 4. ${SECTION.offer}`, "");
  if (report.offer.length === 0) out.push(report.mode === "brief" ? REPORT_VIEW.briefOnly : report.offerRead ? REPORT_VIEW.offerNone : REPORT_VIEW.notYet);
  else {
    out.push(REPORT_VIEW.offerNote);
    for (const feature of report.offer) {
      out.push("", `### ${escape(feature.name)}${feature.onlyOne ? ` (${REPORT_VIEW.offerOnlyOne(escape(feature.onlyOne))})` : ""}`, "");
      for (const c of report.competitors) {
        const claim = report.claims.find((x) => x.id === feature.claimIdByCompetitor[c.name]);
        if (claim) out.push(`- **${escape(c.name)}:** ${REPORT_VIEW.offerListed}${claim.kind === "reading" ? ` **${REPORT_VIEW.reading}.**` : ""}`, ...claimLines(claim, "  "));
        else out.push(`- **${escape(c.name)}:** ${REPORT_VIEW.offerNotListed}`);
      }
    }
    if (report.offer.some((f) => f.onlyOne)) out.push("", REPORT_VIEW.offerOnlyOneHelp);
  }

  out.push("", `## 5. ${SECTION.selling}`);
  if (report.selling.length === 0) out.push("", report.mode === "brief" ? REPORT_VIEW.briefOnly : REPORT_VIEW.notYet);
  else {
    out.push("", REPORT_VIEW.sellingNote);
    for (const row of report.selling) {
      out.push("", `### ${escape(row.competitor)}`, "", `- **${REPORT_VIEW.motionTitle}:** ${REPORT_VIEW.motion[motionShown(row, new Map(report.claims.map((c) => [c.id, c])))]}`);
      const motion = row.motionClaimId ? report.claims.find((c) => c.id === row.motionClaimId) : undefined;
      if (motion) out.push(...claimLines(motion, "  "));
      for (const [label, value, id] of [[REPORT_VIEW.trial, row.freeTrial, row.trialClaimId], [REPORT_VIEW.demoCall, row.demoCall, row.demoClaimId]] as const) {
        if (label === REPORT_VIEW.demoCall && value !== "yes" && /\bdemo\b/i.test(motion?.text ?? "")) continue;
        out.push(`- **${label}:** ${value === "yes" ? REPORT_VIEW.shown : REPORT_VIEW.notFound}`);
        const claim = id ? report.claims.find((c) => c.id === id) : undefined;
        if (value === "yes" && claim) out.push(...claimLines(claim, "  "));
      }
      const count = row.rolesCountId ? report.counted.find((n) => n.id === row.rolesCountId) : undefined;
      out.push(...under(REPORT_VIEW.rolesTitle, count ? [`- ${escape(count.text)} (${REPORT_VIEW.counted.toLowerCase()})`] : row.careers || !row.notes?.length ? [`- ${row.careers ? REPORT_VIEW.noRoles : REPORT_VIEW.noCareers}`] : []));
      for (const role of row.roles ?? []) out.push(`  - ${escape(role.title)} (${escape(role.team)})`, quote(role.quote, "    "));
      if (row.careers) out.push(`  - ${REPORT_VIEW.careersPage}: ${link(row.careers.url, row.careers.url)}, ${readOn(row.careers.capturedAt)}`);
      for (const note of row.notes ?? []) out.push(`- ${escape(note)}`);
    }
  }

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
    const rows = profilesOf(report);
    const unproven = (text: string, claimIds: readonly string[]) => {
      const doubt = lessonDoubt(rows, text, reviewedBy(report, claimIds), printedNames(report));
      return doubt ? ` ${escape(doubt)}` : "";
    };
    report.lessons.forEach((lesson, i) => {
      const reading = lesson.claimIds.some((id) => report.claims.find((c) => c.id === id)?.kind === "reading");
      const label = lessonLabel(lesson.kind, lesson.text);
      out.push(`${i + 1}. ${label ? `**${label}.** ` : ""}${escape(lesson.text)}${reading || lesson.reading ? ` **${REPORT_VIEW.lessonReading}.** ${REPORT_VIEW.lessonReadingHelp}` : ""}${unproven(lesson.text, lesson.claimIds)}${lesson.ourSuggestion ? ` **${REPORT_VIEW.ourSuggestion}.** ${REPORT_VIEW.ourSuggestionHelp}` : ""}`, `   ${REPORT_VIEW.basedOn}: ${cited(lesson.claimIds)}`);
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
