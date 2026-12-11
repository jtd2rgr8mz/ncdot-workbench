// Build the application as one self-contained HTML file, for showing without a server: app/dist/ncdot_operator_app.html
//
//   npm run build:app            # = node app/build.mjs [output.html]
//
// Builds both pages first (build.mjs: the app runs their source, so it checks that both still build), then writes
// app/index.html with, inside it:
//   - Leaflet (workbench/vendor, workbench/css) and app.css;
//   - the app's ES modules, joined into one module: each module runs in its own function scope, and an import becomes a
//     read of the module it names. Only `import {a, b} from "./x.js";` and `export function|async function|const|let|class`
//     are used in app/, and any other import or export form stops the build;
//   - window.__APP_DATA: the workbench's and the incident log's logic files, joined in page order as app/lib/engines.js
//     names them (run inside the app, unchanged), the log's exit list, and the demo recordings named in
//     app/demo/recordings.json (from tests/fixtures/site/).
// Prints the output's size and sha256. Node standard library only.
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {dirname, join, posix} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const APP = dirname(fileURLToPath(import.meta.url)), ROOT = join(APP, "..");
const OUT = process.argv[2] || join(APP, "dist", "ncdot_operator_app.html");
const read = p => { const t = readFileSync(p, "utf8"); if (t.includes("\r")) throw new Error(p + ": carriage returns found"); return t; };

for (const page of ["workbench", "incident_log"]) {   // a page that differs from build.json's checksum still builds (exit 1)
  const r = spawnSync(process.execPath, [join(ROOT, "build.mjs"), join(ROOT, page)], {encoding: "utf8"});
  if (r.status !== 0 && r.status !== 1) { console.error(`build of ${page} failed:\n${r.stdout}${r.stderr}`); process.exit(1); }
  console.log(r.stdout.trim().split("\n").pop());
}

// the modules, dependencies first
const mods = new Map(), order = [];
function load(p) {
  if (mods.has(p)) return;
  mods.set(p, null);
  const deps = [], names = [];
  const code = read(join(APP, p)).split("\n").map((line, n) => {
    let m = /^import \{([^}]+)\} from "(\.{1,2}\/[^"]+)";\s*$/.exec(line);
    if (m) { const dep = posix.normalize(posix.join(posix.dirname(p), m[2])); deps.push(dep); return `const {${m[1].trim()}} = __m[${JSON.stringify(dep)}];`; }
    m = /^export (?:async function|function|const|let|class) ([A-Za-z_$][\w$]*)/.exec(line);
    if (m) { names.push(m[1]); return line.slice("export ".length); }
    if (/^\s*(import|export)\b/.test(line)) throw new Error(`${p}:${n + 1}: an import or export form this build does not join: ${line.trim()}`);
    return line;
  }).join("\n");
  deps.forEach(load);
  mods.set(p, {code, names}); order.push(p);
}
load("main.js");
const bundle = "const __m = {};\n" + order.map(p => `// ---- app/${p}\n__m[${JSON.stringify(p)}] = (() => {\n${mods.get(p).code}\nreturn {${mods.get(p).names.join(", ")}};\n})();\n`).join("");
if (/<\/script/i.test(bundle)) throw new Error("the app's code contains </script, which would end its script element");

const names = JSON.parse(read(join(APP, "demo", "recordings.json")));
const recordings = names.map(n => { const r = JSON.parse(read(join(ROOT, "tests", "fixtures", "site", n + ".json")));
  return {name: r.name, input: r.input, recorded: r.recorded, calls: r.calls, replies: r.replies, expected: {primary: r.expected.primary}}; });
const {assemble} = await import(pathToFileURL(join(APP, "lib", "engines.js")));
const engines = await assemble(async p => read(join(ROOT, p)));
const data = JSON.stringify({built: "app/build.mjs", engines, recordings}).replace(/</g, "\\u003c");   // nothing in it can end the script

let html = read(join(APP, "index.html"));
const swap = (from, to) => { if (!html.includes(from)) throw new Error("app/index.html: not found: " + from); html = html.replace(from, () => to); };
swap('<link rel="stylesheet" href="../workbench/css/leaflet-1.9.4.css">', "<style>\n" + read(join(ROOT, "workbench", "css", "leaflet-1.9.4.css")) + "</style>");
swap('<link rel="stylesheet" href="app.css">', "<style>\n" + read(join(APP, "app.css")) + "</style>");
const leaflet = read(join(ROOT, "workbench", "vendor", "leaflet-1.9.4.min.js"));
if (/<\/script/i.test(leaflet)) throw new Error("Leaflet's code contains </script");
swap('<script src="../workbench/vendor/leaflet-1.9.4.min.js"></script>', "<script>\n" + leaflet + "</script>");
swap('<script type="module" src="main.js"></script>', `<script>window.__APP_DATA = ${data};</script>\n<script type="module">\n${bundle}</script>`);

mkdirSync(dirname(OUT), {recursive: true});
writeFileSync(OUT, html);
console.log(`${OUT}\n${Buffer.byteLength(html)} bytes, sha256 ${createHash("sha256").update(html).digest("hex")} (${order.length} modules, ${recordings.length} recordings)`);
