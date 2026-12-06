import Link from "next/link";
import { HomeActions } from "./HomeActions";
import { link } from "./styles";
import { HOME, UI } from "./wording";

// The home page (RR-06, part D3): what the product does in two sentences, a free brief, the sample reports, and a place for the access code of a full report. The wording is approved by the reviewer (2026-12-07, RR-06 approved in RR-07).
export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <h1 className="text-3xl font-semibold sm:text-4xl">{UI.title}</h1>
      <p className="mt-4 text-xl font-medium">{HOME.headline}</p>
      <p className="mt-3 text-lg text-muted">{HOME.lead}</p>
      <HomeActions />
      <p className="mt-10 text-sm">
        <Link href="/plans" className={link}>
          {HOME.plans}
        </Link>
      </p>
    </main>
  );
}
