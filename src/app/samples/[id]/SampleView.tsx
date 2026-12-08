"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dateInWords } from "@/lib/facts/words";
import { parseReportFile } from "@/lib/report/file";
import type { Report } from "@/lib/report/types";
import { sampleFile } from "@/lib/samples/list";
import { link, quietButton, title as heading } from "../../styles";
import { SAMPLES_VIEW } from "../../wording";
import { ReportView } from "../../run/[id]/ReportView";
import { WeeklyChanges } from "./WeeklyChanges";

type View = { kind: "loading" } | { kind: "missing" } | { kind: "broken" } | { kind: "ready"; report: Report };

/**
 * A sample report (RR-06, part D5): the saved file of public/samples is read and shown as the report page shows a report. It is read-only. Nothing is sent to a step route and no AI is
 * used: the page asks for static files only: the report, checked like any saved report (src/lib/report/file.ts), and the weekly check of its competitors' pages (RR-21).
 */
export function SampleView({ id, title }: { id: string; title: string }) {
  const [view, setView] = useState<View>({ kind: "loading" });

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const response = await fetch(sampleFile(id), { cache: "no-store" });
        if (!current) return;
        if (response.status === 404) return setView({ kind: "missing" });
        const opened = response.ok ? parseReportFile(await response.text()) : null;
        if (current) setView(opened?.ok ? { kind: "ready", report: opened.report } : { kind: "broken" });
      } catch {
        if (current) setView({ kind: "broken" });
      }
    })();
    return () => {
      current = false;
    };
  }, [id]);

  const wide = view.kind === "ready";
  return (
    <main className={wide ? "report-page" : "mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10"}>
      <p className="no-print text-sm">
        <Link href="/samples" className={link}>
          {SAMPLES_VIEW.all}
        </Link>
      </p>
      {/* Once the report is here, its own answer is the headline and the title stands under it. */}
      {wide ? null : <h1 className={`no-print mt-3 ${heading}`}>{title}</h1>}
      {view.kind === "loading" ? <p role="status" className="mt-4">{SAMPLES_VIEW.loading}</p> : null}
      {view.kind === "missing" ? (
        <>
          <p role="status" className="mt-4">{SAMPLES_VIEW.notPublished}</p>
          <p className="mt-6">
            <Link href="/samples" className={quietButton}>
              {SAMPLES_VIEW.all}
            </Link>
          </p>
        </>
      ) : null}
      {view.kind === "broken" ? (
        <p role="alert" className="mt-4 font-medium text-danger">
          {SAMPLES_VIEW.broken}
        </p>
      ) : null}
      {view.kind === "ready" ? (
        <>
          <ReportView
            report={view.report}
            startup={title}
            underAnswer={<WeeklyChanges id={id} />}
            meta={
              <p role="status" className="status-line mt-2 text-sm font-medium">
                {SAMPLES_VIEW.banner(dateInWords(view.report.createdAt))}
              </p>
            }
          />
          <p className="no-print report-body mt-10">
            <Link href="/start" className={quietButton}>
              {SAMPLES_VIEW.start}
            </Link>
          </p>
        </>
      ) : null}
    </main>
  );
}
