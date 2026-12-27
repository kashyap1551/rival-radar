"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { COUNTRY_NAMES, countriesProblem, IDEA_MAX, ideaProblem, isCountry } from "@/lib/intake/types";
import { COUNTRIES } from "@/lib/report/types";
import { storeAccessCode, storedAccessCode } from "@/lib/run/access";
import { COULD_NOT_REACH } from "@/lib/run/api";
import { openRunStore } from "@/lib/run/idb";
import { newRun, newRunId } from "@/lib/run/runner";
import { AccessCodeWhere } from "../AccessCodeWhere";
import { button, input } from "../styles";
import { START } from "../wording";

const noSubscription = () => () => undefined;

export function StartForm() {
  const router = useRouter();
  const [idea, setIdea] = useState("");
  const [problems, setProblems] = useState<{ idea?: string; countries?: string }>({});
  const [starting, setStarting] = useState(false);
  const [saveProblem, setSaveProblem] = useState(false);
  const [offline, setOffline] = useState(false);
  const ideaRef = useRef<HTMLTextAreaElement>(null);
  const firstCountry = useRef<HTMLInputElement>(null);
  // The code kept on this device: nothing on the server, "" until the page is in the browser.
  const saved = useSyncExternalStore(noSubscription, storedAccessCode, () => "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const countries = data.getAll("country").map(String).filter(isCountry);
    const found = { idea: ideaProblem(idea) ?? undefined, countries: countriesProblem(countries) ?? undefined };
    setProblems(found);
    if (found.idea || found.countries) {
      (found.idea ? ideaRef : firstCountry).current?.focus();
      return;
    }
    // Without a connection the report's page cannot be fetched, and the browser would show its own offline page: the idea stays here instead (RR-71).
    setOffline(!navigator.onLine);
    if (!navigator.onLine) return;
    setStarting(true);
    setSaveProblem(false);
    const code = String(data.get("code") ?? "").trim();
    storeAccessCode(code);
    const run = newRun({ id: newRunId(), idea, countries, mode: code ? "full" : "brief", now: Date.now() });
    try {
      const { store } = await openRunStore();
      await store.put(run);
    } catch {
      // The button is not left on "Starting" with nothing happening (RR-25, SILENT-2).
      setStarting(false);
      setSaveProblem(true);
      return;
    }
    router.push(`/run/${run.id}`);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <div>
        <label htmlFor="idea" className="block font-medium">
          {START.ideaLabel}
        </label>
        <p id="idea-help" className="mt-1 text-sm text-muted">
          {START.ideaHelp}
        </p>
        <textarea
          id="idea"
          name="idea"
          ref={ideaRef}
          value={idea}
          onChange={(event) => setIdea(event.target.value)}
          rows={5}
          aria-describedby={`idea-help idea-count${problems.idea ? " idea-problem" : ""}`}
          aria-invalid={problems.idea ? true : undefined}
          className={`${input} mt-2`}
        />
        <p id="idea-count" className={`mt-1 text-sm ${[...idea.trim()].length > IDEA_MAX ? "text-danger" : "text-muted"}`}>
          {START.ideaCount([...idea.trim()].length)}
        </p>
        {problems.idea ? (
          <p id="idea-problem" role="alert" className="mt-1 text-sm font-medium text-danger">
            {problems.idea}
          </p>
        ) : null}
      </div>

      <fieldset aria-describedby={problems.countries ? "countries-problem" : undefined}>
        <legend className="font-medium">{START.countriesLegend}</legend>
        <p className="mt-1 text-sm text-muted">{START.countriesHelp}</p>
        <div className="mt-2 space-y-1">
          {COUNTRIES.map((code, i) => (
            <label key={code} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="country" value={code} ref={i === 0 ? firstCountry : undefined} className="size-5 accent-ink" />
              {COUNTRY_NAMES[code]}
            </label>
          ))}
        </div>
        {problems.countries ? (
          <p id="countries-problem" role="alert" className="mt-1 text-sm font-medium text-danger">
            {problems.countries}
          </p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="code" className="block font-medium">
          {START.codeLabel}
        </label>
        <p id="code-help" className="mt-1 text-sm text-muted">
          {START.codeHelp} <AccessCodeWhere />
        </p>
        <input id="code" name="code" type="password" autoComplete="off" key={saved} defaultValue={saved} aria-describedby="code-help" className={`${input} mt-2`} />
      </div>

      {offline ? (
        <p role="alert" className="font-medium text-danger">
          {COULD_NOT_REACH}
        </p>
      ) : null}
      {saveProblem ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {START.saveFailed}
        </p>
      ) : null}

      <button type="submit" disabled={starting} className={button}>
        {starting ? START.starting : START.submit}
      </button>
    </form>
  );
}
