// Live check: does the workbench still load live NCDOT data, and what has changed since the stored networks?
// Not part of npm test. The byte-exact tests stay offline; this is the only part that talks to NCDOT.
//
// Usage: npm run test:live            (= node tests/live/live_check.js, outputs in a new temporary folder)
//        node tests/live/live_check.js out/
// Options (environment variables, as in run_all.sh):
//   SCEN=1,5          only these scenarios (default: every stored network)
//   NETDIR=<folder>   the stored networks to compare with (default tests/fixtures/networks, s01..s10.json)
//   PAGE=<page>       the workbench page to run (default: built from this source into the output folder)
//
// For each stored network sNN.json it presses the page's own live load (loadLive) with that file's settings
// (scenario, measured or earlier position, secondary roads), waits for the page's sign-area load to finish so NCDOT
// gets one scenario's requests at a time, and keeps the fresh network in <out>/live/sNN.json, in the same format as
// the page's "save network". Then both networks, stored and fresh, go through the same page code and are compared:
// the features NCDOT returned (road segments, devices, bridges) and the results (graph, quick routes, courses).
// It then runs the site lookup (app/lib/site.js) at each point recorded in tests/fixtures/site/ and reports differences from
// the recording (SITE=0 skips this).
// Only gis11.services.ncdot.gov is let through; every other outside request (map tiles, CDN) is blocked.
// All requests are reads (ArcGIS queries).
//
// Exit 0: every scenario loaded live. Differences are reported, not failures: NCDOT republishes its data, so a change
// is information to review. Exit 1: a scenario could not be loaded live (NCDOT unreachable, blocked, or an error).
const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const {spawnSync} = require("child_process");

const HERE = path.resolve(__dirname, "../.."), NCDOT = "https://gis11.services.ncdot.gov/";
const OUT = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "live_check_")));
const NETDIR = path.resolve(process.env.NETDIR || path.join(HERE, "tests/fixtures/networks"));
const ONLY = process.env.SCEN ? new Set(process.env.SCEN.split(",").map(Number)) : null;
fs.mkdirSync(path.join(OUT, "live"), {recursive: true});

let PAGE = process.env.PAGE && path.resolve(process.env.PAGE);
if (!PAGE) {   // a page that differs from build.json's checksum is fine here: the check runs on whatever the source is
  PAGE = path.join(OUT, "ncdot_detour_workbench.html");
  const r = spawnSync(process.execPath, [path.join(HERE, "build.mjs"), path.join(HERE, "workbench"), PAGE], {encoding: "utf8"});
  if (r.status !== 0 && r.status !== 1) { console.error("build failed:\n" + r.stdout + r.stderr); process.exit(1); }
}

const files = fs.readdirSync(NETDIR).filter(f => /^s\d\d\.json$/.test(f)).sort()
  .map(f => ({f, raw: JSON.parse(fs.readFileSync(path.join(NETDIR, f), "utf8"))}))
  .filter(x => !ONLY || ONLY.has(x.raw.scenId));
if (!files.length) { console.error("no stored networks to compare with in " + NETDIR); process.exit(1); }

// the features NCDOT returned, compared as sets: a feature is its attributes and geometry
const hash = o => crypto.createHash("sha1").update(JSON.stringify(o)).digest("hex");
const label = (kind, a) => kind === "devs" ? a.Name : kind === "bridges" ? "bridge " + a.BRDG_NBR : `${a.RouteName || a.RouteID} ${a.StreetName || ""} MP ${a.BeginMp1}-${a.EndMp1}`.trim();
function featureDiff(stored, live) {
  const out = {};
  for (const kind of ["main", "segs", "devs", "bridges"]) {
    const A = stored[kind] || [], B = live[kind] || [];
    const a = new Map(A.map(x => [hash(x), x])), b = new Map(B.map(x => [hash(x), x]));
    const gone = [...a].filter(([k]) => !b.has(k)).map(([, x]) => x), added = [...b].filter(([k]) => !a.has(k)).map(([, x]) => x);
    out[kind] = {stored: A.length, live: B.length, gone: gone.length, added: added.length,
      examples: [...gone.slice(0, 3).map(x => "- " + label(kind, x.attributes || {})), ...added.slice(0, 3).map(x => "+ " + label(kind, x.attributes || {}))]};
  }
  return out;
}

