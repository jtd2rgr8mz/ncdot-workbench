// ---------- graph source 2: NCDOT features (a live load or a network file) ----------
async function q1(url, params) {
  const p = new URLSearchParams(Object.assign({f: "json"}, params)), u = url + "?" + p, short = u.replace(HOST, "…/").slice(0, 170) + (u.length > 170 ? "…" : "");
  let j = null;
  for (let tr = 1; tr <= RESEND_LIMIT; tr++) { const r = await fetch(u); j = await r.json();
    if (!(j.error && String(j.error.message || "").trim() === RESEND)) break;
    log("resend " + tr + "/" + RESEND_LIMIT + ": " + RESEND + "  " + short); if (tr < RESEND_LIMIT) await sleep(300); }
  if (j.error) throw new Error(String(j.error.message || "").trim() === RESEND ? RESEND + " came back on all " + RESEND_LIMIT + " attempts, so the request itself is wrong" : JSON.stringify(j.error));
  log("GET " + short + "  -> " + (j.features ? j.features.length + " features" : "ok"));
  return j;
}
async function qAll(url, params) { let out = [], off = 0;
  for (;;) { const j = await q1(url, Object.assign({resultOffset: off, resultRecordCount: 1000}, params));
    out = out.concat(j.features || []); if (!j.exceededTransferLimit || !(j.features || []).length) break; off += j.features.length; }
  return out; }
async function fetchNetwork(s, T, opt, src) {
  src = src || LIVE;     // LIVE asks NCDOT; STORED (1.9.5) asks the network stored in this page the same questions
  // 1. the affected carriageway around the incident (to place the incident point and check digitizing)
  const main = await src.main(s.rid, (s.lrs - T.up - 0.3).toFixed(2), (s.lrs + T.down + 0.3).toFixed(2));
  if (!main.length) throw new Error("no segments on " + s.rid + " near LRS " + s.lrs);
  const inc = main.find(f => f.attributes.BeginMp1 <= s.lrs && f.attributes.EndMp1 >= s.lrs) || main[0], ia = inc.attributes;
  const P = pointAt(inc.geometry.paths[0], (s.lrs - ia.BeginMp1) / Math.max(1e-9, ia.EndMp1 - ia.BeginMp1));
  // 2. the network in the study area
  const box = [P[0] - T.box, P[1] - T.box, P[0] + T.box, P[1] + T.box], fields = "RouteID,RouteName,StreetName,RouteClass,TravelDirection,BeginMp1,EndMp1," + ALT_FIELDS;
  let segs = await src.roads(box, ["1", "2", "3", "80", "81", "82"], 15, fields);
  if (opt.secondary || s.rid[0] === "4") segs = segs.concat(await src.roads(box, ["4"], 15, fields));   // an incident on a secondary road needs them (1.9.17)
  const devs = (await src.devs(box, false)).filter(f => /Encoder|DMS/.test(f.attributes.DeviceType));
  let bridges = null;      // null = not read; the page then says so
  try { bridges = await src.bridges(box); }
  catch (e) { log("bridge records could not be read (" + e.message + "): roads that pass over one another are not separated"); }
  return Object.assign({kind: "ncdot-detour-workbench-network", v: 1, taken: src.taken(), scenId: s.id, rid: s.rid, lrs: s.lrs, lrsSource: s.lrsSource,
    box: T.box, up: T.up, down: T.down, secondary: !!opt.secondary, main, segs, devs, bridges}, src === LIVE ? {} : {from: "network stored in the page"},
    s.custom ? {scen: Object.assign({rid: s.rid, lrs: s.lrs, from: s.from, entered: s.entered, route: s.route, dir: s.dir, mm: s.mm, county: s.county, what: s.what, lanes: s.lanes, place: s.place}, s.against ? {against: true} : {})} : {});   // an operator's incident (1.9.15) travels with its network file
}
// The affected carriageway: from the segment
// holding the incident, follow one-way interstate segments with the same route number and direction digit, joined end to
// start, both ways, across county RouteIDs. pos = feet along it from the incident to the start of each segment (negative
// upstream). The search runs between the ends of the carriageway in the loaded area; a carriageway that ends less than
// upMi above or downMi below the incident is reported (short), not hidden.
// Shared stretches (1.9.4, 14 Dec 2026, ledger L77): NCDOT records shared pavement once, under one route, and the others in
// Route2-Route6, each with its own inventory digit. The sides do not line up across routes (I-74 westbound, Route2Inventory
// 6, is on the I-73 northbound pieces in Randolph; run 14 Dec), so a piece belongs to the affected carriageway when its
// own RouteID is that route and side, or when a Route2-Route6 slot names the same interstate on the same side
// (inventory 0 or 8 = one side, 4, 6 or 9 = the other). Network files saved before 1.9.4 have no Route2-Route6 fields, so
// they load exactly as before.
const ALT_FIELDS = [2, 3, 4, 5, 6].map(k => ["Class", "Number", "Qualifier", "Inventory"].map(f => "Route" + k + f).join(",")).join(",");
const sideOfInv = d => "08".includes(String(d)) ? "i" : "o";
function altRoutes(a) { const out = [];
  for (let k = 2; k <= 6; k++) { const c = a["Route" + k + "Class"], n = a["Route" + k + "Number"], inv = a["Route" + k + "Inventory"];
    if (c == null || n == null || inv == null || c === "" || n === "") continue;
    out.push({c: String(c), num: +n, q: String(a["Route" + k + "Qualifier"] ?? "0"), inv: String(inv)}); }
  return out.length ? out : undefined; }
