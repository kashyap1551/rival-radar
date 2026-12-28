"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { featureLabel, namesIt } from "@/lib/brief/featureLabel";
import { printPageCss } from "@/lib/brief/print";
import { motionShown } from "@/lib/brief/profile";
import { changesOf } from "@/lib/brief/screen";
import { dateInWords } from "@/lib/facts/words";
import { hasMap } from "@/lib/map/map";
import { countedShown } from "@/lib/report/denominator";
import { exportReportJson } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { playerLabel } from "@/lib/report/players";
import { proofsOf, sectionListOf } from "@/lib/report/proof";
import { HN_MIN_ABOUT, type Change, type Claim, type Report, type Sum } from "@/lib/report/types";
import { priceConflicts } from "@/lib/brief/money";
import { unmatchedSums } from "@/lib/brief/sums";
import { lessonLabel } from "@/lib/report/shownWords";
import { hasEarlierCopy, reasonAfter, thinSentence } from "@/lib/brief/unknowns";
import { placeOf, SECTION_VIEWS, viewHref, viewOfAnchor, type SectionView, type View } from "@/lib/report/views";
import { goToView, pushAddress, replaceAddress, showTop, useAddress } from "../../address";
import { card, link, pill, quietButton } from "../../styles";
import { ScrollingTabs } from "./ScrollingTabs";
import { ANSWER_VIEW, BRIEF_VIEW, CARE_VIEW, MAP_VIEW, NEXT_VIEW, PROOF_VIEW, REPORT_VIEW, VOICE_VIEW } from "../../wording";
import { download } from "../../download";
import { useReportInFrame } from "../../reportNav";
import { Answer } from "./Answer";
import { Battlecards } from "./Battlecards";
import { Before } from "./Before";
import { Brief, claimAnchor, lessonAnchor } from "./Brief";
import { EvidencePanel } from "./EvidencePanel";
import { MarketMap } from "./MarketMap";
import { Playcards } from "./Playcards";
import { Quote, ShortList, Source } from "./PrintShort";
import { RecheckResults } from "./RecheckResults";
import { VoiceBody } from "./VoiceList";
import { lessonDoubt, printedNames, reviewedBy } from "@/lib/brief/brief";
import { profilesOf } from "@/lib/brief/profile";
import { checkedReport } from "@/lib/report/unsupported";
import { nearEntry } from "@/lib/brief/care";
import { Summary } from "./Summary";

// The finished report (RR-05, part D; RR-14): the brief first, then the evidence: the eight sections of docs/PRD.md section 5. On the screen one view is shown at a time, and a claim's
// quote and source open beside it (RR-24, parts B and C). On paper everything is there, each claim with its quote and source under it.
// A reading carries the reading mark. All wording is in src/app/wording.ts.
// On paper quotes are cut, and long lists that are not claims (PrintShort.tsx; RR-14b, part E).

const badge = pill;

/** The claims that a list on the page links to, each once. */
const claimsIn = (box: Element | null) => [...new Set([...(box?.querySelectorAll('a[href^="#claim-"]') ?? [])].map((a) => a.getAttribute("href")!.slice("#claim-".length)))];

/** What the page can say about checking a count: whether every text counted is there with its words, or listed, or only the examples (RR-77). */
function countNote(report: Report): string {
  // Fewer than five comments about a product are not shown by topic, so they need no list.
  const shown = report.voice.flatMap((v) => v.counts.filter((c) => c.source !== "hn" || c.tagged >= HN_MIN_ABOUT).flatMap((c) => c.topics));
  if (!shown.every((t) => t.each)) return CARE_VIEW.examplesOnly;
  return shown.every((t) => t.each!.every((one) => one.quote)) ? CARE_VIEW.everyOne : CARE_VIEW.listedOne;
}

/** A "not found" line that speaks of plan prices: it is not shown where the page's own sums are (RR-77). */
const PLAN_PRICES = /published plan prices/i;

