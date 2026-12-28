import { buildBrief } from "@/lib/brief/brief";
import { changeRank, changeSentence } from "@/lib/brief/profile";
import { copiesSpan } from "@/lib/brief/unknowns";
import { beforeAfter, changesOf, priceChangesOf, statsOf, type Shown, type Stat, type StatId } from "@/lib/brief/screen";
import { countsAgainst, shownVerdict } from "@/lib/brief/verdict";
import { dateInWords } from "@/lib/facts/words";
import { COUNTRY_NAMES } from "@/lib/intake/types";
import type { Report } from "@/lib/report/types";
import { viewHref, type View } from "@/lib/report/views";
import { FileIcon, MovedIcon, PrintIcon, RadarIcon, SpeechIcon } from "../../icons";
import { button, card, link, title } from "../../styles";
import { ANSWER_VIEW as WORDS, BRIEF_VIEW, CARE_VIEW, HISTORY_VIEW, REPORT_VIEW, RUN } from "../../wording";
import { claimAnchor } from "./Brief";
import { Matters } from "./Matters";

// The top of a report on the screen (RR-16, part B.3; RR-18, part C; its views, RR-24): the answer first, as the page's headline, then the numbers, the prices that moved, what changed and the battlecards
// in one table. None of it is printed: the brief and the evidence below say all of it on paper. The mockup's price line is not drawn: no report holds a price at three dates.

/** The headline: the one-line verdict when the report has one that passes its check, else the brief's own first line, which code wrote. Beside it, the one thing to do with it. */
function Head({ report, startup, meta }: { report: Report; startup?: string; meta?: React.ReactNode }) {
  const brief = buildBrief(report);
  const verdict = shownVerdict(report, brief);
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-1 basis-96">
        <h1 className={title}>{verdict ?? brief.headline}</h1>
        {(verdict ? countsAgainst(verdict, brief.tally) : []).map((words) => (
          <p key={words} className="mt-1 text-sm font-medium" data-against="">
            {words}
          </p>
        ))}
        {verdict ? <p className="meta mt-1 text-sm text-muted">{BRIEF_VIEW.verdictNote} {CARE_VIEW.lineLimit}</p> : null}
        <p className="mt-1 text-sm text-muted wrap-anywhere">{startup ?? report.idea}</p>
        {startup ? null : (
          <p className="meta text-sm text-muted">
            {report.mode === "brief" ? RUN.brief : RUN.full} · {report.countries.map((code) => COUNTRY_NAMES[code]).join(", ")}
          </p>
        )}
        {brief.second ? <p className="mt-1 text-sm">{brief.second}</p> : null}
        {meta}
        {/* On a phone the price is several screens down: one press from the top (RR-78). */}
        <p className="text-sm lg:hidden">
          <a href={viewHref("pricing")} className={`${link} inline-flex min-h-10 items-center`}>
            {CARE_VIEW.seePrices}
          </a>
        </p>
      </div>
      <button type="button" className={button} data-qa-skip="opens the browser's own print dialog" onClick={() => window.print()}>
        <PrintIcon />
        {REPORT_VIEW.print}
      </button>
    </header>
  );
}

const ICONS: Record<StatId, () => React.ReactNode> = { price_changes: MovedIcon, competitors: RadarIcon, sources: FileIcon, reviews: SpeechIcon };
const TARGETS: Record<StatId, View> = { price_changes: "changes", competitors: "battlecards", sources: "sources", reviews: "voice" };

