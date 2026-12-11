// Editing a route on the loaded road network: snapping, following roads, control points with undo and redo, selecting
// by polygon, and writing the route as turn-by-turn sentences. No DOM here; the map (app/map.js) calls these.
//
// The network is the workbench's graph (app/lib/engines.js): nodes {k, p, out}, edges {i, u, v, L, c, rn, sn, one,
// rf, closed, pts}, in NC State Plane feet. Its own rules are used, not copied: `allowed` (an Interstate's lanes connect
// only to Interstates and ramps), one-way edges run u to v, and `turnAt` says what counts as a turn.
//
// A route is its control points: wps = [{p: [x, y], mode: "road" | "line"}]. The leg that arrives at a point follows the
// roads ("road": the shortest drivable way from the point before) or is a straight line ("line"). Legs are worked out
// from the points and the network, so a stored route needs only its points.

// ---------- geometry ----------
export const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
export const lineFt = pts => pts.reduce((s, p, i) => i ? s + dist(p, pts[i - 1]) : 0, 0);
// nearest point on a polyline: {d, t (fraction of its length), q}
export function projectOn(p, pts) {
  let best = {d: Infinity, t: 0, q: pts[0]}, run = 0; const total = lineFt(pts) || 1;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, L = Math.sqrt(l2);
    const u = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0, q = [a[0] + u * dx, a[1] + u * dy], d = dist(p, q);
    if (d < best.d) best = {d, t: (run + u * L) / total, q}; run += L; }
  return best;
}
// the part of a polyline between two fractions of its length, in order t0 -> t1 (reversed when t1 < t0)
export function subline(pts, t0, t1) {
  if (t1 < t0) return subline(pts, t1, t0).reverse();
  const total = lineFt(pts), a = t0 * total, b = t1 * total, out = []; let run = 0;
  const at = (i, d) => { const p = pts[i - 1], q = pts[i], L = dist(p, q) || 1, u = (d - run) / L; return [p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]; };
  for (let i = 1; i < pts.length; i++) { const L = dist(pts[i - 1], pts[i]);
    if (!out.length && run + L >= a) out.push(at(i, a));
    if (out.length) { if (run + L >= b) { out.push(at(i, b)); break; } out.push(pts[i]); }
    run += L; }
  if (out.length < 2) out.push(out[0] || pts[pts.length - 1]);
  return out;
}
export function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
  return inside;
}

// ---------- snapping ----------
const bbox = e => e._bb || Object.defineProperty(e, "_bb", {value: e.pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]), enumerable: false})._bb;
// the nearest road to a point: {e, t, p (on the road), d}
export function nearestRoad(g, p, tol = Infinity) {
  let best = null;
  for (const e of g.edges) { const b = bbox(e), lim = best ? best.d : tol;
    if (p[0] < b[0] - lim || p[0] > b[2] + lim || p[1] < b[1] - lim || p[1] > b[3] + lim) continue;
    const r = projectOn(p, e.pts); if (r.d <= lim && (!best || r.d < best.d)) best = {e, t: r.t, p: r.q, d: r.d}; }
  return best;
}
// Snap a point: to a listed point (a control point, a camera, a sign) or a junction first, else onto the nearest road,
// each within tol feet. A junction snap keeps the road nearest the pointer, since two roads can share a junction
// without connecting (an overpass). Returns {kind: "point" | "node" | "road", p, e, t, d, ref} or null.
export function snap(g, p, tol, {points = [], nodes = true, roads = true} = {}) {
  let best = null;
  for (const x of points) { const d = dist(p, x.p); if (d <= tol && (!best || d < best.d)) best = {kind: "point", p: x.p, d, ref: x}; }
  const road = g && roads ? nearestRoad(g, p, tol * 2) : null;
  if (g && nodes && !best && road) for (const n of [road.e.u, road.e.v]) { const d = dist(p, n.p);
    if (d <= tol && (!best || d < best.d)) best = {kind: "node", p: n.p, d, e: road.e, t: n === road.e.u ? 0 : 1, node: n}; }
  if (best && best.kind === "point" && g) { const r = nearestRoad(g, best.p, 40); if (r) { best.e = r.e; best.t = r.t; } }
  if (best) return best;
  return road && road.d <= tol ? {kind: "road", p: road.p, d: road.d, e: road.e, t: road.t} : null;
}

