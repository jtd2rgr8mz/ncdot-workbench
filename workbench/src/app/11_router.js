// ---------- router: shortest route from A through any stops to B on the loaded roads ----------
function nearestEdge(p) { let best = null, bd = 1e12;
  for (const e of G.edges) { for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), d = Math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]); if (d < bd) { bd = d; best = e; } } }
  if (!best) return null;
  const du = Math.hypot(best.u.p[0] - p[0], best.u.p[1] - p[1]), dv = Math.hypot(best.v.p[0] - p[0], best.v.p[1] - p[1]);
  // start from the end a vehicle on this road can leave by; finish at the end it can arrive by (one-way roads run u to v)
  return {e: best, ft: Math.round(bd), nearU: du <= dv}; }
function routeStops() { const L = [], add = (x, label) => x && L.push({label, road: nm(x.e), p: x.p}); add(ROUTE.a, "A"); ROUTE.via.forEach((x, i) => add(x, "Stop " + (i + 1))); add(ROUTE.b, "B"); return L; }
function routeAB() {
  ROUTE.res = null; const A = ROUTE.a, B = ROUTE.b; if (!A || !B) return;
  // the route runs A, then each stop in the order added, then B; at a stop on a one-way road it drives that road in its direction
  const block = e => ROUTE.avoid && e.closed, path = [];
  let cur = {node: A.e.one ? A.e.v : (A.nearU ? A.e.u : A.e.v), c: A.e.c};
  for (const V of ROUTE.via) { const tgt = V.e.one ? V.e.u : (V.nearU ? V.e.u : V.e.v);
    const r = dijkstra(G, {start: cur, goal: (n, c) => n === tgt && allowed(c, V.e.c), zeroOk: true, cost: e => e.L, block}); if (!r) { ROUTE.res = {none: true}; return; }
    path.push(...r.path); if (V.e.one) { path.push({e: V.e, from: V.e.u, to: V.e.v}); cur = {node: V.e.v, c: V.e.c}; } else cur = {node: tgt, c: V.e.c}; }
  const b = B.e.one ? B.e.u : (B.nearU ? B.e.u : B.e.v);
  const r = dijkstra(G, {start: cur, goal: (n, c) => n === b && allowed(c, B.e.c), zeroOk: true, cost: e => e.L, block});
  if (!r) { ROUTE.res = {none: true}; return; } path.push(...r.path);
  const a = A.e.one ? A.e.v : (A.nearU ? A.e.u : A.e.v);
  const legs = []; path.forEach(s => { const n = nm(s.e), g = legs[legs.length - 1]; if (g && g.nm === n) g.L += s.e.L; else legs.push({nm: n, L: s.e.L}); });
  const turns = []; for (let i = 1; i < path.length; i++) { const x = path[i - 1], y = path[i], t = turnAt(x.e, x.from, y.e, y.from); if (t) turns.push({p: x.to.p, dir: t.dir, from: nm(x.e), to: nm(y.e), cam: camNear(x.to.p)}); }
  ROUTE.res = {ft: path.reduce((s, x) => s + x.e.L, 0), path, legs, turns, a, b, usesClosed: path.some(s => s.e.closed)};
}

