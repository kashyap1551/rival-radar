import type { Metadata } from "next";
import { ContinueList } from "./ContinueList";
import { OpenSaved } from "./OpenSaved";
import { StartForm } from "./StartForm";
import { START, UI } from "../wording";

export const metadata: Metadata = { title: `${START.title} - ${UI.title}` };

export default function StartPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <h1 className="text-3xl font-semibold">{START.title}</h1>
      <p className="mt-3 text-muted">{START.intro}</p>
      <StartForm />
      <ContinueList />
      <OpenSaved />
    </main>
  );
}
