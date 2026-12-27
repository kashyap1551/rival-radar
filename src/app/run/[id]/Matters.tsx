import type { Brief } from "@/lib/brief/brief";
import { unknownsOf } from "@/lib/brief/unknowns";
import type { Report } from "@/lib/report/types";
import { viewHref } from "@/lib/report/views";
import { BRIEF_VIEW, REPORT_VIEW, UNKNOWN_VIEW as WORDS } from "../../wording";
import { claimAnchor, lessonAnchor, Mark } from "./Brief";

// What matters for the idea, each with its proof one press away, and what the report could not find out (RR-71). The top of the report on the screen and the first page on paper draw this.

/** `id` is added to the headings' names, because the screen and the paper each draw this once. `links` is false before the report has loaded, when there is nothing to open yet. */
export function Matters({ report, brief, id, links = true }: { report: Report; brief: Brief; id: string; links?: boolean }) {
  const claims = new Set(report.claims.map((c) => c.id));
  const unknowns = unknownsOf(report);
  return (
    <>
      {brief.lessons.length > 0 ? (
        <section aria-labelledby={`h-matters-${id}`} data-matters="">
          <h2 id={`h-matters-${id}`} className="b-label">
            {WORDS.mattersTitle}
          </h2>
          <ul className="b-todo">
            {brief.lessons.map(({ lesson, text, reading, unproven }) => {
              const proof = lesson.claimIds.find((claim) => claims.has(claim));
              const counts = report.counted.find((n) => lesson.claimIds.includes(n.id));
              return (
                <li key={lesson.id}>
                  <span className={`b-kind b-kind-${lesson.kind}`}>{REPORT_VIEW.lessonKind[lesson.kind]}</span>
                  <span className="b-clamp">{text}</span>
                  <Mark show={reading} />
                  {unproven ? <span className="block text-muted" data-unproven="">{unproven}</span> : null}
                  <span className="b-more no-print" hidden={!links}>
                    {proof ? (
                      <a href={`#${claimAnchor(proof)}`} className="b-link">
                        {WORDS.proof}
                      </a>
                    ) : counts ? (
                      // A lesson that rests on counts alone is proved where they are counted: reviews in the customer voice, the rest on the companies' cards (RR-73).
                      <a href={viewHref(/review|comment/i.test(counts.text) ? "voice" : "battlecards")} className="b-link">
                        {WORDS.counts}
                      </a>
                    ) : null}{" "}
                    <a href={`#${lessonAnchor(lesson.id)}`} className="b-link">
                      {BRIEF_VIEW.lessonLink}
                    </a>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {unknowns.length > 0 ? (
        <section aria-labelledby={`h-unknowns-${id}`} data-unknowns="">
          <h2 id={`h-unknowns-${id}`} className="b-label">
            {WORDS.title}
          </h2>
          <ul className="b-unknowns">
            {unknowns.map((unknown) => (
              <li key={unknown.text}>{unknown.text}</li>
            ))}
          </ul>
          <p className="b-note no-print" hidden={!links}>
            <a href={viewHref("sources")} className="b-link">
              {WORDS.all}
            </a>
            {report.lessons.length === 0 ? (
              <>
                {" · "}
                <a href="/start" className="b-link">
                  {WORDS.again}
                </a>
              </>
            ) : null}
          </p>
        </section>
      ) : null}
    </>
  );
}
