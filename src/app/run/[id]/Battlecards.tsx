import { money } from "@/lib/brief/money";
import { changeSentence, profilesOf, type Profile } from "@/lib/brief/profile";
import { dateInWords } from "@/lib/facts/words";
import type { Report } from "@/lib/report/types";
import { BRIEF_VIEW as WORDS } from "../../wording";
import { Mark, SheetFooter, Source } from "./Brief";

// One battlecard for each competitor (RR-14, part D): what it says, what it costs, how you buy and what changed, each line linking to its claim in the evidence. A line with
// nothing behind it is left out. In print two cards make one A4 page.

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

function Card({ profile }: { profile: Profile }) {
  const { audience, promise, entry, freePlan, freeTrial, buy, change, features } = profile;
  const found = audience || promise || entry || freePlan || freeTrial || buy || change || features.length > 0;
  return (
    <li className="b-card b-battle">
      <h3>
        {profile.name} <span>{profile.domain}</span>
      </h3>
      {found ? (
        <dl>
          {audience ? (
            <Line label={WORDS.card.audience}>
              <span className="b-clamp">
                <Source id={audience.id}>{audience.text}</Source>
              </span>
              <Mark show={audience.kind === "reading"} />
            </Line>
          ) : null}
          {promise ? (
            <Line label={WORDS.card.promise}>
              <span className="b-clamp">
                <Source id={promise.id}>{promise.text}</Source>
              </span>
              <Mark show={promise.kind === "reading"} />
            </Line>
          ) : null}
          {entry ? (
            <Line label={WORDS.card.entry}>
              <Source id={entry.claimId}>{entry.perYear === null ? WORDS.noPeriod(money(entry.currency, entry.value)) : WORDS.aYear(money(entry.currency, entry.perYear), entry.perSeat)}</Source>
              <Mark show={entry.reading} />
            </Line>
          ) : null}
          {freePlan || freeTrial ? (
            <Line label={WORDS.card.free}>
              {freePlan ? <Source id={freePlan}>{WORDS.freePlanWords}</Source> : null}
              {freePlan && freeTrial ? ", " : null}
              {freeTrial ? <Source id={freeTrial}>{WORDS.freeTrialWords}</Source> : null}
            </Line>
          ) : null}
          {buy ? (
            <Line label={WORDS.card.buy}>
              <Source id={buy.claimId}>{WORDS.ways[buy.way]}</Source>
              <Mark show={buy.reading} />
            </Line>
          ) : null}
          {change ? (
            <Line label={WORDS.card.change}>
              <span className="b-clamp">
                <Source id={change.id}>{changeSentence(change)}</Source>
              </span>
              <span className="b-dates">{WORDS.changeDates(dateInWords(change.before.capturedAt), dateInWords(change.capturedAt))}</span>
            </Line>
          ) : null}
          {features.length > 0 ? (
            <Line label={WORDS.card.features}>
              <ul className="b-features">
                {features.map((feature) => (
                  <li key={feature.name}>
                    <Source id={feature.claimId}>{feature.name}</Source>
                  </li>
                ))}
              </ul>
            </Line>
          ) : null}
        </dl>
      ) : (
        <p className="b-note">{WORDS.nothingFound}</p>
      )}
    </li>
  );
}

export function Battlecards({ report }: { report: Report }) {
  const profiles = profilesOf(report);
  if (profiles.length === 0) return null;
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
            <ul className="b-battles">
              {page.map((profile) => (
                <Card key={profile.domain} profile={profile} />
              ))}
            </ul>
          </div>
          <SheetFooter idea={report.idea} page={FIRST_PAGE + i} />
        </div>
      ))}
    </section>
  );
}