// ---------- following roads ----------
function Heap() { const h = []; return {get size() { return h.length; },
  push(k, v) { h.push([k, v]); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } },
  pop() { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; }}; }

// The shortest drivable way from position A to position B (each {e, t}) on the network. Follows one-way directions and
// the workbench's class rule; avoids the closed stretch (opt.avoidClosed, default true) and any edge in opt.banned
// (a Set of edge numbers), except the two edges the positions are on. Returns {ft, pts, steps: [{e, from, to, ft}]} or null.
export function routeBetween(eng, A, B, opt = {}) {
  const block = e => e !== A.e && e !== B.e && ((opt.avoidClosed !== false && e.closed) || (opt.banned && opt.banned.has(e.i)));
  if (A.e === B.e) {
    if (B.t >= A.t) return {ft: (B.t - A.t) * A.e.L, pts: subline(A.e.pts, A.t, B.t), steps: [{e: A.e, from: A.e.u, to: A.e.v, ft: (B.t - A.t) * A.e.L}]};
    if (!A.e.one) return {ft: (A.t - B.t) * A.e.L, pts: subline(A.e.pts, A.t, B.t), steps: [{e: A.e, from: A.e.v, to: A.e.u, ft: (A.t - B.t) * A.e.L}]};
  }
  const K = (n, c) => n.k + "|" + c, dist = new Map(), prev = new Map(), h = Heap();
  const start = (n, d, from) => { dist.set(K(n, A.e.c), d); prev.set(K(n, A.e.c), {k: null, e: A.e, from, to: n}); h.push(d, [n, A.e.c]); };
  start(A.e.v, (1 - A.t) * A.e.L, A.e.u); if (!A.e.one) start(A.e.u, A.t * A.e.L, A.e.v);
  let best = null;
  while (h.size) { const [d, [n, c]] = h.pop(); if (best && d >= best.ft) break; if (d > (dist.get(K(n, c)) ?? Infinity)) continue;
    if (eng.allowed(c, B.e.c)) {
      if (n === B.e.u && (!best || d + B.t * B.e.L < best.ft)) best = {ft: d + B.t * B.e.L, k: K(n, c), enter: B.e.u};
      if (!B.e.one && n === B.e.v && (!best || d + (1 - B.t) * B.e.L < best.ft)) best = {ft: d + (1 - B.t) * B.e.L, k: K(n, c), enter: B.e.v};
    }
    for (const {e, to} of n.out) { if (block(e) || !eng.allowed(c, e.c)) continue; const nd = d + e.L, kk = K(to, e.c);
      if (nd < (dist.get(kk) ?? Infinity)) { dist.set(kk, nd); prev.set(kk, {k: K(n, c), e, from: n, to}); h.push(nd, [to, e.c]); } } }
  if (!best) return null;
  const steps = []; for (let k = best.k; k; ) { const p = prev.get(k); steps.unshift({e: p.e, from: p.from, to: p.to, ft: p.e.L}); k = p.k; }
  steps[0].ft = (steps[0].from === A.e.u ? 1 - A.t : A.t) * A.e.L;
  steps.push({e: B.e, from: best.enter, to: best.enter === B.e.u ? B.e.v : B.e.u, ft: (best.enter === B.e.u ? B.t : 1 - B.t) * B.e.L});
  const pts = [];
  steps.forEach((s, i) => { const fwd = s.from === s.e.u; let a = fwd ? 0 : 1, b = fwd ? 1 : 0;
    if (i === 0) a = A.t; if (i === steps.length - 1) b = B.t;
    const part = subline(s.e.pts, a, b); pts.push(...(pts.length ? part.slice(1) : part)); });
  return {ft: best.ft, pts, steps};
}

