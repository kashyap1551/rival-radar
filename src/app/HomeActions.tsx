"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { storeAccessCode } from "@/lib/run/access";
import { AccessCodeWhere, MailText } from "./AccessCodeWhere";
import { button, card, input, link, quietButton } from "./styles";
import { FOOTER, FRAME, HOME } from "./wording";

// The ways in from the home page. Starting a free brief forgets any code held in the page; the code of a full report is held for the page only (src/lib/run/access.ts).

const forget = () => storeAccessCode("");

/** The header's way to start. */
export const StartLink = () => (
  <Link href="/start" onClick={forget} className={`${button} home-start`}>
    {FRAME.newReport}
  </Link>
);

export function HeroActions() {
  return (
    <div className="hero-actions">
      {/* RR-66 (UX-1): the three ways in stand in one row, with no line under any one of them. Below them, one note that says what opens without a code, one line of other links, and the still-being-built line. */}
      <div className="hero-buttons">
        <Link href="/start" onClick={forget} className={`${button} home-big`}>
          {HOME.freeBrief}
        </Link>
        <Link href="/samples" className={`${quietButton} home-big`}>
          {HOME.sample}
        </Link>
        <a href="#full" className={`${quietButton} home-big`}>
          {HOME.fullSubmit}
        </a>
      </div>
      <MailText text={HOME.heroNote} className="hero-note" />
      <p className="hero-building">{FOOTER.building}</p>
      <p className="hero-links">
        <a href={HOME.githubHref} className={link} rel="noopener">
          {HOME.github}
        </a>
        <Link href="/plans" className={link}>
          {FRAME.plans}
        </Link>
        <a href={FOOTER.href} className={link} rel="noopener">
          {FOOTER.link}
        </a>
      </p>
    </div>
  );
}

/** The last call, at the foot of the home page. */
export const LastCall = () => (
  <Link href="/start" onClick={forget} className={`${button} home-big`}>
    {HOME.freeBrief}
  </Link>
);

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
        {HOME.fullHelp} <AccessCodeWhere />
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