(async () => {
  const browser = await chromium.launch(), p = await browser.newPage({timezoneId: "America/New_York"});
  const errs = [];
  let ncdotRequests = 0, blocked = new Set();
  p.on("pageerror", e => errs.push(e.message));
  await p.route(/^https?:/, r => {
    const u = r.request().url();
    if (u.startsWith(NCDOT)) { ncdotRequests++; r.continue(); } else { blocked.add(new URL(u).host); r.abort(); }
  });
  await p.goto("file://" + PAGE);
  await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});

  const results = [];
  for (const {f, raw} of files) {
    const before = ncdotRequests, t0 = Date.now();
    const got = await p.evaluate(async st => {
      const t = window.__t, $ = id => document.getElementById(id), logFrom = t.LOG.length;
      $("sc").value = st.scenId - 1; $("pos").value = st.lrsSource === "measured" ? "measured" : "nov2"; $("sr").checked = !!st.secondary;
      await t.loadLive();   // what the Live button runs; on failure it falls back to a saved view
      const status = $("status").textContent, ok = status.startsWith("Live ·"), G = t.G;
      const errors = t.LOG.slice(logFrom).map(String).filter(l => /ERROR/.test(l));
      return {ok, status, errors, raw: ok ? G.raw : null};
    }, {scenId: raw.scenId, lrsSource: raw.lrsSource, secondary: raw.secondary});
    if (got.ok) {   // let the page's sign-area load finish before the next scenario's requests
      await p.waitForFunction(() => { const G = window.__t.G; return !G || G.wideState !== "loading"; }, null, {timeout: 180000}).catch(() => {});
    }
    const r = {file: f, scenId: raw.scenId, storedTaken: raw.taken, seconds: +((Date.now() - t0) / 1000).toFixed(1)};
    if (!got.ok) { results.push(Object.assign(r, {state: "failed", why: got.errors.join(" | ") || got.status, ncdotRequests: ncdotRequests - before})); continue; }
    r.ncdotRequests = ncdotRequests - before;
    r.liveTaken = got.raw.taken;
    fs.writeFileSync(path.join(OUT, "live", f), JSON.stringify(got.raw));
    // both networks through the same page code, so a difference is the data, not the code
    const summarize = rw => p.evaluate(rw => {
      const t = window.__t, mi = ft => +(ft / 5280).toFixed(2), G = t.graphFromFeatures(rw, "file");
      t.useGraph(G, "file"); t.runSearch(); const R = t.RESULT, Q = t.QUICK;
      return {area: [rw.box, rw.up, rw.down], edges: G.edges.length, devices: G.devsAll.length, bridgeSplits: G.bridgeSplits.length,
        quick: [Q.normal && mi(Q.normal.ft), Q.primary && mi(Q.primary.ft), Q.alternate && mi(Q.alternate.ft)], none: !!R.none,
        courses: R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")])};
    }, rw);
    const S = await summarize(raw), L = await summarize(got.raw);
    r.features = featureDiff(raw, got.raw);
    r.results = {};
    for (const k of Object.keys(S)) if (JSON.stringify(S[k]) !== JSON.stringify(L[k])) r.results[k] = {stored: S[k], live: L[k]};
    const featuresSame = Object.values(r.features).every(d => !d.gone && !d.added);
    r.state = featuresSame && !Object.keys(r.results).length ? "same" : "changed";
    r.summary = {quick: L.quick, courses: L.courses.length, edges: L.edges, devices: L.devices, bridgeSplits: L.bridgeSplits};
    results.push(r);
  }
  // site lookups (app/lib/site.js) at the recorded points, from a page on another origin, as the app will run them
  const sites = [], SITEDIR = path.join(HERE, "tests/fixtures/site");
  if (process.env.SITE !== "0" && fs.existsSync(SITEDIR)) {
    const sp = await browser.newPage();
    sp.on("pageerror", e => errs.push(e.message));
    await sp.route(/^https?:/, r => { const u = r.request().url();
      if (u.startsWith("https://app.local/")) { const f = path.join(HERE, new URL(u).pathname.replace(/\/$/, "/index.html")), type = {".html": "text/html", ".css": "text/css"}[path.extname(f)] || "text/javascript";
        return fs.existsSync(f) ? r.fulfill({status: 200, contentType: type, body: fs.readFileSync(f)}) : r.fulfill({status: 404, body: ""}); }
      if (u.startsWith(NCDOT)) return r.continue(); blocked.add(new URL(u).host); return r.abort(); });
    await sp.goto("https://app.local/app/lib/ncdot.js");
    for (const f of fs.readdirSync(SITEDIR).filter(f => f.endsWith(".json")).sort()) {
      const fx = JSON.parse(fs.readFileSync(path.join(SITEDIR, f), "utf8")), t0 = Date.now();
      const got = await sp.evaluate(async input => { try { const {createClient} = await import("https://app.local/app/lib/ncdot.js"), {siteLookup} = await import("https://app.local/app/lib/site.js");
        return {ok: true, result: JSON.parse(JSON.stringify((await siteLookup(input, createClient())).result))}; } catch (e) { return {ok: false, why: e.message}; } }, fx.input);
      const s = {name: fx.name, recorded: fx.recorded, seconds: +((Date.now() - t0) / 1000).toFixed(1)};
      if (!got.ok) { sites.push(Object.assign(s, {state: "failed", why: got.why})); continue; }
      // what varies with the server from one run to the next is left out: the request log and how many replies were complete
      const strip = r => { const c = JSON.parse(JSON.stringify(r)); delete c.trace; delete c.calls; delete c.identifyCheck.fullReplies; return c; };
      const A = strip(fx.expected), B = strip(got.result), keys = [...new Set([...Object.keys(A), ...Object.keys(B)])];
      s.differs = keys.filter(k => JSON.stringify(A[k]) !== JSON.stringify(B[k]));
      s.state = s.differs.length ? "changed" : "same";
      s.answers = {stored: (fx.expected.junctions || []).flatMap(j => j.movements.map(m => m.answer)).join(""), live: got.result.junctions.flatMap(j => j.movements.map(m => m.answer)).join("")};
      fs.writeFileSync(path.join(OUT, "live", "site_" + fx.name + ".json"), JSON.stringify(got.result, null, 1));
      sites.push(s);
    }
    // the app's Site lookup screen, live, at the first recorded point: from its form to the drawn map and close-ups
    const first = fs.readdirSync(SITEDIR).filter(f => f.endsWith(".json")).sort()[0];
    if (first) { const fx = JSON.parse(fs.readFileSync(path.join(SITEDIR, first), "utf8")), t0 = Date.now(), s = {name: "screen " + fx.name, recorded: fx.recorded};
      try { await sp.goto("https://app.local/app/#site"); await sp.fill("#a1", String(fx.input.x)); await sp.fill("#a2", String(fx.input.y)); await sp.click("#go");
        await sp.waitForFunction(() => /^(Done|The lookup stopped)/.test(document.getElementById("status").textContent), null, {timeout: 240000});
        const st = await sp.evaluate(() => ({status: document.getElementById("status").textContent, map: !!document.querySelector(".map img"), closeups: document.querySelectorAll(".junction img").length, junctions: document.querySelectorAll("[data-testid^=junction-]").length}));
        await sp.screenshot({path: path.join(OUT, "live", "screen_" + fx.name + ".png"), fullPage: true});
        s.seconds = +((Date.now() - t0) / 1000).toFixed(1);
        if (!/^Done/.test(st.status) || !st.map || st.closeups !== st.junctions) Object.assign(s, {state: "failed", why: `${st.status.trim()} map ${st.map ? "drawn" : "missing"}, ${st.closeups} of ${st.junctions} close-ups`});
        else Object.assign(s, {state: "same", differs: [], answers: {stored: "", live: ""}, note: `map and ${st.closeups} close-ups drawn`});
      } catch (e) { Object.assign(s, {state: "failed", why: e.message}); }
      sites.push(s); }
  }
  await browser.close();

  const lines = [`Live check of ${files.length} stored network(s) from ${NETDIR}`, `page: ${PAGE}`, ""];
  for (const r of results) {
    if (r.state === "failed") { lines.push(`FAILED  ${r.file} (scenario ${r.scenId}): ${r.why}`); continue; }
    lines.push(`${r.state === "same" ? "same   " : "CHANGED"} ${r.file} (scenario ${r.scenId}): ${r.ncdotRequests} NCDOT requests, ${r.seconds} s; ` +
      `quick ${r.summary.quick.join(" / ")} mi, ${r.summary.courses} courses; stored ${r.storedTaken.slice(0, 10)}`);
    for (const [k, d] of Object.entries(r.features)) if (d.gone || d.added) lines.push(`          ${k}: ${d.stored} stored, ${d.live} live (${d.gone} gone, ${d.added} new)  ${d.examples.join("; ")}`);
    for (const [k, d] of Object.entries(r.results)) lines.push(`          ${k}: stored ${JSON.stringify(d.stored).slice(0, 300)}  live ${JSON.stringify(d.live).slice(0, 300)}`);
  }
  if (sites.length) lines.push("", `Site lookups at the ${sites.filter(s => !s.name.startsWith("screen ")).length} recorded point(s) in tests/fixtures/site/, and the app's screen at the first:`);
  for (const s of sites) lines.push(s.state === "failed" ? `FAILED  site ${s.name}: ${s.why}` :
    `${s.state === "same" ? "same   " : "CHANGED"} site ${s.name}: ${s.seconds} s; recorded ${s.recorded.slice(0, 10)}${s.differs.length ? "; differs in " + s.differs.join(", ") : ""}${s.answers.stored !== s.answers.live ? "; answers changed" : ""}${s.note ? "; " + s.note : ""}`);
  const failed = results.filter(r => r.state === "failed").length + sites.filter(s => s.state === "failed").length, changed = results.filter(r => r.state === "changed").length;
  lines.push("", `${results.length - results.filter(r => r.state === "failed").length} of ${results.length} loaded live; ${changed} changed since the stored network; ${failed} failed.`);
  if (blocked.size) lines.push(`blocked (not NCDOT): ${[...blocked].join(", ")}`);
  if (errs.length) lines.push(`page errors: ${errs.slice(0, 5).join(" | ")}`);
  lines.push(`fresh networks in ${path.join(OUT, "live")} (NETDIR=${path.join(OUT, "live")} runs the ten-network test on them)`, `report: ${path.join(OUT, "live_report.json")}`);
  fs.writeFileSync(path.join(OUT, "live_report.json"), JSON.stringify({page: PAGE, netdir: NETDIR, results, sites, blocked: [...blocked], pageErrors: errs}, null, 1));
  fs.writeFileSync(path.join(OUT, "live_report.txt"), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  process.exit(failed || errs.length ? 1 : 0);
})().catch(e => { console.error("live check stopped: " + e.message); process.exit(1); });
