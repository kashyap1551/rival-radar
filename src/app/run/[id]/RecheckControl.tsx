"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { dateInWords } from "@/lib/facts/words";
import { RECHECKS_USED_UP } from "@/lib/intake/dailyCap";
import { canRecheck, recheckReport } from "@/lib/recheck/run";
import type { Recheck } from "@/lib/report/types";
import type { RecheckApi } from "@/lib/run/api";
import type { RunRecord } from "@/lib/run/types";
import { AccessCodeWhere } from "../../AccessCodeWhere";
import { input, link, quietButton } from "../../styles";
import { RECHECK_VIEW as WORDS, RUN } from "../../wording";

// The "Re-check now" of a report the visitor made (RR-20, part B1 and B2). A full report asks for the access code when the tab does not hold it; a free brief needs none.

type Props = {
  run: RunRecord;
  api: RecheckApi;
  /** The access code this tab holds, and how to keep a typed one. */
  code: string;
  onCode: (code: string) => void;
  onFound: (recheck: Recheck) => Promise<void>;
};

export function RecheckControl({ run, api, code, onCode, onFound }: Props) {
  const [working, setWorking] = useState<{ done: number; total: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const last = run.report?.recheck;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = new FormData(event.currentTarget).get("code");
    if (typed !== null) onCode(String(typed));
    setProblem(null);
    setWorking({ done: 0, total: 0 });
    try {
      await onFound(await recheckReport(run, api, { id: crypto.randomUUID(), now: () => Date.now(), onProgress: (done, total) => setWorking({ done, total }) }));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : RUN.retry);
    }
    setWorking(null);
  }

  if (!run.openedFromFile && !canRecheck(run)) return null;
  return (
    <div className="mt-3">
      {run.openedFromFile ? (
        <p className="text-sm text-muted">{WORDS.fromFile}</p>
      ) : (
        <form onSubmit={submit} noValidate>
          {run.mode === "full" && !code ? (
            <div className="mb-2 max-w-xs">
              <label htmlFor="recheck-code" className="block text-sm font-medium">
                {WORDS.codeLabel}
              </label>
              <input id="recheck-code" name="code" type="password" autoComplete="off" aria-describedby="recheck-code-where" className={`${input} mt-1`} />
              <p id="recheck-code-where" className="mt-1 text-sm text-muted">
                <AccessCodeWhere />
              </p>
            </div>
          ) : null}
          <button type="submit" disabled={working !== null} className={quietButton}>
            {WORDS.button}
          </button>
          <p className="mt-1 text-sm text-muted">{WORDS.help}</p>
        </form>
      )}
      <div role="status" className="text-sm">
        {working && working.total > 0 ? <p className="status-line mt-1">{WORDS.working(working.done, working.total)}</p> : null}
        {problem ? (
          <p className="mt-1 font-medium text-danger">
            {problem}{" "}
            {problem === RECHECKS_USED_UP ? (
              <Link href="/samples" className={link}>
                {RUN.readSample}
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
      {last ? (
        <p className="meta mt-1 text-sm text-muted">
          {WORDS.last(dateInWords(last.checkedAt))}{" "}
          <a href="#recheck" className={link}>
            {WORDS.see}
          </a>
        </p>
      ) : null}
    </div>
  );
}
