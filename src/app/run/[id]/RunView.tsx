"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BRIEFS_USED_UP, REPORTS_USED_UP } from "@/lib/intake/dailyCap";
import { AI_SERVICE_UNAVAILABLE, CONFIRM_RANGE, confirmedOf, COUNTRY_NAMES, FREE_CAPACITY_USED_UP, TOKEN_CAP, TOKEN_LIMIT_REACHED, type Proposal } from "@/lib/intake/types";
import { storeAccessCode, storedAccessCode } from "@/lib/run/access";
import { changesOf } from "@/lib/brief/screen";
import type { BattlecardSet } from "@/lib/battlecards/types";
import type { Recheck } from "@/lib/report/types";
import { hasMap } from "@/lib/map/map";
import { placeOf } from "@/lib/report/views";
import { useAddress } from "../../address";
import { createApi } from "@/lib/run/api";
import { createExecutors } from "@/lib/run/executors";
import { openRunStore } from "@/lib/run/idb";
import { asBrief, needsCode } from "@/lib/run/mode";
import { createRunner, StepError, type Lock, type Runner } from "@/lib/run/runner";
import { isSettled, secondsLeft, STEPS, timeLeftText, waitLeftMs } from "@/lib/run/steps";
import { tokensOf, type RunRecord } from "@/lib/run/types";
import { button, card, link, quietButton, title as heading } from "../../styles";
import { CONFIRM, RUN } from "../../wording";
import { BattlecardsControl } from "./BattlecardsControl";
import { CodePrompt } from "./CodePrompt";
import { FactsList } from "./FactsList";
import { HistoryList } from "./HistoryList";
import { RecheckControl } from "./RecheckControl";
import { VoiceList } from "./VoiceList";
import { ReportView } from "./ReportView";
import { Confirm } from "./Confirm";

/** A part of the page that is shown in full while the report is made, and folds away behind its title once the report is done. */
function Fold({ folded, id, title, children }: { folded: boolean; id: string; title: string | null; children: React.ReactNode }) {
  if (!folded)
    return (
      <section aria-labelledby={title ? id : undefined} className={title ? "mt-10" : undefined}>
        {title ? (
          <h2 id={id} className="text-xl font-semibold">
            {title}
          </h2>
        ) : null}
        {children}
      </section>
    );
  return (
    <details className={`no-print mt-6 ${card}`}>
      <summary className="min-h-6 cursor-pointer font-semibold">{title}</summary>
      {children}
    </details>
  );
}

type View = { kind: "loading" } | { kind: "missing" } | { kind: "ready"; run: RunRecord };

/** `battlecards`: may the visitor be offered "Write battlecards" (RR-40)? */
/** The browser's lock of this name, held while the work runs. A second tab waits for the first one, then learns that it waited. */
const oneTab: Lock = <T,>(name: string, work: (waited: boolean) => Promise<T>) =>
  navigator.locks.request(name, { ifAvailable: true }, async (free) => (free ? work(false) : navigator.locks.request(name, () => work(true)))) as Promise<T>;

