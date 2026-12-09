import { money } from "@/lib/brief/money";
import { summaryOf, type SummaryRow } from "@/lib/brief/screen";
import type { Report, Topic } from "@/lib/report/types";
import { card, link, pill } from "../../styles";
import { ANSWER_VIEW as WORDS, BRIEF_VIEW, REPORT_VIEW, VOICE_VIEW } from "../../wording";
import { claimAnchor } from "./Brief";

// The battlecards in one table (RR-18, part C3), on the screen only: the battlecards themselves are further down, and on paper. What each cell says is worked out in
// src/lib/brief/screen.ts; this file only draws it. On a phone each row stands as a block (globals.css, "stacks").

// A claim's link is underlined as the brief's are: a phone has no pointer to hover with, so nothing else would say it opens.
const claimLink = "underline decoration-dotted decoration-1 underline-offset-2";

const Reading = ({ show }: { show: boolean }) => (show ? <span className={`ml-2 ${pill}`}>{REPORT_VIEW.reading}</span> : null);

const Dash = ({ says }: { says: string }) => (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">{says}</span>
  </>
);

/** "Support and missing features: 6 each". */
const lowStarWords = ({ topics, count }: NonNullable<SummaryRow["lowStar"]>) => {
  const names = topics.join(" and ") as Topic;
  return WORDS.lowStarCell(`${names[0].toUpperCase()}${names.slice(1)}`, count, topics.length > 1);
};

function Row({ row, reviews }: { row: SummaryRow; reviews: boolean }) {
  const { entry, promise, tone, lowStar } = row;
  return (
    <tr>
      <th scope="row" className="summary-name">
        <span className="block font-medium">{row.name}</span>
        {entry ? (
          <span className="meta block text-sm text-faint">
            <a href={`#${claimAnchor(entry.claimId)}`} className={claimLink}>
              {BRIEF_VIEW.columns.entry}: {entry.perYear === null ? BRIEF_VIEW.noPeriod(money(entry.currency, entry.value)) : BRIEF_VIEW.aYear(money(entry.currency, entry.perYear), entry.perSeat)}
            </a>
            <Reading show={entry.reading} />
          </span>
        ) : null}
      </th>
      <td className="summary-words" data-label={WORDS.describes}>
        {promise ? (
          <>
            <a href={`#${claimAnchor(promise.claimId)}`} className={claimLink}>
              “{promise.words}”
            </a>
            <Reading show={promise.reading} />
          </>
        ) : (
          <Dash says={BRIEF_VIEW.notFound} />
        )}
      </td>
      {reviews ? (
        <>
          <td data-label={REPORT_VIEW.signals.appstore}>
            {tone ? (
              <>
                <a href="#section-voice" className={claimLink}>
                  {VOICE_VIEW.toneLine(tone.positive, tone.mixed, tone.negative)}
                </a>
                <span className="meta block text-sm text-faint">{WORDS.tagged(tone.tagged)}</span>
              </>
            ) : (
              <Dash says={WORDS.noReviews} />
            )}
          </td>
          <td data-label={WORDS.lowStar}>{lowStar ? lowStarWords(lowStar) : <Dash says={BRIEF_VIEW.notFound} />}</td>
        </>
      ) : null}
      <td data-label={WORDS.sources} className="num whitespace-nowrap">
        <a href="#section-sources" className={link}>
          {row.sources} {WORDS.unit.sources(row.sources)}
        </a>
      </td>
    </tr>
  );
}

export function Summary({ report }: { report: Report }) {
  const rows = summaryOf(report);
  if (rows.length === 0) return null;
  // A free brief reads no reviews: it has no columns for them.
  const reviews = rows.some((row) => row.tone);
  // RR-31: a "Reading" chip says what it means where it shows: the report's own sentence for it (the one under the report's facts), once, when a chip is in the table.
  const reading = rows.some((row) => row.entry?.reading || row.promise?.reading);
  return (
    <section id="summary" aria-labelledby="h-summary" data-claim-list className={`${card} mt-4`}>
      <h2 id="h-summary" className="font-semibold">
        {WORDS.summaryTitle}
      </h2>
      <p className="status-line mt-1 mb-3 text-sm text-faint">
        {reviews ? `${WORDS.summaryNote} ` : ""}
        {BRIEF_VIEW.fieldNote}
        {reading ? ` ${REPORT_VIEW.readingHelp}` : ""}
      </p>
      <table className="summary stacks">
        <caption className="sr-only">{WORDS.summaryTitle}</caption>
        <thead>
          <tr>
            <th scope="col">{BRIEF_VIEW.columns.competitor}</th>
            <th scope="col">{WORDS.describes}</th>
            {reviews ? (
              <>
                <th scope="col">{REPORT_VIEW.signals.appstore}</th>
                <th scope="col">{WORDS.lowStar}</th>
              </>
            ) : null}
            <th scope="col" className="num">
              {WORDS.sources}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.name} row={row} reviews={reviews} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
