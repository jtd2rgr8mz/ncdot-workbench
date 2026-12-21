// ---------- graph: common finishing step ----------
// Edge fields: u, v (nodes), L (ft), c (RouteClass), rn (RouteName), sn (StreetName), one (one-way, travelled u to v only),
// rf (1 = affected carriageway, 2 = its opposite carriageway, 0 = anything else), beg/end (measure along the affected
// carriageway, in the same unit as G.lrs), pts (NC State Plane feet, EPSG 2264).
function finishGraph(g) {
  g.nodes.forEach(n => { n.out = []; });
  g.edges.forEach(e => { e.u.out.push({e, to: e.v, fwd: true}); if (!e.one) e.v.out.push({e, to: e.u, fwd: false}); });
  g.edges.forEach(e => { e.closed = e.rf === 1 && e.beg <= g.lrs + g.close && e.end >= g.lrs - g.close; });
  g.devsAll.forEach(d => { d.why = devRead(d); d.counts = !d.why; });
  g.devs = g.devsAll.filter(d => d.counts); g.devsDropped = g.devsAll.length - g.devs.length;
  g.cwNodes = new Set(); g.edges.forEach(e => { if (e.rf === 1) { g.cwNodes.add(e.u); g.cwNodes.add(e.v); } });
  g.routeNum = +g.rid.slice(3, 8);
  g.routeLabel = g.rid[0] === "1" || !ridRoute(g.rid) ? "I-" + g.routeNum : ridRoute(g.rid);   // US-, NC- and SR- routes since 1.9.17
  if (g.scen && g.scen.custom && g.scen.route && g.scen.route.includes("(" + g.routeLabel + ")")) g.routeLabel = g.scen.route;   // an incident entered by street name: "Six Forks Rd (SR-1005)"
  // Signs that can warn traffic on the affected carriageway: nearest to it (not to the opposite one), with their measure.
  const proj = (p, e) => { let best = [1e9, 0], acc = 0; for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), d = Math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]), sl = Math.sqrt(l2); if (d < best[0]) best = [d, acc + t * sl]; acc += sl; }
    const L = e.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - e.pts[i - 1][0], p[1] - e.pts[i - 1][1]) : 0, 0) || 1; return {d: best[0], m: e.beg + (e.end - e.beg) * best[1] / L, e}; };
  const near = (p, list) => list.map(e => proj(p, e)).reduce((a, b) => b.d < a.d ? b : a, {d: 1e9});
  const ridE = g.edges.filter(e => e.rf === 1), oppE = g.edges.filter(e => e.rf === 2);
  g.dms = g.devs.filter(d => d.dms).map(d => { const r = near(d.p, ridE), o = near(d.p, oppE);
    // A sign whose name or description names a different interstate (an I-95 sign plotted beside I-40) is an inventory
    // error, not a sign for this carriageway: never picked, however close it is. An interstate that shares the pavement
    // the sign stands beside is not a different one (19 Dec 2026, L113; the skill's live run 4 flagged good signs named for
    // the other route of a shared stretch): the routes the nearest carriageway piece carries, its own and its Route2-6
    // interstates, all count. On the ten scenarios no sign within 600 ft of the carriageway is set aside (run 19 Dec).
    const routes = [...((d.name || "") + " " + (d.descr || "")).matchAll(/\bI[- ]?0*(\d{2,3})\b/gi)].map(x => +x[1]);
    const carried = new Set(g.rid[0] === "1" ? [g.routeNum] : []); if (r.e) { const rd = String(r.e.rid || ""); if (/^1\d{10}$/.test(rd)) carried.add(+rd.slice(3, 8)); (r.e.alt || []).forEach(x => { if (x.c === "1") carried.add(x.num); }); }
    const wrongRoute = routes.length > 0 && !routes.some(n => carried.has(n));
    return Object.assign(d, {dRid: r.d, dOpp: o.d, m: r.m, wrongRoute, side: wrongRoute ? "other" : r.d < 300 && r.d < o.d ? (o.d - r.d < 40 ? "unclear" : "affected") : "other"}); });
  g.cams = g.devs.filter(d => !d.dms);
  return g;
}

