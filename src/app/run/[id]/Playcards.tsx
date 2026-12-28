import { printedPrices } from "@/lib/brief/printed";
import { unmatchedSums } from "@/lib/brief/sums";
import type { BattlecardSet, Card, Line, Opening } from "@/lib/battlecards/types";
import { dateInWords } from "@/lib/facts/words";
import type { Report } from "@/lib/report/types";
import { link } from "../../styles";
import { CARE_VIEW, PLAYCARD_VIEW as WORDS } from "../../wording";
import { WrongNote } from "./WrongNote";

// The battlecards written from a report (RR-39): one card for each competitor, and the complaints nobody answers. Every line shows its quote, the page it is on and the day it
// was read. A suggestion whose line cannot be found in the card is not drawn. On paper each card starts a page of its own.

/** The most of a card's lines of one kind that are drawn, so that a card stays about a page. */
const MOST_SAYS = 4;
const MOST_COMPLAINTS = 4;

export const PLAYCARDS_ID = "playcards";

function Proof({ line }: { line: Line }) {
  return (
    <div className="p-proof">
      <blockquote className="p-quote">“{line.quote}”</blockquote>
      <a href={line.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
        {WORDS.source(dateInWords(line.capturedAt))}
      </a>
    </div>
  );
}

function Lines({ title, lines, empty }: { title: string; lines: readonly Line[]; empty?: string }) {
  if (lines.length === 0 && !empty) return null;
  return (
    <div>
      <h3 className="p-label">{title}</h3>
      {lines.length === 0 ? (
        <p className="b-note">{empty}</p>
      ) : (
        <ul className="p-list">
          {lines.map((line) => (
            <li key={line.id}>
              <p>{line.kind === "complaint" ? WORDS.complaint(line.count!, line.of!, line.topic!) : line.text}</p>
              <Proof line={line} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OneCard({ card, report, sums }: { card: Card; report: string; sums: string | null }) {
  const lines = new Map(card.lines.map((line) => [line.id, line]));
  const of = (...kinds: Line["kind"][]) => card.lines.filter((line) => kinds.includes(line.kind));
  const win = card.win.flatMap((w) => (lines.has(w.lineId) ? [{ ...w, line: lines.get(w.lineId)! }] : []));
  const objections = card.objections.flatMap((o) => (lines.has(o.lineId) ? [{ ...o, line: lines.get(o.lineId)! }] : []));
  return (
    <article className="p-sheet" data-playcard={card.competitor}>
      <h2 className="p-title">{WORDS.title(card.competitor)}</h2>
      <Lines title={WORDS.says} lines={of("promise", "audience", "feature").slice(0, MOST_SAYS)} />
      <Lines title={WORDS.charges} lines={of("price", "free")} empty={sums ?? WORDS.noPrice} />
      <Lines title={WORDS.complains} lines={of("complaint").slice(0, MOST_COMPLAINTS)} empty={WORDS.noComplaints} />
      <div>
        <h3 className="p-label">{WORDS.win}</h3>
        {win.length === 0 ? (
          <p className="b-note">{WORDS.noWin}</p>
        ) : (
          <ul className="p-list">
            {win.map((w) => (
              <li key={w.text}>
                <p>{w.text}</p>
                <p className="b-note">{WORDS.basedOn}</p>
                <Proof line={w.line} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {objections.length > 0 ? (
        <div>
          <h3 className="p-label">{WORDS.objections}</h3>
          <ul className="p-list">
            {objections.map((o) => (
              <li key={o.objection}>
                <p className="font-semibold">{o.objection}</p>
                <p>
                  {WORDS.youCouldSay} {o.answer}
                </p>
                <p className="b-note">{WORDS.basedOn}</p>
                <Proof line={o.line} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <WrongNote report={report} item={`card:${card.competitor}`} about={card.competitor} />
    </article>
  );
}

function Gap({ opening, set, report }: { opening: Opening; set: BattlecardSet; report: string }) {
  const shown = opening.by.flatMap(({ competitor, count, lineId }) => {
    const line = set.cards.find((c) => c.competitor === competitor)?.lines.find((l) => l.id === lineId);
    return line ? [{ competitor, count, line }] : [];
  });
  return (
    <li className="b-card p-gap">
      <p className="p-gap-text">{opening.text}</p>
      <p className="b-note">{WORDS.openCount(opening.count, opening.topic)}</p>
      <ul className="p-list">
        {shown.map(({ competitor, count, line }) => (
          <li key={competitor}>
            <p>{WORDS.openBy(competitor, count)}</p>
            <Proof line={line} />
          </li>
        ))}
      </ul>
      <WrongNote report={report} item={`gap:${opening.topic}`} about={opening.topic} />
    </li>
  );
}

export function Playcards({ report }: { report: Report }) {
  const set = report.battlecards;
  if (!set || set.cards.length === 0) return null;
  return (
    <section id={PLAYCARDS_ID} aria-labelledby="h-gaps" className="b-brief p-set">
      <div className="p-sheet" data-gaps="">
        <h2 id="h-gaps" className="p-title" tabIndex={-1}>
          {WORDS.openTitle}
        </h2>
        <p className="b-note">{WORDS.note}</p>
        {set.dropped > 0 ? <p className="b-note">{WORDS.dropped(set.dropped)}</p> : null}
        {set.openings.length > 0 ? (
          <ul className="p-gaps">
            {set.openings.map((opening) => (
              <Gap key={opening.topic} opening={opening} set={set} report={report.createdAt} />
            ))}
          </ul>
        ) : (
          <p>{set.noOpenings === "too_few" ? WORDS.tooFew : WORDS.allAnswered}</p>
        )}
      </div>
      {set.cards.map((card) => (
        <OneCard key={card.competitor} card={card} report={report.createdAt} sums={printedPrices(report).find((p) => p.name === card.competitor)?.price ?? (unmatchedSums(report).some((s) => s.name === card.competitor) ? CARE_VIEW.sumsCell : null)} />
      ))}
    </section>
  );
}
