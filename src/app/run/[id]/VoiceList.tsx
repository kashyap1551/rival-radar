import { namesTopic } from "@/lib/brief/topicWords";
import { HN_MIN_ABOUT, type VoiceCounts } from "@/lib/report/types";
import type { AppUsed, NoApp, VoiceRead, VoiceTagged } from "@/lib/voice/types";
import { card, link } from "../../styles";
import { CARE_VIEW, VOICE_VIEW } from "../../wording";
import { Quote, ShortList } from "./PrintShort";

/** A link to the original. On the screen it says what it opens, and the address is its title; on paper, which cannot be clicked, the address is printed (RR-53, walk entry 10). */
function Original({ url, text }: { url: string; text: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={link} title={url}>
      <span className="print:hidden">{text}</span>
      <span className="hidden print:inline">{url}</span>
    </a>
  );
}

export type VoiceItem = { competitor: string; domain: string; read: VoiceRead | undefined; voice: VoiceTagged | undefined };

function Counts({ counts, short }: { counts: VoiceCounts; short: boolean }) {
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
      <TopicList short={short} topics={tooFew ? [] : counts.topics}>
        {(topic) => (
          <>
            <p className="text-sm font-medium">
              {VOICE_VIEW.topicLine(topic.topic, topic.count, counts.tagged)}
              {topic.lowStar !== null ? <span className="font-normal text-muted"> · {VOICE_VIEW.stars(topic.lowStar, topic.count)}</span> : null}
            </p>
            {topic.examples.length > 0 && topic.examples.every((e) => !namesTopic(topic.topic, e.quote)) ? <p className="text-sm print:hidden" data-loose-count="">{CARE_VIEW.looseBoth}</p> : null}
            <ul className="mt-1 space-y-2">
              {topic.examples.map((example, i) => (
                // On paper a topic has one quote: the first (RR-14b, part E).
                <li key={example.id} className={short && i > 0 ? "print:hidden" : undefined}>
                  <Quote text={example.quote} className="border-l-2 border-edge pl-3 text-sm text-muted wrap-anywhere" />
                  <p className="mt-1 text-sm text-muted wrap-anywhere">
                    {example.text}{" "}
                    <Original url={example.sourceUrl} text={VOICE_VIEW.openText[source]} />
                  </p>
                  {namesTopic(topic.topic, example.quote) ? null : (
                    <p className="text-sm text-muted print:hidden" data-loose="">
                      {CARE_VIEW.looseTopic}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {topic.each && topic.each.length > topic.examples.length ? (
              <details className="b-all print:hidden">
                <summary className="text-sm font-medium">{CARE_VIEW.allCounted(topic.each.length)}</summary>
                <ol className="mt-1 space-y-2">
                  {topic.each.map((one) => (
                    <li key={one.url}>
                      <Quote text={one.quote} className="border-l-2 border-edge pl-3 text-sm text-muted wrap-anywhere" />
                      <p className="mt-1 text-sm text-muted wrap-anywhere">
                        {one.rating === null ? null : `${CARE_VIEW.stars(one.rating)} · `}
                        <Original url={one.url} text={VOICE_VIEW.openText[source]} />
                      </p>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </>
        )}
      </TopicList>
    </div>
  );
}

/** The topics, cut to 5 on paper in the finished report. */
function TopicList({ short, topics, children }: { short: boolean; topics: VoiceCounts["topics"]; children: (topic: VoiceCounts["topics"][number]) => React.ReactNode }) {
  return short ? (
    <ShortList items={topics} keyOf={(topic) => topic.topic} className="mt-2 space-y-4">
      {children}
    </ShortList>
  ) : (
    <ul className="mt-2 space-y-4">
      {topics.map((topic) => (
        <li key={topic.topic}>{children(topic)}</li>
      ))}
    </ul>
  );
}

/** One competitor's voice: the app used (or why none), then counts by topic with two linked example quotes each. Used by the list while the report is made and by the finished report. */
export function VoiceBody({ apps, noApp, counts, notes, noTexts, short = false }: { apps: AppUsed[]; noApp: NoApp[]; counts: VoiceCounts[]; notes: string[]; noTexts: boolean; short?: boolean }) {
  return (
    <>
      <ul className="mt-2 space-y-1 text-sm">
        {apps.map((app) => (
          <li key={`${app.country}-${app.id}`} className="wrap-anywhere">
            {VOICE_VIEW.appUsed(app.country, app.name, app.seller)} {VOICE_VIEW.matched[app.matchedBy]}{" "}
            <Original url={app.reviewsUrl} text={VOICE_VIEW.openApp} />
          </li>
        ))}
        {noApp.map((none) => (
          <li key={none.country}>{VOICE_VIEW.noApp(none.country)}</li>
        ))}
      </ul>
      {noTexts ? <p className="mt-3 text-sm">{VOICE_VIEW.noTexts}</p> : null}
      {counts.map((c) => (
        <Counts key={c.source} counts={c} short={short} />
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
