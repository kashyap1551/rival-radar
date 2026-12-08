"use client";

import { useEffect, useMemo } from "react";
import { linkedClaims, printPageCss } from "@/lib/brief/print";
import { motionShown } from "@/lib/brief/profile";
import { changesOf } from "@/lib/brief/screen";
import { dateInWords } from "@/lib/facts/words";
import { exportReportJson } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { playerLabel } from "@/lib/report/players";
import type { Change, Claim, Report } from "@/lib/report/types";
import { card, link, pill, quietButton } from "../../styles";
import { BRIEF_VIEW, REPORT_VIEW, VOICE_VIEW } from "../../wording";
import { download } from "../../download";
import { useReportInFrame } from "../../reportNav";
import { Answer } from "./Answer";
import { Battlecards } from "./Battlecards";
import { Brief, claimAnchor, lessonAnchor } from "./Brief";
import { Quote, ShortList } from "./PrintShort";
import { RecheckResults } from "./RecheckResults";
import { VoiceBody } from "./VoiceList";

// The finished report (RR-05, part D; RR-14): the brief first, then the evidence: a contents list and the eight sections of docs/PRD.md section 5. Every claim line links to its source and shows its quote when opened.
// A reading carries the reading mark. All wording is in src/app/wording.ts (DRAFT).
// On paper the evidence is shorter than on the screen: quotes and long lists are cut (PrintShort.tsx; RR-14b, part E).

const SECTIONS = [
  ["market", REPORT_VIEW.sections.market],
  ["positioning", REPORT_VIEW.sections.positioning],
  ["pricing", REPORT_VIEW.sections.pricing],
  ["offer", REPORT_VIEW.sections.offer],
  ["selling", REPORT_VIEW.sections.selling],
  ["voice", REPORT_VIEW.sections.voice],
  ["lessons", REPORT_VIEW.sections.lessons],
  ["sources", REPORT_VIEW.sections.sources],
] as const;

const badge = pill;

function Source({ url, capturedAt, fromArchive }: { url: string; capturedAt: string; fromArchive?: boolean }) {
  return (
    <p className="mt-1 text-sm text-muted wrap-anywhere">
      {REPORT_VIEW.readOn(dateInWords(capturedAt))}{" "}
      <a href={url} target="_blank" rel="noopener noreferrer" className={link}>
        {url}
      </a>
      {fromArchive ? ` ${REPORT_VIEW.archiveCopy}` : ""}
    </p>
  );
}

/** One claim: what it says, the reading mark if it is one, and its quote and source when opened. */
export function ClaimLine({ claim, anchor }: { claim: Claim; anchor?: string }) {
  return (
    <div id={anchor}>
      <p className="wrap-anywhere">
        {claim.text}
        {claim.kind === "reading" ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.reading}</span> : null}
      </p>
      <details className="mt-1 text-sm">
        <summary className="no-print min-h-6 cursor-pointer text-muted">{REPORT_VIEW.showQuote}</summary>
        <Quote text={claim.quote} className="mt-2 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
        <Source url={claim.sourceUrl} capturedAt={claim.capturedAt} fromArchive={claim.sourceUrl.includes("web.archive.org")} />
      </details>
    </div>
  );
}

/** A change over time: both quotes and both addresses when opened. */
function ChangeLine({ change, anchor }: { change: Change; anchor?: string }) {
  return (
    <div id={anchor}>
      <p className="wrap-anywhere">{change.text}</p>
      <details className="mt-1 text-sm">
        <summary className="no-print min-h-6 cursor-pointer text-muted">{REPORT_VIEW.showQuote}</summary>
        <p className="mt-2 font-medium">{REPORT_VIEW.quoteBefore}</p>
        <blockquote className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere print:hidden">{change.before.quote}</blockquote>
        <Source url={change.before.sourceUrl} capturedAt={change.before.capturedAt} fromArchive={change.before.sourceUrl.includes("web.archive.org")} />
        <p className="mt-3 font-medium">{REPORT_VIEW.quoteAfter}</p>
        <Quote text={change.quote} className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
        <Source url={change.sourceUrl} capturedAt={change.capturedAt} fromArchive={change.sourceUrl.includes("web.archive.org")} />
      </details>
    </div>
  );
}

