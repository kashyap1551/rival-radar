import { dateInWords } from "@/lib/facts/words";
import { DROP_TEXT, PAGE_NAME, type FactsOutcome } from "@/lib/facts/types";
import { card, link } from "../../styles";
import { FACTS_VIEW } from "../../wording";

/** What the facts step found, for each competitor: each fact with its quote, what was not found, and what was set aside. */
export function FactsList({ outcomes }: { outcomes: FactsOutcome[] }) {
  return (
    <section aria-labelledby="facts" className="mt-10">
      <h2 id="facts" className="text-xl font-semibold">
        {FACTS_VIEW.title}
      </h2>
      <p className="mt-2 text-sm text-muted">{FACTS_VIEW.intro}</p>
      <ul className="mt-4 space-y-4">
        {outcomes.map((outcome) => (
          <li key={outcome.domain} className={card}>
            <h3 className="font-medium">{outcome.competitor}</h3>
            {outcome.claims.length === 0 && outcome.notFound.length === 0 ? <p className="mt-2 text-sm text-muted">{FACTS_VIEW.noFacts}</p> : null}
            <ul className="mt-3 space-y-4">
              {outcome.claims.map((claim, i) => (
                <li key={i}>
                  <p>
                    {claim.text}
                    {claim.kind === "reading" ? <span className="ml-2 rounded border border-line px-1.5 py-0.5 text-xs font-medium">{FACTS_VIEW.reading}</span> : null}
                  </p>
                  <blockquote className="mt-1 border-l-2 border-line pl-3 text-sm text-muted wrap-anywhere">{claim.quote}</blockquote>
                  <p className="mt-1 text-sm text-muted wrap-anywhere">
                    {FACTS_VIEW.quoteFrom(PAGE_NAME[claim.page], dateInWords(claim.capturedAt))}{" "}
                    <a href={claim.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
                      {claim.sourceUrl}
                    </a>
                    {claim.fromArchive ? ` ${FACTS_VIEW.archiveCopy}` : ""}
                  </p>
                </li>
              ))}
            </ul>
            {outcome.notFound.length > 0 ? (
              <ul className="mt-3 space-y-1 text-sm">
                {outcome.notFound.map((n) => (
                  <li key={n.what}>{n.text}</li>
                ))}
              </ul>
            ) : null}
            {outcome.notes.length > 0 ? (
              <p className="mt-3 text-sm text-muted">
                {FACTS_VIEW.notesTitle}: {outcome.notes.join(" ")}
              </p>
            ) : null}
            {outcome.dropped.length > 0 ? (
              <details className="mt-3 text-sm">
                <summary className="min-h-6 cursor-pointer">{FACTS_VIEW.droppedTitle(outcome.dropped.length)}</summary>
                <p className="mt-2 text-muted">{FACTS_VIEW.droppedIntro}</p>
                <ul className="mt-2 space-y-2">
                  {outcome.dropped.map((d, i) => (
                    <li key={i} className="wrap-anywhere">
                      {d.text} ({DROP_TEXT[d.reason]}).{d.quote ? ` ${FACTS_VIEW.quoteWas} ${d.quote}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
