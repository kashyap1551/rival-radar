import type { Metadata } from "next";
import { AiSent } from "./AiSent";
import { ContinueList } from "./ContinueList";
import { OpenSaved } from "./OpenSaved";
import { StartForm } from "./StartForm";
import { card, title } from "../styles";
import { share } from "../share";
import { START, UI } from "../wording";

export const metadata: Metadata = share(`${START.title} - ${UI.title}`, "/start", START.intro);

export default function StartPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-10">
      <h1 className={title}>{START.title}</h1>
      <p className="mt-3 text-muted">{START.intro}</p>
      <div className={`${card} mt-6`}>
        <StartForm />
      </div>
      {/* A returning visitor's reports come before the long note about what is sent (RR-73). */}
      <ContinueList />
      <AiSent />
      <OpenSaved />
    </main>
  );
}
