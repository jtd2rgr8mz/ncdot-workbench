// Build a single-file app page from its source folder.
//
// Usage: node build.mjs <app folder> [output.html]      e.g.  node build.mjs workbench
//
// Reads <app>/build.json, starts from its template and replaces every @@include(path)@@ marker with that file
// (paths relative to the app folder), recursively:
//   - a marker alone on its line: the whole line, newline included, becomes the file;
//   - a marker with other text on its line: the marker becomes the file without its final newline.
// Every source file ends with exactly one newline, so each can be edited normally.
// Prints the output's size and sha256 and whether it equals build.json's expect_sha256 (the reference page in
// tests/reference/); exits 1 if it does not. Node standard library only; nothing is fetched.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";

const app = resolve(process.argv[2] || ".");
const cfg = JSON.parse(readFileSync(join(app, "build.json"), "utf8"));

function read(path) {
  const t = readFileSync(join(app, path), "utf8");
  if (!t.endsWith("\n")) throw new Error(`${path}: must end with a newline`);
  if (t.includes("\r")) throw new Error(`${path}: carriage returns found`);
  return t;
}
function expand(text, seen) {
  const sub = (p) => {
    if (seen.includes(p)) throw new Error(`include loop: ${[...seen, p].join(" > ")}`);
    return expand(read(p), [...seen, p]);
  };
  // one pass over the text, so an included file's own text is never rescanned by the outer pattern
  return text.replace(/^@@include\(([^)\n]+)\)@@\n|@@include\(([^)\n]+)\)@@/gm,
    (_, line, inline) => line ? sub(line) : sub(inline).slice(0, -1));
}

const page = expand(read(cfg.template), [cfg.template]);
if (page.includes("@@include(")) throw new Error("an include marker was left unexpanded");
const out = process.argv[3] ? resolve(process.argv[3]) : join(app, cfg.output);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page, "utf8");
const bytes = Buffer.byteLength(page), sha = createHash("sha256").update(page, "utf8").digest("hex");
const same = sha === cfg.expect_sha256;
console.log(`${out}\n${bytes} bytes, sha256 ${sha}\n${same ? "IDENTICAL to" : "DIFFERS from"} ${cfg.built_from} (${cfg.expect_sha256.slice(0, 16)}…, ${cfg.expect_bytes} bytes)`);
process.exit(same ? 0 : 1);