/** The number of a section, on the screen only: the print leaves the market section out, so it numbers none. */
const SectionNumber = ({ n }: { n: number }) => <span className="no-print">{n}. </span>;

type Known = { claims: Map<string, Claim>; counted: Map<string, Report["counted"][number]>; changes: Map<string, Change> };

/** What a lesson or a role rests on: the claims (with their quotes) and the counted numbers. */
function Cites({ ids, known }: { ids: readonly string[]; known: Known }) {
  return (
    <ShortList items={ids} keyOf={(id) => id} className="mt-2 space-y-3">
      {(id) => {
        const change = known.changes.get(id);
        const claim = known.claims.get(id);
        const number = known.counted.get(id);
        return change ? (
          <ChangeLine change={change} />
        ) : claim ? (
          <ClaimLine claim={claim} />
        ) : number ? (
          <p className="wrap-anywhere">
            {number.text} <span className={badge}>{number.example ? REPORT_VIEW.picked : REPORT_VIEW.counted}</span>
          </p>
        ) : (
          <p className="text-muted">{REPORT_VIEW.unknownId(id)}</p>
        );
      }}
    </ShortList>
  );
}

/** `startup`: what stands under the headline instead of the idea (a sample's title). `meta`: lines about this copy of the report, under it. `underAnswer`: a part of the screen only, under the top. */
export function ReportView({ report, startup, meta, underAnswer }: { report: Report; startup?: string; meta?: React.ReactNode; underAnswer?: React.ReactNode }) {
  const claims = useMemo(() => new Map(report.claims.map((c) => [c.id, c])), [report]);
  const counted = useMemo(() => new Map(report.counted.map((n) => [n.id, n])), [report]);
  const changes = useMemo(() => new Map([...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)].map((c) => [c.id, c])), [report]);
  const known: Known = { claims, counted, changes };
  // What the brief and the battlecards link to is printed even where a list is cut.
  const linked = useMemo(() => linkedClaims(report), [report]);

  // The brief and the battlecards link to a claim in the evidence. Each claim carries its name in the first place it stands, and only there, so that no name is on the page twice.
  const anchored = new Set<string>();
  const anchor = (id: string) => {
    if (anchored.has(id)) return undefined;
    anchored.add(id);
    return claimAnchor(id);
  };

  // Following such a link opens the claim's words.
  useEffect(() => {
    const open = () => {
      const id = window.location.hash.slice(1);
      if (id.startsWith("claim-")) document.getElementById(id)?.querySelector("details")?.setAttribute("open", "");
    };
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  // Print or "Save as PDF": every closed quote is opened for the print and closed again afterwards, so that the document shows what the page hides.
  useEffect(() => {
    const opened = new Set<HTMLDetailsElement>();
    const before = () =>
      document.querySelectorAll("details").forEach((d) => {
        if (!d.open) {
          d.open = true;
          opened.add(d);
        }
      });
    const after = () => {
      opened.forEach((d) => (d.open = false));
      opened.clear();
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  // The sidebar holds the report's parts while it is shown.
  useReportInFrame(report.competitors.length, changesOf(report).length > 0);

  const day = report.createdAt.slice(0, 10);
  const name = `rival-radar-report-${day}`;

  return (
    <article aria-label="Report" className="mt-4 print:mt-0">
      <style>{printPageCss(report.idea)}</style>
      <Answer report={report} startup={startup} meta={meta} />
      {underAnswer ? <div className="report-body no-print">{underAnswer}</div> : null}

      {/* A re-check (RR-20) stands under the top of the report on the screen. On paper it follows the battlecards, so that the print still starts with the brief. */}
      {report.recheck ? (
        <div className="report-body no-print">
          <RecheckResults recheck={report.recheck} anchor="recheck" />
        </div>
      ) : null}

      <div className="report-body">
        <div className={`no-print ${card} mt-6`}>
          <h2 className="section-name font-semibold">{REPORT_VIEW.exportTitle}</h2>
          <p className="mt-1 text-sm text-muted">{REPORT_VIEW.exportHelp}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={quietButton} onClick={() => download(`${name}.json`, exportReportJson(report, new Date()), "application/json")}>
              {REPORT_VIEW.downloadJson}
            </button>
            <button type="button" className={quietButton} onClick={() => download(`${name}.md`, reportToMarkdown(report), "text/markdown")}>
              {REPORT_VIEW.downloadMarkdown}
            </button>
          </div>
        </div>

        <Brief report={report} />
        <Battlecards report={report} />
        {report.recheck ? (
          <div className="hidden print:block">
            <RecheckResults recheck={report.recheck} />
          </div>
        ) : null}

        {/* Everything from here on is the appendix of the print: it starts a new page, and flows with a footer on each (src/lib/brief/print.ts). */}
        <div className="evidence">
          <h2 className="section-name mt-12 text-2xl font-semibold print:mt-0">{BRIEF_VIEW.evidence}</h2>
          <p className="mt-2 text-sm text-muted">{REPORT_VIEW.madeOn(dateInWords(report.createdAt))}</p>
          <p className="mt-1 text-sm text-muted">{REPORT_VIEW.readingHelp}</p>
          <nav aria-label={REPORT_VIEW.contents} className="no-print mt-4">
            <h2 className="section-name text-lg font-semibold">{REPORT_VIEW.contents}</h2>
            <ul className="mt-2 space-y-1">
              <li>
                <a href="#brief" className={link}>
                  {BRIEF_VIEW.brief}
                </a>
              </li>
              <li>
                <a href="#battlecards" className={link}>
                  {BRIEF_VIEW.battlecards}
                </a>
              </li>
            </ul>
            <ol className="mt-2 list-inside list-decimal space-y-1">
              {SECTIONS.map(([id, title]) => (
                <li key={id}>
                  <a href={`#section-${id}`} className={link}>
                    {title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* 1. Market. Left out of the print: the brief's two pages are the print's market on one page. */}
          <section id="section-market" aria-labelledby="h-market" className="no-print mt-10">
            <h2 id="h-market" className="text-xl font-semibold">
              1. {REPORT_VIEW.sections.market}
            </h2>
            <h3 className="mt-4 font-medium">{REPORT_VIEW.playersTitle}</h3>
            <p className="mt-1 text-sm text-muted">{REPORT_VIEW.playersIntro}</p>
            <ul className="mt-3 space-y-3">
              {report.market.players.map((player) => (
                <li key={player.competitor} className={card}>
                  <p>
                    <span className="font-medium">{player.competitor}</span> <span className={badge}>{playerLabel(report, player)}</span>
                  </p>
                  {player.claimIds.length > 0 ? (
                    <details className="mt-2 text-sm">
                      <summary className="min-h-6 cursor-pointer text-muted">{REPORT_VIEW.citesTitle}</summary>
                      <Cites ids={player.claimIds} known={known} />
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
            <h3 className="mt-6 font-medium">{REPORT_VIEW.changingTitle}</h3>
            {report.market.summary.length === 0 ? (
              <p className="mt-2 text-sm">{REPORT_VIEW.noChanging}</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {report.market.summary.map((s, i) => (
                  <li key={i} className={card}>
                    <p>{s.text}</p>
                    <details className="mt-2 text-sm">
                      <summary className="min-h-6 cursor-pointer text-muted">{REPORT_VIEW.citesTitle}</summary>
                      <Cites ids={s.claimIds} known={known} />
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 2. Positioning */}
          <section id="section-positioning" aria-labelledby="h-positioning" className="mt-10">
            <h2 id="h-positioning" className="text-xl font-semibold">
              <SectionNumber n={2} />
              {REPORT_VIEW.sections.positioning}
            </h2>
            <ul className="mt-4 space-y-4">
              {report.positioning.map((row) => (
                <li key={row.competitor} className={card}>
                  <h3 className="font-medium">{row.competitor}</h3>
                  <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.audience}</h4>
                  <div className="mt-1">{row.audience ? <ClaimLine claim={row.audience} anchor={anchor(row.audience.id)} /> : <p className="text-sm">{REPORT_VIEW.notFound}</p>}</div>
                  <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.promise}</h4>
                  <div className="mt-1">{row.promise ? <ClaimLine claim={row.promise} anchor={anchor(row.promise.id)} /> : <p className="text-sm">{REPORT_VIEW.notFound}</p>}</div>
                  <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.changesTitle}</h4>
                  {row.changes.length === 0 ? (
                    <p className="mt-1 text-sm">{REPORT_VIEW.noChanges}</p>
                  ) : (
                    <ShortList items={row.changes} keyOf={(c) => c.id} linked={(c) => linked.has(c.id)} className="mt-2 space-y-3">
                      {(c) => <ChangeLine change={c} anchor={anchor(c.id)} />}
                    </ShortList>
                  )}
                  {row.notFound.length > 0 ? (
                    <ul className="mt-3 space-y-1 text-sm">
                      {row.notFound.map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          {/* 3. Pricing */}
          <section id="section-pricing" aria-labelledby="h-pricing" className="mt-10">
            <h2 id="h-pricing" className="text-xl font-semibold">
              <SectionNumber n={3} />
              {REPORT_VIEW.sections.pricing}
            </h2>
            <p className="mt-2 text-sm text-muted">{REPORT_VIEW.ownCurrency}</p>
            <ul className="mt-4 space-y-4">
              {report.pricing.map((row) => {
                const shown = (id: string | null) => (id ? claims.get(id) : undefined);
                return (
                  <li key={row.competitor} className={card}>
                    <h3 className="font-medium">{row.competitor}</h3>
                    <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.plansTitle}</h4>
                    {row.plans.length === 0 ? (
                      <p className="mt-1 text-sm">{REPORT_VIEW.noPlans}</p>
                    ) : (
                      <ShortList items={row.plans.flatMap((plan) => claims.get(plan.claimId) ?? [])} keyOf={(claim) => claim.id} linked={(claim) => linked.has(claim.id)} className="mt-2 space-y-3">
                        {(claim) => <ClaimLine claim={claim} anchor={anchor(claim.id)} />}
                      </ShortList>
                    )}
                    {([["freeTier", REPORT_VIEW.freeTier, row.freeTier, shown(row.freeTierClaimId), /free (plan|tier)/i, row.olderFreeTier], ["trial", REPORT_VIEW.trial, row.trial, shown(row.trialClaimId), /trial/i, row.olderTrial]] as const).map(([key, label, value, claim, find, older]) => (
                      <div key={key} className="mt-3">
                        <h4 className="text-sm font-semibold">
                          {label}: {value === "yes" ? REPORT_VIEW.shown : REPORT_VIEW.notFound}
                        </h4>
                        {value === "yes" && claim ? <div className="mt-1"><ClaimLine claim={claim} anchor={anchor(claim.id)} /></div> : null}
                        {value !== "yes" ? <p className="mt-1 text-sm text-muted">{row.notFound.find((t) => find.test(t)) ?? ""}{older ? ` ${REPORT_VIEW.olderCopy(dateInWords(older))}` : ""}</p> : null}
                      </div>
                    ))}
                    <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.movesTitle}</h4>
                    {row.priceMoves.length === 0 ? (
                      <p className="mt-1 text-sm">{REPORT_VIEW.noChanges}</p>
                    ) : (
                      <ShortList items={row.priceMoves} keyOf={(c) => c.id} linked={(c) => linked.has(c.id)} className="mt-2 space-y-3">
                        {(c) => <ChangeLine change={c} anchor={anchor(c.id)} />}
                      </ShortList>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 4. Offer (RR-06, part C1) */}
          <section id="section-offer" aria-labelledby="h-offer" className="mt-10">
            <h2 id="h-offer" className="text-xl font-semibold">
              <SectionNumber n={4} />
              {REPORT_VIEW.sections.offer}
            </h2>
            {report.offer.length === 0 ? (
              <p className="mt-2 text-sm">{report.mode === "brief" ? REPORT_VIEW.briefOnly : report.offerRead ? REPORT_VIEW.offerNone : REPORT_VIEW.notYet}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted">{REPORT_VIEW.offerNote}</p>
                {/* `relative` keeps the screen-reader-only words of an empty cell inside the box that scrolls, so that they cannot widen the page. */}
                <div role="region" aria-label={REPORT_VIEW.offerGridLabel} tabIndex={0} className={`offer-grid ${card} relative mt-4 overflow-x-auto !p-2`}>
                  <table className="ui-table stacks min-w-max">
                    <caption className="sr-only">{REPORT_VIEW.offerGridLabel}</caption>
                    <thead>
                      <tr>
                        <th scope="col">
                          {REPORT_VIEW.offerFeature}
                        </th>
                        {report.competitors.map((c) => (
                          <th key={c.domain} scope="col">
                            {c.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.offer.map((feature) => (
                        <tr key={feature.name}>
                          <th scope="row" className="font-medium">
                            {feature.name}
                            {feature.onlyOne ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.offerOnlyOne(feature.onlyOne)}</span> : null}
                          </th>
                          {report.competitors.map((c) => {
                            const claim = claims.get(feature.claimIdByCompetitor[c.name] ?? "");
                            return (
                              <td key={c.domain} id={claim ? anchor(claim.id) : undefined} className="max-w-xs" data-label={c.name}>
                                {claim ? (
                                  <details>
                                    <summary className="min-h-6 cursor-pointer">
                                      {REPORT_VIEW.offerListed}
                                      {claim.kind === "reading" ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.reading}</span> : null}
                                    </summary>
                                    <p className="mt-2 wrap-anywhere">{claim.text}</p>
                                    <blockquote className="mt-2 border-l-2 border-edge pl-3 text-muted wrap-anywhere">{claim.quote}</blockquote>
                                    <Source url={claim.sourceUrl} capturedAt={claim.capturedAt} fromArchive={claim.sourceUrl.includes("web.archive.org")} />
                                  </details>
                                ) : (
                                  <>
                                    <span aria-hidden="true">-</span>
                                    <span className="sr-only">{REPORT_VIEW.offerNotListed}</span>
                                  </>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {report.offer.some((f) => f.onlyOne) ? <p className="mt-2 text-sm text-muted">{REPORT_VIEW.offerOnlyOneHelp}</p> : null}
                {/* Print only: a cell has no room for its words on paper, so each competitor's are written out here. */}
                <div className="hidden print:block">
                  <ul className="mt-4 space-y-4">
                    {report.competitors.map((c) => {
                      const listed = report.offer.flatMap((feature) => claims.get(feature.claimIdByCompetitor[c.name] ?? "") ?? []);
                      return listed.length > 0 ? (
                        <li key={c.domain}>
                          <h3 className="font-medium">{c.name}</h3>
                          <ShortList items={listed} keyOf={(claim, i) => `${claim.id}-${i}`} linked={(claim) => linked.has(claim.id)} className="mt-2 space-y-2 text-sm">
                            {(claim) => (
                              <>
                                <p className="wrap-anywhere">
                                  {claim.text}
                                  {claim.kind === "reading" ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.reading}</span> : null}
                                </p>
                                <Quote text={claim.quote} className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
                                <Source url={claim.sourceUrl} capturedAt={claim.capturedAt} fromArchive={claim.sourceUrl.includes("web.archive.org")} />
                              </>
                            )}
                          </ShortList>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </div>
              </>
            )}
          </section>

          {/* 5. How they sell (RR-06, part C2) */}
          <section id="section-selling" aria-labelledby="h-selling" className="mt-10">
            <h2 id="h-selling" className="text-xl font-semibold">
              <SectionNumber n={5} />
              {REPORT_VIEW.sections.selling}
            </h2>
            {report.selling.length === 0 ? (
              <p className="mt-2 text-sm">{report.mode === "brief" ? REPORT_VIEW.briefOnly : REPORT_VIEW.notYet}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted">{REPORT_VIEW.sellingNote}</p>
                <ul className="mt-4 space-y-4">
                  {report.selling.map((row) => {
                    const shown = (id: string | null | undefined) => (id ? claims.get(id) : undefined);
                    const count = row.rolesCountId ? counted.get(row.rolesCountId) : undefined;
                    return (
                      <li key={row.competitor} className={card}>
                        <h3 className="font-medium">{row.competitor}</h3>
                        <h4 className="mt-3 text-sm font-semibold">
                          {REPORT_VIEW.motionTitle}: {REPORT_VIEW.motion[motionShown(row, claims)]}
                        </h4>
                        {shown(row.motionClaimId) ? <div className="mt-1"><ClaimLine claim={shown(row.motionClaimId)!} anchor={anchor(row.motionClaimId!)} /></div> : null}
                        {([["trial", REPORT_VIEW.trial, row.freeTrial, shown(row.trialClaimId)], ["demo", REPORT_VIEW.demoCall, row.demoCall, shown(row.demoClaimId)]] as const).map(([key, label, value, claim]) => (
                          <div key={key} className="mt-3">
                            <h4 className="text-sm font-semibold">
                              {label}: {value === "yes" ? REPORT_VIEW.shown : REPORT_VIEW.notFound}
                            </h4>
                            {value === "yes" && claim ? <div className="mt-1"><ClaimLine claim={claim} anchor={anchor(claim.id)} /></div> : null}
                          </div>
                        ))}
                        <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.rolesTitle}</h4>
                        {count ? (
                          <>
                            <p className="mt-1 wrap-anywhere">
                              {count.text} <span className={badge}>{REPORT_VIEW.counted}</span>
                            </p>
                            {row.roles && row.roles.length > 0 ? (
                              <details className="mt-1 text-sm">
                                <summary className="min-h-6 cursor-pointer text-muted">{REPORT_VIEW.showRoles}</summary>
                                <ShortList items={row.roles} keyOf={(role, i) => `${i}-${role.title}`} className="mt-2 space-y-3">
                                  {(role) => (
                                    <>
                                      <p className="font-medium wrap-anywhere">
                                        {role.title} <span className="font-normal text-muted">({role.team})</span>
                                      </p>
                                      <Quote text={role.quote} className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
                                    </>
                                  )}
                                </ShortList>
                                {row.careers ? <Source url={row.careers.url} capturedAt={row.careers.capturedAt} /> : null}
                              </details>
                            ) : null}
                          </>
                        ) : row.careers || !row.notes?.length ? (
                          <p className="mt-1 text-sm">{row.careers ? REPORT_VIEW.noRoles : REPORT_VIEW.noCareers}</p>
                        ) : null}
                        {row.notes && row.notes.length > 0 ? (
                          <ul className="mt-3 space-y-1 text-sm text-muted">
                            {row.notes.map((note) => (
                              <li key={note}>{note}</li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          {/* 6. Customer voice */}
          <section id="section-voice" aria-labelledby="h-voice" className="mt-10">
            <h2 id="h-voice" className="text-xl font-semibold">
              <SectionNumber n={6} />
              {REPORT_VIEW.sections.voice}
            </h2>
            <p className="mt-2 text-sm text-muted">{VOICE_VIEW.intro}</p>
            <ul className="mt-4 space-y-4">
              {report.voice.map((row) => (
                <li key={row.competitor} className={card}>
                  <h3 className="font-medium">{row.competitor}</h3>
                  {report.mode === "brief" ? <p className="mt-2 text-sm">{REPORT_VIEW.notInBrief}</p> : <VoiceBody short apps={row.apps} noApp={row.noApp} counts={row.counts} notes={row.notes} noTexts={row.counts.length === 0 && row.apps.every((app) => app.read === 0)} />}
                </li>
              ))}
            </ul>
          </section>

          {/* 7. Lessons */}
          <section id="section-lessons" aria-labelledby="h-lessons" className="mt-10">
            <h2 id="h-lessons" className="text-xl font-semibold">
              <SectionNumber n={7} />
              {REPORT_VIEW.sections.lessons}
            </h2>
            <p className="mt-2 text-sm text-muted">{REPORT_VIEW.lessonsIntro}</p>
            {report.lessons.length === 0 ? (
              <p className="mt-3 font-medium">{REPORT_VIEW.noLessons}</p>
            ) : (
              <>
                {report.lessons.length < 5 ? <p className="mt-3 font-medium">{REPORT_VIEW.fewLessons(report.lessons.length)}</p> : null}
                <ol className="mt-4 space-y-4">
                  {report.lessons.map((lesson) => {
                    const reading = lesson.claimIds.some((id) => claims.get(id)?.kind === "reading");
                    return (
                      <li key={lesson.id} id={lessonAnchor(lesson.id)} className={card}>
                        <p className="text-sm font-medium text-muted">
                          {REPORT_VIEW.lessonKind[lesson.kind]}
                          {reading ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.restsOnReading}</span> : null}
                          {lesson.reading ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.lessonReading}</span> : null}
                          {lesson.ourSuggestion ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.ourSuggestion}</span> : null}
                        </p>
                        <p className="mt-1">{lesson.text}</p>
                        {lesson.reading ? <p className="mt-1 text-sm text-muted">{REPORT_VIEW.lessonReadingHelp}</p> : null}
                        {lesson.ourSuggestion ? <p className="mt-1 text-sm text-muted">{REPORT_VIEW.ourSuggestionHelp}</p> : null}
                        <details className="mt-2 text-sm">
                          <summary className="min-h-6 cursor-pointer text-muted">{REPORT_VIEW.basedOn}</summary>
                          <Cites ids={lesson.claimIds} known={known} />
                        </details>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </section>

          {/* 8. Sources and limits */}
          <section id="section-sources" aria-labelledby="h-sources" className="mt-10">
            <h2 id="h-sources" className="text-xl font-semibold">
              <SectionNumber n={8} />
              {REPORT_VIEW.sections.sources}
            </h2>
            <h3 className="mt-4 font-medium">{REPORT_VIEW.usedTitle}</h3>
            <ShortList items={report.sources.used} keyOf={(source) => source.url} className="mt-2 space-y-1 text-sm">
              {(source) => (
                <>
                  {source.what}, {dateInWords(source.capturedAt)}
                  {source.readFromArchive ? ` (${REPORT_VIEW.archive})` : ""}:{" "}
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className={link}>
                    {source.url}
                  </a>
                </>
              )}
            </ShortList>
            <h3 className="mt-6 font-medium">{REPORT_VIEW.couldNotReadTitle}</h3>
            {report.sources.couldNotRead.length === 0 ? (
              <p className="mt-2 text-sm">{REPORT_VIEW.nothingMissed}</p>
            ) : (
              // Printed whole, unlike the other long lists of the appendix: what is missing from a report is not to be counted away (RR-15, part F).
              <ul className="mt-2 space-y-1 text-sm" data-list="could-not-read">
                {report.sources.couldNotRead.map((miss, i) => (
                  <li key={i} className="wrap-anywhere">
                    {miss.what}: {miss.reason}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-6 font-medium">{REPORT_VIEW.droppedTitle}</h3>
            <p className="mt-2 text-sm">{REPORT_VIEW.claimsDropped(report.sources.claimsDropped)}</p>
            <p className="mt-1 text-sm">{REPORT_VIEW.lessonsDropped(report.sources.lessonsDropped.length)}</p>
            {report.sources.lessonsDropped.length > 0 ? (
              <details className="mt-1 text-sm">
                <summary className="min-h-6 cursor-pointer text-muted">{REPORT_VIEW.lessonsDroppedWhy}</summary>
                <ShortList items={report.sources.lessonsDropped} keyOf={(_, i) => i} className="mt-2 space-y-2">
                  {(dropped) => (
                    <>
                      {dropped.text} ({dropped.reasons.join("; ")})
                    </>
                  )}
                </ShortList>
              </details>
            ) : null}
            <h3 className="mt-6 font-medium">{REPORT_VIEW.tokensTitle}</h3>
            {Object.keys(report.sources.tokens).length === 0 ? (
              <p className="mt-2 text-sm">{REPORT_VIEW.noTokens}</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {Object.entries(report.sources.tokens).map(([model, u]) => (
                  <li key={model}>{REPORT_VIEW.tokensLine(model, u.calls, u.promptTokens, u.completionTokens)}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </article>
  );
}
