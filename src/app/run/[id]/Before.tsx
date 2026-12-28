import { beforeYouBuild, MOST, type Point, type Proof, type Unknown } from "@/lib/brief/before";
import { joinNames } from "@/lib/brief/unknowns";
import { cutAtWord } from "@/lib/day0/text";
import { dateInWords } from "@/lib/facts/words";
import { unseenOf } from "@/lib/report/searched";
import type { Report } from "@/lib/report/types";
import { viewHref } from "@/lib/report/views";
import { card, link } from "../../styles";
import { BEFORE_VIEW as WORDS, BRIEF_VIEW } from "../../wording";
import { claimAnchor, Mark } from "./Brief";

// "Before you build" (RR-81): what speaks for the idea and against it, each with the words it rests on, then what nobody knows yet with a small test for each. All of it is worked
// out in src/lib/brief/before.ts; this file only draws it. On the screen only: the printed report keeps its pages (RR-81's round file says why).

/** The most characters of a quote shown before it is opened. */
const SHOWN = 220;

const press = `${link} inline-flex min-h-10 min-w-10 items-center`;

function Quoted({ proof }: { proof: Proof }) {
  const short = proof.quote.length <= SHOWN ? null : `${cutAtWord(proof.quote, SHOWN - 1).replace(/[,;:]$/, "")}…`;
  return (
    <div className="mt-2">
      <blockquote className="before-quote wrap-anywhere">“{short ?? proof.quote}”</blockquote>
      {short ? (
        <details className="text-sm">
          <summary className="min-h-10 cursor-pointer py-2 underline underline-offset-2">{WORDS.whole}</summary>
          <p className="wrap-anywhere">“{proof.quote}”</p>
        </details>
      ) : null}
      <p className="meta text-sm text-muted wrap-anywhere">
        {proof.competitor}, {WORDS.readOn(dateInWords(proof.capturedAt))}
        {proof.note ? ` (${proof.note})` : null}
        <Mark show={Boolean(proof.reading)} />
      </p>
      <p className="flex flex-wrap gap-x-4 text-sm text-muted">
        {proof.claimId ? (
          <a href={`#${claimAnchor(proof.claimId)}`} className={press}>
            {WORDS.proof}
          </a>
        ) : null}
        <a href={proof.sourceUrl} target="_blank" rel="noopener noreferrer" className={press}>
          {WORDS.open}
        </a>
      </p>
    </div>
  );
}

