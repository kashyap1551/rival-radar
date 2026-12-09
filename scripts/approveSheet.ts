import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { visitorStrings } from "../tests/helpers/visitorWords";

// npm run approve-sheet (RR-34): writes private/approve.html, one file with every DRAFT sentence of docs/WORDS-TO-APPROVE.md, in the parts of that list, each with the sentence
// before and after it in the code (greyed), for the owner to approve or change. At its end it asks the questions that sit at the top of private/CASE-STUDY-SITE.md. Nothing is
// fetched: no network, no AI, no build. The file is not committed (private/ is git-ignored) and asks for nothing outside itself.

export type Row = { n: number; text: string; where: string; round: string; group: string; before: string; after: string };
export type Question = { n: number; ask: string; changes: string };

const record = () => JSON.parse(readFileSync("tests/fixtures/words-in-code.json", "utf8")) as Record<string, Record<string, number | string>>;

export const escapeHtml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/** The rows of the word list, with the part (the "##" heading) each stands under. Every row in the list is DRAFT: an approved row is taken out. */
export function draftRows(list: string): { n: number; text: string; where: string; round: string; group: string }[] {
  let group = "Words";
  const rows: { n: number; text: string; where: string; round: string; group: string }[] = [];
  for (const line of list.split("\n")) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) group = heading[1].trim();
    if (!/^\| \d+ \|/.test(line)) continue;
    const [number, text, where, round] = line.slice(1, -1).split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll("\\|", "|"));
    rows.push({ n: Number(number), text, where, round, group });
  }
  return rows;
}

const short = (text: string) => (text.length > 170 ? `${text.slice(0, 167).trimEnd()}...` : text);

/**
 * Each row once, with the sentence before and after its first string in the code. `strings` is every visitor-readable string in the order the code gives them and `known` says
 * which row each belongs to. A row that has no string in the code stops the sheet: it would never be read.
 */
export function place(list: string, known = record(), strings = visitorStrings()): Row[] {
  const rows = draftRows(list);
  // Not a neighbour: a string that no visitor reads, or a fragment of a few letters ("to") that is only part of a sentence.
  const readable = (file: string, text: string) => text.length > 3 && !String(known[file]?.[text]).startsWith("not shown");
  return rows.map((row) => {
    const at = strings.findIndex(({ file, text }) => known[file]?.[text] === row.n);
    if (at === -1) throw new Error(`row ${row.n} is on no string in the code, so the sheet cannot show it in its place`);
    const file = strings[at].file;
    const beside = strings.filter((s) => s.file === file && readable(s.file, s.text));
    const index = beside.findIndex((s) => s.text === strings[at].text);
    const neighbour = (i: number) => (beside[i] && known[file]?.[beside[i].text] !== row.n ? short(beside[i].text) : "");
    return { ...row, before: neighbour(index - 1), after: neighbour(index + 1) };
  });
}

/** The questions at the top of a document (before its first rule; none if it has no rule), each as "1. **Ask?** Changes: ...". */
export function parseQuestions(document: string): Question[] {
  // A document with no rule has no top block: its numbered lines are its own text, not questions (the owner's questions were answered and removed in RR-36).
  if (!/^---\s*$/m.test(document)) return [];
  const top = document.split(/^---\s*$/m)[0];
  return top
    .split("\n")
    .map((line) => /^(\d+)\. \*\*(.+?)\*\*\s*(.*)$/.exec(line))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ n: Number(m[1]), ask: m[2].trim(), changes: m[3].replaceAll("`", "").trim() }));
}

const STYLE = `
:root{color-scheme:light dark;--bg:#fff;--text:#16181d;--muted:#656b76;--line:#d7dae0;--card:#fff;--accent:#cc440e;--ok:#e6f3ea;--edit:#fdf0d8}
@media (prefers-color-scheme:dark){:root{--bg:#0e0f12;--text:#ecedf0;--muted:#9a9fa9;--line:#2c2f36;--card:#16181d;--accent:#ff7a45;--ok:#12301f;--edit:#3a2e12}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.5 system-ui,sans-serif;padding-bottom:8rem}
header,main{max-width:46rem;margin:0 auto;padding:0 1rem}
h1{font-size:1.6rem;margin:1.5rem 0 .5rem}
h2{font-size:1.2rem;margin:0}
.group{margin-top:2.5rem}
.head{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between;position:sticky;top:0;background:var(--bg);padding:.75rem 0;border-bottom:1px solid var(--line);z-index:1}
ol{list-style:none;padding:0;margin:1rem 0 0}
.row{background:var(--card);border:1px solid var(--line);border-left-width:6px;border-radius:8px;padding:.75rem 1rem;margin-bottom:.75rem}
.row[data-state=a]{border-left-color:#2f9e5b;background:var(--ok)}
.row[data-state=c]{border-left-color:#d99a1a;background:var(--edit)}
.ctx{color:var(--muted);font-size:.9rem;margin:0}
.sentence{font-size:1.1rem;margin:.35rem 0;font-weight:600}
.where{color:var(--muted);font-size:.85rem;margin:.25rem 0 .5rem}
.buttons{display:flex;gap:.5rem}
button{font:inherit;min-height:44px;padding:.4rem 1rem;border-radius:8px;border:1px solid var(--accent);background:transparent;color:var(--text);cursor:pointer}
button[aria-pressed=true]{background:var(--accent);color:#fff;font-weight:600}
button:disabled{opacity:.45;cursor:default}
button:focus-visible,textarea:focus-visible{outline:3px solid var(--text);outline-offset:2px}
textarea{width:100%;min-height:5rem;margin-top:.5rem;font:inherit;padding:.5rem;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--text)}
.change label,.answer label{display:block;margin-top:.5rem;font-size:.9rem;color:var(--muted)}
.bar{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:2px solid var(--accent);padding:.6rem 1rem;z-index:2}
.bar>div{max-width:46rem;margin:0 auto;display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center}
#count{font-weight:700;margin:0;flex:1 1 14rem}
#out[hidden]{display:none}
#message{margin:.25rem auto 0;max-width:46rem}
#out{max-width:46rem;margin:.4rem auto 0;display:block;min-height:3.5rem}
#dropped{background:var(--edit);padding:.5rem .75rem;border-radius:8px}
@media (max-width:30rem){.buttons button{flex:1}}
`;

