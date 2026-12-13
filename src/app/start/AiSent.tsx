import { link } from "../styles";
import { AI_SENT } from "../wording";

/** Which AI company reads what, and what Anthropic says it keeps (RR-40, part 3). */
export function AiSent() {
  return (
    <section className="mt-6 space-y-2 text-sm text-muted" aria-labelledby="h-ai-sent">
      <h2 id="h-ai-sent" className="font-medium">
        {AI_SENT.title}
      </h2>
      <p>{AI_SENT.brief}</p>
      <p>{AI_SENT.full}</p>
      <p>{AI_SENT.rest}</p>
      <p>
        {AI_SENT.docsSays} {AI_SENT.docsQuote} (
        <a href={AI_SENT.docsUrl} target="_blank" rel="noopener noreferrer" className={link}>
          {AI_SENT.docsLink}
        </a>
        ).
      </p>
      <p>
        {AI_SENT.helpSays} {AI_SENT.helpQuote} (
        <a href={AI_SENT.helpUrl} target="_blank" rel="noopener noreferrer" className={link}>
          {AI_SENT.helpLink}
        </a>
        ). {AI_SENT.helpRest}
      </p>
    </section>
  );
}