function Side({ id, title, points }: { id: "for" | "against"; title: string; points: Point[] }) {
  return (
    <section aria-labelledby={`h-before-${id}`} data-side={id} className="min-w-0">
      <h3 id={`h-before-${id}`} className="font-semibold">
        {title}
      </h3>
      <ul>
        {points.map((point) => {
          // Code put the words that show the point best first; the others open below, under the names of the companies they are from.
          const [first, ...rest] = point.proofs;
          return (
            <li key={point.id} className={`${card} mt-3`} data-point={point.id}>
              <p className="font-medium wrap-anywhere">{point.text}</p>
              {point.items ? (
                <ul className="mt-1 list-disc pl-5 wrap-anywhere">
                  {point.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-1 text-sm text-muted">{point.why}</p>
              <Quoted proof={first} />
              {rest.length > 0 ? (
                <details className="mt-1">
                  <summary className="min-h-10 cursor-pointer text-sm underline underline-offset-2">{WORDS.more(rest.length, joinNames([...new Set(rest.map((p) => p.competitor))]))}</summary>
                  {rest.map((proof) => (
                    <Quoted key={`${proof.sourceUrl} ${proof.quote}`} proof={proof} />
                  ))}
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
      {points.length < MOST ? (
        <p className="mt-3 text-sm text-muted" data-fewer="">
          {WORDS.fewer(points.length)}
        </p>
      ) : null}
    </section>
  );
}

function Unknowns({ unknowns }: { unknowns: Unknown[] }) {
  if (unknowns.length === 0) return null;
  return (
    <section aria-labelledby="h-before-unknown" className="mt-8">
      <h3 id="h-before-unknown" className="font-semibold">
        {WORDS.unknownTitle}
      </h3>
      <p className="mt-1 text-sm text-muted">{WORDS.unknownNote}</p>
      <ol>
        {unknowns.map((unknown) => (
          <li key={unknown.id} className={`${card} mt-3`} data-unknown={unknown.id}>
            <p className="font-medium wrap-anywhere">{unknown.text}</p>
              {unknown.note ? (
                <p className="mt-2 text-sm text-muted">
                  {unknown.note}{" "}
                  <a className={press} href={viewHref("pricing")}>
                    {WORDS.sumsLink}
                  </a>
                </p>
              ) : null}
            <h4 className="mt-2 text-sm font-semibold">{unknown.test.title}</h4>
            <dl className="text-sm">
              {([[WORDS.testDo, unknown.test.do], [WORDS.testFor, unknown.test.forIt], [WORDS.testAgainst, unknown.test.against]] as const).map(([name, words]) => (
                <div key={name} className="mt-1 sm:flex sm:gap-3">
                  <dt className="shrink-0 text-muted sm:w-40">{name}</dt>
                  <dd className="min-w-0 wrap-anywhere">{words}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The parts of the reader's idea that nothing read mentions (RR-85), or that there are none, and what was searched. */
function Unseen({ report }: { report: Report }) {
  const unseen = unseenOf(report);
  if (!unseen) return null;
  const list = (parts: string[]) => joinNames(parts.map((part) => `“${part}”`));
  const [says, why] = unseen.parts.length === 0 ? [WORDS.unseenVague, null] : unseen.missing.length > 0 ? [WORDS.unseen(list(unseen.missing)), WORDS.unseenNot] : [WORDS.unseenAll, WORDS.unseenAllWhy];
  // Where every part was found, the words searched for stand as a list of their own, not at the end of a sentence (RR-89).
  const found = unseen.parts.length > 0 && unseen.missing.length === 0 ? unseen.parts : [];
  return (
    <div className="mt-6" data-unseen="">
      <h3 className="font-semibold">{unseen.missing.length > 0 ? WORDS.unseenTitle : WORDS.unseenNoneTitle}</h3>
      <p className="mt-2 max-w-prose">{why ? `${says} ${why}` : says}</p>
      {found.length > 0 ? (
        <ul className="mt-2 max-w-prose columns-2 list-disc gap-x-8 pl-5 wrap-anywhere">
          {found.map((part) => (
            <li key={part}>{`“${part}”`}</li>
          ))}
        </ul>
      ) : null}
      {unseen.parts.length > 0 ? <p className="mt-1 max-w-prose text-sm text-muted">{WORDS.unseenSearched(unseen.pages, unseen.companies, unseen.of)}</p> : null}
    </div>
  );
}

export function Before({ report }: { report: Report }) {
  const found = beforeYouBuild(report);
  const empty = found.speaksFor.length === 0 && found.speaksAgainst.length === 0 && found.unknowns.length === 0;
  return (
    <section aria-labelledby="h-before" id="section-before">
      <p className="text-sm">
        <a href={viewHref("brief")} className={press}>
          {WORDS.back}
        </a>
      </p>
      <h2 id="h-before" className="section-name text-2xl font-semibold">
        {WORDS.title}
      </h2>
      <p className="mt-2 max-w-prose">{empty ? WORDS.nothing : WORDS.intro}</p>
      {empty ? null : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-x-4 gap-y-6 lg:grid-cols-2">
            <Side id="for" title={WORDS.forTitle} points={found.speaksFor} />
            <Side id="against" title={WORDS.againstTitle} points={found.speaksAgainst} />
          </div>
          {[...found.speaksFor, ...found.speaksAgainst].some((point) => point.proofs.some((p) => p.reading)) ? <p className="mt-4 text-sm text-muted">{BRIEF_VIEW.readingNote}</p> : null}
          <Unseen report={report} />
          <Unknowns unknowns={found.unknowns} />
          <p className="mt-4 text-sm text-muted">{found.gapsOnBrief ? `${WORDS.elsewhere} ${WORDS.gapsOnBrief}` : WORDS.elsewhere}</p>
        </>
      )}
    </section>
  );
}
