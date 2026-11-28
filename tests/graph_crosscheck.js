// Cross-check of the workbench's road graph against an independent graph library (tests/graphlib/graph.ts).
// Usage: node graph_crosscheck.js <workbench page> <out.json>
// graph.ts is compiled to a scratch folder with tsc (on PATH) and used as a second implementation. Fixtures:
// the scenario 1 network as GeoJSON (tests/fixtures/scenario1_network.geojson, from the same capture as the page's
// embedded network) and the runs with walks (tests/fixtures/scenario1_walked_runs.json).
// Checks:
//  A. every one of the workbench's 863 edges has the GeoJSON segment's length, class, route and street (edge i = edge i)
//  B. each workbench node is one GeoJSON node; the only extra nodes are the junction rule's crossings and the bridge splits
//  C. connected pieces (library bfsForest, direction ignored): the same count on both graphs
//  D. shortest routes (library shortestPaths, one-way roads directed): the workbench's normal route and its router check
//     are not beaten by the library on the same graph with the same blocked edges
//  E. every walk of every walked run stays connected in the workbench's graph (a bridge split never cuts a road from itself)
const { chromium } = require("playwright"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const T = __dirname;
const [page_, out_] = process.argv.slice(2);
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kit-"));
  execFileSync("tsc", ["--noCheck", "--module", "commonjs", "--target", "ES2020", "--outDir", tmp, path.join(T, "graphlib/graph.ts")]);
  const kit = require(path.join(tmp, "graph.js"));
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, { timeout: 60000 });
  const W = await p.evaluate(async () => {
    const t = window.__t, g = await t.graphFromEmbedded(); t.useGraph(g, "embedded"); t.runSearch();
    const r = g.edges.find(e => e.rn === "RMP-1108"), a = g.edges.find(e => e.rn === "NC-54" && e.v === r.u), to = g.edges.find(e => e.rn === "I-40" && e.sn === "I 40 WB" && e.u === r.v);
    const mid = e => e.pts.length > 2 ? e.pts[Math.floor(e.pts.length / 2)] : [(e.pts[0][0] + e.pts[1][0]) / 2, (e.pts[0][1] + e.pts[1][1]) / 2];
    t.ROUTE.via = []; t.ROUTE.avoid = false; t.ROUTE.a = Object.assign(t.nearestEdge(mid(a)), { p: mid(a) }); t.ROUTE.b = Object.assign(t.nearestEdge(mid(to)), { p: mid(to) }); t.routeAB();
    return { edges: g.edges.map(e => [e.i, String(e.u.k), String(e.v.k), e.L, e.c, e.rn, e.sn || "", e.one, e.rf, e.closed]), nodes: g.nodes.map(n => [String(n.k), n.tag || ""]),
      src: String(g.src.k), dst: String(g.dst.k), normal: t.QUICK.normal.ft, router: { ft: t.ROUTE.res.ft, a: String(t.ROUTE.res.a.k), b: String(t.ROUTE.res.b.k) } };
  });
  await b.close();
  const gj = JSON.parse(fs.readFileSync(path.join(T, "fixtures/scenario1_network.geojson"), "utf8"));
  const segs = new Map();
  gj.features.filter(f => f.properties.layer === "Road segments").forEach(f => segs.set(f.properties.edge, { ...f.properties, ft: f.properties.length_ft }));
  (gj.skipped_edges || []).forEach(s => segs.set(s.edge, { ...s, ft: s.field2_ft }));
  const R = { page: path.basename(page_), checks: {} }, put = (k, ok, detail) => { R.checks[k] = { ok, ...detail }; console.log((ok ? "ok   " : "FAIL ") + k + " " + JSON.stringify(detail)); };
  // A
  const bad = W.edges.filter(([i, , , L, c, rn, sn]) => { const s = segs.get(i); return !s || s.ft !== L || s.route_class_code_INFERRED !== c || s.ref_INFERRED !== rn || (s.street_INFERRED || "") !== sn; });
  put("A edges equal the GeoJSON segments", bad.length === 0 && W.edges.length === segs.size, { workbenchEdges: W.edges.length, geojsonSegments: segs.size, mismatched: bad.slice(0, 5).map(e => e[0]) });
  // B
  const base = k => k.split("/")[0], map = new Map(); let conflicts = 0;
  W.edges.forEach(([i, u, v]) => { const s = segs.get(i); for (const [wk, gk] of [[base(u), s.node_a], [base(v), s.node_b]]) { if (map.has(wk) && map.get(wk) !== gk) conflicts++; map.set(wk, gk); } });
  // a GeoJSON node may stand for more than one workbench node only where the workbench made the extra node on purpose:
  // the junction rule's crossing nodes (tag "#x<route>") and the bridge records' nodes ("<k>/b<bridge>")
  const tag = new Map(W.nodes.map(([k, t]) => [k, t])), shared = new Map();
  for (const [wk, gk] of map) (shared.get(gk) || shared.set(gk, []).get(gk)).push(wk);
  const groups = [...shared.values()].filter(ws => ws.length > 1), extra = groups.flatMap(ws => ws.filter(k => tag.get(k).startsWith("#x")));
  const unexplained = groups.filter(ws => ws.filter(k => !tag.get(k).startsWith("#x")).length !== 1).flat();
  const split = W.nodes.filter(([k, t]) => k.includes("/") && t.startsWith("#bridge"));
  put("B nodes map onto the GeoJSON's, extra nodes only from the junction and bridge rules", conflicts === 0 && unexplained.length === 0 && map.size + split.length === W.nodes.length,
    { workbenchNodes: W.nodes.length, mappedBaseNodes: map.size, geojsonNodesUsed: shared.size, conflicts, crossingRuleNodes: extra.length, unexplained, bridgeSplitNodes: split.length });
  // C
  const wg = kit.buildGraph(W.edges, { getId: e => e[0], getFrom: e => e[1], getTo: e => e[2], directed: e => e[7] });
  const gg = kit.buildGraph([...segs.values()], { getId: s => s.edge, getFrom: s => s.node_a, getTo: s => s.node_b });
  const pieces = g => kit.bfsForest(g, { ignoreDirection: true }).roots.length;
  const pw = pieces(wg), pg = pieces(gg);
  put("C connected pieces equal", pw === pg, { workbench: pw, geojson: pg, workbenchNodes: wg.nodes.length, geojsonNodes: gg.nodes.length });
  // D
  const byId = new Map(W.edges.map(e => [e[0], e]));
  const sp = (from, to, block) => { const r = kit.shortestPaths(wg, [from], { weight: e => byId.get(e.id)[3], followEdge: e => !block(byId.get(e.id)) }); return r.visits.has(to) ? r.visits.get(to).distance : null; };
  const kNormal = sp(W.src, W.dst, e => e[8] === 2), kRouter = sp(W.router.a, W.router.b, () => false);
  put("D shortest routes agree", kNormal === W.normal && kRouter === W.router.ft,
    { normalWorkbenchFt: W.normal, normalLibraryFt: kNormal, routerWorkbenchFt: W.router.ft, routerLibraryFt: kRouter,
      note: "the library has no road-class rule, so it may only be shorter; equal means the class rule did not change these routes" });
  // E
  const runs = JSON.parse(fs.readFileSync(path.join(T, "fixtures/scenario1_walked_runs.json"), "utf8")).filter(r => r.walk);
  const ends = new Map(W.edges.map(e => [e[0], [e[1], e[2]]])); let broken = [];
  runs.forEach(r => { const ids = r.walk.map(s => s.edge).filter(x => x != null); for (let i = 1; i < ids.length; i++) { const a = ends.get(ids[i - 1]), c = ends.get(ids[i]); if (!a || !c || !a.some(n => c.includes(n))) { broken.push(`${r.ref || ""} ${r.street || ""} @${ids[i - 1]}>${ids[i]}`); break; } } });
  put("E walks stay connected in the workbench graph", broken.length === 0, { walkedRuns: runs.length, broken: broken.slice(0, 10), brokenCount: broken.length });
  fs.writeFileSync(out_, JSON.stringify(R, null, 1));
  const n = Object.values(R.checks).filter(c => !c.ok).length; console.log(n ? `FAILED ${n}` : `ALL PASS ${Object.keys(R.checks).length}`); process.exit(n ? 1 : 0);
})();
