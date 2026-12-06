import { dateInWords } from "@/lib/facts/words";
import { PAGE_NAME } from "@/lib/facts/types";
import { DROP_TEXT, KIND_NAME, type HistoryChange, type HistoryOutcome } from "@/lib/history/types";
import { card, link } from "../../styles";
import { HISTORY_VIEW } from "../../wording";

function Side({ label, side }: { label: string; side: HistoryChange["before"] }) {
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <blockquote className="mt-1 border-l-2 border-line pl-3 text-sm text-muted wrap-anywhere">{side.quote}</blockquote>
      <p className="mt-1 text-sm text-muted wrap-anywhere">
        <a href={side.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
          {side.sourceUrl}
        </a>
        {side.fromArchive ? ` ${HISTORY_VIEW.archiveCopy}` : ""}
      </p>
    </div>
  );
}

/** A copy's date in words; the live page is "the page as it is today". */
const dateOf = (side: HistoryChange["before"]) => (side.fromArchive ? dateInWords(side.capturedAt) : `${dateInWords(side.capturedAt)} (${HISTORY_VIEW.today})`);

/** What the history step found, for each competitor: a dated list of changes with both quotes, or "no change", or why no history could be read. */
export function HistoryList({ outcomes }: { outcomes: HistoryOutcome[] }) {
  return (
    <section aria-labelledby="history" className="mt-10">
      <h2 id="history" className="text-xl font-semibold">
        {HISTORY_VIEW.title}
      </h2>
      <p className="mt-2 text-sm text-muted">{HISTORY_VIEW.intro}</p>
      <ul className="mt-4 space-y-4">
        {outcomes.map((outcome) => (
          <li key={outcome.domain} className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="font-medium">{outcome.competitor}</h3>
              <span className="rounded border border-line px-1.5 py-0.5 text-xs font-medium">{HISTORY_VIEW.results[outcome.result]}</span>
            </div>
            <p className="mt-2 text-sm">{outcome.summary}</p>
            {outcome.changes.length > 0 ? (
              <ul className="mt-3 space-y-5">
                {outcome.changes.map((change, i) => (
                  <li key={i}>
                    <p className="text-sm text-muted">
                      {HISTORY_VIEW.between(dateInWords(change.before.capturedAt), dateOf(change.after))} · {PAGE_NAME[change.page]}
                    </p>
                    <p className="mt-1">
                      <span className="mr-2 rounded border border-line px-1.5 py-0.5 text-xs font-medium">{KIND_NAME[change.kind]}</span>
                      {change.text}
                    </p>
                    <div className="mt-2 space-y-3">
                      <Side label={HISTORY_VIEW.before(dateOf(change.before))} side={change.before} />
                      <Side label={HISTORY_VIEW.after(dateOf(change.after))} side={change.after} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {outcome.held.length > 0 ? (
              <details className="mt-3 text-sm">
                <summary className="min-h-6 cursor-pointer">{HISTORY_VIEW.heldTitle(outcome.held.length)}</summary>
                <p className="mt-2 text-muted">{HISTORY_VIEW.heldIntro}</p>
                <ul className="mt-2 space-y-2">
                  {outcome.held.map((held, i) => (
                    <li key={i} className="wrap-anywhere">
                      {held.text} ({held.why})
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            {outcome.dropped.length > 0 ? (
              <details className="mt-3 text-sm">
                <summary className="min-h-6 cursor-pointer">{HISTORY_VIEW.droppedTitle(outcome.dropped.length)}</summary>
                <p className="mt-2 text-muted">{HISTORY_VIEW.droppedIntro}</p>
                <ul className="mt-2 space-y-2">
                  {outcome.dropped.map((d, i) => (
                    <li key={i} className="wrap-anywhere">
                      {d.text} ({DROP_TEXT[d.reason]}).{d.before || d.after ? ` ${HISTORY_VIEW.quoteWas} ${[d.before, d.after].filter(Boolean).join(" | ")}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            {outcome.copies.length > 0 ? (
              <details className="mt-3 text-sm">
                <summary className="min-h-6 cursor-pointer">{HISTORY_VIEW.copiesTitle(outcome.copies.length)}</summary>
                <ul className="mt-2 space-y-1">
                  {outcome.copies.map((copy) => (
                    <li key={copy.url} className="wrap-anywhere">
                      {PAGE_NAME[copy.page]}, {dateInWords(copy.capturedAt)}:{" "}
                      <a href={copy.url} target="_blank" rel="noopener noreferrer" className={link}>
                        {copy.url}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            {outcome.notes.length > 0 && outcome.result !== "unreadable" ? (
              <p className="mt-3 text-sm text-muted">
                {HISTORY_VIEW.notesTitle}: {outcome.notes.join(" ")}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
