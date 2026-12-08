import { buildBrief } from "@/lib/brief/brief";
import { changeSentence } from "@/lib/brief/profile";
import { beforeAfter, changesOf, priceChangesOf, statsOf, type Shown, type StatId } from "@/lib/brief/screen";
import { shownVerdict } from "@/lib/brief/verdict";
import { dateInWords } from "@/lib/facts/words";
import { COUNTRY_NAMES } from "@/lib/intake/types";
import type { Report } from "@/lib/report/types";
import { FileIcon, MovedIcon, PrintIcon, RadarIcon, SpeechIcon, WarningIcon } from "../../icons";
import { button, card, link, quietButton, title } from "../../styles";
import { ANSWER_VIEW as WORDS, BRIEF_VIEW, REPORT_VIEW, RUN } from "../../wording";
import { claimAnchor } from "./Brief";

// The top of a report on the screen (RR-16, part B.3): the answer first, as the page's headline, then the numbers, the prices that moved and what changed. None of it is printed:
// the brief and the evidence below say all of it on paper.

/** The headline: the one-line verdict when the report has one that passes its check, else the brief's own first line, which code wrote. */
function Head({ report, startup, children }: { report: Report; startup?: string; children?: React.ReactNode }) {
  const brief = buildBrief(report);
  const verdict = shownVerdict(report, brief);
  return (
    <header>
      <h1 className={title}>{verdict ?? brief.headline}</h1>
      {verdict ? <p className="mt-1 text-sm text-muted">{BRIEF_VIEW.verdictNote}</p> : null}
      <p className="mt-2 text-sm text-muted wrap-anywhere">{startup ?? report.idea}</p>
      {startup ? null : (
        <p className="text-sm text-muted">
          {report.mode === "brief" ? RUN.brief : RUN.full} · {report.countries.map((code) => COUNTRY_NAMES[code]).join(", ")}
        </p>
      )}
      {children}
    </header>
  );
}

const ICONS: Record<StatId, () => React.ReactNode> = { price_changes: MovedIcon, competitors: RadarIcon, sources: FileIcon, reviews: SpeechIcon, not_read: WarningIcon };
const TARGETS: Record<StatId, string> = { price_changes: "#prices", competitors: "#battlecards", sources: "#section-sources", reviews: "#section-voice", not_read: "#section-sources" };

function Numbers({ report }: { report: Report }) {
  const stats = statsOf(report);
  return (
    <ul className="stats" aria-label={WORDS.numbers}>
      {stats.map((stat, i) => {
        const Icon = ICONS[stat.id];
        return (
          <li key={stat.id} className={`${card} stat${i === 0 ? " stat-hero" : ""}`} data-stat={stat.id}>
            <span className={stat.id === "not_read" ? "tile tile-warning" : "tile"}>
              <Icon />
            </span>
            <p>
              <span className="stat-number block">{stat.figure.toLocaleString("en-US")}</span>
              <a href={TARGETS[stat.id]} className="stat-label underline underline-offset-2">
                {WORDS.stat[stat.id](stat.figure)}
              </a>
            </p>
            {stat.names ? <p className="stat-label">{stat.names.join(", ")}</p> : null}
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
    <p className="mt-1 text-sm text-muted wrap-anywhere">
      <a href={change.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
        {page ?? change.sourceUrl}
      </a>
      . {REPORT_VIEW.readOn(dateInWords(change.capturedAt))}
    </p>
  );
}

function Prices({ report }: { report: Report }) {
  const moves = priceChangesOf(report);
  if (moves.length === 0) return null;
  return (
    <section id="prices" aria-labelledby="h-prices" className="mt-8">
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
                <a href={`#${claimAnchor(change.id)}`} className="underline decoration-accent underline-offset-2">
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

function Changes({ report }: { report: Report }) {
  const changes = changesOf(report);
  if (changes.length === 0) return null;
  return (
    <section id="changes" aria-labelledby="h-changes" className={`${card} mt-4`}>
      <h2 id="h-changes" className="mb-2 font-semibold">
        {BRIEF_VIEW.changeTitle}
      </h2>
      <ul>
        {changes.map((shown) => (
          <li key={shown.change.id} className="change-row">
            <span className={`change-dot change-dot-${shown.place % 3}`} aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-medium wrap-anywhere">
                <a href={`#${claimAnchor(shown.change.id)}`} className="hover:underline">
                  {shown.change.competitor}: {changeSentence(shown.change)}
                </a>
              </p>
              <Where shown={shown} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Answer({ report, startup, meta }: { report: Report; startup?: string; meta?: React.ReactNode }) {
  return (
    <div className="no-print">
      <Head report={report} startup={startup}>
        {meta}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" className={button} onClick={() => window.print()}>
            <PrintIcon />
            {REPORT_VIEW.print}
          </button>
          <a href="#battlecards" className={quietButton}>
            {BRIEF_VIEW.battlecards}
          </a>
          <nav aria-label={WORDS.jump} className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            <a href="#brief" className={link}>
              {BRIEF_VIEW.brief}
            </a>
            {changesOf(report).length > 0 ? (
              <a href="#changes" className={link}>
                {WORDS.changes}
              </a>
            ) : null}
            <a href="#section-sources" className={link}>
              {WORDS.sources}
            </a>
          </nav>
        </div>
      </Head>
      <div className="mt-6">
        <Numbers report={report} />
      </div>
      <Prices report={report} />
      <Changes report={report} />
    </div>
  );
}
