// ---------- graph source 1: the scenario 1 network saved inside this page ----------
// The junction rule applied to the saved graph: a ramp end that meets an interstate, whose own route continues past that point (same route name, next
// piece's begin measure equal to this piece's end) and leaves on the other side of the interstate's line, is a crossing,
// so the two ramp ends get a node of their own. The saved network holds route names, not RouteIDs, so the route name stands
// in for the RouteID; the geometry is the saved 10-ft copy.
function applyCrossingRule(nodes, edges) {
  const XSTEP = 30, XMARGIN = 0.35, tags = [], crossings = [];
  const away = (poly, at, fromEnd) => { const pp = fromEnd ? poly.slice().reverse() : poly; for (let i = 1; i < pp.length; i++) { const q = pp[i]; if (Math.hypot(q[0] - at[0], q[1] - at[1]) >= XSTEP) return [q[0] - at[0], q[1] - at[1]]; }
    const q = pp[pp.length - 1], v = [q[0] - at[0], q[1] - at[1]]; return Math.hypot(v[0], v[1]) > 3 ? v : null; };
  const side = (t, v) => { if (!t || !v) return null; const cr = t[0] * v[1] - t[1] * v[0], sn = Math.abs(cr) / (Math.hypot(t[0], t[1]) * Math.hypot(v[0], v[1])); return sn < XMARGIN ? 0 : cr > 0 ? 1 : -1; };
  const at = new Map(); edges.forEach(e => { [e.u, e.v].forEach(n => (at.get(n) || at.set(n, []).get(n)).push(e)); });
  edges.forEach(f => { if (!link(f.c) || !f.rn) return;
    [0, 1].forEach(end => { const n = end ? f.v : f.u, p = n.p;
      const c = (at.get(n) || []).find(o => o !== f && o.rn === f.rn && (end ? (Math.abs(o.beg - f.end) < 1e-4 && o.u === n) : (Math.abs(o.end - f.beg) < 1e-4 && o.v === n)));
      if (!c) return; const arr = away(f.pts, p, !!end), dep = away(c.pts, p, c.u !== n);
      for (const o of at.get(n) || []) { if (o.c !== "1") continue; const sa = side(away(o.pts, p, o.v === n && o.u !== n), arr), sd = side(away(o.pts, p, o.v === n && o.u !== n), dep);
        if (sa !== null && sd !== null && sa !== 0 && sd !== 0 && sa !== sd) { tags.push({f, end, n}); 
          if (!crossings.some(x => x.ramp === (f.sn || f.rn) && x.node === n && x.with === (o.sn || o.rn))) crossings.push({ramp: f.sn || f.rn, rn: f.rn, at: [Math.round(p[0]), Math.round(p[1])], with: o.sn || o.rn, node: n}); break; } } }); });
  const made = new Map();     // one new node per (old node, ramp route)
  tags.forEach(({f, end, n}) => { const key = n.k + "|" + f.rn; let m = made.get(key); if (!m) { m = {k: nodes.length, p: n.p, out: [], tag: "#x" + f.rn}; nodes.push(m); made.set(key, m); } if (end) f.v = m; else f.u = m; });
  return crossings;
}
async function graphFromEmbedded() {
  const N = NET_DATA, D = N.dict, q = N.q || 5;
  const nodes = N.nodes.map((p, i) => ({k: i, p, out: []}));
  const edges = N.edges.map((r, i) => { const e = {i, u: nodes[r[0]], v: nodes[r[1]], L: r[2], c: D[r[3]], rn: D[r[4]], sn: D[r[5]], one: !!r[6], rf: r[7], beg: r[8] / 1e4, end: r[9] / 1e4, pts: dec(r[10], q)};
    e.pts[0] = e.u.p; e.pts[e.pts.length - 1] = e.v.p; return e; });
  const devsAll = N.devs.map(d => ({name: D[d[0]], descr: D[d[1]], dms: d[2] === 1, p: [d[3], d[4]]}));
  const crossings = applyCrossingRule(nodes, edges);
  const rf1 = edges.filter(e => e.rf === 1), first = rf1.reduce((a, e) => e.beg < a.beg ? e : a), last = rf1.reduce((a, e) => e.end > a.end ? e : a);
  const g = {source: "embedded", scen: SCEN[0], nodes, edges, devsAll, src: first.u, dst: last.v, P: N.P, rid: N.rid, lrs: N.lrs, lrsShown: N.lrs,
    lrsSource: "measured (device anchor; the saved 2 Nov network)", close: N.close, up: +(N.lrs - first.beg).toFixed(2), down: +(last.end - N.lrs).toFixed(2), box: N.box, digit: N.digit, taken: N.taken, crossings, cw: null, capF: 2, raw: null};
  g.countyJoins = []; g.bridgesRead = !!N.bridges; g.bridgesTaken = N.bridgesTaken || null;
  g.bridgeSplits = applyBridgeRecords(g, (N.bridges || []).map(b => ({nbr: b[0], rid: b[1], p: [b[2], b[3]], under: b[4], carried: b[5], inter: b[6]})));
  return finishGraph(g);
}

