"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { input, quietButton } from "../../styles";
import { PLAYCARD_VIEW as WORDS } from "../../wording";

// "This is wrong" (RR-39): a reader says what is wrong with a card or a gap, and the note is kept in this browser. There is no server to send it to, and the page says so.

const CHANGED = "rival-radar:wrong";
export const noteKey = (report: string, item: string) => `rival-radar:wrong:${report}:${item}`;

function subscribe(notify: () => void) {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHANGED, notify);
    window.removeEventListener("storage", notify);
  };
}

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** `report` and `item` name what the note is about; `about` is read out after the button's words, so that one such button is told from the next. */
export function WrongNote({ report, item, about }: { report: string; item: string; about: string }) {
  const key = noteKey(report, item);
  const saved = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => "",
  );
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
    try {
      if (note) window.localStorage.setItem(key, note);
      else window.localStorage.removeItem(key);
      setFailed(false);
      setOpen(false);
      window.dispatchEvent(new Event(CHANGED));
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="p-wrong no-print">
      <button type="button" className={quietButton} aria-expanded={open} onClick={() => setOpen(!open)}>
        {WORDS.wrong}
        <span className="sr-only">: {about}</span>
      </button>
      {open ? (
        <form onSubmit={submit} className="mt-2">
          <label className="block text-sm font-medium">
            {WORDS.wrongLabel}
            <textarea name="note" defaultValue={saved} maxLength={1000} rows={3} className={`${input} mt-1 w-full`} />
          </label>
          <button type="submit" className={`${quietButton} mt-2`}>
            {WORDS.wrongSave}
          </button>
        </form>
      ) : null}
      <div role="status" className="text-sm">
        {failed ? <p className="mt-1 font-medium text-danger">{WORDS.wrongFailed}</p> : null}
        {saved ? (
          <p className="mt-1 text-muted">
            {WORDS.wrongSaved} {saved}
          </p>
        ) : null}
      </div>
    </div>
  );
}