function carries(e, rid, sameSide) { if (!e.alt) return false; const me = decode(rid), q = rid[1];
  return e.alt.some(x => x.c === me.cls && x.num === me.num && x.q === q && (sideOfInv(x.inv) === sideOfInv(me.inv)) === sameSide); }
function carriageway(edges, s, upMi, downMi, boxFt) {
  const me = decode(s.rid), same = e => e.c === "1" && e.one && (e.rid === s.rid || carries(e, s.rid, true) || (() => { const d = decode(String(e.rid)); return d.num === me.num && d.inv === me.inv; })());
  const inc = edges.find(e => e.rid === s.rid && e.mp0 <= s.lrs && e.mp1 >= s.lrs);
  if (!inc) return null;
  if (me.cls !== "1") return carriagewayAny(edges, s, inc, upMi, downMi, boxFt);
  const into = new Map(), outOf = new Map();
  edges.forEach(e => { if (!same(e)) return; (into.get(e.v) || into.set(e.v, []).get(e.v)).push(e); (outOf.get(e.u) || outOf.set(e.u, []).get(e.u)).push(e); });
  const x0 = (s.lrs - inc.mp0) / Math.max(1e-9, inc.mp1 - inc.mp0) * inc.L;
  const pos = new Map([[inc, -x0]]), seen = new Set([inc]), forks = [];
  const choose = (list, cur) => { const c = list.filter(n => !seen.has(n)); if (c.length > 1) forks.push(cur.rid + " @" + Math.round(cur.mp1 * 100) / 100);
    return c.find(n => n.rid === cur.rid) || c.sort((a, b) => b.L - a.L)[0]; };
  let e = inc, downFt = inc.L - x0; const wantDown = Math.max((downMi + 0.5) * 5280, 1.5 * boxFt), wantUp = Math.max((upMi + 0.5) * 5280, 1.5 * boxFt);
  while (downFt < wantDown) { const n = choose(outOf.get(e.v) || [], e); if (!n) break; seen.add(n); pos.set(n, pos.get(e) + e.L); downFt = pos.get(n) + n.L; e = n; }
  e = inc; let upFt = x0;
  while (upFt < wantUp) { const n = choose(into.get(e.u) || [], e); if (!n) break; seen.add(n); pos.set(n, pos.get(e) - n.L); upFt = -pos.get(n); e = n; }
  const list = [...pos].sort((a, b) => a[1] - b[1]);
  const at = x => list.find(([g, p]) => p <= x && p + g.L >= x);
  const first = list[0][0], last = list[list.length - 1][0];
  const sE = at(-upMi * 5280), dE = at(downMi * 5280);
  const rids = []; list.forEach(([g]) => { if (rids[rids.length - 1] !== g.rid) rids.push(g.rid); });
  // the search runs between the ends of the carriageway in the loaded area, so every exit and re-entry in it can be used;
  // short says whether the carriageway ends before the distances asked for
  return {pos, inc, src: first.u, dst: last.v, rids, forks,
    upMi: +(-list[0][1] / 5280).toFixed(2), downMi: +((list[list.length - 1][1] + last.L) / 5280).toFixed(2), wantUpMi: upMi, wantDownMi: downMi, short: !sE || !dE};
}
// Any other route (1.9.17, 20 Dec 2026, L124): a US, NC or SR route, divided or not. A piece belongs to the affected
// carriageway when its RouteID, or a Route2-Route6 slot, is the same route (class, number, qualifier): on a divided road the
// one-way pieces on the incident's side (inventory 0 or 8, or 4, 6 or 9; joined end to start as above), on an undivided road
// its two-way pieces, travelled with their measure or, for an incident against the measure (s.against), from end to start.
// A road that is divided in places and not in others is followed through both. The rest is as for an interstate.
function carriagewayAny(edges, s, inc, upMi, downMi, boxFt) {
  const me = decode(s.rid), q = s.rid[1], back = !!s.against && !inc.one, side = sideOfInv(me.inv);
  const route = e => { const d = /^\d{11}$/.test(String(e.rid)) ? decode(String(e.rid)) : null;
    if (d && d.cls === me.cls && d.num === me.num && String(e.rid)[1] === q) return sideOfInv(d.inv);
    const x = (e.alt || []).find(a => a.c === me.cls && a.num === me.num && a.q === q); return x ? sideOfInv(x.inv) : null; };
  // travel ends of a piece: a one-way piece runs u to v; a two-way piece u to v with the measure, v to u against it
  const tail = e => e.one || !back ? e.u : e.v, head = e => e.one || !back ? e.v : e.u;
  const mine = e => { if (link(e.c)) return false; const sd = route(e); if (sd == null) return false;
    return e.one ? sd === (inc.one ? side : back ? (side === "i" ? "o" : "i") : side) : true; };
  const into = new Map(), outOf = new Map(), into2 = new Map(), outOf2 = new Map();
  edges.forEach(e => { if (!mine(e)) return; (into.get(head(e)) || into.set(head(e), []).get(head(e))).push(e); (outOf.get(tail(e)) || outOf.set(tail(e), []).get(tail(e))).push(e); });
  // where the route ends in a road of the same number and another class, one-way and joined end to start (NC-540 becomes I-540
  // at I-40: one beltway), the carriageway goes on along it, but only where nothing of the route itself goes on
  const next = e => { if (!inc.one || !e.one || link(e.c) || mine(e) || !/^\d{11}$/.test(String(e.rid))) return false; const d = decode(String(e.rid)); return d.num === me.num && "123".includes(d.cls); };
  edges.forEach(e => { if (!next(e)) return; (into2.get(e.v) || into2.set(e.v, []).get(e.v)).push(e); (outOf2.get(e.u) || outOf2.set(e.u, []).get(e.u)).push(e); });
  const outs = n => (outOf.get(n) || []).filter(x => !seen.has(x)).length ? outOf.get(n) : outOf2.get(n) || [];
  const ins = n => (into.get(n) || []).filter(x => !seen.has(x)).length ? into.get(n) : into2.get(n) || [];
  const f0 = (s.lrs - inc.mp0) / Math.max(1e-9, inc.mp1 - inc.mp0), x0 = (back ? 1 - f0 : f0) * inc.L;
  const pos = new Map([[inc, -x0]]), seen = new Set([inc]), forks = [];
  const choose = (list, cur) => { const c = list.filter(n => !seen.has(n)); if (c.length > 1) forks.push(cur.rid + " @" + Math.round((back ? cur.mp0 : cur.mp1) * 100) / 100);
    return c.find(n => n.rid === cur.rid) || c.sort((a, b) => b.L - a.L)[0]; };
  let e = inc, downFt = inc.L - x0; const wantDown = Math.max((downMi + 0.5) * 5280, 1.5 * boxFt), wantUp = Math.max((upMi + 0.5) * 5280, 1.5 * boxFt);
  const H = e => e.one ? e.v : head(e), T = e => e.one ? e.u : tail(e);
  while (downFt < wantDown) { const n = choose(outs(H(e)), e); if (!n) break; seen.add(n); pos.set(n, pos.get(e) + e.L); downFt = pos.get(n) + n.L; e = n; }
  e = inc; let upFt = x0;
  while (upFt < wantUp) { const n = choose(ins(T(e)), e); if (!n) break; seen.add(n); pos.set(n, pos.get(e) - n.L); upFt = -pos.get(n); e = n; }
  const list = [...pos].sort((a, b) => a[1] - b[1]);
  const at = x => list.find(([g, p]) => p <= x && p + g.L >= x);
  const first = list[0][0], last = list[list.length - 1][0];
  const sE = at(-upMi * 5280), dE = at(downMi * 5280);
  const rids = []; list.forEach(([g]) => { if (rids[rids.length - 1] !== g.rid) rids.push(g.rid); });
  return {pos, inc, src: T(first), dst: H(last), rids, forks, any: true, undivided: !inc.one, against: back,
    upMi: +(-list[0][1] / 5280).toFixed(2), downMi: +((list[list.length - 1][1] + last.L) / 5280).toFixed(2), wantUpMi: upMi, wantDownMi: downMi, short: !sE || !dE};
}
// County lines: NCDOT gives a road one RouteID per county. Where one county's piece of a road ends and the next county's
// piece of the same road (same class, number and direction digit) starts within COUNTY_JOIN_FT, the two ends did not
// become one junction, and nothing else of that road continues at either end, the two ends are made one junction (the
// second end is moved onto the first, with every road that meets there). One-way pieces are joined only end to start.
const COUNTY_JOIN_FT = 60;
function joinCountyLines(edges) {
  const ok = e => /^\d{11}$/.test(e.rid || ""), key = e => { const d = decode(e.rid); return d.cls + "|" + d.num + "|" + d.inv; };
  const at = new Map(); edges.forEach(e => { if (!ok(e)) return; [e.u, e.v].forEach(n => (at.get(n) || at.set(n, []).get(n)).push(e)); });
  const loose = (n, e) => !(at.get(n) || []).some(o => o !== e && key(o) === key(e));
  const C = COUNTY_JOIN_FT, grid = new Map(), ends = [];
  edges.forEach(e => { if (!ok(e)) return; [[e.v, true], [e.u, false]].forEach(([n, isEnd]) => { if (n.tag || !loose(n, e)) return;
    const x = {e, n, isEnd, k: key(e), cty: decode(e.rid).cty}, c = Math.floor(n.p[0] / C) + "," + Math.floor(n.p[1] / C); ends.push(x); (grid.get(c) || grid.set(c, []).get(c)).push(x); }); });
  const pairs = []; ends.forEach(a => { if (a.e.one && !a.isEnd) return; const gx = Math.floor(a.n.p[0] / C), gy = Math.floor(a.n.p[1] / C);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const b of grid.get((gx + dx) + "," + (gy + dy)) || []) {
      if (b.k !== a.k || b.cty === a.cty || b.n === a.n || b.e.one !== a.e.one || (a.e.one && b.isEnd)) continue;
      const d = Math.hypot(a.n.p[0] - b.n.p[0], a.n.p[1] - b.n.p[1]); if (d <= C) pairs.push({a, b, d}); } });
  pairs.sort((x, y) => x.d - y.d); const used = new Set(), gone = new Set(), out = [];
  pairs.forEach(({a, b, d}) => { if (used.has(a) || used.has(b) || gone.has(a.n) || gone.has(b.n)) return; used.add(a); used.add(b); gone.add(b.n);
    edges.forEach(e => { let moved = false; if (e.u === b.n) { e.u = a.n; e.pts[0] = a.n.p; moved = true; } if (e.v === b.n) { e.v = a.n; e.pts[e.pts.length - 1] = a.n.p; moved = true; } if (moved) e.L = plen(e.pts); });
    out.push({road: a.e.sn || a.e.rn || a.e.rid, from: a.e.rid, to: b.e.rid, ft: Math.round(d), at: [Math.round(a.n.p[0]), Math.round(a.n.p[1])]}); });
  return out; }
