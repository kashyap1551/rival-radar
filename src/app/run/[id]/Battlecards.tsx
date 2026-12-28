import { money } from "@/lib/brief/money";
import { printedPrices } from "@/lib/brief/printed";
import { changeSentence, firstChange, profilesOf, type Profile } from "@/lib/brief/profile";
import { claimAnchor } from "./Brief";
import { dateInWords } from "@/lib/facts/words";
import type { Change, Claim, Report } from "@/lib/report/types";
import { BRIEF_VIEW as WORDS, CARE_VIEW, NEXT_VIEW } from "../../wording";
import { summaryOf, type SummaryRow } from "@/lib/brief/screen";
import { viewHref } from "@/lib/report/views";
import { ANSWER_VIEW, VOICE_VIEW } from "../../wording";
import { featureLabel } from "@/lib/brief/featureLabel";
import { pagesSpan, thinSentence, whyNothing } from "@/lib/brief/unknowns";
import { firstOnly, Mark, SheetFooter, Source } from "./Brief";

// One battlecard for each competitor (RR-14, part D): what it says, what it costs, how you buy and what changed, each line linking to its claim in the evidence. A line with
// nothing behind it is left out. In print two cards make one A4 page. On the screen (RR-33) a card ends with the tone of its App Store reviews, as the three numbers counted, and a link to its sources.

