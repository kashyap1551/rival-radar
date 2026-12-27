"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openRunStore } from "@/lib/run/idb";
import { isSettled } from "@/lib/run/steps";
import { STEP_IDS, type RunRecord } from "@/lib/run/types";
import { card, link } from "../styles";
import { RUN, START } from "../wording";

/** Where a report stands, in a few words. */
function standing(run: RunRecord): string {
  const states = STEP_IDS.map((id) => run.steps[id].status);
  if (states.includes("failed") || states.includes("refused")) return RUN.status.refused;
  if (states.includes("needs_you")) return RUN.status.needs_you;
  return states.every(isSettled) ? RUN.status.done : RUN.status.running;
}

export function ContinueList() {
  const [state, setState] = useState<{ runs: RunRecord[]; saved: boolean; unreadable: number } | null>(null);

  useEffect(() => {
    let alive = true;
    void openRunStore().then(async ({ store, saved }) => {
      const runs = (await store.list()).slice(0, 5);
      if (alive) setState({ runs, saved, unreadable: store.unreadable?.() ?? 0 });
    });
    return () => {
      alive = false;
    };
  }, []);

  // The menu's "Your reports" leads here before the list has been read, so the page is moved once the list stands (RR-75).
  useEffect(() => {
    if (state && window.location.hash === "#your-reports") document.getElementById("your-reports")?.scrollIntoView();
  }, [state]);

  if (!state) return null;
  if (!state.saved) return <p className="mt-6 text-sm text-muted">{START.noStorage}</p>;
  if (state.runs.length === 0 && state.unreadable === 0) return null;
  return (
    <section aria-labelledby="your-reports" className={`${card} mt-4`}>
      <h2 id="your-reports" className="font-semibold">
        {START.continueTitle}
      </h2>
      <p className="mt-2 text-sm text-muted">{START.continueIntro}</p>
      {state.unreadable > 0 ? <p className="mt-2 text-sm">{START.unreadableSaved(state.unreadable)}</p> : null}
      <ul className="mt-4 space-y-3">
        {state.runs.map((run) => (
          <li key={run.id}>
            <Link href={`/run/${run.id}`} className={link}>
              {run.idea.length > 80 ? `${run.idea.slice(0, 80)}…` : run.idea}
            </Link>
            <span className="block text-sm text-muted">{standing(run)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
