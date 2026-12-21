// Workbench 1.9.5 (15 Dec 2026, ledger L79): the network stored in the page answers fetchNetwork's questions as live NCDOT
// did on 15 Dec 2026, and the workbench gives the same results on it. Offline (network blocked). For each of the ten
// scenarios and both search areas (the 20 runs of check 4, proposed/embedded_routing_network_2026-12-15/full_pull/):
//  1. fetchNetwork(..., STORED) gives exactly the input check4_build_inputs.py cut from the full store (same features,
//     same order), and the same features as the live answer of 15 Dec 05:00 UTC apart from the changes check 4 found
//     (scenario 5 3-mile box: one piece at the box edge; three runs: a portable sign moved 3.6 ft, a test sign removed);
//  2. the workbench's courses, quick routes and carriageway window on the stored input equal 1.9.4's on the live input
//     (check4_graphs_out.json); junction and edge counts too, except scenario 5's 3-mile run (the edge piece);
//  3. the page opens on the stored network for scenario 1 (pulled 15 Dec 03:37 UTC, which is 14 Dec 10:37 PM in North Carolina;
//     the page shows the local date), with the sign area from the store, and no page errors.
//  Since 1.9.7 (15 Dec 2026, L88) step 2 compares with 1.9.7's own results on the stored input (<expect>), because the
//  ramp-crossing rule changes junctions in every scenario; how they differ from 1.9.4's, and the imagery checks of every
//  course that went away, are in proposed/claude_review_2026-12-15/. Without <expect>, step 2 compares with 1.9.4 as before.
//  Since 1.9.14 (20 Dec 2026, L121) a stored box takes its junctions from the prebuilt graph, so its junction, bridge-split
//  and ramp-crossing counts (and the search's partial-route count) are 1.9.14's own (<expect> = stored_network_expect_1.9.14.json),
//  and <routes expect> (stored_network_expect_1.9.7.json) checks that the courses, quick routes and window are still 1.9.7's.
// Usage: node stored_network.test.js <workbench page> <check4_inputs.json.gz> <check4_graphs_out.json> [<expect> [<routes expect>]]
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, inputs_, graphs_, expect_, routes_] = process.argv.slice(2);
const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(inputs_))), ref = JSON.parse(fs.readFileSync(graphs_, "utf8")).runs;
const ver = f => (f.match(/(\d+\.\d+\.\d+)\.json$/) || [, "1.9.7"])[1];
const EXP = expect_ ? JSON.parse(fs.readFileSync(expect_, "utf8")).runs : null, VS = EXP ? ver(expect_) + " on the stored input" : "1.9.4 on live";
const ROUTES = routes_ ? JSON.parse(fs.readFileSync(routes_, "utf8")).runs : null, RV = routes_ ? ver(routes_) : "";
const routeOf = o => JSON.stringify({cw: o.cw, courses: o.courses, limit: o.limit, quick: o.quick});
const canon = f => JSON.stringify(Object.keys(f.attributes).sort().map(k => [k, f.attributes[k]])) + JSON.stringify(f.geometry);
const KNOWN_LIVE = {"5_15840": ["segs", "devs"], "5_31680": ["devs"], "6_31680": ["devs"]};   // check 4's own findings
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; let fail = 0;
  const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
  p.on("pageerror", e => errs.push(String(e)));
  await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_));
  await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  const start = await p.evaluate(() => ({v: VERSION, status: document.getElementById("status").textContent, scen: window.__t.G.scen.id, full: window.__t.plan().full}));
  ok(start.scen === 1 && /^Stored network · NCDOT data of 1[45] Dec 2026$/.test(start.status) && start.full, "opens on the stored network for scenario 1, sign area from the store (" + start.status + ")");
  for (const [key, pair] of Object.entries(runs)) {
    const L = pair.live, S = pair.store;
    const got = await p.evaluate(async r => { const t = window.__t, s = Object.assign({}, t.SCEN[r.scenId - 1], {lrs: r.lrs, lrsSource: r.lrsSource});
      const raw = await t.fetchNetwork(s, {box: r.box, up: r.up, down: r.down}, {secondary: r.secondary}, t.STORED);
      const g = t.graphFromFeatures(raw, "store"); t.useGraph(g, "test"); t.runSearch(); const R = t.RESULT, Q = t.QUICK, mi = ft => +(ft / 5280).toFixed(2);
      const view = q => q && {mi: mi(q.ft), legs: q.path ? q.path.map(e => e.rn + "/" + (e.sn || "")).filter((x, i, a) => x !== a[i - 1]).join(" > ") : null};
      return {raw, res: {nodes: g.nodes.length, edges: g.edges.length, bridgeSplits: g.bridgeSplits.length, crossings: g.crossings.length, cw: g.cw && {up: g.cw.upMi, down: g.cw.downMi, short: g.cw.short},
        courses: R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")]),
        labels: R.labels, limit: !!R.limit, quick: {normal: Q.normal && mi(Q.normal.ft), primary: view(Q.primary), alternate: view(Q.alternate)}}}; }, S);
    const kinds = ["main", "segs", "devs", "bridges"];
    const exact = kinds.every(k => JSON.stringify(got.raw[k].map(canon)) === JSON.stringify(S[k].map(canon)));
    const vsLive = kinds.filter(k => JSON.stringify(got.raw[k].map(canon).sort()) !== JSON.stringify(L[k].map(canon).sort()));
    const want = KNOWN_LIVE[key] || [];
    ok(exact, `${key}: stored input = check 4's cut from the full store (${kinds.map(k => k + " " + got.raw[k].length).join(", ")})`);
    ok(JSON.stringify(vsLive) === JSON.stringify(want), `${key}: against live 15 Dec 05:00 UTC, differs only where check 4 found NCDOT changes (${vsLive.join(", ") || "none"})`);
    const r = EXP ? EXP[key] : ref[key].live, s = got.res, drop = o => Object.assign({}, o, {nodes: 0, edges: 0});
    const same = JSON.stringify(key === "5_15840" ? drop(s) : s) === JSON.stringify(key === "5_15840" ? drop(r) : r);
    if (ROUTES) ok(routeOf(got.res) === routeOf(ROUTES[key]), `${key}: courses, quick routes and window = ${RV} on the stored input`);
    ok(same, `${key}: courses, routes and window = ${VS} (${s.courses.length} courses; quick ${s.quick.normal}/${s.quick.primary && s.quick.primary.mi}/${s.quick.alternate && s.quick.alternate.mi})` + (key === "5_15840" ? `; junctions/edges ${s.nodes}/${s.edges} vs live ${r.nodes}/${r.edges}` : ""));
  }
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
  await b.close(); console.log(fail ? "FAILED " + fail : "ALL PASS"); process.exit(fail ? 1 : 0);
})();