// The join step (1.9.13, 20 Dec 2026, L120): the junctions and edges of a set of NCDOT road pieces, with the bridge records
// that keep ramps from joining roads they pass over or under. It needs no scenario, so the same step builds the graph of a
// search box and the prebuilt graph of the whole stored network (scripts/prebuild_graph.js). Moved out of graphFromFeatures
// unchanged, except that a ramp contact looks only at bridge records in the grid cells around it (the same test: a record
// counts only within BRIDGE_REACH), so that the whole network joins in seconds.
const makeEdge = (a, u, v, pts, i) => ({i, u, v, L: plen(pts), c: String(a.RouteClass), rn: String(a.RouteName ?? "").trim(), sn: String(a.StreetName ?? "").trim(), one: a.TravelDirection === "One-way",
  rf: 0, rid: String(a.RouteID), alt: altRoutes(a), mp0: a.BeginMp1, mp1: a.EndMp1, beg: a.BeginMp1, end: a.EndMp1, pts});
function joinNetwork(segs, bridges) {
  const xpts = f => (f.geometry && f.geometry.paths && f.geometry.paths[0]) || null;
  // Junctions: segment ends within 6 ft are one node,
  // searched across neighbouring grid cells, except that a ramp touches an interstate only where the ramp's own route begins
  // or ends. Where the ramp's route continues past the contact (same RouteID, next piece's BeginMp1 equal to this piece's
  // EndMp1, starting within 6 ft) and leaves on the other side of the interstate's line (|sin| >= 0.35, measured 30 ft out),
  // the contact is a crossing: that ramp end gets its own node.
  // 1.9.7 (2026-12-15, L88): the same test applies where the other road is not an interstate, when NCDOT's records show the
  // two are at different levels there: a bridge record within BRIDGE_REACH of the contact (over a highway) carries the other
  // road (within XCARRY, or within BRIDGE_REACH when it names a ramp, collector or connector among those it passes over: a
  // diamond's ramp terminal can lie 175 ft from the bridge point, as at S Briggs Ave on NC-147), or carries a ramp and names
  // the other road among those it passes over; or the contact is one Claude reviewed on
  // aerial imagery (REVIEWED_CROSSINGS, each with its evidence). Found in the Claude review of 15 Dec: scenario #6's ramp
  // 80006024060 had been joined to US-21 where it passes over it (bridge 590972, "I77 RAMPS" over "US 21") and to
  // Alexandriana Rd where it passes under it; #10's ramp 80004252041 to SR-1392 where it passes under it (bridge 400798).
  // A ramp whose route goes on across a road with no such record (a ramp-to-ramp movement through a diamond terminal) still joins it.
  const nodes = [], grid = new Map(), edges = [], SNAP = 6, crossings = [];
  const BR = (bridges || []).filter(f => f.geometry && /^[1468]$/.test(String(f.attributes.SERVICEUNDER)))
    .map(f => ({p: [f.geometry.x, f.geometry.y], rid: String(f.attributes.RTE_ID ?? ""), carried: String(f.attributes.F_CARRIED ?? ""), inter: String(f.attributes.FTR_INTRSC ?? "")}));
  const BRC = BRIDGE_REACH, BRG = new Map(); BR.forEach(b => { const k = Math.floor(b.p[0] / BRC) + "," + Math.floor(b.p[1] / BRC); (BRG.get(k) || BRG.set(k, []).get(k)).push(b); });
  const brNear = p => { const gx = Math.floor(p[0] / BRC), gy = Math.floor(p[1] / BRC), out = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.push(...(BRG.get((gx + dx) + "," + (gy + dy)) || [])); return out; };
  const XCARRY = 120;   // ft: a bridge carrying the other road, whose record names no ramp
  const xroad = at => ({rn: String(at.RouteName ?? "").trim(), sn: String(at.StreetName ?? "").trim()});
  const xsame = (r1, r2) => /^\d{11}$/.test(r1) && /^\d{11}$/.test(r2) && (d => (e => d.cls === e.cls && d.num === e.num)(decode(r2)))(decode(r1));
  const xbridge = (p, ra, oa) => brNear(p).some(b => Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) <= BRIDGE_REACH && (
    ((/^8[0-2]/.test(b.rid) || /RAMP/i.test(b.carried)) && namesRoad(b.inter, xroad(oa)))
    || ((xsame(b.rid, String(oa.RouteID)) || (!/^\d{11}$/.test(b.rid) && namesRoad(b.carried, xroad(oa))))
      && (Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) <= XCARRY || /RAMP|COLL|CONN|C-D/i.test(b.inter)))))
    || REVIEWED_CROSSINGS.some(c => c.ramp === String(ra.RouteID) && c.road === String(oa.RouteID) && Math.hypot(c.at[0] - p[0], c.at[1] - p[1]) <= 60);
  const XT = 6, XSTEP = 30, XMARGIN = 0.35;
  const xnear = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= XT;
  const xaway = (poly, at, fromEnd) => { const pp = fromEnd ? poly.slice().reverse() : poly; for (let i = 1; i < pp.length; i++) { const q = pp[i]; if (Math.hypot(q[0] - at[0], q[1] - at[1]) >= XSTEP) return [q[0] - at[0], q[1] - at[1]]; }
    const q = pp[pp.length - 1], v = [q[0] - at[0], q[1] - at[1]]; return Math.hypot(v[0], v[1]) > 3 ? v : null; };
  const xside = (t, v) => { if (!t || !v) return null; const cr = t[0] * v[1] - t[1] * v[0], sn = Math.abs(cr) / (Math.hypot(t[0], t[1]) * Math.hypot(v[0], v[1])); if (sn < XMARGIN) return 0; return cr > 0 ? 1 : -1; };
  const xcell = p => Math.floor(p[0] / XT) + "," + Math.floor(p[1] / XT);
  const xgrid = new Map(), xrid = new Map(), xtag = new Map();
  segs.forEach((f, i) => { const pts = xpts(f); if (!pts || pts.length < 2) return; const r = f.attributes.RouteID; (xrid.get(r) || xrid.set(r, []).get(r)).push(f);
    [0, 1].forEach(end => { const p = end ? pts[pts.length - 1] : pts[0], k = xcell(p); (xgrid.get(k) || xgrid.set(k, []).get(k)).push({f, i, end, p}); }); });
  const xaround = p => { const gx = Math.floor(p[0] / XT), gy = Math.floor(p[1] / XT), out = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const q of xgrid.get((gx + dx) + "," + (gy + dy)) || []) if (xnear(q.p, p)) out.push(q); return out; };
  segs.forEach((f, i) => { const a = f.attributes, pts = xpts(f); if (!pts || pts.length < 2 || !link(String(a.RouteClass))) return;
    [0, 1].forEach(end => { const p = end ? pts[pts.length - 1] : pts[0];
      const cs = (xrid.get(a.RouteID) || []).filter(o => { if (o === f) return false; const sp = xpts(o); if (!sp || sp.length < 2) return false; const sa = o.attributes;
        return end ? (Math.abs(sa.BeginMp1 - a.EndMp1) < 1e-4 && xnear(sp[0], p)) : (Math.abs(sa.EndMp1 - a.BeginMp1) < 1e-4 && xnear(sp[sp.length - 1], p)); });
      if (!cs.length) return;
      const c = cs[0], cp = xpts(c), arr = xaway(pts, p, !!end), dep = xaway(cp, p, !xnear(cp[0], p));
      for (const q of xaround(p)) { const o = q.f; const oc = String(o.attributes.RouteClass); if (o.attributes.RouteID === a.RouteID || link(oc) || (oc !== "1" && !xbridge(p, a, o.attributes))) continue;
        const op = xpts(o), t = q.end ? xaway(op, p, true) : xaway(op, p, false), sa_ = xside(t, arr), sd_ = xside(t, dep);
        if (sa_ !== null && sd_ !== null && sa_ !== 0 && sd_ !== 0 && sa_ !== sd_) { xtag.set(i + ":" + end, "#x" + a.RouteID);
          if (!crossings.some(x => x.rid === a.RouteID && x.withRid === o.attributes.RouteID && Math.hypot(x.at[0] - p[0], x.at[1] - p[1]) < 1))
            crossings.push({ramp: a.StreetName || a.RouteName || a.RouteID, rid: a.RouteID, at: [Math.round(p[0]), Math.round(p[1])], with: o.attributes.StreetName || o.attributes.RouteName || o.attributes.RouteID, withRid: o.attributes.RouteID}); } } }); });
  const node = (p, tag) => { tag = tag || ""; const gx = Math.floor(p[0] / SNAP), gy = Math.floor(p[1] / SNAP);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const n of grid.get((gx + dx) + "," + (gy + dy)) || [])
      if ((n.tag || "") === tag && Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) <= SNAP) return n;
    const n = {k: "n" + nodes.length, p, tag, out: []}; nodes.push(n); const gk = gx + "," + gy; (grid.get(gk) || grid.set(gk, []).get(gk)).push(n); return n; };
  segs.forEach((f, i) => { const a = f.attributes, pts = xpts(f); if (!pts || pts.length < 2) return;
    const u = node(pts[0], xtag.get(i + ":0")), v = node(pts[pts.length - 1], xtag.get(i + ":1"));
    edges.push(makeEdge(a, u, v, pts, edges.length)); });
  const countyJoins = joinCountyLines(edges);
  return {nodes, edges, crossings, countyJoins};
}
// A route other than an interstate (1.9.17): its opposite carriageway (the one-way pieces of the same route on the other side;
// an undivided road has none: both directions are the same pieces), and how the search treats it. NCDOT's road data has no
// field for access control, so it is read from NCDOT's other records. A road that touches the carriageway's line (other than
// a ramp, the route itself or an interstate) passes over or under it when a structure record over a highway lies within
// SEP_FT of the contact and is on either road (its RTE_ID has that road's class and number); the names in structure records
// do not always match the road data (NC-540's are filed as I-540 in places, Little Dr as SR 2153; run 20 Dec 2026), so the
// RouteID is the test. The route is a freeway there when it is divided, ramps meet it, and every other contact is such a
// crossing, or NCDOT's exit table numbers two or more exits on the stretch loaded; its pieces then take the interstate rule
// (lanes meet only ramps). Otherwise it is a surface road, left at any junction. The pieces keep their own class in c0; c
// becomes "1" (freeway) or "1s" (surface road: the search's own mark for the affected route).
const SEP_FT = 300;
function anyRoute(edges, s, cw, bridges) { const me = decode(s.rid), q = s.rid[1], side = sideOfInv(me.inv);
  edges.forEach(e => { if (e.rf || !e.one || link(e.c) || !cw.inc.one) return; const d = /^\d{11}$/.test(String(e.rid)) ? decode(String(e.rid)) : null;
    const sd = d && d.cls === me.cls && d.num === me.num && String(e.rid)[1] === q ? sideOfInv(d.inv) : ((e.alt || []).find(a => a.c === me.cls && a.num === me.num && a.q === q) || {}).inv;
    if (sd != null && sideOfInv(sd) !== side) e.rf = 2; });
  const on = edges.filter(e => e.rf === 1 || e.rf === 2), at = new Map(); edges.forEach(e => [e.u, e.v].forEach(n => (at.get(n) || at.set(n, []).get(n)).push(e)));
  const BR = (bridges || []).filter(f => f.geometry && /^[1468]$/.test(String(f.attributes.SERVICEUNDER)) && /^\d{11}$/.test(String(f.attributes.RTE_ID ?? "")))
    .map(f => ({p: [f.geometry.x, f.geometry.y], d: decode(String(f.attributes.RTE_ID))}));
  const sameRd = (d, rid) => { if (!/^\d{11}$/.test(String(rid))) return false; const x = decode(String(rid)); return x.cls === d.cls && x.num === d.num; };
  let ramps = 0, grade = 0, sep = 0; const seen = new Set(), names = new Set();
  on.forEach(e => [e.u, e.v].forEach(n => { if (seen.has(n)) return; seen.add(n); (at.get(n) || []).forEach(o => { if (o.rf === 1 || o.rf === 2) return;
    if (link(o.c)) { ramps++; return; } if (o.c === "1") return; const d = /^\d{11}$/.test(String(o.rid)) ? decode(String(o.rid)) : null; if (d && d.cls === me.cls && d.num === me.num) return;
    if (BR.some(b => Math.hypot(b.p[0] - n.p[0], b.p[1] - n.p[1]) <= SEP_FT && (sameRd(b.d, s.rid) || sameRd(b.d, o.rid)))) sep++; else { grade++; names.add(o.sn || o.rn); } }); }));
  const rids = new Set(edges.filter(e => e.rf === 1).map(e => e.rid));
  const exits = RREF.exits.filter(x => rids.has(x[0]) && x[2] && edges.some(e => e.rf === 1 && e.rid === x[0] && e.mp0 <= x[1] && e.mp1 >= x[1])).length;
  cw.freeway = cw.inc.one && ramps > 0 && (grade === 0 || exits >= 2); cw.cwC = cw.freeway ? "1" : "1s"; cw.contacts = {ramps, crossings: sep, atGrade: grade, atGradeRoads: [...names].slice(0, 8), exitsNumbered: exits};
  on.forEach(e => { e.c0 = e.c; e.c = cw.cwC; }); }
