"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { storeAccessCode } from "@/lib/run/access";
import { button, card, input, quietButton } from "./styles";
import { HOME } from "./wording";

/** The ways in from the home page. Starting a free brief forgets any code held in the page; the code of a full report is held for the page only (src/lib/run/access.ts). */
export function HomeActions() {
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
    <>
      <div className="mt-8 flex flex-col gap-4 sm:flex-row">
        <div className="sm:flex-1">
          <Link href="/start" onClick={() => storeAccessCode("")} className={`${button} w-full`}>
            {HOME.freeBrief}
          </Link>
          <p className="mt-2 text-sm text-muted">{HOME.freeBriefHelp}</p>
        </div>
        <div className="sm:flex-1">
          <Link href="/samples" className={`${quietButton} w-full`}>
            {HOME.sample}
          </Link>
          <p className="mt-2 text-sm text-muted">{HOME.sampleHelp}</p>
        </div>
      </div>

      <section aria-labelledby="full-title" className={`${card} mt-10`}>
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
          <button type="submit" className={`${button} mt-3`}>
            {HOME.fullSubmit}
          </button>
        </form>
      </section>
    </>
  );
}
