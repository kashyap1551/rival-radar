"use client";

import { useState, type FormEvent } from "react";
import { AccessCodeWhere } from "../../AccessCodeWhere";
import { button, card, input } from "../../styles";
import { RUN } from "../../wording";

// A full report opened in a tab that does not have the access code asks for it (RR-02, answer 2). A code goes on as a full report; an
// empty field continues as the free brief. The sentence that explains this is the page's status line, above.

export function CodePrompt({ onCarryOn }: { onCarryOn: (code: string) => Promise<void> }) {
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    setWorking(true);
    await onCarryOn(code);
    setWorking(false);
  }

  return (
    <form onSubmit={submit} noValidate className={`${card} mt-6`}>
      <label htmlFor="resume-code" className="block font-medium">
        {RUN.codeLabel}
      </label>
      <input id="resume-code" name="code" type="password" autoComplete="off" aria-describedby="resume-code-where" className={`${input} mt-1`} />
      <p id="resume-code-where" className="mt-1 text-sm text-muted">
        <AccessCodeWhere />
      </p>
      <button type="submit" disabled={working} className={`${button} mt-3`}>
        {RUN.carryOn}
      </button>
    </form>
  );
}
