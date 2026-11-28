// Run the detour workbench page offline and record what every module produces, so two builds can be compared.
// Usage: node workbench_probe.js <page.html> <out.json>
// Network blocked (the page must work from disk alone); clock fixed at 2026-11-28 12:00 ET so exports carry the same
// time; timings (RESULT.ms, log lines with "ms") are left out because they differ from run to run.
// What it records, by module:
//   graph source 1 + finishing step + bridge records: node and edge counts, total feet, feet per road, bridge splits
//   turn rule + course search: the courses (miles, turns, turns without camera, sign, roads) and labels examined
//   quick routes: normal / primary / alternate, with their legs
//   router: the ramp check, NC-54 onto RMP-1108 onto I-40 WB
//   incident plan: signs and cameras
//   results out + KMZ: the text summary, the JSON export, the KML text
//   loading (saved views): for each of the ten saved scenarios, the summary text
//   start: no page errors, the version
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
(async () => {
  const [page_, out_] = process.argv.slice(2);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 }, timezoneId: "America/New_York" });
  const errs = [], blocked = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.route(/^https?:/, r => { blocked.push(r.request().url().slice(0, 80)); r.abort(); });
  await p.clock.setFixedTime(new Date("2026-11-28T17:00:00Z"));
  await p.goto("file://" + path.resolve(page_));
  await p.waitForFunction(() => window.__t && window.__t.RESULT, null, { timeout: 60000 });
  const o = await p.evaluate(async () => {
    const t = window.__t, mi = ft => +(ft / 5280).toFixed(2), out = {};
    const scrub = x => JSON.parse(JSON.stringify(x, (k, v) => (k === "ms" ? undefined : v)));
    const g = await t.graphFromEmbedded(); t.useGraph(g, "embedded"); t.runSearch();
    const R = t.RESULT, Q = t.QUICK;
    const perRoad = {}; g.edges.forEach(e => { const k = e.c + "|" + e.rn + "|" + (e.sn || ""); perRoad[k] = (perRoad[k] || 0) + e.L; });
    out.graph = { nodes: g.nodes.length, edges: g.edges.length, feet: g.edges.reduce((a, e) => a + e.L, 0), oneWay: g.edges.filter(e => e.one).length,
      closed: g.edges.filter(e => e.closed).length, perRoad, src: g.src && g.src.k, dst: g.dst && g.dst.k,
      bridgeSplits: g.bridgeSplits.map(s => [s.nbr, s.with.join("|"), s.over.join("|"), (s.rampsBelow || []).join("|"), s.also.join("|"), s.at.join(",")]) };
    out.courses = R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")]);
    out.labels = R.labels; out.none = !!R.none; out.limit = !!R.limit;
    const view = r => r && { ft: r.ft, legs: r.path ? r.path.map(s => [s.rn, s.sn, s.c, s.L]) : null };
    out.quick = { normal: Q.normal && Q.normal.ft, primary: view(Q.primary), alternate: view(Q.alternate) };
    const r = g.edges.find(e => e.rn === "RMP-1108");
    const a = g.edges.find(e => e.rn === "NC-54" && e.v === r.u), to = g.edges.find(e => e.rn === "I-40" && e.sn === "I 40 WB" && e.u === r.v);
    const mid = e => e.pts.length > 2 ? e.pts[Math.floor(e.pts.length / 2)] : [(e.pts[0][0] + e.pts[1][0]) / 2, (e.pts[0][1] + e.pts[1][1]) / 2];
    t.ROUTE.via = []; t.ROUTE.avoid = false; t.ROUTE.a = Object.assign(t.nearestEdge(mid(a)), {p: mid(a)}); t.ROUTE.b = Object.assign(t.nearestEdge(mid(to)), {p: mid(to)}); t.routeAB();   // p: the clicked point, as the page records it
    out.router = { ft: Math.round(t.ROUTE.res.ft), legs: t.ROUTE.res.legs.map(l => l.nm), a: t.ROUTE.res.a.k, b: t.ROUTE.res.b.k };
    const pl = t.plan(); out.plan = scrub({ signs: pl.signs, cams: pl.cams && { verify: pl.cams.verify && [pl.cams.verify.c.name, pl.cams.verify.ft] } });
    out.summary = t.summaryText(); out.json = scrub(t.resultJSON()); out.kml = t.buildKml();
    out.saved = [];
    for (let i = 0; i < t.SCEN.length; i++) { await t.showSaved(i); out.saved.push(t.summaryText()); }
    return out;
  });
  o.version = await p.evaluate(() => VERSION);
  o.errs = errs; o.blockedRequests = blocked.length;
  fs.writeFileSync(out_, JSON.stringify(o, null, 1));
  console.log(`${page_}: ${o.courses.length} courses, ${o.saved.length} saved views, ${errs.length} page errors, ${blocked.length} outside requests blocked`);
  await b.close();
})();