/** The sums a company's page printed that name no plan, as words with their page and day (RR-77). */
function Sums({ list }: { list: Sum[] | undefined }) {
  if (!list) return null;
  return (
    <div className="mt-2 text-sm" data-sums="">
      <p className="font-medium">{CARE_VIEW.sumsTitle}</p>
      <ul className="mt-1 space-y-1">
        {list.map((sum) => (
          <li key={sum.quote}>
            <span className="wrap-anywhere">“{sum.quote}”</span>{" "}
            <span className="text-muted">
              {CARE_VIEW.sumsRead} {dateInWords(sum.capturedAt)}
            </span>{" "}
            <a href={sum.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
              {CARE_VIEW.sumsOpen}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function showTarget(id: string) {
  const found = document.getElementById(id);
  found?.setAttribute("tabindex", "-1");
  found?.scrollIntoView();
  found?.focus({ preventScroll: true });
}

/** What a claim says, as the way to its proof. */
function ProofLink({ claim }: { claim: Claim }) {
  return (
    <a href={`#${claimAnchor(claim.id)}`} className="claim-open">
      {claim.text}
      {claim.kind === "reading" ? (
        <span className={`ml-2 ${badge}`} data-reading="">
          {REPORT_VIEW.reading}
        </span>
      ) : null}
      <span className="claim-more no-print">{REPORT_VIEW.showQuote}</span>
    </a>
  );
}

/** One claim: what it says, and the reading mark if it is one. Its quote and source open beside the report; on paper they stand under it. */
export function ClaimLine({ claim, anchor }: { claim: Claim; anchor?: string }) {
  return (
    <div id={anchor}>
      <p className="wrap-anywhere">
        <ProofLink claim={claim} />
      </p>
      <div className="claim-proof mt-1 text-sm" data-proof={claim.id}>
        <Quote text={claim.quote} className="mt-2 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
        {claim.quoteLanguage ? <p className="mt-1 text-muted">{REPORT_VIEW.quoteLanguage(claim.quoteLanguage)}</p> : null}
        <Source url={claim.sourceUrl} capturedAt={claim.capturedAt} fromArchive={claim.sourceUrl.includes("web.archive.org")} />
      </div>
    </div>
  );
}

/** A change over time: both quotes and both addresses are its proof. */
function ChangeLine({ change, anchor }: { change: Change; anchor?: string }) {
  return (
    <div id={anchor}>
      <p className="wrap-anywhere">
        <ProofLink claim={change} />
      </p>
      <div className="claim-proof mt-1 text-sm" data-proof={change.id}>
        <p className="mt-2 font-medium">{REPORT_VIEW.quoteBefore}</p>
        <Quote text={change.before.quote} className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
        <Source url={change.before.sourceUrl} capturedAt={change.before.capturedAt} fromArchive={change.before.sourceUrl.includes("web.archive.org")} />
        <p className="mt-3 font-medium">{REPORT_VIEW.quoteAfter}</p>
        <Quote text={change.quote} className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
        <Source url={change.sourceUrl} capturedAt={change.capturedAt} fromArchive={change.sourceUrl.includes("web.archive.org")} />
      </div>
    </div>
  );
}

/** The number of a section, on the screen only. */
const SectionNumber = ({ n }: { n: number }) => <span className="no-print">{n}. </span>;

/** `listed`: how many companies the report lists. */
type Known = { claims: Map<string, Claim>; counted: Map<string, Report["counted"][number]>; changes: Map<string, Change>; listed: number };

/** What a lesson or a role rests on: the claims (with their quotes) and the counted numbers. */
function Cites({ ids, known }: { ids: readonly string[]; known: Known }) {
  return (
    <ShortList items={ids} keyOf={(id) => id} className="mt-2 space-y-3" data-claim-list>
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
            {countedShown(number, known.listed)} <span className={badge}>{number.example ? REPORT_VIEW.picked : REPORT_VIEW.counted}</span>
          </p>
        ) : (
          <p className="text-muted">{REPORT_VIEW.unknownId(id)}</p>
        );
      }}
    </ShortList>
  );
}

/** What a reading is, under the heading of a part that has one, so that it is read before the first mark is met. It is drawn only while the part has a mark (globals.css; RR-53, walk entry 14). */
const ReadingHelp = () => <p className="reading-help no-print mt-2 text-sm text-muted">{REPORT_VIEW.readingHelp}</p>;

/** Under a section: when the report was made, and the section before and after. */
function Pager({ section, madeOn }: { section: SectionView; madeOn: string }) {
  const at = SECTION_VIEWS.indexOf(section);
  const to = [
    [SECTION_VIEWS[at - 1], PROOF_VIEW.previous],
    [SECTION_VIEWS[at + 1], PROOF_VIEW.next],
  ] as const;
  return (
    <div className="no-print mt-8">
      <p className="text-sm text-muted">{REPORT_VIEW.madeOn(dateInWords(madeOn))}</p>
      <div className="mt-4 flex flex-wrap justify-between gap-3">
        {to.map(([id, label]) =>
          id ? (
            <a key={label} href={viewHref(id)} className={`${quietButton} ${label === PROOF_VIEW.next ? "ml-auto" : ""}`}>
              {label}: {REPORT_VIEW.sections[id]}
            </a>
          ) : null,
        )}
      </div>
    </div>
  );
}

/** `startup`: what stands under the headline instead of the idea (a sample's title). `meta`: lines about this copy of the report, under it. `writing`: how battlecards are written for it (RR-39), at the top of that view. */
export function ReportView({ report, startup, meta, writing }: { report: Report; startup?: string; meta?: React.ReactNode; writing?: React.ReactNode }) {
  const claims = useMemo(() => new Map(report.claims.map((c) => [c.id, c])), [report]);
  // The lessons as they are shown (RR-75): those the evidence cannot carry stand with the dropped ones. What is saved and downloaded as a file stays whole.
  const checked = useMemo(() => checkedReport(report), [report]);
  const counted = useMemo(() => new Map(report.counted.map((n) => [n.id, n])), [report]);
  const changes = useMemo(() => new Map([...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)].map((c) => [c.id, c])), [report]);
  const unmatched = useMemo(() => new Map(unmatchedSums(report).map((s) => [s.name, s.sums])), [report]);
  const known: Known = { claims, counted, changes, listed: report.competitors.length };
  const proofs = useMemo(() => proofsOf(report), [report]);
  const hasChanges = changesOf(report).length > 0;
  const mapped = hasMap(report);
  const { view, claim: claimId, target } = placeOf(useAddress(), hasChanges, mapped);
  const open = claimId ? (proofs.get(claimId) ?? null) : null;

  // The brief and the battlecards link to a claim in the evidence. Each claim carries its name in the first place it stands, and only there, so that no name is on the page twice.
  const anchored = new Set<string>();
  const anchor = (id: string) => {
    if (anchored.has(id)) return undefined;
    anchored.add(id);
    return claimAnchor(id);
  };

  // ── What the address shows (RR-24) ──

  const article = useRef<HTMLElement>(null);
  /** The link that the proof was opened from, where the focus returns. */
  const opener = useRef<HTMLElement | null>(null);
  /** The claims of the list it was opened from, which Up and Down move along. */
  const [list, setList] = useState<string[]>([]);
  const wasOpen = useRef(false);
  const shownView = useRef<View | null>(null);
  /** What to go to once the view it is in is shown. */
  const wanted = useRef<string | null>(null);

  function follow(event: React.MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const from = (event.target as Element).closest("a[href]");
    const href = from?.getAttribute("href") ?? "";
    if (href.startsWith("#claim-")) {
      if (!proofs.has(href.slice("#claim-".length))) return;
      event.preventDefault();
      opener.current = from as HTMLElement;
      setList(claimsIn(from!.closest("[data-claim-list]")));
      const address = `${window.location.search}${href}`;
      // One step back closes the panel, however many claims were looked at in it.
      if (claimId) replaceAddress(address);
      else pushAddress(address, { rrProof: true });
      return;
    }
    if (!href.startsWith("?view=") && !(href.startsWith("#") && viewOfAnchor(href.slice(1)))) return;
    event.preventDefault();
    const { view: next, target: to } = placeOf(href, hasChanges, mapped);
    if (!to) return goToView(next);
    if (next === view) return showTarget(to);
    wanted.current = to;
    pushAddress(viewHref(next));
  }

  const closeProof = useCallback(() => {
    if (window.history.state?.rrProof) window.history.back();
    else replaceAddress(window.location.search);
  }, []);

  // The browser's own place on a page does not fit a page whose views change: each view starts at its top.
  useEffect(() => {
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = before;
    };
  }, []);

  // An address of the old long page goes to the view that holds its part, and is written as that view's address.
  useEffect(() => {
    if (!viewOfAnchor(window.location.hash.slice(1))) return;
    const to = target;
    replaceAddress(viewHref(view));
    if (to) requestAnimationFrame(() => showTarget(to));
  }, [view, target]);

  // While a proof is open, the lines that lead to it are marked, so that the eye finds its place in the report.
  useEffect(() => {
    if (!claimId) return;
    const lines = article.current!.querySelectorAll(`a[href="#claim-${CSS.escape(claimId)}"]`);
    lines.forEach((a) => a.setAttribute("data-proof-shown", ""));
    return () => lines.forEach((a) => a.removeAttribute("data-proof-shown"));
  }, [claimId, view]);

  // The proof closed: the focus returns to the claim, and the claim is in view.
  useEffect(() => {
    if (open) {
      if (!wasOpen.current) opener.current?.scrollIntoView({ block: "nearest" });
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      const back = opener.current;
      if (back?.isConnected && back.getClientRects().length > 0) {
        back.scrollIntoView({ block: "nearest" });
        back.focus({ preventScroll: true });
      }
    }
  }, [open]);

  // Another view: the page starts at its top, with the view's heading in focus. Not when the report is first shown.
  useEffect(() => {
    const before = shownView.current;
    shownView.current = view;
    if (before === null || before === view) return;
    article.current!.dataset.moved = "";
    const to = wanted.current;
    wanted.current = null;
    if (to) showTarget(to);
    else showTop();
  }, [view]);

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

  // The side menu says that every claim has a source while a report is shown.
  useReportInFrame();

  const day = report.createdAt.slice(0, 10);
  const name = `rival-radar-report-${day}`;
  /** On the screen one view is shown; on paper all of them (globals.css). */
  const pane = (shown: boolean, rest = "") => `view${shown ? "" : " view-off"} ${rest}`;
  const section = SECTION_VIEWS.find((v) => v === view) ?? null;
  // A proof opened from its address was opened from no list.
  const step = !claimId ? [] : list.includes(claimId) ? list : sectionListOf(report, claimId);
  const at = claimId ? step.indexOf(claimId) : -1;

  return (
    <article ref={article} aria-label="Report" data-report="" className="mt-4 print:mt-0" onClick={follow}>
      <style>{printPageCss(report.idea)}</style>
      {/* The brief's headline is the page's one h1; on the other views the name of what the report is about takes its place (RR-47: a page needs a level-one heading). */}
      {view === "brief" ? null : <h1 className="no-print mb-2 text-sm font-normal text-muted wrap-anywhere">{startup ?? report.idea}</h1>}
      {/* The one list of the report's parts (RR-33): the brief, the battlecards, the changes when there are some, then the eight sections. The side menu holds the pages of the app only. */}
      <ScrollingTabs label={REPORT_VIEW.contents} current={view}>
        <ol>
          <li>
            <a href={viewHref("brief")} aria-current={view === "brief" ? "page" : undefined}>
              {BRIEF_VIEW.brief}
            </a>
          </li>
          <li>
            <a href={viewHref("battlecards")} aria-current={view === "battlecards" ? "page" : undefined}>
              {BRIEF_VIEW.battlecards}
              <span className="count">{report.competitors.length}</span>
            </a>
          </li>
          {hasChanges ? (
            <li>
              <a href={viewHref("changes")} aria-current={view === "changes" ? "page" : undefined}>
                {ANSWER_VIEW.changes}
              </a>
            </li>
          ) : null}
          {mapped ? (
            <li>
              <a href={viewHref("map")} aria-current={view === "map" ? "page" : undefined}>
                {MAP_VIEW.title}
              </a>
            </li>
          ) : null}
          {SECTION_VIEWS.map((id, i) => (
            <li key={id} className={i === 0 ? "tab-sections" : undefined}>
              <a href={viewHref(id)} aria-current={view === id ? "page" : undefined}>
                {i + 1}. {REPORT_VIEW.sections[id]}
              </a>
            </li>
          ))}
        </ol>
      </ScrollingTabs>
      {/* On a phone most of the twelve names are out of sight in that line, so the same list opens downwards too (RR-71). */}
      <details className="no-print all-parts">
        <summary>{ANSWER_VIEW.allParts}</summary>
        <ul>
          {(["brief", "battlecards", ...(hasChanges ? (["changes"] as const) : []), ...(mapped ? (["map"] as const) : []), ...SECTION_VIEWS] as const).map((id) => (
            <li key={id}>
              <a href={viewHref(id)}>
                {id === "brief" ? BRIEF_VIEW.brief : id === "battlecards" ? BRIEF_VIEW.battlecards : id === "changes" ? ANSWER_VIEW.changes : id === "map" ? MAP_VIEW.title : REPORT_VIEW.sections[id]}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <Answer report={report} view={view} startup={startup} meta={meta} />

      {/* A re-check (RR-20) stands under the top of the report on the screen. On paper it follows the battlecards, so that the print still starts with the brief. */}
      {report.recheck ? (
        <div className={pane(view === "brief", "report-body no-print")}>
          <RecheckResults recheck={report.recheck} anchor="recheck" />
        </div>
      ) : null}

      <div className="report-body">
        <div className={pane(view === "brief")} data-claim-list>
          <Brief report={report} />
        </div>
        {/* The downloads follow the cards: what the report found comes before what to do with the file (RR-73). */}
        <div className={pane(view === "brief")}>
          <div className={`no-print ${card} mt-6`}>
            <h2 className="section-name font-semibold">{REPORT_VIEW.exportTitle}</h2>
            <p className="mt-1 text-sm text-muted">{REPORT_VIEW.exportHelp}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" className={quietButton} data-qa-skip="a download of a file" onClick={() => download(`${name}.json`, exportReportJson(report, new Date()), "application/json")}>
                {REPORT_VIEW.downloadJson}
              </button>
              <button type="button" className={quietButton} data-qa-skip="a download of a file" onClick={() => download(`${name}.md`, reportToMarkdown(report), "text/markdown")}>
                {REPORT_VIEW.downloadMarkdown}
              </button>
            </div>
          </div>
        </div>
        {/* What speaks for and against the idea (RR-81). On the screen only: the printed report keeps the pages it had. */}
        <div className={pane(view === "before", "no-print")} data-claim-list>
          <Before report={report} />
        </div>
        <div className={pane(view === "battlecards")} data-claim-list>
          {writing}
          <Battlecards report={report} />
          {/* The battlecards in one table stand with the battlecards (RR-71): the first view already has the field at a glance. On paper the cards and the brief's table say it. */}
          <div className="no-print">
            <Summary report={report} />
          </div>
          <Playcards report={report} />
        </div>
        {/* The market map (RR-41) is a picture of claims that the brief and the evidence already print, so it is on the screen only. */}
        {mapped ? (
          <div className={pane(view === "map", "no-print")}>
            <MarketMap report={report} />
          </div>
        ) : null}
        {report.recheck ? (
          <div className="hidden print:block">
            <RecheckResults recheck={report.recheck} />
          </div>
        ) : null}

        {/* Everything from here on is the appendix of the print: it starts a new page, and flows with a footer on each (src/lib/brief/print.ts). */}
        <div className="evidence">
          <div className="hidden print:block">
            <h2 className="section-name text-2xl font-semibold">{BRIEF_VIEW.evidence}</h2>
            <p className="mt-2 text-sm text-muted">{REPORT_VIEW.madeOn(dateInWords(report.createdAt))}</p>
            <p className="mt-1 text-sm text-muted">{REPORT_VIEW.readingHelp}</p>
          </div>

          {/* 1. Market */}
          <section id="section-market" aria-labelledby="h-market" data-claim-list className={pane(view === "market", "mt-6")}>
            <h2 id="h-market" className="text-xl font-semibold">
              <SectionNumber n={1} />
              {REPORT_VIEW.sections.market}
            </h2>
            <ReadingHelp />
            <h3 className="mt-4 font-medium">{REPORT_VIEW.playersTitle}</h3>
            <p className="mt-1 text-sm text-muted">{REPORT_VIEW.playersIntro}</p>
            <p className="mt-1 text-sm text-muted">{REPORT_VIEW.roleWords}</p>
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
            {report.market.summary.length > 0 ? <p className="mt-1 text-sm text-muted">{REPORT_VIEW.summaryByAi}</p> : null}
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
          <section id="section-positioning" aria-labelledby="h-positioning" data-claim-list className={pane(view === "positioning", "mt-6 print:mt-10")}>
            <h2 id="h-positioning" className="text-xl font-semibold">
              <SectionNumber n={2} />
              {REPORT_VIEW.sections.positioning}
            </h2>
            <ReadingHelp />
            <ul className="mt-4 space-y-4">
              {report.positioning.map((row) => (
                <li key={row.competitor} className={card}>
                  <h3 className="font-medium">{row.competitor}</h3>
                  {/* A competitor with nothing is one line, not three headings that each say it (RR-53, as the pricing ladder in RR-51). */}
                  {!row.audience && !row.promise && row.changes.length === 0 ? (
                    <p className="mt-3 text-sm">{REPORT_VIEW.nothingPositioned}</p>
                  ) : (
                    <>
                      <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.audience}</h4>
                      <div className="mt-1">{row.audience ? <ClaimLine claim={row.audience} anchor={anchor(row.audience.id)} /> : <p className="text-sm">{REPORT_VIEW.notFound}</p>}</div>
                      <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.promise}</h4>
                      <div className="mt-1">{row.promise ? <ClaimLine claim={row.promise} anchor={anchor(row.promise.id)} /> : <p className="text-sm">{REPORT_VIEW.notFound}</p>}</div>
                      <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.changesTitle}</h4>
                      {row.changes.length === 0 ? (
                        <p className="mt-1 text-sm">{hasEarlierCopy(report, row.competitor) ? REPORT_VIEW.noChanges : REPORT_VIEW.noEarlierCopy}</p>
                      ) : (
                        <ul className="mt-2 space-y-3">
                          {row.changes.map((c) => (
                            <li key={c.id} className="wrap-anywhere">
                              <ChangeLine change={c} anchor={anchor(c.id)} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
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
          <section id="section-pricing" aria-labelledby="h-pricing" data-claim-list className={pane(view === "pricing", "mt-6 print:mt-10")}>
            <h2 id="h-pricing" className="text-xl font-semibold">
              <SectionNumber n={3} />
              {REPORT_VIEW.sections.pricing}
            </h2>
            <ReadingHelp />
            <p className="mt-2 text-sm text-muted">{REPORT_VIEW.ownCurrency}</p>
            <ul className="mt-4 space-y-4">
              {report.pricing.map((row) => {
                const shown = (id: string | null) => (id ? claims.get(id) : undefined);
                // A competitor with nothing at all is one line and the pages that were looked at, not four headings that each say it (RR-51).
                if (row.plans.length === 0 && row.freeTier !== "yes" && row.trial !== "yes" && row.priceMoves.length === 0 && !row.olderFreeTier && !row.olderTrial) {
                  // Where the page prints a price that names no plan, neither sentence of nothing found is true: the price stands alone (RR-84).
                  const thin = thinSentence(report, row.competitor);
                  return (
                    <li key={row.competitor} className={card}>
                      <h3 className="font-medium">{row.competitor}</h3>
                      {thin ? <p className="mt-2 text-sm">{REPORT_VIEW.nothingPriced}</p> : null}
                      {thin ? <p className="mt-1 text-sm">{thin}</p> : null}
                      <Sums list={unmatched.get(row.competitor)} />
                      {row.notFound.filter((text) => !unmatched.has(row.competitor) || !PLAN_PRICES.test(text)).map((text) => (
                        <p key={text} className="mt-1 text-sm text-muted">
                          {text}
                        </p>
                      ))}
                    </li>
                  );
                }
                return (
                  <li key={row.competitor} className={card}>
                    <h3 className="font-medium">{row.competitor}</h3>
                    <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.plansTitle}</h4>
                    {row.severalProducts ? <p className="mt-1 text-sm font-medium" data-several-products>{REPORT_VIEW.severalProducts}</p> : null}
                    <Sums list={unmatched.get(row.competitor)} />
                    {priceConflicts(report)
                      .filter((conflict) => conflict.competitor === row.competitor)
                      .map((conflict) => (
                        <p key={conflict.plan} className="mt-1 text-sm font-medium" data-price-conflict>
                          {BRIEF_VIEW.priceConflict(conflict.competitor, conflict.plan, conflict.prices.join(BRIEF_VIEW.and))}
                        </p>
                      ))}
                    {row.plans.length === 0 ? (
                      <p className="mt-1 text-sm">{REPORT_VIEW.noPlans}</p>
                    ) : (
                      <ul className="mt-2 space-y-3">
                        {row.plans.flatMap((plan) => claims.get(plan.claimId) ?? []).map((claim) => (
                          <li key={claim.id} className="wrap-anywhere">
                            <ClaimLine claim={claim} anchor={anchor(claim.id)} />
                          </li>
                        ))}
                      </ul>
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
                      <p className="mt-1 text-sm">{hasEarlierCopy(report, row.competitor) ? REPORT_VIEW.noChanges : REPORT_VIEW.noEarlierCopy}</p>
                    ) : (
                      <ul className="mt-2 space-y-3">
                        {row.priceMoves.map((c) => (
                          <li key={c.id} className="wrap-anywhere">
                            <ChangeLine change={c} anchor={anchor(c.id)} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 4. Offer (RR-06, part C1) */}
          <section id="section-offer" aria-labelledby="h-offer" data-claim-list className={pane(view === "offer", "mt-6 print:mt-10")}>
            <h2 id="h-offer" className="text-xl font-semibold">
              <SectionNumber n={4} />
              {REPORT_VIEW.sections.offer}
            </h2>
            <ReadingHelp />
            {report.offer.length === 0 ? (
              <p className="mt-2 text-sm">{report.mode === "brief" ? REPORT_VIEW.briefOnly : report.offerRead ? REPORT_VIEW.offerNone : REPORT_VIEW.notYet}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted">{REPORT_VIEW.offerNote}</p>
                {/* `relative` keeps the screen-reader-only words of an empty cell inside the box that scrolls, so that they cannot widen the page. */}
                <div role="region" aria-label={REPORT_VIEW.offerGridLabel} tabIndex={0} className={`offer-grid ${card} relative mt-4 overflow-x-auto !p-2`}>
                  <table className="ui-table stacks">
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
                            {featureLabel(feature.name)}
                            {feature.onlyOne ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.offerOnlyOne(feature.onlyOne)}</span> : null}
                          </th>
                          {report.competitors.map((c) => {
                            const claim = claims.get(feature.claimIdByCompetitor[c.name] ?? "");
                            // No list entry, yet one of its own lines names the thing: say so, and open that line, rather than a bare dash (RR-75).
                            const near = claim ? null : nearEntry(report.offer, c.name, feature);
                            const named = claim || near ? undefined : report.claims.find((own) => own.competitor === c.name && namesIt(own.quote, feature.name));
                            return (
                              <td key={c.domain} id={claim ? anchor(claim.id) : undefined} className="max-w-xs" data-label={c.name}>
                                {claim ? (
                                  <a href={`#${claimAnchor(claim.id)}`} className="claim-cell" aria-label={`${REPORT_VIEW.offerListed}${claim.kind === "reading" ? ` ${REPORT_VIEW.reading}` : ""}: ${c.name}, ${featureLabel(feature.name)}`}>
                                    <span className="underline decoration-dotted underline-offset-2">{REPORT_VIEW.offerListed}</span>
                                    {claim.kind === "reading" ? " " : null}
                                    {claim.kind === "reading" ? (
                                      <span className={`ml-2 ${badge}`} data-reading="">
                                        {REPORT_VIEW.reading}
                                      </span>
                                    ) : null}
                                  </a>
                                ) : near ? (
                                  <a href={`#${claimAnchor(near.claimId)}`} className="claim-cell" aria-label={`${CARE_VIEW.see(featureLabel(near.name))}: ${c.name}, ${featureLabel(feature.name)}`}>
                                    <span className="underline decoration-dotted underline-offset-2">{CARE_VIEW.see(featureLabel(near.name))}</span>
                                  </a>
                                ) : named ? (
                                  <a href={`#${claimAnchor(named.id)}`} className="claim-cell" aria-label={`${NEXT_VIEW.named}: ${c.name}, ${featureLabel(feature.name)}`}>
                                    <span className="underline decoration-dotted underline-offset-2">{NEXT_VIEW.named}</span>
                                  </a>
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
                          <ul className="mt-2 space-y-2 text-sm">
                            {listed.map((claim, i) => (
                              <li key={`${claim.id}-${i}`} className="wrap-anywhere" data-proof={claim.id}>
                                <p className="wrap-anywhere">
                                  {claim.text}
                                  {claim.kind === "reading" ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.reading}</span> : null}
                                </p>
                                <Quote text={claim.quote} className="mt-1 border-l-2 border-edge pl-3 text-muted wrap-anywhere" />
                                <Source url={claim.sourceUrl} capturedAt={claim.capturedAt} fromArchive={claim.sourceUrl.includes("web.archive.org")} />
                              </li>
                            ))}
                          </ul>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </div>
              </>
            )}
          </section>

          {/* 5. How they sell (RR-06, part C2) */}
          <section id="section-selling" aria-labelledby="h-selling" data-claim-list className={pane(view === "selling", "mt-6 print:mt-10")}>
            <h2 id="h-selling" className="text-xl font-semibold">
              <SectionNumber n={5} />
              {REPORT_VIEW.sections.selling}
            </h2>
            <ReadingHelp />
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
                        {/* Nothing found about how it sells is one line, not three headings that each say it (RR-53). */}
                        {motionShown(row, claims) === "unknown" && row.freeTrial !== "yes" && row.demoCall !== "yes" ? (
                          <p className="mt-3 text-sm font-semibold">{REPORT_VIEW.nothingSold}</p>
                        ) : (
                          <>
                            <h4 className="mt-3 text-sm font-semibold">
                              {REPORT_VIEW.motionTitle}: {REPORT_VIEW.motion[motionShown(row, claims)]}
                            </h4>
                            {shown(row.motionClaimId) ? <div className="mt-1"><ClaimLine claim={shown(row.motionClaimId)!} anchor={anchor(row.motionClaimId!)} /></div> : null}
                            {([["trial", REPORT_VIEW.trial, row.freeTrial, shown(row.trialClaimId)], ["demo", REPORT_VIEW.demoCall, row.demoCall, shown(row.demoClaimId)]] as const).map(([key, label, value, claim]) => (
                              // "Demo: not found" beside words that offer a demo reads as a contradiction, so that line is left to them (RR-73).
                              key === "demo" && value !== "yes" && /\bdemo\b/i.test(shown(row.motionClaimId)?.text ?? "") ? null : <div key={key} className="mt-3">
                                <h4 className="text-sm font-semibold">
                                  {label}: {value === "yes" ? REPORT_VIEW.shown : REPORT_VIEW.notFound}
                                </h4>
                                {value === "yes" && claim ? <div className="mt-1"><ClaimLine claim={claim} anchor={anchor(claim.id)} /></div> : null}
                              </div>
                            ))}
                          </>
                        )}
                        <h4 className="mt-3 text-sm font-semibold">{REPORT_VIEW.rolesTitle}</h4>
                        {count ? (
                          <>
                            <p className="mt-1 wrap-anywhere">
                              {count.text} <span className={badge}>{REPORT_VIEW.counted}</span>
                            </p>
                            {row.roles && row.roles.length > 0 ? (
                              <details className="mt-1 text-sm">
                                <summary className="no-print min-h-6 cursor-pointer text-muted">{REPORT_VIEW.showRoles}</summary>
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
          <section id="section-voice" aria-labelledby="h-voice" data-claim-list className={pane(view === "voice", "mt-6 print:mt-10")}>
            <h2 id="h-voice" className="text-xl font-semibold">
              <SectionNumber n={6} />
              {REPORT_VIEW.sections.voice}
            </h2>
            <p className="mt-2 text-sm text-muted">{VOICE_VIEW.intro}</p>
            {report.mode === "brief" ? null : <p className="mt-1 text-sm text-muted">{VOICE_VIEW.howToRead}</p>}
            {report.mode === "brief" ? null : <p className="mt-1 text-sm text-muted">{countNote(report)}</p>}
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
          <section id="section-lessons" aria-labelledby="h-lessons" data-claim-list className={pane(view === "lessons", "mt-6 print:mt-10")}>
            <h2 id="h-lessons" className="text-xl font-semibold">
              <SectionNumber n={7} />
              {REPORT_VIEW.sections.lessons}
            </h2>
            <p className="mt-2 text-sm text-muted">{REPORT_VIEW.lessonsIntro}</p>
            {checked.lessons.length === 0 ? (
              <p className="mt-3 font-medium">{REPORT_VIEW.noLessons}</p>
            ) : (
              <>
                {checked.lessons.length < 5 ? <p className="mt-3 font-medium">{REPORT_VIEW.fewLessons(checked.lessons.length)}</p> : null}
                <ol className="mt-4 space-y-4">
                  {checked.lessons.map((lesson) => {
                    const reading = lesson.claimIds.some((id) => claims.get(id)?.kind === "reading");
                    const unproven = lessonDoubt(profilesOf(report), lesson.text, reviewedBy(report, lesson.claimIds), printedNames(report));
                    return (
                      <li key={lesson.id} id={lessonAnchor(lesson.id)} className={card}>
                        <p className="text-sm font-medium text-muted">
                          {lessonLabel(lesson.kind, lesson.text)}
                          {reading || lesson.reading ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.lessonReading}</span> : null}
                          {lesson.ourSuggestion ? <span className={`ml-2 ${badge}`}>{REPORT_VIEW.ourSuggestion}</span> : null}
                        </p>
                        <p className="mt-1">{lesson.text}</p>
                        {reading || lesson.reading ? <p className="mt-1 text-sm text-muted">{REPORT_VIEW.lessonReadingHelp}</p> : null}
                        {unproven ? <p className="mt-1 text-sm text-muted" data-unproven="">{unproven}</p> : null}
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
          <section id="section-sources" aria-labelledby="h-sources" data-claim-list className={pane(view === "sources", "mt-6 print:mt-10")}>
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
            {report.sources.couldNotRead.some((miss) => /robots\.txt|\b403\b/.test(reasonAfter(miss))) ? <p className="mt-1 text-sm text-muted">{CARE_VIEW.readingRefused}</p> : null}
            {report.sources.couldNotRead.length === 0 ? (
              <p className="mt-2 text-sm">{REPORT_VIEW.nothingMissed}</p>
            ) : (
              // Printed whole, unlike the other long lists of the appendix: what is missing from a report is not to be counted away (RR-15, part F).
              <ul className="mt-2 space-y-1 text-sm" data-list="could-not-read">
                {report.sources.couldNotRead.map((miss, i) => (
                  <li key={i} className="wrap-anywhere">
                    {miss.what}: {reasonAfter(miss)}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-6 font-medium">{REPORT_VIEW.droppedTitle}</h3>
            <p className="mt-2 text-sm">{REPORT_VIEW.claimsDropped(report.sources.claimsDropped)}</p>
            <p className="mt-1 text-sm">{REPORT_VIEW.lessonsDropped(checked.sources.lessonsDropped.length)}</p>
            {checked.sources.lessonsDropped.length > 0 ? (
              <details className="mt-1 text-sm">
                <summary className="min-h-6 cursor-pointer text-muted">{REPORT_VIEW.lessonsDroppedWhy}</summary>
                <ShortList items={checked.sources.lessonsDropped} keyOf={(_, i) => i} className="mt-2 space-y-2">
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
          {section ? <Pager section={section} madeOn={report.createdAt} /> : null}
        </div>
      </div>
      {open && claimId ? (
        <EvidencePanel proof={open} previous={at > 0 ? step[at - 1] : null} next={at >= 0 ? (step[at + 1] ?? null) : null} onStep={(id) => replaceAddress(`${window.location.search}#${claimAnchor(id)}`)} onClose={closeProof} />
      ) : null}
    </article>
  );
}
