/* global document, localStorage, navigator, confirm */

// What the approval sheet does in the browser (RR-34). Plain JavaScript, put into private/approve.html as it is by scripts/approveSheet.ts, and loaded by
// tests/approveSheet.test.ts as it is. The first functions only work on data, so a test can run them; start() is the page.

/** A short number for a sentence, so that a tick made on an older sentence is never kept for a changed one. */
function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** [1, 2, 3, 5] is "1-3, 5". Only numbers that follow each other run together. */
function ranges(numbers) {
  const parts = [];
  for (let i = 0; i < numbers.length; i++) {
    let end = i;
    while (end + 1 < numbers.length && numbers[end + 1] === numbers[end] + 1) end++;
    parts.push(end > i ? numbers[i] + "-" + numbers[end] : String(numbers[i]));
    i = end;
  }
  return parts.join(", ");
}

/**
 * The line for the reviewer. `state` is {number: {s: "a" or "c", t: the new words}}; `answers` is {question number: the owner's answer}. While a change has no
 * words it gives no line, and names the numbers instead.
 */
function copyText(state, answers) {
  const approved = [];
  const changed = [];
  const missing = [];
  for (const key of Object.keys(state)) {
    const n = Number(key);
    if (state[key].s === "a") approved.push(n);
    else if (state[key].s === "c") {
      const words = (state[key].t || "").replace(/\s+/g, " ").trim();
      if (words) changed.push([n, words]);
      else missing.push(n);
    }
  }
  const byNumber = (a, b) => a - b;
  if (missing.length) return { text: "", missing: missing.sort(byNumber) };
  const parts = [];
  if (approved.length) parts.push("approved: " + ranges(approved.sort(byNumber)) + ".");
  if (changed.length) parts.push("Change: " + changed.sort((a, b) => a[0] - b[0]).map((c) => c[0] + " " + JSON.stringify(c[1])).join(", ") + ".");
  const given = answers || {};
  for (const key of Object.keys(given).sort(byNumber)) {
    const words = String(given[key] || "").replace(/\s+/g, " ").trim();
    if (words) parts.push("Q" + key + ": " + words);
  }
  return { text: parts.length ? "RIVAL RADAR " + parts.join(" ") : "", missing: [] };
}

/** What was saved, kept only for the sentences that are still the same. `rows` is [{n, h}]; `dropped` counts the ticks let go. */
function restore(saved, rows) {
  const state = {};
  let dropped = 0;
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { state, dropped };
  for (const key of Object.keys(saved)) {
    const item = saved[key];
    const row = rows.find((r) => String(r.n) === key);
    if (row && item && (item.s === "a" || item.s === "c") && item.h === row.h) state[key] = item.s === "c" ? { s: "c", t: item.t || "" } : { s: "a" };
    else dropped++;
  }
  return { state, dropped };
}

