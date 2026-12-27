import type { Metadata } from "next";
import Link from "next/link";
import { AccessCodeWhere } from "../AccessCodeWhere";
import { button, card, link, pill, quietButton, title } from "../styles";
import { share } from "../share";
import { HOME, PLANS, UI } from "../wording";

export const metadata: Metadata = share(`${PLANS.title} - ${UI.title}`, "/plans");

// The plans page (RR-06, part D4): the planned plans and prices of docs/PRD.md section 3, clearly marked as planned. There are no payments in version 1: nothing here can be bought.
export default function Plans() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className={title}>{PLANS.title}</h1>
      <p className="mt-3 text-muted">{PLANS.intro}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {PLANS.plans.map((plan) => (
          <li key={plan.id} className={`${card} flex flex-col`}>
            <h2 className="font-semibold">{plan.name}</h2>
            <p className="stat-number">{plan.price}</p>
            <p className="mt-1">
              <span className={pill}>{plan.id === "free" ? PLANS.today : PLANS.planned}</span>
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
              {plan.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">{PLANS.note}</p>
      {/* RR-63: the full report is not for sale yet, but a visitor with the access code can have one; this says where the code is. */}
      <p className="mt-2 text-sm text-muted">
        {HOME.fullHelp} <AccessCodeWhere />{" "}
        <Link href="/#full" className={link}>
          {HOME.fullTitle}
        </Link>
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/start" className={button}>
          {PLANS.start}
        </Link>
        <Link href="/samples" className={quietButton}>
          {PLANS.samples}
        </Link>
      </div>
    </main>
  );
}
