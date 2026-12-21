// Prebuilt routing graph (20 Dec 2026, L120): the junctions of the whole network stored in the workbench page, made once by
// the page's own join rules (joinNetwork: segment ends within 6 ft, the ramp-crossing rule, county lines; then
// applyBridgeRecords: bridge records split junctions where one road passes over another). The road classes are the ones a
// workbench load asks for (1, 2, 3, 80, 81, 82 and 4); classes 6, 7 and 9 of the store are left out, as in every load.
// Usage: node prebuild_graph.js <workbench page> <out.json.gz>
// Output (JSON, gzipped): {version, taken (the store's pull time), built, classes, pieces: store row of each piece in the
// graph, u/v: the junction at each piece's start and end, nodes: [x, y, tag] (NC State Plane ft, EPSG 2264), crossings,
// countyJoins (each with the moved end), bridgeSplits, devices: [store devs row, piece, ft, measure]}. A piece is a row of the store's segs table, so its attributes and
// geometry stay in the store and are not copied.
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, out_] = process.argv.slice(2);
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000});
  const t0 = Date.now();
  const g = await p.evaluate(async () => { const E = await openStore(), t = E.segs, keep = new Set(["1", "2", "3", "80", "81", "82", "4"]);
    const rows = [], segs = []; for (let i = 0; i < t.n; i++) if (keep.has(E.val(t, "RouteClass", i))) { rows.push(i); segs.push(E.feat(t, i)); }
    const bridges = []; for (let i = 0; i < E.bridges.n; i++) bridges.push(E.feat(E.bridges, i));
    const J = joinNetwork(segs, bridges), g = {nodes: J.nodes, edges: J.edges};
    // every piece with a line became one edge, in order; pieces without one are left out
    const used = rows.filter((r, i) => { const pts = segs[i].geometry.paths[0]; return pts && pts.length >= 2; });
    const splits = applyBridgeRecords(g, bridges.filter(f => f.geometry).map(f => ({nbr: f.attributes.BRDG_NBR, rid: f.attributes.RTE_ID, p: [f.geometry.x, f.geometry.y], under: f.attributes.SERVICEUNDER, carried: f.attributes.F_CARRIED, inter: f.attributes.FTR_INTRSC})));
    const id = new Map(); g.nodes.forEach((n, i) => id.set(n, i));
    // device anchors: each camera and message sign on its nearest piece within 500 ft, with the measure there (RouteID's own
    // milepost units, interpolated along the piece's line); a device farther than that from every piece has no anchor
    const C = 500, grid = new Map(); g.edges.forEach((e, i) => { const xs = e.pts.map(q => q[0]), ys = e.pts.map(q => q[1]);
      for (let gx = Math.floor(Math.min(...xs) / C); gx <= Math.floor(Math.max(...xs) / C); gx++) for (let gy = Math.floor(Math.min(...ys) / C); gy <= Math.floor(Math.max(...ys) / C); gy++) { const k = gx + "," + gy; (grid.get(k) || grid.set(k, []).get(k)).push(i); } });
    const devices = []; for (let r = 0; r < E.devs.n; r++) { const q = E.devs.xy[r], gx = Math.floor(q[0] / C), gy = Math.floor(q[1] / C), seen = new Set(); let best = null;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const i of grid.get((gx + dx) + "," + (gy + dy)) || []) { if (seen.has(i)) continue; seen.add(i); const e = g.edges[i]; let acc = 0;
        for (let j = 1; j < e.pts.length; j++) { const [ax, ay] = e.pts[j - 1], [bx, by] = e.pts[j], ddx = bx - ax, ddy = by - ay, l2 = ddx * ddx + ddy * ddy || 1, tt = Math.max(0, Math.min(1, ((q[0] - ax) * ddx + (q[1] - ay) * ddy) / l2)), d = Math.hypot(ax + tt * ddx - q[0], ay + tt * ddy - q[1]);
          if (!best || d < best.d) best = {i, d, at: acc + tt * Math.sqrt(l2)}; acc += Math.sqrt(l2); } }
      if (best && best.d <= C) { const e = g.edges[best.i]; devices.push([r, best.i, Math.round(best.d), +(e.mp0 + (e.mp1 - e.mp0) * best.at / (e.L || 1)).toFixed(4)]); } }
    return {version: VERSION, taken: E.taken || (E.meta && E.meta.taken) || null, built: new Date().toISOString(), classes: [...keep], pieces: used,
      u: g.edges.map(e => id.get(e.u)), v: g.edges.map(e => id.get(e.v)), nodes: g.nodes.map(n => [n.p[0], n.p[1], n.tag || ""]),
      crossings: J.crossings, countyJoins: J.countyJoins, bridgeSplits: splits, deviceFields: ["store devs row", "piece (index in pieces)", "ft from the piece", "measure on the piece's RouteID"], devices, devicesStored: E.devs.n}; });
  g.seconds = Math.round((Date.now() - t0) / 1000); g.pageErrors = errs;
  fs.writeFileSync(out_, zlib.gzipSync(JSON.stringify(g), {level: 9})); await b.close();
  const live = new Set([...g.u, ...g.v]);
  console.log(g.version, "pieces", g.pieces.length, "junctions in use", live.size, "of", g.nodes.length, "| ramp crossings", g.crossings.length, "| county joins", g.countyJoins.length, "| bridge splits", g.bridgeSplits.length, "| devices anchored", g.devices.length, "of", g.devicesStored, "|", g.seconds, "s | page errors", errs.length);
})();