function start() {
  const KEY = "rival-radar-approve-sheet-v1";
  const rows = [...document.querySelectorAll("[data-row]")].map((el) => ({ n: Number(el.dataset.row), el, h: hash(el.querySelector(".sentence").textContent) }));
  const questions = [...document.querySelectorAll("[data-question]")].map((el) => ({ n: Number(el.dataset.question), el, h: hash(el.querySelector(".sentence").textContent) }));
  const $ = (id) => document.getElementById(id);
  let remembers = true;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    remembers = false;
  }
  const restored = restore(saved && saved.rows, rows);
  const state = restored.state;
  const answers = {};
  let dropped = restored.dropped;
  const savedAnswers = saved && saved.answers && typeof saved.answers === "object" ? saved.answers : {};
  for (const q of questions) {
    const item = savedAnswers[q.n];
    if (item && item.h === q.h) answers[q.n] = item.t || "";
  }
  dropped += Object.keys(savedAnswers).filter((key) => !(key in answers) && savedAnswers[key] && savedAnswers[key].t).length;
  if (dropped) {
    $("dropped").hidden = false;
    $("dropped").textContent = dropped + " earlier answers were let go, because those sentences have changed since you made them.";
  }
  if (!remembers) {
    $("dropped").hidden = false;
    $("dropped").textContent = "This browser will not remember your ticks. Copy before you close the page.";
  }

  function save() {
    try {
      const out = { rows: {}, answers: {} };
      for (const r of rows) if (state[r.n]) out.rows[r.n] = { s: state[r.n].s, t: state[r.n].t, h: r.h };
      for (const q of questions) if (answers[q.n]) out.answers[q.n] = { t: answers[q.n], h: q.h };
      localStorage.setItem(KEY, JSON.stringify(out));
    } catch {
      remembers = false;
    }
  }

  function paint() {
    let a = 0;
    let c = 0;
    for (const r of rows) {
      const s = state[r.n] ? state[r.n].s : "";
      if (s === "a") a++;
      if (s === "c") c++;
      r.el.dataset.state = s;
      for (const b of r.el.querySelectorAll("[data-act]")) b.setAttribute("aria-pressed", String(b.dataset.act === s));
      const box = r.el.querySelector(".change");
      box.hidden = s !== "c";
      const area = box.querySelector("textarea");
      if (s === "c" && area.value !== (state[r.n].t || "")) area.value = state[r.n].t || "";
    }
    for (const q of questions) {
      const area = q.el.querySelector("textarea");
      if (area.value !== (answers[q.n] || "")) area.value = answers[q.n] || "";
    }
    $("count").textContent = a + " approved, " + c + " to change, " + (rows.length - a - c) + " left";
    const answered = Object.keys(answers).filter((key) => answers[key]).length;
    $("copy").disabled = a + c + answered === 0;
  }

  function set(n, s) {
    if (!s) delete state[n];
    else state[n] = s === "c" ? { s: "c", t: (state[n] && state[n].t) || "" } : { s: "a" };
    save();
    paint();
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const row = button.closest("[data-row]");
    if (row && button.dataset.act) {
      const n = Number(row.dataset.row);
      // Pressing the button that is already chosen takes the choice back.
      set(n, state[n] && state[n].s === button.dataset.act ? "" : button.dataset.act);
      if (state[n] && state[n].s === "c") row.querySelector("textarea").focus();
    } else if (button.dataset.all) {
      for (const r of rows) if (r.el.dataset.group === button.dataset.all && !(state[r.n] && state[r.n].s === "c")) state[r.n] = { s: "a" };
      save();
      paint();
    } else if (button.id === "reset") {
      if (confirm("Clear every tick, every new wording and every answer?")) {
        for (const key of Object.keys(state)) delete state[key];
        for (const key of Object.keys(answers)) delete answers[key];
        save();
        paint();
        $("out").hidden = true;
        $("message").textContent = "";
      }
    } else if (button.id === "copy") {
      const result = copyText(state, answers);
      if (result.missing.length) {
        $("message").textContent = "Write the new words for " + result.missing.map((n) => "No. " + n).join(", ") + " first, or press Change again to take it back.";
        rows.find((r) => r.n === result.missing[0]).el.querySelector("textarea").focus();
        return;
      }
      const out = $("out");
      out.hidden = false;
      out.value = result.text;
      const shown = () => {
        $("message").textContent = "Copied. Paste it to the reviewer.";
      };
      const blocked = () => {
        out.select();
        $("message").textContent = "Your browser did not allow copying. The line is selected above: copy it yourself.";
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(result.text).then(shown, blocked);
      else blocked();
    }
  });

  document.addEventListener("input", (event) => {
    const area = event.target.closest("textarea");
    if (!area) return;
    const asked = area.closest("[data-question]");
    if (asked) answers[Number(asked.dataset.question)] = area.value;
    else {
      const holder = area.closest("[data-row]");
      if (!holder) return;
      const n = Number(holder.dataset.row);
      if (state[n]) state[n].t = area.value;
    }
    save();
    paint();
  });

  paint();
}

if (typeof document !== "undefined") start();