/** The sheet, and the rows on it. `list` is the word list, `questions` the owner's questions; the tests pass their own. */
export function buildSheet(list = readFileSync("docs/WORDS-TO-APPROVE.md", "utf8"), questions: Question[] = defaultQuestions(), rowsIn?: Row[]): { html: string; rows: Row[]; questions: Question[] } {
  const rows = rowsIn ?? place(list);
  const words = rows.reduce((sum, row) => sum + row.text.split(/\s+/).length, 0);
  const groups = [...new Set(rows.map((row) => row.group))];
  const item = (row: Row) => `<li class="row" data-row="${row.n}" data-group="${escapeHtml(row.group)}">
${row.before ? `<p class="ctx">${escapeHtml(row.before)}</p>` : ""}<p class="sentence">${escapeHtml(row.text)}</p>
${row.after ? `<p class="ctx">${escapeHtml(row.after)}</p>` : ""}<p class="where">No. ${row.n}. ${escapeHtml(row.where)}. Added in ${escapeHtml(row.round)}.</p>
<div class="buttons"><button type="button" data-act="a" aria-pressed="false">Approve</button><button type="button" data-act="c" aria-pressed="false">Change</button></div>
<div class="change" hidden><label>Your own words for No. ${row.n}<textarea rows="3"></textarea></label></div>
</li>`;
  const section = (group: string) => {
    const mine = rows.filter((row) => row.group === group);
    return `<section class="group"><div class="head"><h2>${escapeHtml(group)} (${mine.length})</h2><button type="button" data-all="${escapeHtml(group)}">Approve all ${mine.length} on this page</button></div>
<ol>
${mine.map(item).join("\n")}
</ol></section>`;
  };
  const asked = (q: Question) => `<li class="row" data-question="${q.n}">
<p class="sentence">${escapeHtml(q.ask)}</p>
${q.changes ? `<p class="ctx">${escapeHtml(q.changes)}</p>` : ""}<div class="answer"><label>Your answer to Q${q.n}<textarea rows="2"></textarea></label></div>
</li>`;
  const questionsHtml = questions.length ? `<section class="group"><div class="head"><h2>Questions (${questions.length})</h2></div>\n<ol>\n${questions.map(asked).join("\n")}\n</ol></section>` : "";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Approve the words of Rival Radar</title><style>${STYLE}</style></head>
<body>
<header><h1>Approve the words of Rival Radar</h1>
<p>${rows.length ? `${rows.length} sentences, about ${Math.max(1, Math.ceil(words / 200))} minutes to read. Each stands where a visitor meets it, with the sentence before and after it in grey. Press Approve, or Change and write your own words. Your ticks stay in this browser, so you can stop and come back.` : "No sentence is waiting for approval."}</p>
<noscript><p>This sheet needs JavaScript to tick.</p></noscript>
<p id="dropped" role="status" hidden></p></header>
<main>
${groups.map(section).join("\n")}
${questionsHtml}
</main>
<div class="bar"><div><p id="count">0 approved, 0 to change, ${rows.length} left</p><button type="button" id="copy" disabled>Copy for the reviewer</button><button type="button" id="reset">Start over</button></div>
<p id="message" role="status"></p><textarea id="out" readonly hidden aria-label="The line for the reviewer"></textarea></div>
<script>
${readFileSync("scripts/approveSheetClient.js", "utf8")}
</script>
</body></html>
`;
  return { html, rows, questions };
}

function defaultQuestions(): Question[] {
  return existsSync("private/CASE-STUDY-SITE.md") ? parseQuestions(readFileSync("private/CASE-STUDY-SITE.md", "utf8")) : [];
}

if (process.argv[1]?.endsWith("approveSheet.ts")) {
  let sheet: ReturnType<typeof buildSheet>;
  try {
    sheet = buildSheet();
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
  mkdirSync("private", { recursive: true });
  writeFileSync("private/approve.html", sheet.html);
  console.log(`private/approve.html written: ${sheet.rows.length} sentences in ${new Set(sheet.rows.map((r) => r.group)).size} parts, ${sheet.questions.length} questions`);
}
