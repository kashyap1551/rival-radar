import { lessonLabel } from "@/lib/report/shownWords";
import type { Brief } from "@/lib/brief/brief";
import { nextSteps } from "@/lib/brief/next";
import { printedPrices } from "@/lib/brief/printed";
import { joinNames, unknownsOf } from "@/lib/brief/unknowns";
import type { Report } from "@/lib/report/types";
import { viewHref } from "@/lib/report/views";
import { BEFORE_VIEW, BRIEF_VIEW, NEXT_VIEW, UNKNOWN_VIEW as WORDS } from "../../wording";
import { quietButton } from "../../styles";
import { claimAnchor, lessonAnchor, Mark } from "./Brief";

// What matters for the idea, each with its proof one press away, and what the report could not find out (RR-71). The top of the report on the screen and the first page on paper draw this.

/** `id` is added to the headings' names, because the screen and the paper each draw this once. `links` is false before the report has loaded, when there is nothing to open yet. */
export function Matters({ report, brief, id, links = true }: { report: Report; brief: Brief; id: string; links?: boolean }) {
  const claims = new Set(report.claims.map((c) => c.id));
  const unknowns = unknownsOf(report);
  // On the screen only (RR-75): the paper's first page has no room for it, and holds the prices as a table.
  const next = id === "screen" ? nextSteps(report) : [];
  const printed = new Map(printedPrices(report).map((p) => [p.name, p.sentence]));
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
              // How much the lesson stands on (RR-86): one review reads differently from twenty. An example picked from the counted reviews is one review.
              const reviews = lesson.claimIds.filter((c) => report.counted.some((n) => n.id === c && n.example && / App Store review /.test(n.text)) || report.claims.some((q) => q.id === c && q.sourceUrl.includes("apps.apple.com"))).length;
              const quotes = lesson.claimIds.filter((c) => report.claims.some((q) => q.id === c && !q.sourceUrl.includes("apps.apple.com")) || report.counted.some((n) => n.id === c && n.example && !/ App Store review /.test(n.text))).length;
              // A tally ("11 of 12") rests on more than the reviews quoted, so it is said too.
              const tallies = lesson.claimIds.filter((c) => report.counted.some((n) => n.id === c && !n.example)).length;
              const rests = [...(reviews > 0 ? [WORDS.restsReviews(reviews)] : []), ...(quotes > 0 ? [WORDS.restsQuotes(quotes)] : []), ...(tallies > 0 ? [WORDS.restsCounts(tallies)] : [])];
              return (
                <li key={lesson.id}>
                  {lessonLabel(lesson.kind, text) ? <span className={`b-kind b-kind-${lesson.kind}`}>{lessonLabel(lesson.kind, text)}</span> : null}
                  <span className="b-clamp">{text}</span>
                  <Mark show={reading} />
                  {unproven ? <span className="block text-muted" data-unproven="">{unproven}</span> : null}
                  {id === "screen" && rests.length > 0 ? (
                    <span className="block text-muted no-print" data-rests="">
                      {WORDS.rests(joinNames(rests))}
                    </span>
                  ) : null}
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
          {id === "screen" ? <p className="b-note no-print">{WORDS.onlyThese(report.competitors.length)}</p> : null}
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
      {next.length > 0 ? (
        <section aria-labelledby={`h-next-${id}`} data-next="" className="no-print">
          <h2 id={`h-next-${id}`} className="b-label">
            {NEXT_VIEW.title}
          </h2>
          <ol className="b-next">
            {next.map((step) => (
              <li key={step.id}>
                {step.text}
                {step.sums?.map(({ name, sums }) => (
                  <span key={name} className="mt-1 block" data-sums="">
                    <span className="font-medium">{printed.get(name) ?? name}:</span>{" "}
                    {sums.map((sum) => (
                      <span key={sum.quote} className="block">
                        <a href={sum.sourceUrl} target="_blank" rel="noopener noreferrer" className="b-link">
                          “{sum.quote}”
                        </a>
                      </span>
                    ))}
                  </span>
                ))}
                {step.sites.length > 0 || step.id === "complaint" ? (
                  <span className="b-more">
                    {step.sites.map((site) => (
                      <a key={site.domain} href={site.url} target="_blank" rel="noopener noreferrer" className="b-link">
                        {site.domain}
                      </a>
                    ))}
                    {step.review ? (
                      <a href={step.review} target="_blank" rel="noopener noreferrer" className="b-link">
                        {NEXT_VIEW.readSaid}
                      </a>
                    ) : null}
                    {step.id === "complaint" ? (
                      <a href={viewHref("voice")} className="b-link">
                        {NEXT_VIEW.reviews}
                      </a>
                    ) : null}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
          {/* The founder's next question, "should I build it?", has a page of its own (RR-81). A button, since a small link under a list was easy to miss (RR-82). */}
          <p className="mt-3" hidden={!links}>
            <a href={viewHref("before")} className={`${quietButton} min-h-10`}>
              {BEFORE_VIEW.lead}
            </a>
          </p>
        </section>
      ) : null}
    </>
  );
}
