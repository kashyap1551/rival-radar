import type { Metadata } from "next";
import { AiSent } from "../start/AiSent";
import { share } from "../share";
import { card, title } from "../styles";
import { PRIVACY, UI } from "../wording";

export const metadata: Metadata = share(`${PRIVACY.title} - ${UI.title}`, "/privacy");

// RR-71: what stays in the browser and what leaves the device, each line read from the code. Which AI company reads what is the same card as under the start form.
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className={title}>{PRIVACY.title}</h1>
      {(
        [
          [PRIVACY.keptTitle, PRIVACY.kept],
          [PRIVACY.sentTitle, PRIVACY.sent],
          [PRIVACY.serverTitle, PRIVACY.server],
        ] as const
      ).map(([heading, lines]) => (
        <section key={heading} className={`${card} mt-4`}>
          <h2 className="font-semibold">{heading}</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
      <AiSent />
      <p className="mt-4 text-sm">{PRIVACY.openFile}</p>
      <p className="mt-2 text-sm">{PRIVACY.none}</p>
    </main>
  );
}
