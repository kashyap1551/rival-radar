// RR-56: the blind comparison kit. A report and a chat answer to the same question, shown as "A" and "B" to three founders, who say which they would trust, which found more and which saved time.
// Pure code: the script reads the saved sample and the owner's chat answer, and writes to private/. Nothing is asked of an AI and nothing is sent.

import { buildBlindSheet } from "./sheet";

export type Side = "A" | "B";
export type Choice = "A" | "B" | "same";
export type KitKey = { seed: number; sheets: { sheet: number; report: Side }[] };
export type KitAnswers = { version: 1; sheet: number; who: string; trust: Choice; found: Choice; time: Choice; guess: Side | "none" | null; why: Partial<Record<"trust" | "found" | "time", string>> };

/** A small, repeatable random number generator (mulberry32), so the same seed gives the same sheets. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** For each sheet, the side that the report is on: as even as the number allows, in an order that the seed fixes. */
export function assignSides(count: number, seed: number): Side[] {
  const next = random(seed);
  const extra: Side = next() < 0.5 ? "A" : "B";
  const other: Side = extra === "A" ? "B" : "A";
  const sides: Side[] = Array.from({ length: count }, (_, i) => (i < Math.ceil(count / 2) ? extra : other));
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }
  return sides;
}

/** The tool's own name: refused in every text. */
const TOOL: [string, RegExp][] = [
  ["Rival Radar", /rival\s*radar/i],
  ["Radar", /(?<!rival\s*)\bradar\b/i],
];

/** A chat assistant's name or its habits of speech: refused in the chat answer, the question and the page, but not in the report, whose quoted reviews may name them ("I asked ChatGPT"). */
const ASSISTANT: [string, RegExp][] = [
  ["ChatGPT", /chat\s*gpt/i],
  ["OpenAI", /\bopen\s*ai\b/i],
  ["Claude", /\bclaude\b/i],
  ["Anthropic", /\banthropic\b/i],
  ["Gemini", /\bgemini\b/i],
  ["Perplexity", /\bperplexity\b/i],
  ["language model", /language model/i],
  ["As an AI", /\bas an ai\b/i],
];

/** The words that would tell a reader which text came from where. With `toolOnly`, only the tool's own name. */
export function leaks(text: string, toolOnly = false): string[] {
  return [...TOOL, ...(toolOnly ? [] : ASSISTANT)].filter(([, re]) => re.test(text)).map(([name]) => name);
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Inside a line: bold, and a link as its words followed by its address in brackets (nothing can be clicked). */
const inline = (line: string) =>
  escape(line.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, "$1 ($2)"))
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "$1");

/** One renderer for both texts: headings, bullets, paragraphs. A report and a chat answer then look alike. */
export function renderText(markdown: string): string {
  const out: string[] = [];
  let list = false;
  const close = () => {
    if (list) out.push("</ul>");
    list = false;
  };
  for (const raw of markdown.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const bullet = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (heading) {
      close();
      out.push(`<h${heading[1].length <= 2 ? 3 : 4}>${inline(heading[2])}</h${heading[1].length <= 2 ? 3 : 4}>`);
    } else if (bullet) {
      if (!list) out.push("<ul>");
      list = true;
      out.push(`<li>${inline(bullet[1])}</li>`);
    } else if (line.trim() === "") close();
    else {
      close();
      out.push(`<p>${inline(line.trim())}</p>`);
    }
  }
  close();
  return out.join("\n");
}

/** The parts of a report's Markdown that answer the question, by section number: no title, no contents, no wording about the tool, no token table. */
export function reportSections(markdown: string, numbers: readonly number[]): string {
  const parts = markdown.split(/\n(?=## )/);
  const kept = parts.filter((part) => {
    const m = /^## (\d+)\. /.exec(part.trimStart());
    return m !== null && numbers.includes(Number(m[1]));
  });
  // Inside a kept part, the sub-parts that are about the tool's own checks stay out.
  return kept.map((p) => p.trimEnd()).join("\n\n");
}

export type Kit = { sheets: string[]; key: KitKey };

export function buildKit(input: { question: string; reportText: string; chatText: string; seed: number; sheets: number }): Kit {
  if (input.chatText.trim() === "") throw new Error("The chat answer is empty: put the assistant's reply in private/blind-kit/chat-answer.txt, then run this again.");
  if (input.reportText.trim() === "") throw new Error("The report text is empty.");
  for (const [name, text, toolOnly] of [["question", input.question, false], ["report text", input.reportText, true], ["chat answer", input.chatText, false]] as const) {
    const found = leaks(text, toolOnly);
    if (found.length > 0) throw new Error(`The ${name} would give its side away (${found.join(", ")}): take it out and run this again.`);
  }
  const sides = assignSides(input.sheets, input.seed);
  const report = renderText(input.reportText);
  const chat = renderText(input.chatText);
  const sheets = sides.map((side, i) => buildBlindSheet({ question: input.question, a: side === "A" ? report : chat, b: side === "A" ? chat : report, sheet: i + 1, total: input.sheets }));
  // The page itself, without the two texts (the report may quote a review that names an assistant).
  const chrome = buildBlindSheet({ question: input.question, a: "", b: "", sheet: 1, total: input.sheets });
  if (leaks(chrome).length > 0 || sheets.some((html) => leaks(html, true).length > 0)) throw new Error("A sheet would give its side away.");
  return { sheets, key: { seed: input.seed, sheets: sides.map((report, i) => ({ sheet: i + 1, report })) } };
}

export type Counts = { report: number; chat: number; same: number };
export type Tally = { trust: Counts; found: Counts; time: Counts; guessed: number; guessedRight: number; sheets: number };

export function tally(key: KitKey, answers: readonly KitAnswers[]): Tally {
  const seen = new Set<number>();
  for (const a of answers) {
    if (!key.sheets.some((s) => s.sheet === a.sheet)) throw new Error(`An answer file is for sheet ${a.sheet}, which is not in the key.`);
    if (seen.has(a.sheet)) throw new Error(`Sheet ${a.sheet} was answered twice: give one file for each sheet.`);
    seen.add(a.sheet);
  }
  if (seen.size < 3) throw new Error("Three sheets are needed: give one answer file for each of the three founders.");
  const result: Tally = { trust: { report: 0, chat: 0, same: 0 }, found: { report: 0, chat: 0, same: 0 }, time: { report: 0, chat: 0, same: 0 }, guessed: 0, guessedRight: 0, sheets: seen.size };
  for (const a of answers) {
    const reportSide = key.sheets.find((s) => s.sheet === a.sheet)!.report;
    for (const q of ["trust", "found", "time"] as const) {
      const c = a[q];
      if (c === "same") result[q].same++;
      else if (c === reportSide) result[q].report++;
      else if (c === "A" || c === "B") result[q].chat++;
    }
    if (a.guess === "A" || a.guess === "B") {
      result.guessed++;
      if (a.guess === reportSide) result.guessedRight++;
    }
  }
  return result;
}
