"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { parseReportFile, runFromReport } from "@/lib/report/file";
import { openRunStore } from "@/lib/run/idb";
import { newRunId } from "@/lib/run/runner";
import { input } from "../styles";
import { OPEN_SAVED } from "../wording";

/** "Open a saved report" (RR-05, part E1): a JSON file saved from a report is checked with the schema and, if it is whole, opened as a finished report. A broken or old file is refused with a sentence. */
export function OpenSaved() {
  const router = useRouter();
  const field = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function open(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setBusy(true);
    try {
      const opened = parseReportFile(await file.text());
      if (!opened.ok) return setProblem(opened.message);
      const run = runFromReport(opened.report, newRunId(), Date.now());
      const { store } = await openRunStore();
      await store.put(run);
      router.push(`/run/${run.id}`);
    } catch {
      setProblem(OPEN_SAVED.unreadable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="open-saved" className="mt-14 border-t border-edge pt-8">
      <h2 id="open-saved" className="text-xl font-semibold">
        {OPEN_SAVED.title}
      </h2>
      <p className="mt-2 text-sm text-muted">{OPEN_SAVED.help}</p>
      <label htmlFor={field} className="mt-4 block text-sm font-medium">
        {OPEN_SAVED.label}
      </label>
      <input id={field} type="file" accept="application/json,.json" disabled={busy} onChange={(event) => void open(event.target.files?.[0])} className={`${input} mt-1`} aria-describedby={problem ? `${field}-problem` : undefined} />
      {busy ? <p role="status" className="mt-2 text-sm">{OPEN_SAVED.opening}</p> : null}
      {problem ? (
        <p id={`${field}-problem`} role="alert" className="mt-2 text-sm font-medium text-danger">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
