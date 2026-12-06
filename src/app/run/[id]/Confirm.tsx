"use client";

import { useState, type FormEvent } from "react";
import { CONFIRM_RANGE, confirmProblem, failureText, type Mode, type Proposal } from "@/lib/intake/types";
import { button, card, input, link, quietButton } from "../../styles";
import { CONFIRM } from "../../wording";

type Props = {
  mode: Mode;
  proposals: Proposal[];
  /** The user's changes: ticks and removals. */
  onChange: (proposals: Proposal[]) => void;
  /** Checks a domain the user adds. Resolves with the proposal, or a sentence for what went wrong. */
  onAdd: (domain: string, product: string) => Promise<{ proposal: Proposal } | { problem: string }>;
  onConfirm: () => Promise<string | null>;
};

export function Confirm({ mode, proposals, onChange, onAdd, onConfirm }: Props) {
  const range = CONFIRM_RANGE[mode];
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [addProblem, setAddProblem] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const chosen = proposals.filter((p) => p.ticked).length;
  const problem = confirmProblem(mode, chosen);
  const full = chosen >= range.max;

  const tick = (domain: string, ticked: boolean) => onChange(proposals.map((p) => (p.domain === domain ? { ...p, ticked } : p)));
  const remove = (domain: string) => onChange(proposals.filter((p) => p.domain !== domain));

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const domain = String(data.get("domain") ?? "").trim();
    if (!domain) return setAddProblem(CONFIRM.noDomain);
    setAdding(true);
    setAddProblem(null);
    const answer = await onAdd(domain, String(data.get("product") ?? "").trim());
    setAdding(false);
    if ("problem" in answer) return setAddProblem(answer.problem);
    form.reset();
  }

  async function confirm() {
    setConfirming(true);
    setConfirmError(null);
    const error = await onConfirm();
    setConfirming(false);
    setConfirmError(error);
  }

  return (
    <section aria-labelledby="confirm-title" className="mt-10">
      <h2 id="confirm-title" className="text-xl font-semibold">
        {CONFIRM.title}
      </h2>
      <p className="mt-2 text-muted">{mode === "brief" ? CONFIRM.helpBrief : CONFIRM.helpFull}</p>

      {proposals.length === 0 ? <p className="mt-4">{CONFIRM.empty}</p> : null}
      <ul className="mt-4 space-y-3">
        {proposals.map((p) => (
          <li key={p.domain} className={card}>
            <div className="flex items-start justify-between gap-3">
              <label className="flex min-h-11 flex-1 items-start gap-3">
                <input
                  type="checkbox"
                  checked={p.ticked}
                  disabled={!p.check.ok || (full && !p.ticked)}
                  onChange={(event) => tick(p.domain, event.target.checked)}
                  aria-describedby={`why-${p.domain} detail-${p.domain}`}
                  className="mt-1 size-5 shrink-0 accent-accent"
                />
                <span>
                  <span className="font-medium">{p.product}</span>
                  {p.company !== p.product ? <span> by {p.company}</span> : null}
                  <span className="block text-sm wrap-anywhere text-muted">{p.domain}</span>
                </span>
              </label>
              <button type="button" onClick={() => remove(p.domain)} aria-label={CONFIRM.remove(p.product)} className={`${quietButton} shrink-0`}>
                {CONFIRM.removeButton}
              </button>
            </div>
            <p id={`why-${p.domain}`} className="mt-2 text-sm">
              {p.reason}
              {/* A product the AI named that the App Store search found too. One only the App Store found says so in its reason. */}
              {p.appStore && p.origin !== "app_store" ? ` ${CONFIRM.alsoInAppStore(p.appStore.ratingCount)}` : ""}
            </p>
            <p id={`detail-${p.domain}`} className={`mt-1 text-sm ${p.check.ok ? "text-muted" : "font-medium text-danger"}`}>
              {p.check.ok
                ? `${p.check.fallback === "home" ? CONFIRM.homeAnswers : CONFIRM.homeAndProductAnswer}${p.check.note ? ` ${p.check.note}` : ""}`
                : CONFIRM.unusable(failureText(p.check))}
            </p>
            <p className="mt-1 text-sm wrap-anywhere">
              <a href={p.productPage} target="_blank" rel="noopener noreferrer" className={link}>
                {CONFIRM.productPage}: {p.productPage}
              </a>
            </p>
          </li>
        ))}
      </ul>

      <p role="status" className="mt-4 font-medium">
        {CONFIRM.chosen(chosen, problem)}
        {full ? ` ${CONFIRM.atMost(range.max)}` : ""}
      </p>
      <div className="mt-3">
        <button type="button" onClick={confirm} disabled={problem !== null || confirming} className={button}>
          {confirming ? CONFIRM.confirming : CONFIRM.submit}
        </button>
        {confirmError ? (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {confirmError}
          </p>
        ) : null}
      </div>

      <form onSubmit={add} noValidate className="mt-10 border-t border-edge pt-6">
        <h3 className="text-lg font-semibold">{CONFIRM.addTitle}</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="add-domain" className="block font-medium">
              {CONFIRM.domainLabel}
            </label>
            <input id="add-domain" name="domain" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="add-domain-help" className={`${input} mt-1`} />
            <p id="add-domain-help" className="mt-1 text-sm text-muted">
              {CONFIRM.domainHelp}
            </p>
          </div>
          <div>
            <label htmlFor="add-product" className="block font-medium">
              {CONFIRM.productLabel}
            </label>
            <input id="add-product" name="product" type="text" autoComplete="off" className={`${input} mt-1`} />
          </div>
        </div>
        <button type="submit" disabled={adding} className={`${quietButton} mt-4`}>
          {adding ? CONFIRM.adding : CONFIRM.addButton}
        </button>
        {addProblem ? (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {addProblem}
          </p>
        ) : null}
      </form>
    </section>
  );
}
