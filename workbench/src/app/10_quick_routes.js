// ---------- quick routes: two distance-only routes ----------
function dijkstra(g, opt) {      // opt: start {node, c}, goal(node, c), cost(e), block(e)
  const dist = new Map(), prev = new Map(), K = (n, c) => n.k + "|" + c, h = Heap(); h.push(0, [opt.start.node, opt.start.c]); dist.set(K(opt.start.node, opt.start.c), 0);
  while (h.size) { const [d, [n, c]] = h.pop(); if (d > (dist.get(K(n, c)) ?? Infinity)) continue;
    if (opt.goal(n, c) && (d > 0 || opt.zeroOk)) { const path = []; let k = K(n, c); while (prev.has(k)) { const p = prev.get(k); path.unshift({e: p.e, from: p.from, to: p.to}); k = p.k; } return {d, path}; }
    for (const {e, to} of n.out) { if (opt.block(e) || !(c == null || allowed(c, e.c))) continue; const nd = d + opt.cost(e), kk = K(to, e.c);
      if (nd < (dist.get(kk) ?? Infinity)) { dist.set(kk, nd); prev.set(kk, {k: K(n, c), e, from: n, to}); h.push(nd, [to, e.c]); } } }
  return null; }
function quickRoutes(g) {
  const start = {node: g.src, c: g.cwC || "1"}, goal = (n, c) => n === g.dst && c === (g.cwC || "1");      // arrive on the interstate itself, not on a road that only shares its end node
  const len = r => r && Object.assign(r, {ft: r.path.reduce((a, s) => a + s.e.L, 0)});
  const normal = len(dijkstra(g, {start, goal, cost: e => e.L, block: e => e.rf === 2}));
  const primary = len(dijkstra(g, {start, goal, cost: e => e.L, block: e => e.closed || e.rf === 2}));
  let alternate = null;
  if (primary) { const used = new Set(primary.path.filter(s => s.e.c !== "1" && s.e.c !== "1s").map(s => s.e)); const alt = dijkstra(g, {start, goal, cost: e => used.has(e) ? e.L * 6 : e.L, block: e => e.closed || e.rf === 2});
    if (alt && alt.path.some(s => !used.has(s.e) && s.e.c !== "1" && s.e.c !== "1s")) alternate = len(alt); }
  // where two ramps meet at a node, name the road crossed there (the turn happens at that crossroad)
  const crossAt = n => { const names = new Set(); g.edges.forEach(e => { if ((e.u === n || e.v === n) && !link(e.c) && e.c !== "1" && e.c !== "1s") names.add(e.sn || e.rn); }); return [...names].filter(Boolean).join(" / "); };
  const view = r => r && {ft: r.ft, path: r.path.map((s, i) => { const nx = r.path[i + 1]; return {rn: s.e.rn, sn: s.e.sn, c: s.e.c, L: s.e.L, pts: orient(s.e, s.from), at: s.to.p, cross: nx && link(s.e.c) && link(nx.e.c) ? crossAt(s.to) : ""}; })};
  return {normal: normal && {ft: normal.ft}, primary: view(primary), alternate: view(alternate)};
}
function qSteps(r) { const legs = [];     // a path collapsed into named legs
  r.path.forEach(e => { const n = e.c === "80" || e.c === "82" ? "ramp" + (e.sn ? " (" + e.sn + ")" : "") + (e.cross ? ", then cross " + e.cross : "") : (e.sn || e.rn) + (e.rn ? " [" + e.rn + "]" : "");
    const last = legs[legs.length - 1]; if (last && last.nm === n) last.L += e.L; else legs.push({nm: n, c: e.c, L: e.L, e}); }); return legs; }
function qJunctions(r) { const out = []; for (let i = 1; i < r.path.length; i++) { const a = r.path[i - 1], b = r.path[i]; if (a.rn === b.rn) continue; out.push({p: a.at, from: a.rn, to: b.rn}); } return out; }

