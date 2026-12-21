// Prebuilt graph check (20 Dec 2026, L120): for each stored run of check 4 (ten scenarios x two search areas), the
// junctions the workbench makes from that box's pieces (graphFromFeatures, bridge splits included) against the prebuilt
// graph's junctions for the same pieces. A box junction agrees when its piece ends are exactly the prebuilt junction's
// ends among the box's pieces. Usage: node check_prebuilt.js <workbench page> <check4_inputs.json.gz> <prebuilt.json.gz> <out.json>
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, inp, pre_, out_] = process.argv.slice(2);
const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(inp))), PB = JSON.parse(zlib.gunzipSync(fs.readFileSync(pre_)));
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000});
  await p.evaluate(async PB => { const E = await openStore(), t = E.segs, key = new Map();
    const k = (rid, b, e, pt) => rid + "|" + b + "|" + e + "|" + pt[0] + "," + pt[1];
    PB.pieces.forEach((r, i) => key.set(k(E.val(t, "RouteID", r), E.val(t, "BeginMp1", r), E.val(t, "EndMp1", r), E.pts(t, r)[0]), i));
    window.__PB = {PB, key, k}; }, {pieces: PB.pieces, u: PB.u, v: PB.v, nodes: PB.nodes});
  const out = {};
  for (const [name, pair] of Object.entries(runs)) {
    out[name] = await p.evaluate(raw => { const {PB, key, k} = window.__PB;
      const valid = raw.segs.filter(f => f.geometry && f.geometry.paths && f.geometry.paths[0] && f.geometry.paths[0].length >= 2);
      const pts0 = valid.map(f => f.geometry.paths[0][0].slice());   // before county joins move any end
      const g = graphFromFeatures(raw, "file"); let unmatched = 0;
      const pi = valid.map((f, i) => { const a = f.attributes, x = key.get(k(a.RouteID, a.BeginMp1, a.EndMp1, pts0[i])); if (x === undefined) unmatched++; return x; });
      const boxEnds = new Map(), preEnds = new Map(), inBox = new Set(pi.filter(x => x !== undefined));
      g.edges.forEach((e, i) => { if (pi[i] === undefined) return; [[e.u, 0], [e.v, 1]].forEach(([n, end]) => { const s = boxEnds.get(n) || boxEnds.set(n, []).get(n); s.push(pi[i] + ":" + end); }); });
      inBox.forEach(r => [[PB.u[r], 0], [PB.v[r], 1]].forEach(([n, end]) => { const s = preEnds.get(n) || preEnds.set(n, []).get(n); s.push(r + ":" + end); }));
      const preOf = new Map(); preEnds.forEach((L, n) => L.forEach(x => preOf.set(x, n)));
      const box = raw.box, P = g.P, edgeFt = q => Math.min(Math.abs(Math.abs(q[0] - P[0]) - box), Math.abs(Math.abs(q[1] - P[1]) - box));
      const bad = []; let agree = 0;
      boxEnds.forEach((L, n) => { const ps = new Set(L.map(x => preOf.get(x))); const pn = [...ps][0];
        const same = ps.size === 1 && preEnds.get(pn).length === L.length; if (same) { agree++; return; }
        bad.push({at: n.p.map(Math.round), tag: n.tag || "", ends: L.length, prebuiltJunctions: ps.size, prebuiltEnds: [...ps].map(x => (preEnds.get(x) || []).length), nearBoxEdgeFt: Math.round(edgeFt(n.p)),
          roads: [...new Set(g.edges.filter(e => e.u === n || e.v === n).map(e => e.sn || e.rn))]}); });
      return {pieces: valid.length, unmatched, junctions: boxEnds.size, agree, differ: bad.length, bad}; }, pair.store);
    const r = out[name]; console.log(name, "pieces", r.pieces, "unmatched", r.unmatched, "| junctions", r.junctions, "agree", r.agree, "differ", r.differ, r.differ ? "(near box edge <500 ft: " + r.bad.filter(x => x.nearBoxEdgeFt < 500).length + ")" : ""); }
  fs.writeFileSync(out_, JSON.stringify({prebuilt: {version: PB.version, built: PB.built}, runs: out, pageErrors: errs}, null, 1)); await b.close(); console.log("page errors", errs.length); })();