function Numbers({ report }: { report: Report }) {
  /** The line under a figure: what it counts. */
  const under: Record<StatId, (stat: Stat) => string> = {
    price_changes: (stat) => (stat.names ?? []).join(", "),
    competitors: () => report.competitors.map((c) => c.name).join(", "),
    sources: (stat) => (stat.made ? WORDS.madeOf(stat.made.pages, stat.made.lists, stat.made.other) : REPORT_VIEW.usedTitle),
    reviews: (stat) => {
      const counted = report.voice.flatMap((row) => row.counts).reduce((sum, c) => sum + (c.source === "appstore" ? c.tagged : 0), 0);
      return counted > 0 && counted < stat.figure ? `${WORDS.reviewsRead}${WORDS.reviewsCounted(counted)}` : WORDS.reviewsRead;
    },
  };
  return (
    <ul className="stats" aria-label={WORDS.numbers}>
      {statsOf(report).map((stat) => {
        const Icon = ICONS[stat.id];
        return (
          <li key={stat.id} className={`${card} stat`} data-stat={stat.id}>
            <div className="stat-top">
              <span className="tile">
                <Icon />
              </span>
              {stat.notRead ? <span className="stat-pill">{WORDS.notRead(stat.notRead.toLocaleString("en-US"))}</span> : null}
            </div>
            <p className="stat-number">
              <a href={viewHref(TARGETS[stat.id])}>
                {stat.figure.toLocaleString("en-US")} {WORDS.unit[stat.id](stat.figure)}
              </a>
            </p>
            <p className="stat-label">{under[stat.id](stat)}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** The page a change was read on, as a link, and the day it was read. */
function Where({ shown }: { shown: Shown }) {
  const { change, page } = shown;
  return (
    <p className="meta mt-1 text-sm text-muted wrap-anywhere">
      <a href={change.sourceUrl} target="_blank" rel="noopener noreferrer" className={page ? link : `${link} as-written`}>
        {page ?? change.sourceUrl}
      </a>
      . {(change.sourceUrl.includes("web.archive.org") ? REPORT_VIEW.copyOf : REPORT_VIEW.readOn)(dateInWords(change.capturedAt))}
    </p>
  );
}

function Prices({ report }: { report: Report }) {
  const moves = priceChangesOf(report);
  if (moves.length === 0) return null;
  return (
    <section id="prices" aria-labelledby="h-prices" data-claim-list className="mt-6">
      <h2 id="h-prices" className="font-semibold">
        {WORDS.pricesTitle}
      </h2>
      <ul className="moves mt-3">
        {moves.map((shown) => {
          const { change } = shown;
          const prices = beforeAfter(change);
          return (
            <li key={change.id} className={card} data-move={change.id}>
              <p className="text-sm font-medium">{change.competitor}</p>
              {prices ? (
                <p className="move-figure">
                  {prices.from} <span aria-hidden="true">→</span>
                  <span className="sr-only">{WORDS.to}</span> {prices.to}
                </p>
              ) : null}
              <p className="mt-1 text-sm">
                <a href={`#${claimAnchor(change.id)}`} className="underline decoration-dotted underline-offset-2">
                  {changeSentence(change)}
                </a>
              </p>
              <Where shown={shown} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A change of the headline, or the same words in another order, says least about what a founder faces: these are folded away at the end (RR-71). Code decides by the kind. */
const WORDING_RANK = 4;

function ChangeRow({ shown }: { shown: Shown }) {
  return (
    <li className="change-row">
      <span className="change-dot" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-medium wrap-anywhere">
          <a href={`#${claimAnchor(shown.change.id)}`} className="hover:underline">
            {shown.change.competitor}: {changeSentence(shown.change)}
          </a>
        </p>
        <Where shown={shown} />
        <details className="text-sm">
          <summary className="min-h-6 cursor-pointer text-muted">{CARE_VIEW.words}</summary>
          {([[HISTORY_VIEW.before, shown.change.before], [HISTORY_VIEW.after, shown.change]] as const).map(([say, side]) => (
            <p key={side.capturedAt} className="mt-1 wrap-anywhere">
              <span className="text-muted">{say(dateInWords(side.capturedAt))}</span> “{side.quote}”
            </p>
          ))}
        </details>
      </div>
    </li>
  );
}

function Changes({ report }: { report: Report }) {
  const changes = changesOf(report);
  if (changes.length === 0) return null;
  const main = changes.filter((shown) => changeRank(shown.change) < WORDING_RANK);
  const wording = changes.filter((shown) => changeRank(shown.change) >= WORDING_RANK);
  const copies = copiesSpan(report);
  return (
    <section id="changes" aria-labelledby="h-changes" data-claim-list className={`${card} mt-4`}>
      <h2 id="h-changes" className="mb-1.5 font-semibold">
        {BRIEF_VIEW.changeTitle}
      </h2>
      {copies ? <p className="meta mb-2 text-sm text-muted">{WORDS.changesReach(dateInWords(copies.from), dateInWords(copies.to))}</p> : null}
      {main.length > 0 ? (
        <ul>
          {main.map((shown) => (
            <ChangeRow key={shown.change.id} shown={shown} />
          ))}
        </ul>
      ) : (
        <p className="text-sm">{WORDS.onlyWording}</p>
      )}
      {wording.length > 0 ? (
        <details className="mt-2" open={main.length === 0}>
          <summary className="min-h-6 cursor-pointer text-sm text-muted">{WORDS.wordingOnly(wording.length)}</summary>
          <ul className="mt-2">
            {wording.map((shown) => (
              <ChangeRow key={shown.change.id} shown={shown} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

/** The prices that moved and what changed are also a view of their own (RR-24, part B1). */
export function Answer({ report, view, startup, meta }: { report: Report; view: View; startup?: string; meta?: React.ReactNode }) {
  const pane = (shown: boolean) => (shown ? "view" : "view view-off");
  return (
    <div className="no-print">
      <div className={pane(view === "brief")}>
        <Head report={report} startup={startup} meta={meta} />
        <div className={`b-matters ${card} mt-5`} data-claim-list>
          <Matters report={report} brief={buildBrief(report)} id="screen" />
        </div>
        <div className="mt-5">
          <Numbers report={report} />
        </div>
      </div>
      <div className={pane(view === "brief" || view === "changes")}>
        <Prices report={report} />
        <Changes report={report} />
      </div>
    </div>
  );
}