function graphFromFeatures(raw, source) {
  const s0 = SCEN[raw.scenId - 1], s = Object.assign({}, s0, {lrs: raw.lrs, lrsSource: raw.lrsSource || "position source not recorded"});
  const segs = raw.segs, xpts = f => (f.geometry && f.geometry.paths && f.geometry.paths[0]) || null;
  // incident point and the digitizing check, from the carriageway query
  const main = raw.main || [], inc0 = main.find(f => f.attributes.BeginMp1 <= s.lrs && f.attributes.EndMp1 >= s.lrs) || main[0];
  if (!inc0) throw new Error("the file holds no segments on " + s.rid);
  const ia = inc0.attributes, P = pointAt(inc0.geometry.paths[0], (s.lrs - ia.BeginMp1) / Math.max(1e-9, ia.EndMp1 - ia.BeginMp1));
  const ms = main.slice().sort((a, b) => a.attributes.BeginMp1 - b.attributes.BeginMp1); let joins = 0, pairs = 0;
  for (let i = 1; i < ms.length; i++) { if (Math.abs(ms[i].attributes.BeginMp1 - ms[i - 1].attributes.EndMp1) > 0.001) continue; pairs++;
    const a = ms[i - 1].geometry.paths[0], b = ms[i].geometry.paths[0]; if (Math.hypot(a[a.length - 1][0] - b[0][0], a[a.length - 1][1] - b[0][1]) < 6) joins++; }
  // 1.9.14: a box from the stored network takes its junctions from the prebuilt graph (07c_prebuilt_graph.js)
  const pre = source === "store" ? prebuiltJoin(segs) : null, {nodes, edges, crossings, countyJoins} = pre || joinNetwork(segs, raw.bridges);
  const cw = carriageway(edges, s, raw.up, raw.down, raw.box);
  if (!cw) throw new Error("the segment holding the incident (" + s.rid + " at LRS " + s.lrs + ") is not among the roads downloaded");
  // measure along the affected carriageway: miles from the incident, so the closure, the rejoin check and the sign check work across a county line
  cw.pos.forEach((p, e) => { e.rf = 1; e.beg = p / 5280; e.end = (p + e.L) / 5280; });
  const me = decode(s.rid);   // the opposite carriageway: same route number, other direction digit (never used: that would be a U-turn, not a detour)
  edges.forEach(e => { if (e.c === "1" && e.rf !== 1) { const d = decode(e.rid); if ((d.num === me.num && d.inv !== me.inv) || carries(e, s.rid, false)) e.rf = 2; } });
  if (cw.any) anyRoute(edges, s, cw, raw.bridges);
  const devsAll = (raw.devs || []).filter(f => f.geometry && /Encoder|DMS/.test(f.attributes.DeviceType)).map(f => ({name: String(f.attributes.Name ?? ""), descr: String(f.attributes.LocationDescr ?? ""), dms: f.attributes.DeviceType === "DMS", p: [f.geometry.x, f.geometry.y]}));
  const g = {source: source || "live", scen: s0, nodes, edges, devsAll, src: cw.src, dst: cw.dst, cwC: cw.cwC || "1", P, rid: s.rid, lrs: 0, lrsShown: s.lrs, lrsSource: s.lrsSource,
    close: CLOSE, up: cw.upMi, down: cw.downMi, box: raw.box, digit: {joins, pairs}, taken: raw.taken, crossings, cw, capF: s.id === 4 ? 1.4 : 2, raw, secondary: raw.secondary};
  g.countyJoins = countyJoins; g.bridgesRead = Array.isArray(raw.bridges); g.bridgesTaken = g.bridgesRead ? raw.taken : null;
  g.prebuilt = !!pre;
  g.bridgeSplits = pre ? pre.bridgeSplits : applyBridgeRecords(g, (raw.bridges || []).filter(f => f.geometry).map(f => ({nbr: f.attributes.BRDG_NBR, rid: f.attributes.RTE_ID, p: [f.geometry.x, f.geometry.y], under: f.attributes.SERVICEUNDER, carried: f.attributes.F_CARRIED, inter: f.attributes.FTR_INTRSC})));
  return finishGraph(g);
}

