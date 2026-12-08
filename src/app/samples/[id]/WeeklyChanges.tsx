"use client";

import { useEffect, useState } from "react";
import { dateInWords } from "@/lib/facts/words";
import { statusOf } from "@/lib/recheck/status";
import { CHANGES_URL, parseChanges, WEEKLY_PROBLEM, type Changes, type CompetitorChanges } from "@/lib/weekly/types";
import { card } from "../../styles";
import { WEEKLY_VIEW as WORDS } from "../../wording";
import { PageResult } from "../../run/[id]/RecheckResults";

// "What changed this week" on a sample page (RR-21, part C): what public/samples/changes.json holds for this sample, and nothing else. Screen only. If the file is missing or broken
// the section says so, and the report on the page is as it would be without it.

export type WeeklyView = { kind: "loading" } | { kind: "unavailable" } | { kind: "ready"; changes: Changes };

function Competitor({ competitor, pages }: CompetitorChanges) {
  const all = (test: (page: CompetitorChanges["pages"][number]) => boolean) => pages.length > 0 && pages.every(test);
  const oneLine = all((p) => statusOf(p) === "same" && !p.cut) ? WORDS.noChange : all((p) => p.problem === WEEKLY_PROBLEM.first) ? WEEKLY_PROBLEM.first : null;
  return (
    <div className="mt-4" data-competitor={competitor}>
      <h3 className="font-medium">{competitor}</h3>
      {oneLine ? <p className="mt-1 text-sm">{oneLine}</p> : pages.map((page) => <PageResult key={page.page} page={page} />)}
    </div>
  );
}

export function WeeklySection({ id, view }: { id: string; view: WeeklyView }) {
  const ranAt = view.kind === "ready" ? view.changes.ranAt : null;
  const sample = view.kind === "ready" ? view.changes.samples.find((s) => s.id === id) : undefined;
  return (
    <section id="weekly" aria-labelledby="h-weekly" className={`${card} mt-6`}>
      <h2 id="h-weekly" className="section-name text-xl font-semibold">
        {WORDS.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{WORDS.intro}</p>
      {view.kind === "loading" ? <p className="mt-3 text-sm">{WORDS.loading}</p> : null}
      {view.kind === "unavailable" ? <p className="mt-3 text-sm">{WORDS.unavailable}</p> : null}
      {view.kind === "ready" && !(ranAt && sample) ? <p className="mt-3 text-sm">{WORDS.never}</p> : null}
      {ranAt && sample ? (
        <>
          <p className="mt-3 text-sm font-medium">{WORDS.last(dateInWords(ranAt))}</p>
          {sample.competitors.map((competitor) => (
            <Competitor key={competitor.domain} {...competitor} />
          ))}
        </>
      ) : null}
    </section>
  );
}

export function WeeklyChanges({ id }: { id: string }) {
  const [view, setView] = useState<WeeklyView>({ kind: "loading" });

  useEffect(() => {
    let current = true;
    void (async () => {
      let next: WeeklyView = { kind: "unavailable" };
      try {
        const response = await fetch(CHANGES_URL, { cache: "no-store" });
        const read = response.ok ? parseChanges(await response.text()) : null;
        if (read?.ok) next = { kind: "ready", changes: read.changes };
      } catch {
        // Said by the section itself.
      }
      if (current) setView(next);
    })();
    return () => {
      current = false;
    };
  }, []);

  return <WeeklySection id={id} view={view} />;
}
