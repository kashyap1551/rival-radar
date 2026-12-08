"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { storeAccessCode } from "@/lib/run/access";
import { button, card, input, quietButton } from "./styles";
import { FRAME, HOME } from "./wording";

// The ways in from the home page. Starting a free brief forgets any code held in the page; the code of a full report is held for the page only (src/lib/run/access.ts).

const forget = () => storeAccessCode("");

/** The header's way to start. */
export const StartLink = () => (
  <Link href="/start" onClick={forget} className={`${button} home-start`}>
    {FRAME.newBrief}
  </Link>
);

export function HeroActions() {
  return (
    <div className="mx-auto mt-8 grid w-full max-w-2xl gap-4 px-4 text-center sm:grid-cols-2">
      <div>
        <Link href="/start" onClick={forget} className={`${button} home-big w-full sm:w-auto`}>
          {HOME.freeBrief}
        </Link>
        <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{HOME.freeBriefHelp}</p>
      </div>
      <div>
        <Link href="/samples" className={`${quietButton} home-big w-full sm:w-auto`}>
          {HOME.sample}
        </Link>
        <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{HOME.sampleHelp}</p>
      </div>
    </div>
  );
}

export function AccessCard() {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);

  function startFull(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    if (!code) return setProblem(HOME.codeMissing);
    storeAccessCode(code);
    router.push("/start");
  }

  return (
    <section id="full" aria-labelledby="full-title" className={card}>
      <h2 id="full-title" className="text-lg font-semibold">
        {HOME.fullTitle}
      </h2>
      <p id="full-help" className="mt-1 text-sm text-muted">
        {HOME.fullHelp}
      </p>
      <form onSubmit={startFull} noValidate className="mt-4">
        <label htmlFor="home-code" className="block font-medium">
          {HOME.codeLabel}
        </label>
        <input id="home-code" name="code" type="password" autoComplete="off" aria-describedby={`full-help${problem ? " home-code-problem" : ""}`} aria-invalid={problem ? true : undefined} className={`${input} mt-1`} />
        {problem ? (
          <p id="home-code-problem" role="alert" className="mt-1 text-sm font-medium text-danger">
            {problem}
          </p>
        ) : null}
        <button type="submit" className={`${quietButton} mt-3`}>
          {HOME.fullSubmit}
        </button>
      </form>
    </section>
  );
}
