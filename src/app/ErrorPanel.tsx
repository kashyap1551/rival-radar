import type { ReactNode } from "react";
import { card, title as heading } from "./styles";

// The body of the 404 page and of the two error pages (RR-11, part C5), in one place so that they look the same: a title, one sentence, and the ways back. It shows no error message and no stack.
export function ErrorPanel({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
      <div className={card}>
        <h1 className={heading}>{title}</h1>
        <p className="mt-3 text-muted">{body}</p>
        <div className="mt-6 flex flex-wrap gap-3">{children}</div>
      </div>
    </main>
  );
}
