// Serve the application locally: builds both pages, then serves this folder at http://127.0.0.1:<port>/ (default 8080).
//
//   npm run dev                  # = node dev.mjs
//   PORT=9000 node dev.mjs
//
// The application is /app/: one interface that runs the workbench's and the incident log's logic from their source
// files (app/lib/engines.js), so a change to either shows up on reload. Both pages are still built first, as a check,
// and stay available at /workbench/dist/ and /incident_log/dist/. NCDOT's services are called from the browser (NCDOT
// answers cross-origin requests), so this server only serves files. Node standard library only; it listens on 127.0.0.1, not on the network.
import {createServer} from "node:http";
import {readFile, stat} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {dirname, extname, join, normalize, sep} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url)), PORT = +(process.env.PORT || 8080);
const TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8"};

for (const app of ["workbench", "incident_log"]) {   // a page that differs from build.json's checksum still builds (exit 1)
  const r = spawnSync(process.execPath, [join(ROOT, "build.mjs"), join(ROOT, app)], {encoding: "utf8"});
  if (r.status !== 0 && r.status !== 1) { console.error(`build of ${app} failed:\n${r.stdout}${r.stderr}`); process.exit(1); }
  console.log(r.stdout.trim().split("\n").pop());
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/") { res.writeHead(302, {Location: "/app/"}); return res.end(); }
  let file = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403); return res.end("forbidden"); }   // nothing outside this folder
  if (file.slice(ROOT.length).split(sep).some(s => s.startsWith("."))) { res.writeHead(403); return res.end("forbidden"); }   // nor .git and other hidden files
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, {"Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store"});
    res.end(body);
  } catch (e) { res.writeHead(404, {"Content-Type": "text/plain"}); res.end("not found"); }
}).listen(PORT, "127.0.0.1", () => console.log(`serving ${ROOT} at http://127.0.0.1:${PORT}/app/`));
