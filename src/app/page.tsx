import Link from "next/link";
import { button } from "./styles";
import { UI } from "./wording";

// A placeholder until the home page of RR-06, with the way into the report.
export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <h1 className="text-3xl font-semibold sm:text-4xl">{UI.title}</h1>
      <p className="mt-4 text-lg text-muted">{UI.subheading}</p>
      <p className="mt-8">
        <Link href="/start" className={button}>
          {UI.startLink}
        </Link>
      </p>
    </main>
  );
}