export function RunView({ id, battlecards }: { id: string; battlecards: boolean }) {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [saved, setSaved] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const runner = useRef<Runner | null>(null);
  const address = useAddress();
  // The report as it is on the screen now, for the actions that wait for an answer (adding a competitor takes a moment).
  const latest = useRef<RunRecord | null>(null);
  // The access code of this tab. The page asks for it when a full report is opened without one.
  const [code, setCode] = useState("");
  const api = useMemo(
    () =>
      createApi({
        code: storedAccessCode,
        // A code the server does not accept is forgotten, so that the page asks for it again.
        onAccessRefused: () => {
          storeAccessCode("");
          setCode("");
        },
      }),
    [],
  );

  const show = useCallback((run: RunRecord) => {
    latest.current = run;
    // The clock is read again at every change, so that a wait that has just begun is counted from now.
    setNow(Date.now());
    setView({ kind: "ready", run });
  }, []);

  useEffect(() => {
    void (async () => {
      const opened = await openRunStore(() => setSaved(false));
      // A record that cannot be read is the same to the person as none: the page says so and offers a new report, and never waits for ever (RR-71).
      const run = await opened.store.get(id).catch(() => undefined);
      setSaved(opened.saved);
      if (!run) return setView({ kind: "missing" });
      // Every change the runner makes is saved and shown. A report opened again goes on from its last finished step.
      runner.current = createRunner({ store: opened.store, executors: createExecutors(api), onChange: show, ...(opened.saved && navigator.locks ? { lock: oneTab } : {}) });
      const kept = storedAccessCode();
      setCode(kept);
      show(run);
      // A full report that has lost its code waits for it: nothing is sent until the user answers.
      if (!needsCode(run, kept)) await runner.current.advance(run);
    })();
  }, [id, api, show]);

  // A step that was stopped for now, with the wait the server named, keeps its button greyed until the wait is over (RR-12, part C): the clock then ticks every second.
  const holding = view.kind === "ready" && STEPS.some((def) => waitLeftMs(view.run.steps[def.id], now) > 0);
  // The time left is worked out from the clock: it is brought up to date every few seconds while something runs.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), holding ? 1_000 : 5_000);
    return () => clearInterval(timer);
  }, [holding]);

  if (view.kind === "loading") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
        <p role="status">{RUN.loading}</p>
      </main>
    );
  }
  if (view.kind === "missing") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
        <h1 className={heading}>{RUN.missingTitle}</h1>
        <p className="mt-3 text-muted">{RUN.missing}</p>
        <p className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/start" className={button}>
            {RUN.startNew}
          </Link>
          <Link href="/samples" className={quietButton}>
            {RUN.readSample}
          </Link>
        </p>
      </main>
    );
  }

  const { run } = view;
  const current = STEPS.find((def) => run.steps[def.id].status === "running");
  const remaining = secondsLeft(run, now);
  const allSettled = STEPS.every((def) => isSettled(run.steps[def.id].status));
  const askForCode = needsCode(run, code);
  const needsAnswer = run.steps.confirm.status === "needs_you" && !askForCode;
  // The facts found so far, in the order the competitors were confirmed.
  const facts = (run.confirmed ?? []).flatMap((c) => run.evidence?.facts[c.domain] ?? []);
  // What changed over time, in the same order.
  const history = (run.confirmed ?? []).flatMap((c) => run.evidence?.history?.[c.domain] ?? []);
  const voice = (run.confirmed ?? []).flatMap((c) => (run.evidence?.reviews?.[c.domain] ? [{ competitor: c.product, domain: c.domain, read: run.evidence.reviews[c.domain], voice: run.evidence.voice?.[c.domain] }] : []));
  const stoppedStep = STEPS.find((def) => run.steps[def.id].status === "failed" || run.steps[def.id].status === "refused");

  /** The user's change is shown at once and saved behind it. */
  function change(proposals: Proposal[]) {
    const next = { ...(latest.current ?? run), proposals };
    show(next);
    void runner.current?.edit(next);
  }

  async function add(domain: string, product: string): Promise<{ proposal: Proposal } | { problem: string }> {
    try {
      const { proposal } = await api.check({ domain, product: product || undefined });
      const shown = latest.current ?? run;
      const known = shown.proposals.find((p) => p.domain === proposal.domain);
      if (known) return { problem: CONFIRM.alreadyListed(known.product) };
      // A competitor added by the user is ticked when it passes its checks, unless the list is already full.
      const room = shown.proposals.filter((p) => p.ticked).length < CONFIRM_RANGE[shown.mode].max;
      change([...shown.proposals, { ...proposal, ticked: proposal.ticked && room }]);
      return { proposal };
    } catch (error) {
      return { problem: error instanceof Error ? error.message : "The check failed. Try again." };
    }
  }

  /** A code goes on as a full report; no code continues as the free brief. A step that stopped is tried again, otherwise the report goes on. */
  async function carryOn(typed: string) {
    const shown = latest.current ?? run;
    const kept = typed.trim();
    storeAccessCode(kept);
    setCode(kept);
    const next = kept ? shown : asBrief(shown);
    if (next !== shown) {
      show(next);
      await runner.current?.edit(next);
    }
    const stopped = STEPS.find((def) => next.steps[def.id].status === "failed" || next.steps[def.id].status === "refused");
    // A step that the server told to wait is not tried again before the wait is over: the code is kept, and the greyed button of the step says when.
    if (stopped && waitLeftMs(next.steps[stopped.id], Date.now()) > 0) return;
    if (stopped) await runner.current?.retry(next, stopped.id);
    else await runner.current?.advance(next);
  }

  function keepCode(typed: string) {
    storeAccessCode(typed);
    setCode(storedAccessCode());
  }

  /** The re-check is saved with the report, in this browser (RR-20, part B6). */
  async function keepRecheck(recheck: Recheck) {
    const shown = latest.current ?? run;
    if (!shown.report) return;
    const next = { ...shown, report: { ...shown.report, recheck } };
    show(next);
    await runner.current?.edit(next);
  }

  /** So are the battlecards (RR-39). */
  async function keepBattlecards(battlecards: BattlecardSet) {
    const shown = latest.current ?? run;
    if (!shown.report) return;
    const next = { ...shown, report: { ...shown.report, battlecards } };
    show(next);
    await runner.current?.edit(next);
  }

  /** Returns a sentence when it could not be done. */
  async function confirm(): Promise<string | null> {
    const shown = latest.current ?? run;
    try {
      const { confirmed } = await api.confirm({ confirmed: shown.proposals.filter((p) => p.ticked).map(confirmedOf) });
      await runner.current?.complete(shown, "confirm", { patch: { confirmed } });
      return null;
    } catch (error) {
      // Only the server's own sentences are shown; a browser's error says nothing a person can act on (RR-71).
      return error instanceof StepError ? error.message : "The step failed. Try again.";
    }
  }

  return (
    <main className={run.report ? "report-page" : "mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10"}>
      {/* Once the report is made, its first page says the idea, the kind and the countries, and none of this is printed: the print starts with that page. */}
      {/* Once the report is made, its answer is the page's headline, and these lines stand quietly above it. */}
      <div className={run.report ? "no-print mb-3 text-sm text-muted" : undefined}>
        {run.report ? null : <h1 className={heading}>{RUN.title}</h1>}
        {!run.report ? (
          <>
            <p className="mt-4 text-sm font-medium text-muted">{RUN.ideaLabel}</p>
            <p className="mt-1 text-lg wrap-anywhere">{run.idea}</p>
            <p className="mt-2 text-sm text-muted">
              {run.mode === "brief" ? RUN.brief : RUN.full} · {run.countries.map((code) => COUNTRY_NAMES[code]).join(", ")}
            </p>
          </>
        ) : null}
        {!saved ? <p className="mt-3 text-sm font-medium">{RUN.noStorage}</p> : null}

        <p role="status" className={run.report ? "status-line font-medium" : "status-line mt-6 font-medium"}>
          {askForCode ? RUN.codeNeeded : current ? RUN.current(current.label) : run.report ? RUN.ready : allSettled ? RUN.nothingMoreBuilt : needsAnswer ? RUN.needsYou : stoppedStep ? (run.steps[stoppedStep.id].message === TOKEN_LIMIT_REACHED ? RUN.stoppedAtLimit(stoppedStep.label) : RUN.stoppedAt(stoppedStep.label, run.steps[stoppedStep.id].status === "refused")) : ""}
        </p>
        {run.openedFromFile ? (
          <p className="mt-1 text-sm text-muted">{RUN.openedFromFile}</p>
        ) : (
          <p className="status-line mt-1 text-sm text-muted">
            {RUN.tokens(tokensOf(run), TOKEN_CAP[run.mode])}
            {!allSettled ? ` · ${timeLeftText(remaining)}` : ""}
          </p>
        )}
      </div>

      {askForCode ? <CodePrompt onCarryOn={carryOn} /> : null}
      {needsAnswer ? <Confirm mode={run.mode} proposals={run.proposals} onChange={change} onAdd={add} onConfirm={confirm} /> : null}

      {run.report ? (
        <ReportView
          report={run.report}
          meta={<RecheckControl run={run} api={api} code={code} onCode={keepCode} onFound={keepRecheck} />}
          writing={<BattlecardsControl offered={battlecards} run={run} api={api} code={code} onCode={keepCode} onWritten={keepBattlecards} />}
        />
      ) : null}

      {/* Under a finished report these keep the width of its evidence, and stand under its first view only (RR-24). */}
      <div className={run.report ? `report-body${placeOf(address, changesOf(run.report).length > 0, hasMap(run.report)).view === "brief" ? "" : " view-off"}` : undefined}>
        {/* While the report is made the steps are shown; once it is done they fold away, and a reader can still open them. */}
        <Fold folded={Boolean(run.report)} id="progress" title={run.report ? RUN.progressNote : RUN.progress}>
          <ol className="mt-4 space-y-3">
            {STEPS.map((def, i) => {
              const state = run.steps[def.id];
              const stopped = state.status === "failed" || state.status === "refused";
              const waitLeft = waitLeftMs(state, now);
              const quiet = state.status === "not_built" || state.status === "skipped";
              return (
                <li key={def.id} className={card}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="font-medium">
                      {i + 1}. {def.label}
                    </h3>
                    <span className={`meta text-sm font-medium ${stopped ? "text-danger" : "text-muted"}`}>{RUN.status[state.status]}</span>
                  </div>
                  {state.message && !quiet ? <p className={`mt-2 text-sm ${stopped ? "font-medium text-danger" : ""}`}>{state.message}</p> : null}
                  {!quiet && state.status !== "waiting" ? (
                    <p className="mt-2 text-sm text-muted">
                      {RUN.sources(state.sources.length)} · {RUN.stepTokens(state.tokens)}
                    </p>
                  ) : null}
                  {state.sources.length > 0 ? (
                    <details className="mt-2 text-sm">
                      <summary className="min-h-6 cursor-pointer">{RUN.showSources}</summary>
                      <ul className="mt-2 space-y-1">
                        {state.sources.map((source) => (
                          <li key={source.url} className="wrap-anywhere">
                            {source.what}:{" "}
                            <a href={source.url} target="_blank" rel="noopener noreferrer" className={link}>
                              {source.url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                  {/* While the page asks for the code, the button under it carries on (and tries a stopped step again), so that nothing is sent without the code. */}
                  {stopped && !askForCode && state.message !== TOKEN_LIMIT_REACHED ? (
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                      {/* Greyed, and saying when, while the wait that the server named is not over (RR-12, part C). No wait named: it works at once, as before. */}
                      <button type="button" disabled={waitLeft > 0} onClick={() => void runner.current?.retry(run, def.id)} className={button}>
                        {state.status === "refused" ? (waitLeft > 0 ? RUN.retryIn(waitLeft) : RUN.retryLater) : RUN.retry}
                      </button>
                      {state.message === FREE_CAPACITY_USED_UP || state.message === REPORTS_USED_UP || state.message === BRIEFS_USED_UP || state.message === AI_SERVICE_UNAVAILABLE ? (
                        <Link href="/samples" className={link}>
                          {RUN.readSample}
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </Fold>

        {/* What each step found, in detail. Folded away once the report is made, which shows the same things by competitor. */}
        <Fold folded={Boolean(run.report)} id="evidence" title={run.report ? RUN.evidenceNote : null}>
          {history.length > 0 ? <HistoryList outcomes={history} /> : null}

          {facts.length > 0 ? <FactsList outcomes={facts} /> : null}

          {voice.length > 0 ? <VoiceList items={voice} /> : null}
        </Fold>

        {run.confirmed ? (
          <section aria-labelledby="chosen" className={run.report ? "no-print mt-10" : "mt-10"}>
            <h2 id="chosen" className="text-xl font-semibold">
              {CONFIRM.confirmedTitle}
            </h2>
            <ul className="mt-4 space-y-2">
              {run.confirmed.map((c) => (
                <li key={c.domain} className="wrap-anywhere">
                  <span className="font-medium">{c.product}</span> <span className="text-muted">{c.domain}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
