import type { Metadata } from "next";
import Link from "next/link";
import { COUNTRY_NAMES } from "@/lib/intake/types";
import { SAMPLES } from "@/lib/samples/list";
import { button, card, quietButton, title } from "../styles";
import { share } from "../share";
import { HOME, SAMPLES_VIEW, UI } from "../wording";

export const metadata: Metadata = share(`${SAMPLES_VIEW.title} - ${UI.title}`, "/samples", SAMPLES_VIEW.intro);

// The list of sample reports (RR-06, part D5). Static: nothing here calls a step route.
export default function Samples() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-10">
      <h1 className={title}>{SAMPLES_VIEW.title}</h1>
      <p className="mt-3 text-muted">{SAMPLES_VIEW.intro}</p>
      <ul className="mt-8 space-y-4">
        {SAMPLES.map((sample) => (
          <li key={sample.id} className={card}>
            <h2 className="text-lg font-semibold">{sample.title}</h2>
            <p className="mt-2">{sample.idea}</p>
            <p className="mt-2 text-sm text-muted">{SAMPLES_VIEW.countries(sample.countries.map((c) => COUNTRY_NAMES[c]).join(", "))}</p>
            <p className="mt-4">
              <Link href={`/samples/${sample.id}`} className={quietButton}>
                {SAMPLES_VIEW.read}
              </Link>
            </p>
          </li>
        ))}
      </ul>
      {/* RR-63: the list ended with nothing to do next. */}
      <p className="mt-8">
        <Link href="/start" className={button}>
          {HOME.freeBrief}
        </Link>
      </p>
    </main>
  );
}