// ---------- the route: control points, legs, undo and redo ----------
const key = (a, b, opt) => [a.p, b.p, b.mode, opt.avoidClosed !== false, [...(opt.banned || [])].join(",")].join("|");
// Work out the legs between control points. ctx = {eng, g, cache (a Map, optional)}; opt = {avoidClosed, banned}.
// A "road" leg with no network, or with a point too far from any road (ROAD_REACH_FT), or with no drivable way, is
// drawn straight and marked kind "gap" with the reason, so the operator sees it is not a road route.
export const ROAD_REACH_FT = 500;
export function legs(ctx, wps, opt = {}) {
  const out = [];
  for (let i = 1; i < wps.length; i++) { const a = wps[i - 1], b = wps[i], k = key(a, b, opt);
    let leg = ctx.cache && ctx.cache.get(k);
    if (!leg) {
      const straight = (kind, why) => ({kind, why, pts: [a.p, b.p], ft: dist(a.p, b.p), steps: null});
      if (b.mode === "line") leg = straight("line");
      else if (!ctx.g) leg = straight("gap", "no road network is loaded");
      else { const A = nearestRoad(ctx.g, a.p, ROAD_REACH_FT), B = nearestRoad(ctx.g, b.p, ROAD_REACH_FT);
        if (!A || !B) leg = straight("gap", "a point is more than " + ROAD_REACH_FT + " ft from any loaded road");
        else { const r = routeBetween(ctx.eng, A, B, opt);
          leg = r ? {kind: "road", pts: [a.p, ...r.pts, b.p], ft: r.ft + dist(a.p, r.pts[0]) + dist(b.p, r.pts[r.pts.length - 1]), steps: r.steps} : straight("gap", "no drivable way between these points on the loaded roads"); } }
      if (ctx.cache) ctx.cache.set(k, leg);
    }
    out.push(leg); }
  return out;
}

// Undo and redo over any value (here the list of control points). Values are kept as given: never change one in place.
export function History(first, limit = 200) {
  let past = [], now = first, future = [];
  return {get value() { return now; }, get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    set(v) { past.push(now); if (past.length > limit) past.shift(); now = v; future = []; return now; },
    undo() { if (past.length) { future.push(now); now = past.pop(); } return now; },
    redo() { if (future.length) { past.push(now); now = future.pop(); } return now; },
    reset(v) { past = []; future = []; now = v; return now; }};
}
export const addPoint = (wps, p, mode) => [...wps, {p, mode}];
export const movePoint = (wps, i, p) => wps.map((w, k) => k === i ? {p, mode: w.mode} : w);
export const removePoint = (wps, i) => wps.filter((_, k) => k !== i);
export const removePoints = (wps, idx) => wps.filter((_, k) => !idx.includes(k));
// a new point on leg number `leg` (between points leg and leg + 1); it takes the leg's mode
export const insertPoint = (wps, leg, p) => [...wps.slice(0, leg + 1), {p, mode: wps[leg + 1].mode}, ...wps.slice(leg + 1)];
export const reversePoints = wps => wps.map((w, i, a) => ({p: a[a.length - 1 - i].p, mode: i ? a[a.length - i].mode : "road"}));
// which leg of a route a point is nearest to: {leg, d, q}
export function nearestLeg(ls, p) { let best = null; ls.forEach((l, i) => { const r = projectOn(p, l.pts); if (!best || r.d < best.d) best = {leg: i, d: r.d, q: r.q}; }); return best; }

// ---------- a course from the search, as an editable route ----------
// A course is a list of steps {e, from, to}. Its off-carriageway part becomes control points that reproduce it exactly:
// one at its start, one at its end, one where each named road begins, and more wherever the shortest way between two
// of them would leave the course (each leg is checked, and split at its middle step until it matches).
export function courseToPoints(eng, g, course, opt = {}) {
  const st = course.steps, i0 = st.findIndex(s => s.e.rf !== 1); let i1 = st.length - 1; while (i1 > i0 && st[i1].e.rf === 1) i1--;
  const mid = st.slice(i0, i1 + 1), at = (s, f) => { const t = s.from === s.e.u ? f : 1 - f; return {s, pos: {e: s.e, t}, p: subline(s.e.pts, t, t)[0]}; };
  const marks = [at(mid[0], 0.02)];
  for (let i = 1; i < mid.length - 1; i++) if (eng.nm(mid[i].e) !== eng.nm(mid[i - 1].e)) marks.push(at(mid[i], 0.5));
  marks.push(at(mid[mid.length - 1], 0.98));
  const same = (a, b) => { const r = routeBetween(eng, a.pos, b.pos, opt), want = mid.slice(mid.indexOf(a.s), mid.indexOf(b.s) + 1); return !!r && r.steps.length === want.length && r.steps.every((x, k) => x.e === want[k].e); };
  for (let i = 0; i < marks.length - 1; ) { const a = marks[i], b = marks[i + 1], ia = mid.indexOf(a.s), ib = mid.indexOf(b.s);
    if (ib - ia <= 1 || same(a, b)) { i++; continue; }
    marks.splice(i + 1, 0, at(mid[Math.floor((ia + ib) / 2)], 0.5)); }
  return marks.map(m => ({p: m.p, mode: "road"}));
}