/** Cards to a page. */
export const CARDS_A_PAGE = 2;
/** The page of the print on which the cards start: the brief has two. */
const FIRST_PAGE = 3;

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="b-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** `printed`: the price the company's page prints where none could be tied to a plan (RR-84). */
function Card({ profile, row, thin, why, change, claims, printed }: { profile: Profile; row: SummaryRow | undefined; thin: string | null; why: string[]; change: Change | null; claims: Claim[]; printed: string | undefined }) {
  const { audience, promise, entry, freePlan, freeTrial, buy, features } = profile;
  // The first quote of a card is the one that shows it opens (RR-35); the others are underlined when pointed at.
  const lead = firstOnly();
  const found = audience || promise || entry || printed || freePlan || freeTrial || buy || change || features.length > 0;
  return (
    <li className="b-card b-battle" id={`card-${profile.domain}`}>
      <h3>
        {profile.name} <span>{profile.domain}</span>
      </h3>
      {found ? (
        <dl>
          {audience ? (
            <Line label={WORDS.card.audience}>
              <span className="b-clamp">
                <Source lead={lead()} id={audience.id}>{audience.text}</Source>
              </span>
              <Mark show={audience.kind === "reading"} />
            </Line>
          ) : null}
          {promise ? (
            <Line label={WORDS.card.promise}>
              <span className="b-clamp">
                <Source lead={lead()} id={promise.id}>{promise.text}</Source>
              </span>
              <Mark show={promise.kind === "reading"} />
            </Line>
          ) : null}
          {entry ? (
            <Line label={WORDS.card.entry}>
              <Source lead={lead()} id={entry.claimId}>{entry.perYear === null ? WORDS.noPeriod(money(entry.currency, entry.value)) : WORDS.aYear(money(entry.currency, entry.perYear), entry.perSeat)}</Source>
              <Mark show={entry.reading} />
            </Line>
          ) : printed ? (
            <Line label={WORDS.card.entry}>
              <a href={viewHref("pricing")} className="b-link">
                {printed}
              </a>
            </Line>
          ) : null}
          {freePlan || freeTrial ? (
            <Line label={WORDS.card.free}>
              {freePlan ? <Source lead={lead()} id={freePlan}>{WORDS.freePlanWords}</Source> : null}
              {freePlan && freeTrial ? ", " : null}
              {freeTrial ? <Source lead={lead()} id={freeTrial}>{WORDS.freeTrialWords}</Source> : null}
            </Line>
          ) : null}
          {buy ? (
            <Line label={WORDS.card.buy}>
              <Source lead={lead()} id={buy.claimId}>{WORDS.ways[buy.way]}</Source>
              <Mark show={buy.reading} />
            </Line>
          ) : null}
          {change ? (
            <Line label={WORDS.card.change}>
              <span className="b-clamp">
                <Source lead={lead()} id={change.id}>{changeSentence(change)}</Source>
              </span>
              <span className="b-dates">{WORDS.changeDates(dateInWords(change.before.capturedAt), dateInWords(change.capturedAt))}</span>
            </Line>
          ) : null}
          {features.length > 0 ? (
            <Line label={WORDS.card.features}>
              <ul className="b-features">
                {features.map((feature) => (
                  <li key={feature.name}>
                    <Source lead={lead()} id={feature.claimId}>{featureLabel(feature.name)}</Source>
                  </li>
                ))}
              </ul>
            </Line>
          ) : null}
        </dl>
      ) : (
        <p className="b-note">{WORDS.nothingFound}</p>
      )}
      {thin ? <p className="b-note" data-thin="">{thin}</p> : null}
      {why.length > 0 ? (
        <p className="b-note" data-why="">
          {NEXT_VIEW.why} {why.join(" ")}
        </p>
      ) : null}
      {claims.length > 0 ? (
        // Every line kept about this company in one place, each with its day and whether it is a fact or a reading (RR-75). Pressing one opens the words it rests on.
        <details className="b-all no-print">
          <summary>{CARE_VIEW.everything(profile.name, claims.length)}</summary>
          <ul>
            {claims.map((claim) => (
              <li key={claim.id}>
                <a href={`#${claimAnchor(claim.id)}`} className="b-link">
                  {claim.text}
                </a>
                <Mark show={claim.kind === "reading"} />
                <span className="b-dates">{dateInWords(claim.capturedAt)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {row ? (
        <p className="b-glance no-print">
          {row.tone ? <span>{VOICE_VIEW.toneOnCard(row.tone.positive, row.tone.mixed, row.tone.negative)}</span> : null}
          <a href={viewHref("sources")} className="b-link">
            {row.sources} {ANSWER_VIEW.unit.sources(row.sources)}
          </a>
        </p>
      ) : null}
    </li>
  );
}

export function Battlecards({ report }: { report: Report }) {
  const profiles = profilesOf(report);
  if (profiles.length === 0) return null;
  const rows = new Map(summaryOf(report).map((row) => [row.name, row]));
  const read = pagesSpan(report);
  const printed = new Map(printedPrices(report).map((p) => [p.name, p.price]));
  const pages = Array.from({ length: Math.ceil(profiles.length / CARDS_A_PAGE) }, (_, i) => profiles.slice(i * CARDS_A_PAGE, (i + 1) * CARDS_A_PAGE));
  return (
    <section aria-labelledby="h-battlecards" id="battlecards" className="b-brief">
      {pages.map((page, i) => (
        <div key={page[0].domain} className="sheet b-sheet" data-sheet={`cards-${i + 1}`}>
          <div className="sheet-body">
            {i === 0 ? (
              <h2 id="h-battlecards" className="b-eyebrow">
                {WORDS.battlecards}
              </h2>
            ) : null}
            {i === 0 && read ? <p className="b-note">{WORDS.pagesRead(dateInWords(read.from), dateInWords(read.to))}</p> : null}
            {i === 0 && profiles.length > 2 ? (
              <p className="b-note b-goto no-print">
                {ANSWER_VIEW.goTo}:{" "}
                {profiles.map((profile) => (
                  <a key={profile.domain} href={`#card-${profile.domain}`} className="b-link mr-3">
                    {profile.name}
                  </a>
                ))}
              </p>
            ) : null}
            <ul className="b-battles">
              {page.map((profile) => (
                <Card key={profile.domain} profile={profile} row={rows.get(profile.name)} thin={thinSentence(report, profile.name)} why={whyNothing(report, profile.name)} change={firstChange([...(report.positioning.find((p) => p.competitor === profile.name)?.changes ?? []), ...(report.pricing.find((p) => p.competitor === profile.name)?.priceMoves ?? [])])} claims={report.claims.filter((c) => c.competitor === profile.name)} printed={printed.get(profile.name)} />
              ))}
            </ul>
          </div>
          <SheetFooter idea={report.idea} page={FIRST_PAGE + i} />
        </div>
      ))}
    </section>
  );
}
