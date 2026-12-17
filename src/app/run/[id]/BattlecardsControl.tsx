"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { canMakeBattlecards, writeBattlecards } from "@/lib/battlecards/run";
import type { BattlecardSet } from "@/lib/battlecards/types";
import { dateInWords } from "@/lib/facts/words";
import { BATTLECARDS_USED_UP } from "@/lib/intake/dailyCap";
import type { BattlecardsApi } from "@/lib/run/api";
import type { RunRecord } from "@/lib/run/types";
import { AccessCodeWhere } from "../../AccessCodeWhere";
import { input, link, quietButton } from "../../styles";
import { PLAYCARD_VIEW as WORDS, RUN } from "../../wording";
import { PLAYCARDS_ID } from "./Playcards";

// "Write battlecards" on a full report the visitor made (RR-39). It asks for the access code when the tab does not hold it. When it is done, the page moves to what was written.

type Props = {
  /** The server says whether battlecards can be written: their step runs on Claude and its key is set (RR-40). Otherwise there is no button. */
  offered: boolean;
  run: RunRecord;
  api: BattlecardsApi;
  /** The access code this tab holds, and how to keep a typed one. */
  code: string;
  onCode: (code: string) => void;
  onWritten: (set: BattlecardSet) => Promise<void>;
};

/** To the top of what was written, so that the click shows its result where the reader is looking (RR-25). */
function show() {
  const heading = document.querySelector<HTMLElement>(`#${PLAYCARDS_ID} h2`);
  heading?.scrollIntoView();
  heading?.focus({ preventScroll: true });
}

export function BattlecardsControl({ offered, run, api, code, onCode, onWritten }: Props) {
  const [working, setWorking] = useState<{ done: number; total: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const possible = useMemo(() => canMakeBattlecards(run), [run]);
  const written = run.report?.battlecards;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canMakeBattlecards(run)) return;
    const typed = new FormData(event.currentTarget).get("code");
    if (typed !== null) onCode(String(typed));
    setProblem(null);
    setWorking({ done: 0, total: 0 });
    try {
      await onWritten(await writeBattlecards(run, api, { id: crypto.randomUUID(), now: () => Date.now(), onProgress: (done, total) => setWorking({ done, total }) }));
      // After the new cards have been drawn.
      requestAnimationFrame(() => requestAnimationFrame(show));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : RUN.retry);
    }
    setWorking(null);
  }

  if (run.mode !== "full") return null;
  // Cards that are already written stay readable, with no button to write them.
  const already = written ? (
    <p className="mt-1 text-sm text-muted">
      {WORDS.written(dateInWords(written.madeAt))}{" "}
      <button type="button" className={link} onClick={show}>
        {WORDS.see}
      </button>
    </p>
  ) : null;
  if (!offered) return already ? <div className="no-print mt-6">{already}</div> : null;
  if (run.openedFromFile) return written ? null : <p className="no-print mt-6 text-sm text-muted">{WORDS.fromFile}</p>;
  if (!possible) return null;
  return (
    <div className="no-print mt-6">
      <form onSubmit={submit} noValidate>
        {!code ? (
          <div className="mb-2 max-w-xs">
            <label htmlFor="battlecards-code" className="block text-sm font-medium">
              {WORDS.codeLabel}
            </label>
            <input id="battlecards-code" name="code" type="password" autoComplete="off" aria-describedby="battlecards-code-where" className={`${input} mt-1`} />
            <p id="battlecards-code-where" className="mt-1 text-sm text-muted">
              <AccessCodeWhere />
            </p>
          </div>
        ) : null}
        <button type="submit" disabled={working !== null} className={quietButton}>
          {written ? WORDS.again : WORDS.write}
        </button>
        <p className="mt-1 text-sm text-muted">{WORDS.help}</p>
      </form>
      <div role="status" className="text-sm">
        {working && working.total > 0 ? <p className="status-line mt-1">{working.done < working.total ? WORDS.working(working.done, working.total) : WORDS.looking}</p> : null}
        {problem ? (
          <p className="mt-1 font-medium text-danger">
            {problem}{" "}
            {problem === BATTLECARDS_USED_UP ? (
              <Link href="/samples" className={link}>
                {RUN.readSample}
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
      {already}
    </div>
  );
}
