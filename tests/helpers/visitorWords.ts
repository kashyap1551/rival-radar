import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

// Every piece of text in the code that a visitor could read (RR-22, part B), for tests/wordsToApprove.test.ts. It reads the source files that the site's pages and routes import, and takes:
// every string with a letter from the files that hold nothing but wording; the text and the spoken labels of the pages; elsewhere, every string of two words or more, and every string under a
// comment that says DRAFT or who approved it. A value written into a template is shown as {}.

/** Files that hold wording only: one word counts. */
const WORDING_FILES = ["src/app/wording.ts", "src/lib/recheck/words.ts"];
/** Files that no visitor reads: what the AI is asked, and class names. */
const LEFT_OUT = [/\/prompts\.ts$/, /^src\/lib\/generic-phrases\.ts$/, /^src\/app\/styles\.ts$/];

const SPOKEN = new Set(["aria-label", "alt", "title", "placeholder", "label"]);
const TWO_WORDS = /[A-Za-z]{2,}[^\w]*\s+[^\s]*[A-Za-z]{2,}/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const at = `${dir}/${entry.name}`;
    return entry.isDirectory() ? sourceFiles(at) : /\.tsx?$/.test(at) ? [at] : [];
  });
}

const parse = (file: string) => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

function imported(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? `src/${spec.slice(2)}` : spec.startsWith(".") ? path.posix.join(path.posix.dirname(from), spec) : null;
  if (!base) return null;
  return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find((c) => /\.tsx?$/.test(c) && existsSync(c) && statSync(c).isFile()) ?? null;
}

/** The source files that the site itself runs: what src/app imports, and what that imports. */
export function siteFiles(): string[] {
  const seen = new Set<string>();
  const left = [...sourceFiles("src/app"), "src/instrumentation.ts"];
  while (left.length) {
    const file = left.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const s of parse(file).statements) {
      if (!(ts.isImportDeclaration(s) || ts.isExportDeclaration(s)) || !s.moduleSpecifier) continue;
      if (ts.isImportDeclaration(s) ? s.importClause?.isTypeOnly : s.isTypeOnly) continue;
      const found = imported(file, (s.moduleSpecifier as ts.StringLiteral).text);
      if (found) left.push(found);
    }
  }
  return [...seen].sort();
}

export type VisitorString = { file: string; text: string };

function stringsOf(file: string): VisitorString[] {
  const source = parse(file);
  const all = WORDING_FILES.includes(file);
  const found = new Set<string>();
  const marked = (node: ts.Node) => (ts.getLeadingCommentRanges(source.text, node.getFullStart()) ?? []).some((c) => /DRAFT|Approved by/.test(source.text.slice(c.pos, c.end)));

  const visit = (node: ts.Node, draft: boolean) => {
    // Not text on a page: imports, types, class names and the "use client" line.
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isLiteralTypeNode(node)) return;
    if (ts.isJsxAttribute(node) && node.name.getText() === "className") return;
    if (ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression)) return;

    const here = draft || ((ts.isVariableStatement(node) || ts.isPropertyAssignment(node) || ts.isFunctionDeclaration(node)) && marked(node));
    let text: string | null = null;
    let shown = false;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      text = node.text;
      shown = ts.isJsxAttribute(node.parent) && SPOKEN.has(node.parent.name.getText());
    } else if (ts.isTemplateExpression(node)) {
      text = node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join("");
    } else if (ts.isJsxText(node)) {
      text = node.text.trim();
      shown = true;
    }
    // A property's name written in quotes is not text.
    const isName = ts.isPropertyAssignment(node.parent ?? node) && (node.parent as ts.PropertyAssignment).name === node;
    if (text !== null && !isName && /[A-Za-z]{2}/.test(text.replaceAll("{}", "")) && (all || shown || here || TWO_WORDS.test(text.replaceAll("{}", "x")))) found.add(text);
    ts.forEachChild(node, (child) => visit(child, here));
  };
  visit(source, false);
  return [...found].map((text) => ({ file, text }));
}

export const visitorStrings = (): VisitorString[] => siteFiles().filter((file) => !LEFT_OUT.some((no) => no.test(file))).flatMap(stringsOf);

/** Words with every value written as {}, so that a sentence in the code and in a document can be compared. */
export const plain = (words: string) => words.replace(/\$?\{[^{}]*\}/g, "{}");

/** True when every piece of the code's string stands in the words, in the same order. */
export function holds(words: string, text: string): boolean {
  const in_ = plain(words);
  let at = 0;
  for (const piece of plain(text).split("{}")) {
    const found = in_.indexOf(piece.trim(), at);
    if (found === -1) return false;
    at = found + piece.trim().length;
  }
  return true;
}
