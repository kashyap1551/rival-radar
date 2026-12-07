import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { hitText, scanFiles } from "../src/lib/build/scan";

// npm run verify, after the build (RR-11, part C2): no file that a visitor can download holds the name of a setting or the shape of a key. It looks in the client bundle (.next/static),
// in the pages built ahead of time (.next/server/app: .html, .rsc, .json, .meta) and in public/. Exit status 1 when anything is found, with the files named and never the value.

const ROOTS: { dir: string; extensions: readonly string[] | null }[] = [
  { dir: ".next/static", extensions: null },
  { dir: ".next/server/app", extensions: [".html", ".rsc", ".json", ".meta", ".segment"] },
  { dir: "public", extensions: null },
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** The files a visitor can download, as text (a font or an image is not read as text, so it is left out). */
export function servedFiles(): { path: string; text: string }[] {
  const files: { path: string; text: string }[] = [];
  for (const { dir, extensions } of ROOTS) {
    if (!existsSync(dir)) continue;
    for (const path of walk(dir)) {
      if (extensions && !extensions.some((ext) => path.endsWith(ext))) continue;
      if (/\.(woff2?|ttf|otf|png|jpe?g|gif|webp|ico|avif|svg)$/i.test(path)) continue;
      files.push({ path, text: readFileSync(path, "utf8") });
    }
  }
  return files;
}

if (!existsSync(".next/static")) {
  console.error("There is no build to look at: run npm run build first.");
  process.exit(1);
}
const files = servedFiles();
const hits = scanFiles(files);
if (hits.length > 0) {
  console.log(`bundle FAILED: ${hits.length} ${hits.length === 1 ? "hit" : "hits"} in ${files.length} files`);
  for (const hit of hits) console.log(`  ${hitText(hit)}`);
  process.exit(1);
}
console.log(`bundle OK ${files.length} files`);