// ---------- selecting by polygon ----------
// What lies inside a polygon: roads (any vertex inside), cameras and signs, and control points (by number).
export function selectIn(g, poly, wps = []) {
  const inside = p => pointInPolygon(p, poly);
  return {edges: g ? g.edges.filter(e => e.pts.some(inside)).map(e => e.i) : [],
    cams: g ? g.cams.filter(d => inside(d.p)).map(d => d.name) : [], signs: g ? g.dms.filter(d => inside(d.p)).map(d => d.name) : [],
    wps: wps.map((w, i) => inside(w.p) ? i : -1).filter(i => i >= 0)};
}
// the course search's bans for a set of roads: the search then enters none of them, from either end
export const bansFor = (g, edgeNumbers) => { const s = new Set(); for (const i of edgeNumbers) { const e = g.edges[i]; if (e) { s.add("e:" + e.i + ":" + e.u.k); s.add("e:" + e.i + ":" + e.v.k); } } return s; };

// ---------- turn by turn ----------
// The route as sentences, one turn per sentence (the form the SOP asks of a detour, 7.4-7.6), from the road names in
// NCDOT's data. A draft: exit numbers and local names are the operator's to add.
const miles = ft => { const m = ft / 5280; return m < 0.1 ? Math.round(ft / 10) * 10 + " ft" : m.toFixed(1) + " mi"; };
const roadName = e => { const sn = String(e.sn || "").trim(), rn = String(e.rn || "").trim().replace("-", " "); return sn && rn && sn.replace(/\s+/g, " ").toUpperCase().indexOf(rn.toUpperCase()) < 0 ? `${sn} (${rn})` : sn || rn || "the unnamed road"; };
export function directions(eng, ls) {
  const out = [];
  let runs = [];
  const flush = () => {
    runs.forEach((r, i) => { const prev = runs[i - 1], ramp = eng.link(r.e.c), name = ramp ? "the ramp" + (r.e.sn ? ` (${r.e.sn})` : "") : roadName(r.e), far = ` for ${miles(r.ft)}.`;
      if (!prev) { out.push((ramp ? `Take ${name}` : `Start on ${name}`) + far); return; }
      const t = eng.turnAt(prev.last.e, prev.last.from, r.first.e, r.first.from), d = t && t.dir;
      const verb = d === "turn left" ? "Turn left onto" : d === "turn right" ? "Turn right onto" : d === "make a U-turn" ? "Make a U-turn onto" : d === "continue straight" ? "Continue straight onto" : ramp ? "Take" : r.e.rf === 1 ? "Rejoin" : "Continue onto";
      out.push(`${verb} ${name}` + (r.e.rf === 1 && i === runs.length - 1 ? "." : far)); });
    runs = []; };
  for (const l of ls) {
    if (!l.steps) { flush(); out.push(l.kind === "line" ? `Follow the drawn line for ${miles(l.ft)}.` : `[Not a road route for ${miles(l.ft)}: ${l.why}.]`); continue; }
    l.steps.forEach(s => { const n = eng.nm(s.e), last = runs[runs.length - 1];
      if (last && last.n === n) { last.ft += s.ft; last.last = s; } else runs.push({n, e: s.e, ft: s.ft, first: s, last: s}); });
  }
  flush();
  return out;
}
export const totalFt = ls => ls.reduce((s, l) => s + l.ft, 0);

// the route as GeoJSON (toLL: [x, y] feet -> [lat, lon]), for other tools
export function toGeoJSON(route, toLL, props = {}) {
  const ll = p => { const q = toLL(p[0], p[1]); return [+q[1].toFixed(7), +q[0].toFixed(7)]; };
  return {type: "FeatureCollection", features: [
    {type: "Feature", properties: Object.assign({kind: "detour", lengthFt: Math.round(route.ft), directions: route.text}, props), geometry: {type: "LineString", coordinates: route.legs.flatMap((l, i) => (i ? l.pts.slice(1) : l.pts).map(ll))}},
    ...route.wps.map((w, i) => ({type: "Feature", properties: {kind: "control point", n: i + 1, mode: w.mode}, geometry: {type: "Point", coordinates: ll(w.p)}}))]};
}
