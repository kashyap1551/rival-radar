import { HN_MIN_ABOUT, type VoiceCounts } from "@/lib/report/types";
import type { AppUsed, NoApp, VoiceRead, VoiceTagged } from "@/lib/voice/types";
import { card, link } from "../../styles";
import { VOICE_VIEW } from "../../wording";

export type VoiceItem = { competitor: string; domain: string; read: VoiceRead | undefined; voice: VoiceTagged | undefined };

function Counts({ counts }: { counts: VoiceCounts }) {
  const { source, byCode = 0 } = counts;
  // Fewer than 5 comments about the product are too few to count by tone or topic (RR-14, part E1).
  const tooFew = source === "hn" && counts.tagged < HN_MIN_ABOUT;
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold">{VOICE_VIEW.sourceTitle[source]}</h4>
      <p className="mt-1 text-sm text-muted">{VOICE_VIEW.readLine(counts.read, counts.tagged, counts.notAbout, counts.untagged)}</p>
      {byCode > 0 ? <p className="text-sm text-muted">{VOICE_VIEW.setAside(byCode)}</p> : null}
      {counts.notTagged ? <p className="text-sm text-muted">{VOICE_VIEW.newestOnly(counts.read - counts.notTagged - byCode, counts.read - byCode, source)}</p> : null}
      {counts.tagged > 0 && !tooFew ? <p className="text-sm text-muted">{VOICE_VIEW.toneLine(counts.sentiments.positive, counts.sentiments.mixed, counts.sentiments.negative)}</p> : null}
      {tooFew ? <p className="mt-2 text-sm">{VOICE_VIEW.tooFewTalk}</p> : counts.topics.length === 0 ? <p className="mt-2 text-sm">{VOICE_VIEW.noTopics}</p> : null}
      <ul className="mt-2 space-y-4">
        {(tooFew ? [] : counts.topics).map((topic) => (
          <li key={topic.topic}>
            <p className="text-sm font-medium">
              {VOICE_VIEW.topicLine(topic.topic, topic.count, counts.tagged)}
              {topic.lowStar !== null ? <span className="font-normal text-muted"> · {VOICE_VIEW.stars(topic.lowStar, topic.count)}</span> : null}
            </p>
            <ul className="mt-1 space-y-2">
              {topic.examples.map((example) => (
                <li key={example.id}>
                  <blockquote className="border-l-2 border-line pl-3 text-sm text-muted wrap-anywhere">{example.quote}</blockquote>
                  <p className="mt-1 text-sm text-muted wrap-anywhere">
                    {example.text}{" "}
                    <a href={example.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
                      {example.sourceUrl}
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One competitor's voice: the app used (or why none), then counts by topic with two linked example quotes each. Used by the list while the report is made and by the finished report. */
export function VoiceBody({ apps, noApp, counts, notes, noTexts }: { apps: AppUsed[]; noApp: NoApp[]; counts: VoiceCounts[]; notes: string[]; noTexts: boolean }) {
  return (
    <>
      <ul className="mt-2 space-y-1 text-sm">
        {apps.map((app) => (
          <li key={`${app.country}-${app.id}`} className="wrap-anywhere">
            {VOICE_VIEW.appUsed(app.country, app.name, app.seller)} {VOICE_VIEW.matched[app.matchedBy]}{" "}
            <a href={app.reviewsUrl} target="_blank" rel="noopener noreferrer" className={link}>
              {app.reviewsUrl}
            </a>
          </li>
        ))}
        {noApp.map((none) => (
          <li key={none.country}>{VOICE_VIEW.noApp(none.country)}</li>
        ))}
      </ul>
      {noTexts ? <p className="mt-3 text-sm">{VOICE_VIEW.noTexts}</p> : null}
      {counts.map((c) => (
        <Counts key={c.source} counts={c} />
      ))}
      {notes.length > 0 ? (
        <p className="mt-3 text-sm text-muted">
          {VOICE_VIEW.notesTitle}: {notes.join(" ")}
        </p>
      ) : null}
    </>
  );
}

/** What the voice steps found, for each competitor. */
export function VoiceList({ items }: { items: VoiceItem[] }) {
  return (
    <section aria-labelledby="voice" className="mt-10">
      <h2 id="voice" className="text-xl font-semibold">
        {VOICE_VIEW.title}
      </h2>
      <p className="mt-2 text-sm text-muted">{VOICE_VIEW.intro}</p>
      <ul className="mt-4 space-y-4">
        {items.map(({ competitor, domain, read, voice }) => (
          <li key={domain} className={card}>
            <h3 className="font-medium">{competitor}</h3>
            <VoiceBody apps={read?.apps ?? []} noApp={read?.noApp ?? []} counts={voice?.counts ?? []} notes={[...(read?.notes ?? []), ...(voice?.notes ?? [])]} noTexts={Boolean(read && read.texts.length === 0)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
