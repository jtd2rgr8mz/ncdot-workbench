#!/usr/bin/env node
// detour.js: the skill's detour engine for stages 7-9 (choose the courses around a closure, rank them, list the turns,
// cameras and signs, answer the reviewer's questions from NCDOT data). Needs Node 18 or later, nothing else. No network:
// it reads files that scripts/fetch.py wrote (or the saved example in scripts/fixtures/network_2026-11-18/).
//
//   node scripts/detour.js <network.json[.gz]>                     the courses, ranked, with turns, cameras and signs
//   node scripts/detour.js <network.json> --rids                   the RouteIDs of every course (input for fetch.py questions)
//   node scripts/detour.js <network.json> --questions q.json       also answer turn, ramp and truck questions from NCDOT data
//   node scripts/detour.js <network.json> --json                   the same result as JSON
//   node scripts/detour.js <network.json> --cap 1.4                course length limit as a multiple (default 2; see below)
//   node scripts/detour.js <network.json> --no "m:n12|34|56"       rule a movement out (a reviewer's NO), then search again
//   node scripts/detour.js selftest                                run on the saved example and compare with its saved result
//
// The network file is what `python3 scripts/fetch.py network` writes: {rid, lrs, box, up, down, secondary, taken, main,
// segs, devs, bridges} with NCDOT's features as returned (EPSG 2264, feet). rid + lrs is the incident on NCDOT's linear
// referencing (fetch.py place, or the incident's report, gives both). The method is the Project's diversion-method.md; each rule below carries its reason.
//
// Where this code came from: it is the skill's own copy of the Project's detour method as it stood on 18 Dec 2026 (the
// graph from NCDOT features, the junction and bridge rules, the turn rule, the course search and ranking, the quick
// routes, the device read, the sign and camera plan, and the question answers). The skill does not read, call or need any
// other tool. The copy was checked on ten saved networks of 18 Nov 2026 (process-history Stage 31).
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
// ---- state the engine's functions share ----
let G = null, RESULT = null, SEL = 0, QUICK = null;
const answers = new Map();                      // a reviewer's own answers: question id -> "yes" | "no"
const CLASS = {"1": "Interstate", "2": "US", "3": "NC", "4": "SR", "80": "Ramp", "81": "Rest area", "82": "Ramp", "5": "Non-system", "89": "Non-mainline"};
const CLOSE = 0.25;                             // miles of the affected carriageway closed each side of the incident
const LABEL_LIMIT = 2e6;                         // partial routes the search may examine before it stops and says so
const LOG = [], log = s => { LOG.push(s); };
const esc = s => String(s ?? "");
let REVIEWED_Q = new Map();                     // answers settled on aerial imagery (scripts/data/reviewed_questions.json), keyed by road pieces

// ======================= small helpers =======================
const mi = ft => (ft / 5280).toFixed(2);
const fwy = c => c === "1", link = c => c === "80" || c === "81" || c === "82", surf = c => !fwy(c) && !link(c);
// Interstate lanes connect only to other interstates and to ramps: a road that meets an interstate's line is an overpass.
const allowed = (from, to) => !((fwy(from) && !(fwy(to) || link(to))) || (fwy(to) && !(fwy(from) || link(from))));
const decode = rid => rid[0] === "8" ? {cls: rid.slice(0, 2), inv: rid[2], num: +rid.slice(3, 8), cty: rid.slice(8)} : {cls: rid[0], inv: rid[2], num: +rid.slice(3, 8), cty: rid.slice(8)};
const plen = pts => pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
function pointAt(pts, frac) { const L = plen(pts) * frac; let acc = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= L) { const t = d ? (L - acc) / d : 0; return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]; } acc += d; }
  return pts[pts.length - 1]; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dec = (a, q) => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x * q, y * q]); } return o; };
function Heap() { const h = []; return {get size() { return h.length; },
  push(k, v) { h.push([k, v]); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } },
  pop() { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; }}; }

// ======================= which device records count =======================
// ---------- which device records count ----------
// The ITS layer is an inventory of equipment of every kind. A camera for a turn must be at a road location. Not counted:
// Encoders whose location names a control room (STOC, MRTMC), cameras marked OFFLINE, and Division camera IDs whose record
// sits at the centre (name starts D##- and equals its location). Signs (DMS) are kept here; a sign that names another
// interstate is set aside in the sign check below.
function devRead(d) {
  if (d.dms) return "";
  if (/\b(STOC|MRTMC)\b/i.test(d.descr || "")) return "location names a control room: control-room equipment, not a road camera";
  if (/OFFLINE/i.test(d.name || "")) return "the name marks the camera out of service";
  if (/^D\d{2}-/.test(d.name || "") && d.name === d.descr) return "Division camera ID whose name equals its location: the record sits at the centre, not at the camera";
  return ""; }

// ======================= graph finishing step =======================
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
  // Signs that can warn traffic on the affected carriageway: nearest to it (not to the opposite one), with their measure.
  const proj = (p, e) => { let best = [1e9, 0], acc = 0; for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), d = Math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]), sl = Math.sqrt(l2); if (d < best[0]) best = [d, acc + t * sl]; acc += sl; }
    const L = e.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - e.pts[i - 1][0], p[1] - e.pts[i - 1][1]) : 0, 0) || 1; return {d: best[0], m: e.beg + (e.end - e.beg) * best[1] / L}; };
  const near = (p, list) => list.map(e => proj(p, e)).reduce((a, b) => b.d < a.d ? b : a, {d: 1e9});
  const ridE = g.edges.filter(e => e.rf === 1), oppE = g.edges.filter(e => e.rf === 2);
  g.dms = g.devs.filter(d => d.dms).map(d => { const r = near(d.p, ridE), o = near(d.p, oppE);
    // A sign whose name or description names a different interstate (an I-95 sign plotted beside I-40) is an inventory
    // error, not a sign for this carriageway: never picked, however close it is.
    const routes = [...((d.name || "") + " " + (d.descr || "")).matchAll(/\bI[- ]?0*(\d{2,3})\b/gi)].map(x => +x[1]);
    const wrongRoute = routes.length > 0 && !routes.includes(g.routeNum);
    return Object.assign(d, {dRid: r.d, dOpp: o.d, m: r.m, wrongRoute, side: wrongRoute ? "other" : r.d < 300 && r.d < o.d ? (o.d - r.d < 40 ? "unclear" : "affected") : "other"}); });
  g.cams = g.devs.filter(d => !d.dms);
  return g;
}

// ======================= bridge records =======================
// ---------- bridge records: where one road passes over another ----------
// NCDOT's bridge inventory says which road a bridge carries and which roads it passes over. Where a bridge record lies
// within BRIDGE_REACH of a junction, carries one of the roads there and names another, those two cross and do not join:
// the roads the record names get a junction of their own. Roads at that junction that the record does not name stay with
// the road the bridge carries, except a one-way ramp named "A To B" whose arriving end is there and whose B is a road the
// record names (or whose leaving end is there and whose A is), and which does not itself continue through that junction:
// it goes with the road it meets, below the bridge (1.9.2;
// bridge 910348 had cut the NC-54 loop ramp RMP-1108 off I-40 WB, whose line ends where NC-54 crosses I-40).
const BRIDGE_REACH = 200;      // ft from the bridge record's point to the junction
// Ramp crossings Claude reviewed on aerial imagery where no bridge record lies within BRIDGE_REACH (1.9.7, L88): the ramp's
// route goes on through the contact and passes under or over the road. Evidence: Esri World Imagery read 15 Dec 2026 with
// NCDOT RoadData 16 lines drawn over it; NCDOT structure records named.
const REVIEWED_CROSSINGS = [
  {ramp: "80006024060", road: "40002116060", at: [1450435, 593858], evidence: "I-485 ramp beside I-77 passes under Alexandriana Rd (bridge 590350, SR2116 over I-77, 322 ft away)"},
  {ramp: "80006026060", road: "40002116060", at: [1450385, 593823], evidence: "the parallel I-485 ramp passes under the same bridge 590350"},
  {ramp: "80006021060", road: "40002116060", at: [1450844, 594141], evidence: "the I-485 ramp east of I-77 passes under bridge 590350 (175 ft away)"},
  {ramp: "80003671060", road: "40002691060", at: [1451924, 559395], evidence: "I-85 exit 39 ramp passes under Statesville Rd (bridge 590167, SR2691, 137 ft away)"},
  {ramp: "80003671060", road: "40402691060", at: [1451879, 559398], evidence: "the same ramp under the other carriageway of Statesville Rd (bridge 590167)"}];
const nrm = s => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const ridName = d => ({"1": "I-", "2": "US-", "3": "NC-", "4": "SR-", "80": "RMP-", "82": "RMP-"}[d.cls] || "?") + d.num;
const namesRoad = (text, e) => { const t = nrm(text), rn = nrm(e.rn), sn = nrm(e.sn).replace(/(EB|WB|NB|SB)$/, "");
  return (rn.length >= 3 && new RegExp(rn + "(?!\\d)").test(t)) || (sn.length >= 6 && t.includes(sn)); };
const rampMeets = (e, n) => { if (!link(e.c) || !e.one || !e.sn || e.u === e.v) return null;
  const m = String(e.sn).match(/^(.+?)\s+TO\s+(.+?)(?:\s+RAMP\b.*)?$/i); return m ? (e.v === n ? m[2] : e.u === n ? m[1] : null) : null; };
function applyBridgeRecords(g, recs) {
  const at = new Map(), out = []; g.edges.forEach(e => [e.u, e.v].forEach(n => { const L = at.get(n) || at.set(n, []).get(n); if (!L.includes(e)) L.push(e); }));
  (recs || []).forEach(b => { if (!/^[1468]$/.test(String(b.under))) return;       // only a bridge over a highway
    const bd = /^\d{11}$/.test(b.rid || "") ? decode(b.rid) : null, bn = bd ? ridName(bd) : null;
    const carries = e => bd ? (e.rid ? (d => d.cls === bd.cls && d.num === bd.num)(decode(e.rid)) : e.rn === bn) : namesRoad(b.carried, e);
    g.nodes.slice().forEach(n => { if (Math.hypot(n.p[0] - b.p[0], n.p[1] - b.p[1]) > BRIDGE_REACH) return;
      const E = at.get(n) || [], mine = E.filter(carries), named = E.filter(e => !carries(e) && namesRoad(b.inter, e));
      if (!mine.length || !named.length) return;
      const goesOn = e => E.some(o => o !== e && link(o.c) && ((o.rn && o.rn === e.rn) || (o.sn && o.sn === e.sn)));   // the ramp itself continues here: not its end
      const ramps = E.filter(e => !mine.includes(e) && !named.includes(e) && !goesOn(e) && (t => !!t && named.some(o => namesRoad(t, o)) && !mine.some(o => namesRoad(t, o)))(rampMeets(e, n)));
      named.push(...ramps);
      const m = {k: n.k + "/b" + b.nbr, p: n.p, tag: "#bridge" + b.nbr, out: []}; g.nodes.push(m);
      named.forEach(e => { if (e.u === n) e.u = m; if (e.v === n) e.v = m; });
      at.set(m, named); at.set(n, E.filter(e => !named.includes(e)));
      if (named.some(e => e.rf === 1)) { if (g.src === n) g.src = m; if (g.dst === n) g.dst = m; }
      const names = L => [...new Set(L.map(e => e.sn || e.rn))];
      out.push({nbr: b.nbr, carried: b.carried, by: bd ? "route" : "name", with: names(mine), over: names(named.filter(e => !ramps.includes(e))), rampsBelow: names(ramps), also: names(E.filter(e => !named.includes(e) && !mine.includes(e))), at: [Math.round(n.p[0]), Math.round(n.p[1])],
        drivable: mine.some(a => named.some(o => allowed(a.c, o.c)))}); }); });      // drivable: the search could turn between the two before this
  return out;
}

// ======================= graph from NCDOT features =======================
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
function graphFromFeatures(raw, source) {
  const s0 = {id: raw.scenId || 0, rid: raw.rid, t: raw.title || ""}, s = Object.assign({}, s0, {lrs: raw.lrs, lrsSource: raw.lrsSource || "position source not recorded"});
  const segs = raw.segs, xpts = f => (f.geometry && f.geometry.paths && f.geometry.paths[0]) || null;
  // incident point and the digitizing check, from the carriageway query
  const main = raw.main || [], inc0 = main.find(f => f.attributes.BeginMp1 <= s.lrs && f.attributes.EndMp1 >= s.lrs) || main[0];
  if (!inc0) throw new Error("the file holds no segments on " + s.rid);
  const ia = inc0.attributes, P = pointAt(inc0.geometry.paths[0], (s.lrs - ia.BeginMp1) / Math.max(1e-9, ia.EndMp1 - ia.BeginMp1));
  const ms = main.slice().sort((a, b) => a.attributes.BeginMp1 - b.attributes.BeginMp1); let joins = 0, pairs = 0;
  for (let i = 1; i < ms.length; i++) { if (Math.abs(ms[i].attributes.BeginMp1 - ms[i - 1].attributes.EndMp1) > 0.001) continue; pairs++;
    const a = ms[i - 1].geometry.paths[0], b = ms[i].geometry.paths[0]; if (Math.hypot(a[a.length - 1][0] - b[0][0], a[a.length - 1][1] - b[0][1]) < 6) joins++; }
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
  const BR = (raw.bridges || []).filter(f => f.geometry && /^[1468]$/.test(String(f.attributes.SERVICEUNDER)))
    .map(f => ({p: [f.geometry.x, f.geometry.y], rid: String(f.attributes.RTE_ID ?? ""), carried: String(f.attributes.F_CARRIED ?? ""), inter: String(f.attributes.FTR_INTRSC ?? "")}));
  const XCARRY = 120;   // ft: a bridge carrying the other road, whose record names no ramp
  const xroad = at => ({rn: String(at.RouteName ?? "").trim(), sn: String(at.StreetName ?? "").trim()});
  const xsame = (r1, r2) => /^\d{11}$/.test(r1) && /^\d{11}$/.test(r2) && (d => (e => d.cls === e.cls && d.num === e.num)(decode(r2)))(decode(r1));
  const xbridge = (p, ra, oa) => BR.some(b => Math.hypot(b.p[0] - p[0], b.p[1] - p[1]) <= BRIDGE_REACH && (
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
    edges.push({i: edges.length, u, v, L: plen(pts), c: String(a.RouteClass), rn: String(a.RouteName ?? "").trim(), sn: String(a.StreetName ?? "").trim(), one: a.TravelDirection === "One-way",
      rf: 0, rid: String(a.RouteID), alt: altRoutes(a), mp0: a.BeginMp1, mp1: a.EndMp1, beg: a.BeginMp1, end: a.EndMp1, pts}); });
  const countyJoins = joinCountyLines(edges);
  const cw = carriageway(edges, s, raw.up, raw.down, raw.box);
  if (!cw) throw new Error("the segment holding the incident (" + s.rid + " at LRS " + s.lrs + ") is not among the roads downloaded");
  // measure along the affected carriageway: miles from the incident, so the closure, the rejoin check and the sign check work across a county line
  cw.pos.forEach((p, e) => { e.rf = 1; e.beg = p / 5280; e.end = (p + e.L) / 5280; });
  const me = decode(s.rid);   // the opposite carriageway: same route number, other direction digit (never used: that would be a U-turn, not a detour)
  edges.forEach(e => { if (e.c === "1" && e.rf !== 1) { const d = decode(e.rid); if ((d.num === me.num && d.inv !== me.inv) || carries(e, s.rid, false)) e.rf = 2; } });
  const devsAll = (raw.devs || []).filter(f => f.geometry && /Encoder|DMS/.test(f.attributes.DeviceType)).map(f => ({name: String(f.attributes.Name ?? ""), descr: String(f.attributes.LocationDescr ?? ""), dms: f.attributes.DeviceType === "DMS", p: [f.geometry.x, f.geometry.y]}));
  const g = {source: source || "live", scen: s0, nodes, edges, devsAll, src: cw.src, dst: cw.dst, P, rid: s.rid, lrs: 0, lrsShown: s.lrs, lrsSource: s.lrsSource,
    close: CLOSE, up: cw.upMi, down: cw.downMi, box: raw.box, digit: {joins, pairs}, taken: raw.taken, crossings, cw, capF: raw.capF || 2, raw, secondary: raw.secondary};
  g.countyJoins = countyJoins; g.bridgesRead = Array.isArray(raw.bridges); g.bridgesTaken = g.bridgesRead ? raw.taken : null;
  g.bridgeSplits = applyBridgeRecords(g, (raw.bridges || []).filter(f => f.geometry).map(f => ({nbr: f.attributes.BRDG_NBR, rid: f.attributes.RTE_ID, p: [f.geometry.x, f.geometry.y], under: f.attributes.SERVICEUNDER, carried: f.attributes.F_CARRIED, inter: f.attributes.FTR_INTRSC})));
  return finishGraph(g);
}

// ======================= turn rule =======================
// ---------- the turn rule ----------
const camNear = p => { let b = null, bd = 1e9; G.cams.forEach(c => { const d = Math.hypot(c.p[0] - p[0], c.p[1] - p[1]); if (d < bd) { bd = d; b = c; } }); return bd <= 1000 ? {name: b.name, ft: Math.round(bd)} : null; };
const signFor = exitM => G.dms.filter(d => d.side !== "other" && d.m <= exitM).sort((a, b) => b.m - a.m)[0] || null;
const ident = e => link(e.c) ? "ramp" : (e.rf === 1 ? "fwy" : (e.rn || e.sn || "?"));
const orient = (e, from) => from === e.u ? e.pts : e.pts.slice().reverse();
const nm = e => link(e.c) ? "ramp" + (e.sn ? " (" + e.sn + ")" : "") : (e.sn || e.rn) + (e.rn && e.rn !== e.sn ? " [" + e.rn + "]" : "");
function turnAt(a, aFrom, b, bFrom) {     // null if not a turn, else {dir}
  if (!(surf(a.c) || surf(b.c)) || (link(a.c) && link(b.c))) return null;
  const pa = orient(a, aFrom), pb = orient(b, bFrom);
  const h1 = Math.atan2(pa[pa.length - 1][1] - pa[pa.length - 2][1], pa[pa.length - 1][0] - pa[pa.length - 2][0]), h2 = Math.atan2(pb[1][1] - pb[0][1], pb[1][0] - pb[0][0]);
  let ang = h2 - h1; while (ang > Math.PI) ang -= 2 * Math.PI; while (ang < -Math.PI) ang += 2 * Math.PI; const deg = ang * 180 / Math.PI;
  const sameRoute = ident(a) === ident(b), sameStreet = !!a.sn && a.sn === b.sn, straight = Math.abs(deg) < 30;
  if (sameStreet && (sameRoute || straight) && Math.abs(deg) <= 150) return null;   // same street: following it, or a route-number change; turning back on it is a U-turn
  if (sameRoute && straight) return null;                   // same route carrying straight on under a new street name
  return {dir: Math.abs(deg) < 30 ? "continue straight" : Math.abs(deg) > 150 ? "make a U-turn" : deg > 0 ? "turn left" : "turn right"}; }

// ======================= course search =======================
// ---------- the course search: every course that passes the rules and that no other course beats on every measure ----------
function search(bans) {
  const {src, dst} = G, cnt = {closed: 0, opposite: 0, rampOnly: 0, earlyRejoin: 0, leftAgain: 0, twice: 0, reviewer: 0, cap: 0, beaten: 0};
  const banned = (l, e) => bans.has("e:" + e.i + ":" + l.node.k) || (l.e && bans.has("m:" + l.node.k + "|" + l.e.i + "|" + e.i));
  const step = (l, e, count) => {             // the rules; false if the move is ruled out
    if (e.closed) { if (count) cnt.closed++; return false; }
    if (e.rf === 2) { if (count) cnt.opposite++; return false; }
    if (!allowed(l.c, e.c)) { if (count) cnt.rampOnly++; return false; }
    if (e.rf === 1 && l.exited && e.beg < G.lrs + G.close - 1e-6) { if (count) cnt.earlyRejoin++; return false; }
    if (l.rejoined && e.rf !== 1) { if (count) cnt.leftAgain++; return false; }   // back on past the closure: no second exit
    if (banned(l, e)) { if (count) cnt.reviewer++; return false; }
    return true; };
  // 1. the shortest course, to set the length cap
  const dist = new Map(), K = l => l.node.k + "|" + l.c + "|" + l.exited + "|" + !!l.rejoined + "|" + (l.e ? l.e.i : ""), h0 = Heap(); h0.push(0, {node: src, c: "1", exited: false, e: null});
  let shortest = null;
  while (h0.size) { const [d, l] = h0.pop(); const kk = K(l); if (d > (dist.get(kk) ?? Infinity)) continue; dist.set(kk, d);
    if (l.node === dst && l.c === "1" && l.exited) { shortest = d; break; }
    for (const {e, to} of l.node.out) { if (!step(l, e, false)) continue; const n = {node: to, c: e.c, exited: l.exited || e.rf !== 1, rejoined: l.rejoined || (l.exited && e.rf === 1), e}; const nd = d + e.L, k2 = K(n);
      if (nd < (dist.get(k2) ?? Infinity)) { dist.set(k2, nd); h0.push(nd, n); } } }
  if (shortest == null) return {courses: [], cnt, cap: 0, none: true, labels: 0};
  const cap = shortest * G.capF;
  // 2. all courses that no other course beats on every measure (multi-measure label search)
  // a beats b when it is no worse on every measure; distances are compared exactly (the 0.05 mi equivalence applies only
  // when courses are put in order, below); secondary-route miles is not a measure
  const dom = (a, b) => a.len <= b.len && a.turns <= b.turns && a.unc <= b.unc && a.ns <= b.ns && (a.hs ? 0 : 1) <= (b.hs ? 0 : 1);
  const states = new Map(), out = [], h = [];
  const push = l => { h.push(l); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p].len <= h[i].len) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < h.length && h[a].len < h[m].len) m = a; if (b < h.length && h[b].len < h[m].len) m = b; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; };
  push({len: 0, turns: 0, sec: 0, unc: 0, ns: 0, hs: false, node: src, c: "1", rn: "fwy", exited: false, prev: null, e: null, exitM: null});
  let labels = 0, limit = false;
  while (h.length) { const l = pop(); if (++labels > LABEL_LIMIT) { limit = true; break; }
    const sk = l.node.k + "|" + (l.e ? l.e.i : "") + "|" + l.exited + "|" + !!l.rejoined; const set = states.get(sk) || [];
    if (set.some(x => dom(x, l))) { cnt.beaten++; continue; } set.push(l); states.set(sk, set);
    if (l.node === dst && l.c === "1" && l.exited) { out.push(l); continue; }
    for (const {e, to} of l.node.out) { if (!step(l, e, true)) continue;
      const n = {len: l.len + e.L, turns: l.turns, sec: l.sec + (e.c === "4" ? e.L : 0), unc: l.unc, ns: l.ns, hs: l.hs || surf(e.c), node: to, c: e.c, rn: ident(e), exited: l.exited, rejoined: l.rejoined || (l.exited && e.rf === 1), prev: l, e, exitM: l.exitM};
      if (n.len > cap) { cnt.cap++; continue; }
      { let x = l, again = false; for (; x; x = x.prev) if (x.node === to) { again = true; break; } if (again) { cnt.twice++; continue; } }   // a course passes each junction once
      if (!l.exited && e.rf !== 1) { n.exited = true; n.exitM = l.e ? l.e.end : G.lrs - G.up; n.ns = signFor(n.exitM) ? 0 : 1; }
      if (l.e && turnAt(l.e, l.prev.node, e, l.node)) { n.turns++; if (!camNear(l.node.p)) n.unc++; }
      const there = states.get(to.k + "|" + e.i + "|" + n.exited + "|" + !!n.rejoined); if (there && there.some(x => dom(x, n))) { cnt.beaten++; continue; }
      push(n); } }
  const front = out.filter(a => !out.some(b => b !== a && dom(b, a) && !dom(a, b)));
  // 3. same exit, same main roads, same re-entry = one course
  const groups = new Map(); front.forEach(l => { const c = describe(l); const g = groups.get(c.sig); if (g) g.push(c); else groups.set(c.sig, [c]); });
  // Within one course the best variant shows. Courses are then ranked in this order: (1) a message sign upstream of
  // the exit; (2) added distance, courses within 0.05 mi of each other counting as equal, applied as groups from the
  // shortest (a pairwise 0.05 mi test is not transitive); (3) fewer turns; (4) fewer turns without a camera; then distance.
  const best = (a, b) => (a.ns - b.ns) || (a.turns - b.turns) || (a.unc - b.unc) || (a.len - b.len);
  const reps = [...groups.values()].map(g => { g.sort(best); return Object.assign(g[0], {variants: g.length}); });
  const courses = []; for (const sig of [0, 1]) { const pool = reps.filter(c => c.ns === sig).sort((a, b) => a.len - b.len);
    while (pool.length) { const lim = pool[0].len + 264 + 1e-6, grp = pool.filter(c => c.len <= lim); pool.splice(0, grp.length); grp.sort((a, b) => (a.turns - b.turns) || (a.unc - b.unc) || (a.len - b.len)); courses.push(...grp); } }
  return {courses, cnt, cap, shortest, labels, limit, frontSize: front.length};
}
// A course's legs, actions, and the questions the loaded network can't settle (12b_answer_questions.js then looks them up)
const pieceKey = e => /^\d{11}$/.test(e.rid || "") && e.mp0 != null && e.mp1 != null ? e.rid + ":" + (+e.mp0).toFixed(4) + "-" + (+e.mp1).toFixed(4) : "?" + e.i;
function describe(l) {
  const steps = []; for (let x = l; x && x.e; x = x.prev) steps.unshift({e: x.e, from: x.prev.node, to: x.node});
  const i0 = steps.findIndex(s => s.e.rf !== 1); let i1 = steps.length - 1; while (steps[i1].e.rf === 1) i1--;
  const mid = steps.slice(i0, i1 + 1);
  const legs = []; mid.forEach(s => { const n = nm(s.e), g = legs[legs.length - 1]; if (g && g.nm === n) { g.L += s.e.L; g.steps.push(s); } else legs.push({nm: n, L: s.e.L, c: s.e.c, steps: [s]}); });
  // signature: main roads (0.25 mi or more, not ramps), consecutive repeats merged
  const roads = []; let cur = null; mid.forEach(s => { if (link(s.e.c)) return; const r = s.e.rn || s.e.sn; if (cur && cur.r === r) { cur.L += s.e.L; cur.names.add(s.e.sn); } else { cur = {r, L: s.e.L, names: new Set([s.e.sn])}; roads.push(cur); } });
  const mainR = roads.filter(r => r.L >= 1320), main = mainR.map(r => r.r).filter((r, i, a) => i === 0 || a[i - 1] !== r);
  const mainNames = mainR.map(r => [...r.names].filter(Boolean).join(" / ") || r.r).filter((r, i, a) => i === 0 || a[i - 1] !== r);
  const sig = steps[i0].from.k + "|" + main.join(">") + "|" + steps[i1].to.k;
  const qs = [], acts = [];
  // turn questions: the same turns the search counted
  for (let i = 1; i < steps.length; i++) { const a = steps[i - 1], b = steps[i], t = turnAt(a.e, a.from, b.e, b.from); if (!t) continue;
    const node = a.to, cam = camNear(node.p), from = link(a.e.c) ? "the ramp" + (a.e.sn ? " (" + a.e.sn + ")" : "") : (a.e.sn || a.e.rn), to = link(b.e.c) ? "the ramp" + (b.e.sn ? " (" + b.e.sn + ")" : "") : (b.e.sn || b.e.rn);
    qs.push({id: "m:" + node.k + "|" + a.e.i + "|" + b.e.i, dq: true, p: node.p, cam, key: "m:|" + pieceKey(a.e) + "|" + pieceKey(b.e), ctx: {a: a.e, aFrom: a.from, b: b.e, bFrom: b.from, node, dir: t.dir},
      text: `Can traffic on ${from} ${t.dir} onto ${to} here?`, why: link(a.e.c) || link(b.e.c) ? "Ramp terminal: whether this movement is allowed is not in the data." : "The data shows the two roads meeting; it does not say whether they cross at grade or whether this movement is allowed."}); }
  // ramps between the exit ramp and the re-entry ramp: one question per ramp, direction assumed from how NCDOT drew it
  const chains = []; mid.forEach((s, i) => { if (!link(s.e.c)) return; const last = chains[chains.length - 1]; if (last && last.end === i - 1) { last.steps.push(s); last.end = i; } else chains.push({start: i, end: i, steps: [s]}); });
  chains.forEach(ch => { if (ch.steps.some(s => G.cwNodes.has(s.from) || G.cwNodes.has(s.to))) return;   // the exit and re-entry ramps run off and onto the carriageway
    const prev = mid[ch.start - 1], next = mid[ch.end + 1], names = [...new Set(ch.steps.map(s => s.e.sn).filter(Boolean))], mp = ch.steps[Math.floor(ch.steps.length / 2)].e.pts;
    const p = mp[Math.floor(mp.length / 2)];
    qs.push({id: "e:" + ch.steps[0].e.i + ":" + ch.steps[0].from.k, dq: true, p, cam: camNear(p), key: "e:|" + pieceKey(ch.steps[0].e), ctx: {steps: ch.steps},
      text: `Does the ramp ${names.length ? "(" + names.join(" / ") + ") " : ""}carry traffic from ${prev ? (prev.e.sn || prev.e.rn) : "?"} toward ${next ? (next.e.sn || next.e.rn) : "?"}?`, why: "Ramp direction is taken from how NCDOT drew the segments; on ramps that hasn't been checked."}); });
  const dms = signFor(l.exitM);
  if (dms) acts.push(`Warn approaching traffic on ${dms.name} (${dms.descr || "no description"})${dms.side === "unclear" ? ": which carriageway it faces is unclear" : ""}.`);
  else qs.push({id: "c:sign|" + l.exitM, dq: false, ctx: {exitM: l.exitM}, text: "No message sign was found upstream of the exit on the affected carriageway. Is there another way to warn approaching traffic?", why: "Inventory only; portable signs and live status aren't in it."});
  const secRoads = [...new Set(mid.filter(s => s.e.c === "4").map(s => s.e.sn || s.e.rn))];
  qs.push({id: "c:truck|" + sig, dq: false, ctx: {pieces: mid.map(s => s.e), secRoads}, text: `Is this course suitable for trucks? Secondary roads used: ${secRoads.join(", ") || "none"}.`, why: "Posted restrictions, truck ordinances and low clearances (NCDOT's 2021 routing source) are looked up; turn radii are not in NCDOT's data and temporary work zone limits are not read. A no means trucks need another course; it doesn't remove this one."});
  // No signal-retiming question since 1.9.8: signal plans and timing are out of the project's scope (Austin, 4 Dec 2026, L35).
  return {sig, len: l.len, turns: l.turns, sec: l.sec, unc: l.unc, ns: l.ns, legs, steps, qs, acts, exitM: l.exitM, dms, main, mainNames, exitName: legs[0].nm, reName: legs[legs.length - 1].nm};
}

// ======================= quick routes =======================
// ---------- quick routes: two distance-only routes ----------
function dijkstra(g, opt) {      // opt: start {node, c}, goal(node, c), cost(e), block(e)
  const dist = new Map(), prev = new Map(), K = (n, c) => n.k + "|" + c, h = Heap(); h.push(0, [opt.start.node, opt.start.c]); dist.set(K(opt.start.node, opt.start.c), 0);
  while (h.size) { const [d, [n, c]] = h.pop(); if (d > (dist.get(K(n, c)) ?? Infinity)) continue;
    if (opt.goal(n, c) && (d > 0 || opt.zeroOk)) { const path = []; let k = K(n, c); while (prev.has(k)) { const p = prev.get(k); path.unshift({e: p.e, from: p.from, to: p.to}); k = p.k; } return {d, path}; }
    for (const {e, to} of n.out) { if (opt.block(e) || !(c == null || allowed(c, e.c))) continue; const nd = d + opt.cost(e), kk = K(to, e.c);
      if (nd < (dist.get(kk) ?? Infinity)) { dist.set(kk, nd); prev.set(kk, {k: K(n, c), e, from: n, to}); h.push(nd, [to, e.c]); } } }
  return null; }
function quickRoutes(g) {
  const start = {node: g.src, c: "1"}, goal = (n, c) => n === g.dst && c === "1";      // arrive on the interstate itself, not on a road that only shares its end node
  const len = r => r && Object.assign(r, {ft: r.path.reduce((a, s) => a + s.e.L, 0)});
  const normal = len(dijkstra(g, {start, goal, cost: e => e.L, block: e => e.rf === 2}));
  const primary = len(dijkstra(g, {start, goal, cost: e => e.L, block: e => e.closed || e.rf === 2}));
  let alternate = null;
  if (primary) { const used = new Set(primary.path.filter(s => s.e.c !== "1").map(s => s.e)); const alt = dijkstra(g, {start, goal, cost: e => used.has(e) ? e.L * 6 : e.L, block: e => e.closed || e.rf === 2});
    if (alt && alt.path.some(s => !used.has(s.e) && s.e.c !== "1")) alternate = len(alt); }
  // where two ramps meet at a node, name the road crossed there (the turn happens at that crossroad)
  const crossAt = n => { const names = new Set(); g.edges.forEach(e => { if ((e.u === n || e.v === n) && !link(e.c) && e.c !== "1") names.add(e.sn || e.rn); }); return [...names].filter(Boolean).join(" / "); };
  const view = r => r && {ft: r.ft, path: r.path.map((s, i) => { const nx = r.path[i + 1]; return {rn: s.e.rn, sn: s.e.sn, c: s.e.c, L: s.e.L, pts: orient(s.e, s.from), at: s.to.p, cross: nx && link(s.e.c) && link(nx.e.c) ? crossAt(s.to) : ""}; })};
  return {normal: normal && {ft: normal.ft}, primary: view(primary), alternate: view(alternate)};
}
function qSteps(r) { const legs = [];     // a path collapsed into named legs
  r.path.forEach(e => { const n = e.c === "80" || e.c === "82" ? "ramp" + (e.sn ? " (" + e.sn + ")" : "") + (e.cross ? ", then cross " + e.cross : "") : (e.sn || e.rn) + (e.rn ? " [" + e.rn + "]" : "");
    const last = legs[legs.length - 1]; if (last && last.nm === n) last.L += e.L; else legs.push({nm: n, c: e.c, L: e.L, e}); }); return legs; }
function qJunctions(r) { const out = []; for (let i = 1; i < r.path.length; i++) { const a = r.path[i - 1], b = r.path[i]; if (a.rn === b.rn) continue; out.push({p: a.at, from: a.rn, to: b.rn}); } return out; }

// ======================= incident plan: signs and cameras =======================
// ---------- incident plan: message signs and cameras ----------
// Signs: on the affected route, every counted sign on the affected carriageway that traffic heading for the incident
// passes within SIGN_ROUTE_MI miles before it; on other primary roads, every sign from which traffic can drive onto that
// stretch of the affected carriageway within SIGN_ADJ_MI miles (ramps included, one-way directions kept, measured along
// the road). The search runs backward from the affected carriageway against the direction of travel.
const SIGN_ROUTE_MI = 20, SIGN_ADJ_MI = 10, SIGN_NEAR_FT = 300, SIGN_TIE_FT = 40, PRIMARY = new Set(["1", "2", "3", "80", "81", "82"]);
function projOn(p, e) { let bd = 1e12, ba = 0, acc = 0;
  for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, sl = Math.sqrt(l2);
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), d = Math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]); if (d < bd) { bd = d; ba = acc + t * sl; } acc += sl; }
  return {d: bd, a: ba, L: acc || 1}; }
// Direction words are of three kinds, and only one kind can make a clash (14 Dec 2026):
//   route evidence: which carriageway a record belongs to. For a sign, the letter after the milepost in its name
//     (I540-2.6E, I885-11.5N) and a direction word right after its own route at the start of its description, or after
//     that route's milepost ("I-40 EB MM 291", "I-95 @ mm 09 NB"). For a road, a direction word right after its own
//     route at the start of a mainline name ("I 40 EB", "NC 540 Hwy SB"), and for interstate, US and NC routes the
//     RouteID's direction digit where it names one (4 Southbound, 6 Westbound; 0 and 8 can mean north or east, so they
//     say nothing here).
//   movement evidence: a ramp's name, or a name with "To" in it, says where the movement leads or which side of an
//     interchange it serves ("Aviation Pkwy To I 540 Ramp EB", "I 40 Exit 293 Ramp WB"), not the direction of the
//     piece the sign stands beside. Not compared.
//   interchange notes: words about another road in a sign's description ("NC540 @ MM 68.7 (S of NC 54 SB)",
//     "I-40 EB @ E of 440"). Not compared.
// Only route evidence against route evidence makes a clash (before 14 Dec every NB/SB/EB/WB word counted).
const dirWord = d => String(d).toUpperCase() + "B";
const ROUTE_HEAD = "^\\s*(?:I|US|NC|SR)\\s*-?\\s*\\d+[A-Z]?(?:\\s+(?:Hwy|Highway|Bus|Byp|Alt|Toll))?";
const SIGN_OWN = new RegExp(ROUTE_HEAD + "\\s+(?:@\\s*)?(?:mm\\s*[\\d.]+\\s*)?([NSEW])B\\b", "i");
const ROAD_OWN = new RegExp(ROUTE_HEAD + "\\s+([NSEW])B\\s*$", "i");
const signDirs = d => { const out = [...String(d.name || "").matchAll(/-\d+(?:\.\d+)?([NSEW])(?![A-Za-z0-9])/g)].map(m => m[1] + "B"), m = SIGN_OWN.exec(String(d.descr || ""));
  if (m) out.push(dirWord(m[1])); return [...new Set(out)]; };
const roadDirs = e => { const r = String(e.rid || ""), out = [];
  if (link(e.c)) return out;                                     // a ramp: its name is movement evidence
  [e.sn, e.rn].forEach(n => { n = String(n || ""); if (/\bTo\b/i.test(n)) return; const m = ROAD_OWN.exec(n); if (m) out.push(dirWord(m[1])); });
  if (/^[123]\d{10}$/.test(r)) { if (r[2] === "4") out.push("SB"); if (r[2] === "6") out.push("WB"); } return [...new Set(out)]; };
const OPPOSITE = {NB: "SB", SB: "NB", EB: "WB", WB: "EB"};
function dirClash(d, e) { const s = signDirs(d), r = roadDirs(e), c = s.find(x => r.includes(OPPOSITE[x]));
  return c ? "the sign's record says " + c + ", the road it sits on runs " + OPPOSITE[c] : null; }
function planSigns(g) {
  const lo = g.lrs - SIGN_ROUTE_MI, route = g.dms.filter(d => d.side !== "other" && d.m <= g.lrs + 1e-6 && d.m >= lo)
    .map(d => ({d, pos: "route", mi: g.lrs - d.m, unclear: d.side === "unclear"})).sort((a, b) => a.mi - b.mi);
  const taken = new Set(route.map(x => x.d));
  // backward search from the affected carriageway, upstream of the incident, over primary roads and ramps
  const into = new Map(), add = (n, x, from) => (into.get(n) || into.set(n, []).get(n)).push({x, from});
  g.edges.forEach(x => { if (x.rf === 1 || x.rf === 2 || !PRIMARY.has(x.c)) return; add(x.v, x, x.u); if (!x.one) add(x.u, x, x.v); });
  const joinM = new Map(); g.edges.forEach(e => { if (e.rf !== 1) return; [[e.u, e.beg], [e.v, e.end]].forEach(([n, m]) => { if (m <= g.lrs + 1e-6 && m >= lo) joinM.set(n, m); }); });
  // A path may not use both carriageways of one numbered route: that is a U-turn through an interchange, not a way onto the
  // route. Each state carries the one-way carriageways its path has used (class, qualifier and number from the RouteID, and
  // which side: inventory digits 0/8 or 4/6/9). A two-way segment carries both directions (on an undivided stretch the
  // inventory RouteID is the whole road), so it counts as neither side; ramps have their own numbers and are not counted.
  const side = x => { const r = String(x.rid || ""); if (!x.one || !/^[123]\d{10}$/.test(r)) return null; const k = r[0] + r[1] + r.slice(3, 8), i = "08".includes(r[2]);
    return {me: "<" + k + (i ? "i" : "o") + ">", opp: "<" + k + (i ? "o" : "i") + ">"}; };
  const LIM = SIGN_ADJ_MI * 5280, dist = new Map(), reach = new Map(), h = Heap(), K = (n, c, u) => n.k + "|" + c + "|" + u;
  joinM.forEach((m, n) => { dist.set(K(n, "1", ""), 0); h.push(0, {n, c: "1", join: n, used: ""}); });
  while (h.size) { const [d, s] = h.pop(); if (d > (dist.get(K(s.n, s.c, s.used)) ?? Infinity)) continue;
    for (const {x, from} of into.get(s.n) || []) { if (!allowed(x.c, s.c)) continue;
      const sd = side(x); if (sd && s.used.includes(sd.opp)) continue;
      const used = sd && !s.used.includes(sd.me) ? s.used + sd.me : s.used;
      const r = reach.get(x); if (!r || d < r.d) reach.set(x, {d, end: s.n, join: s.join});
      const nd = d + x.L, kk = K(from, x.c, used); if (nd > LIM || nd >= (dist.get(kk) ?? Infinity)) continue; dist.set(kk, nd); h.push(nd, {n: from, c: x.c, join: s.join, used}); } }
  const cand = g.edges.filter(e => PRIMARY.has(e.c)), adjacent = [];
  g.dms.forEach(d => { if (taken.has(d)) return; let r = null, o = null;       // r: nearest road the search reached; o: nearest other road
    cand.forEach(e => { const q = projOn(d.p, e); if (q.d > SIGN_NEAR_FT + SIGN_TIE_FT) return; q.e = e; if (reach.has(e)) { if (!r || q.d < r.d) r = q; } else if (!o || q.d < o.d) o = q; });
    if (!r || r.d > SIGN_NEAR_FT || (o && r.d - o.d >= SIGN_TIE_FT)) return;
    const R = reach.get(r.e), along = (R.end === r.e.v ? r.L - r.a : r.a) * r.e.L / r.L, total = R.d + along; if (total > LIM) return;
    const tie = !!o && Math.abs(r.d - o.d) < SIGN_TIE_FT, clash = dirClash(d, r.e);
    adjacent.push({d, pos: "adjacent", mi: total / 5280, road: nm(r.e), joinMi: g.lrs - joinM.get(R.join), unclear: tie || !!clash,
      why: [tie ? "another road is as near" : "", clash].filter(Boolean).join("; ") || null}); });
  adjacent.sort((a, b) => a.mi - b.mi);
  return route.concat(adjacent); }
// Cameras no more than CAM_TIE_FT farther from the incident than the nearest one are equally near: each of them verifies
// (several views of the incident), and none of them is listed as a queue or downstream camera.
const CAM_TIE_FT = SIGN_TIE_FT;
function planCams(g) {
  const rf1 = g.edges.filter(e => e.rf === 1);
  const all = g.cams.map(c => { let b = {d: 1e12, m: 0}; rf1.forEach(e => { const q = projOn(c.p, e); if (q.d < b.d) b = {d: q.d, m: e.beg + (e.end - e.beg) * q.a / q.L}; });
    return {c, off: b.d, m: b.m, ft: Math.round(Math.hypot(c.p[0] - g.P[0], c.p[1] - g.P[1]))}; });
  const byFt = all.slice().sort((a, b) => a.ft - b.ft), verify = byFt[0] || null, also = verify ? byFt.slice(1).filter(x => x.ft - verify.ft <= CAM_TIE_FT) : [];
  const on = all.filter(x => x.off <= 500 && x !== verify && !also.includes(x));
  return {verify, also, queue: on.filter(x => x.m < g.lrs).sort((a, b) => b.m - a.m).map(x => Object.assign(x, {mi: g.lrs - x.m})),
    down: on.filter(x => x.m >= g.lrs).sort((a, b) => a.m - b.m).map(x => Object.assign(x, {mi: x.m - g.lrs}))[0] || null}; }
function plan() { const g = G; if (!g._plan) { const w = g.wide || g, rf1 = w.edges.filter(e => e.rf === 1), up = w.lrs - Math.min(...rf1.map(e => e.beg));
    g._plan = {signs: planSigns(w), cams: planCams(g), full: !!g.wide, upMi: +Math.min(up, SIGN_ROUTE_MI).toFixed(1), ends: !!g.wide && up < SIGN_ROUTE_MI - 0.05, taken: w.taken || null}; }
  return g._plan; }
const planTurns = () => { const c = RESULT && RESULT.courses[SEL]; return c ? c.qs.map((q, n) => ({n: n + 1, q})).filter(x => x.q.p) : []; };

// ======================= answers to the reviewer's questions, from NCDOT data =======================
const BARRIERS = {RPB: "rigid positive barrier", SRPB: "semi-rigid positive barrier", FPB: "flexible positive barrier"};
const THROUGH_MI = 50 / 5280, NEAR_MI = 0.05, POST_TTST = 40, AUTO_ROUNDS = 5, OVER_MI = 0.01;
const STRUCT_LAYERS = [[0, "bridge"], [1, "pipe"], [2, "culvert"], [4, "tunnel"], [7, "structure"]];
const PIMS_DATE = "2 Mar 2021";   // NCDOT's statewide routing source (NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3), read by fetch.py questions
// Temporary work zone limits (height, width, weight, no trucks) are in DriveNC's WZDx feed, www.drivenc.gov/api/wzdx (USDOT WZDx spec 4.2),
// which answers only with a DriveNC developer key; the project has none (20 Dec 2026), so a YES covers permanent restrictions only.
const WZDX_NOTE = " Temporary work zone limits are not read: they are in DriveNC's WZDx feed, which needs a developer key.";

const TRUCK_CODES = {2: "Parkway, trucks and commercial vehicles prohibited", 3: "trucks and commercial vehicles prohibited during specific periods", 4: "trucks and commercial vehicles prohibited", 5: "designated truck route (federally approved)"};

const answerOf = id => answers.get(id) || (G && G.auto && G.auto.has(id) ? G.auto.get(id).a : null);
const answeredBy = id => answers.has(id) ? "reviewer" : (G && G.auto && G.auto.has(id) ? G.auto.get(id).by : null);
const ridOk = e => /^\d{11}$/.test(e.rid || "") && e.mp0 != null && e.mp1 != null;
const fwdOn = (e, from) => from === e.u;
const rowsAt = (rows, m, pad) => (rows || []).filter(r => r[1] - pad <= m && r[2] + pad >= m);
const rowsOver = (rows, lo, hi) => (rows || []).filter(r => r[2] >= lo - 1e-6 && r[1] <= hi + 1e-6);
const roadName = e => link(e.c) ? "the ramp" + (e.sn ? " (" + e.sn + ")" : "") : (e.sn || e.rn || e.rid);
const timeOf = t => new Date(t).toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});

const allQs = () => RESULT ? RESULT.courses.flatMap(c => c.qs) : [];

function rampAnswer(q, D) {
  const notes = []; let no = null;
  for (const s of q.ctx.steps) { const e = s.e, fwd = fwdOn(e, s.from);
    const l16 = D && ridOk(e) && D.rids.has(e.rid) ? rowsOver(D.l16.get(e.rid), Math.min(e.mp0, e.mp1), Math.max(e.mp0, e.mp1)) : null;
    const oneLive = l16 && l16.length ? l16.every(r => r[4] === "One-way") : null;
    if (e.one && !fwd) no = (no || []).concat(roadName(e) + " is one-way the other way");
    if (!e.one && !fwd && oneLive === true) no = (no || []).concat(roadName(e) + " is one-way the other way (RoadData 16: " + l16.map(r => r[3]).join(", ") + ")");
    notes.push(roadName(e) + (e.one ? " one-way, driven along its drawn direction" : " two-way") + (l16 && l16.length ? " (RoadData 16: " + [...new Set(l16.map(r => r[3] + " " + r[4]))].join(", ") + ")" : "")); }
  if (no) return {a: "no", by: "data", how: no.join("; ") + "."};
  const t = notes.join("; "); return {a: "yes", by: "data", how: t[0].toUpperCase() + t.slice(1) + ". NCDOT's one-way pieces run along their own geometry (rule 11)" + (D && D.state === "live" ? "; read live " + timeOf(D.taken) : "; from the network shown, RoadData 16 not read") + "."}; }
function turnAnswer(q, D) {
  const {a, aFrom, b, bFrom, dir} = q.ctx;
  if (!ridOk(a) || !ridOk(b)) return {open: "The network shown has no RouteIDs here, so NCDOT's road data can't be looked up."};
  if (!D || D.state !== "live" || !D.rids.has(a.rid) || !D.rids.has(b.rid)) return {open: D && D.state === "failed" ? "NCDOT's road data could not be reached (" + D.err + "), so this is not looked up yet." : "Looking up NCDOT's road data…"};
  const mA = fwdOn(a, aFrom) ? a.mp1 : a.mp0, mB = fwdOn(b, bFrom) ? b.mp0 : b.mp1, left = /left|U-turn/.test(dir), right = /right/.test(dir);
  const crossed = left ? [[a, mA], [b, mB]].filter(([e]) => !e.one && !link(e.c)) : [];
  for (const [e, m] of crossed) { const bar = (D.l23.get(e.rid) || []).find(r => BARRIERS[r[3]] && r[1] <= m - THROUGH_MI && r[2] >= m + THROUGH_MI);
    if (bar) return {a: "no", by: "data", how: `NCDOT records a ${BARRIERS[bar[3]]} median on ${roadName(e)} from ${(+bar[1]).toFixed(3)} to ${(+bar[2]).toFixed(3)} (${e.rid}), through this junction at ${(+m).toFixed(3)}: a ${dir.replace("make a ", "")} can't cross it (RoadData 23, read live ${timeOf(D.taken)}).`}; }
  const lanes = left ? D.l22 : right ? D.l27 : null, lane = lanes ? rowsAt(lanes.get(a.rid), mA, NEAR_MI) : [];
  const noPeak = lane.find(r => r[3] === "No Peak");
  if (noPeak) return {open: `NCDOT records "No turns during peak time" for this ${left ? "left" : "right"} turn on ${roadName(a)} (RoadData ${left ? 22 : 27}, read live ${timeOf(D.taken)}): allowed off-peak only.`};
  const med = crossed.map(([e, m]) => rowsAt(D.l23.get(e.rid), m, 0).map(r => r[3]).filter(Boolean).map(t => roadName(e) + " median " + t)).flat();
  return {a: "yes", by: "data", how: [`The two roads meet at grade here and ${b.one ? roadName(b) + " is one-way in this direction" : "both directions are kept"}`,
    left ? (crossed.length ? "no barrier median to cross" + (med.length ? " (" + med.join("; ") + ")" : "") : "no two-way road to cross") : "",
    lane.length ? `${left ? "left" : "right"}-turn lane recorded on ${roadName(a)} (${lane.map(r => r[3] || "type not given").join(", ")})` : "",
    `no NCDOT record forbids it (RoadData 16, 22, 23, 27, read live ${timeOf(D.taken)}); turn-prohibition signs are not in NCDOT's data`].filter(Boolean).join("; ") + "."}; }
function truckAnswer(q, D) {
  const P = q.ctx.pieces.filter(ridOk);
  if (!D || D.state !== "live" || P.some(e => !D.rids.has(e.rid))) return {open: D && D.state === "failed" ? "NCDOT's structure and road records could not be reached (" + D.err + "), so truck restrictions are not checked yet." : "Looking up NCDOT's truck restrictions and weight postings…"};
  const T = timeOf(D.taken), no = [], seen = new Set(), notes = [], once = (k, t, L) => { if (!seen.has(k)) { seen.add(k); L.push(t); } };
  const span = e => [Math.min(e.mp0, e.mp1), Math.max(e.mp0, e.mp1)];
  const over = (rows, e) => { const [lo, hi] = span(e); return (rows || []).filter(r => Math.min(r[2], hi) - Math.max(r[1], lo) >= OVER_MI - 1e-9); };
  P.forEach(e => { const [lo, hi] = span(e);
    (D.low.get(e.rid) || []).forEach(b => { if (b.UNDER_MP >= lo - 0.002 && b.UNDER_MP <= hi + 0.002) { const ft = Math.floor(b.MIN_VERT_UND_CLR), inch = Math.round((b.MIN_VERT_UND_CLR - ft) * 12);
      once("c" + b.BRDG_NBR, `${b.F_CARRIED} (structure ${b.BRDG_NBR}) crosses over ${roadName(e)} at ${(+b.UNDER_MP).toFixed(3)} with ${inch === 12 ? ft + 1 + " ft" : ft + " ft " + inch + " in"} under it, below the 13 ft 6 in legal height (NCDOT routing source of ${PIMS_DATE})`, no); } });
    (D.posted.get(e.rid) || []).forEach(b => { if (b.MP >= lo - 0.002 && b.MP <= hi + 0.002) once("s" + b.kind + b.BRDG_NBR, `${b.kind || "bridge"} ${b.BRDG_NBR} on ${roadName(e)} (${b.F_CARRIED} over ${b.FTR_INTRSC}) is posted ${b.POSTED_SV === 0 || b.POSTED_TTST === 0 ? "closed (0 tons)" : b.POSTED_TTST + " tons for a tractor-trailer, " + b.POSTED_SV + " for a single unit"} (NCDOT structures)`, no); });
    over(D.nctn.get(e.rid), e).forEach(r => { const a = r[3], t = `NCDOT truck restriction ordinance ${a.ORDINANCE} (effective ${a.Effective_}) on ${roadName(e)} (${a.FTR_TXT}, ${(+r[1]).toFixed(3)} to ${(+r[2]).toFixed(3)}): "${String(a.DESCRIPTIO || "").trim()}"${/[.)]$/.test(String(a.DESCRIPTIO || "").trim()) ? "" : " (NCDOT's text ends there)"}`;
      once("n" + a.ORDINANCE, /\blanes?\b/i.test(a.DESCRIPTIO || "") ? t + " (a lane restriction, not a route ban)" : t, /\blanes?\b/i.test(a.DESCRIPTIO || "") ? notes : no); });
    over(D.l9.get(e.rid), e).forEach(r => once("p" + e.rid + ":" + r[1], `${roadName(e)} is a posted light-traffic road from ${(+r[1]).toFixed(3)} to ${(+r[2]).toFixed(3)} (RoadData 9, ordinance ${r[3]}): axle weights over 13,000 lb are prohibited (G.S. 20-118(b)(4))`, no));
    over(D.l13.get(e.rid), e).forEach(r => { const c = +r[3], t = `${roadName(e)}: ${TRUCK_CODES[c] || "truck network code " + c} (RoadData 13)`;
      once("t" + e.rid + c, t, c === 2 || c === 4 ? no : notes); }); });
  if (no.length) return {a: "no", by: "data", how: no.join("; ") + ` (read live ${T}). Trucks need another course; this one stays for other traffic.`};
  const timed = notes.filter(t => /specific periods/.test(t));
  if (timed.length) return {open: timed.join("; ") + `: allowed outside those periods only (read live ${T}).`};
  if (D.nctnState !== "live") return {open: `NCDOT's truck restriction ordinances (NCTN, ArcGIS Online) could not be reached${D.nctnErr ? " (" + D.nctnErr + ")" : ""}; no posted structure or light-traffic road on the course's ${P.length} road pieces (read live ${T}).`};
  if (D.lowState !== "live") return {open: `NCDOT's bridge clearances (2021 routing source) could not be reached${D.lowErr ? " (" + D.lowErr + ")" : ""}; no posted structure, light-traffic road or truck restriction ordinance on the course's ${P.length} road pieces (read live ${T}).`};
  const clr = `, and no structure over them lower than 13 ft 6 in (NCDOT routing source of ${PIMS_DATE})`;
  const sec = q.ctx.secRoads, checked = `no posted bridge, pipe or culvert, no light-traffic road, no truck restriction ordinance on the course's ${P.length} road pieces (NCDOT structures, RoadData 9 and 13, NCTN truck restrictions, read live ${T})` + clr
    + (notes.length ? "; " + [...new Set(notes)].join("; ") : "");
  if (!sec.length) return {a: "yes", by: "data", how: `Ramps and US or NC routes only; ${checked}.` + WZDX_NOTE};
  return {a: "yes", by: "data", how: `No NCDOT record restricts trucks on the secondary roads (${sec.join(", ")}): ${checked}. Turn radii are not in NCDOT's data.` + WZDX_NOTE}; }
function signAnswer(q) {
  const g = G; if (!g.wide) return {open: g.wideState === "loading" ? "Checking the incident plan's sign area…" : "The incident plan's " + SIGN_ROUTE_MI + " mi / " + SIGN_ADJ_MI + " mi sign area is not loaded."};
  const m = q.ctx.exitM, S = plan().signs.filter(x => !x.unclear && (x.pos === "route" ? x.d.m <= m + 1e-6 : -x.joinMi <= m + 1e-6));
  if (!S.length) return {open: `The incident plan lists no message sign upstream of this exit within ${SIGN_ROUTE_MI} mi on the route or ${SIGN_ADJ_MI} mi on feeding roads. Portable signs and live sign status are not in NCDOT's inventory.`};
  const x = S[0]; return {a: "yes", by: "plan", how: `${x.d.name}${x.d.descr ? " (" + x.d.descr + ")" : ""}, ${x.pos === "route" ? (m - x.d.m).toFixed(1) + " mi before the exit on the affected route" : "on " + x.road + ", " + x.mi.toFixed(1) + " mi from where it joins the affected route, " + (x.joinMi + m).toFixed(1) + " mi before the exit"}${S.length > 1 ? "; " + (S.length - 1) + " more in the incident plan" : ""}.`}; }
// ---- fill G.auto from everything above; the live part runs after ----
function answerOne(q, D) {
  if (q.key && REVIEWED_Q.has(q.key)) { const r = REVIEWED_Q.get(q.key); return {a: r.a, by: "review", how: "Settled on aerial imagery by Claude's review of 15 Dec 2026 (L89) for scenario " + r.scen + "'s leading course: " + (q.id.startsWith("e:") ? "the ramp carries traffic this way." : "an at-grade junction or a ramp merge or diverge with no barrier.")}; }
  if (q.id.startsWith("e:")) return rampAnswer(q, D);
  if (q.id.startsWith("m:")) return turnAnswer(q, D);
  if (q.id.startsWith("c:truck")) return truckAnswer(q, D);
  if (q.id.startsWith("c:sign")) return signAnswer(q);
  return null; }
function autoSync() { const g = G; if (!g || !RESULT) return false; const A = g.auto || (g.auto = new Map()), N = g.autoNote || (g.autoNote = new Map());
  let newNo = false;
  allQs().forEach(q => { const r = answerOne(q, g.qd); N.delete(q.id);
    if (r && r.a) { const was = A.get(q.id); A.set(q.id, r); if (r.a === "no" && q.dq && (!was || was.a !== "no") && !answers.has(q.id)) newNo = true; }
    else { A.delete(q.id); if (r && r.open) N.set(q.id, r.open); } });
  return newNo; }

// ======================= reading the files and running =======================
const readJSON = f => { let b = fs.readFileSync(f); if (/\.gz$/.test(f)) b = zlib.gunzipSync(b); return JSON.parse(b.toString("utf8")); };
function loadReviewed() {
  const f = path.join(__dirname, "data", "reviewed_questions.json");
  if (fs.existsSync(f)) REVIEWED_Q = new Map(readJSON(f).map(r => [r[1], {a: r[2], scen: r[0]}]));
}
// NCDOT road data for the questions, from the file `fetch.py questions` wrote: the same rows, keyed the same way, as a live read
function questionData(Q) {
  const D = {rids: new Set(Q.rids || []), l16: new Map(), l22: new Map(), l23: new Map(), l27: new Map(), l9: new Map(), l13: new Map(), posted: new Map(), nctn: new Map(),
    nctnState: Array.isArray(Q.nctn) ? "live" : "failed", nctnErr: Q.nctn_error || null,
    low: new Map(), lowState: Array.isArray(Q.low) ? "live" : "failed", lowErr: Q.low_error || (Array.isArray(Q.low) ? null : "the questions file has no clearance rows: run fetch.py questions again"), taken: Q.taken || null, state: "live", err: null};
  const add = (M, k, row) => (M.get(k) || M.set(k, []).get(k)).push(row);
  const layers = [[16, "Direction,TravelDirection", "l16"], [22, "LeftTurnLaneType", "l22"], [23, "MedianType", "l23"], [27, "RightTurnLaneType", "l27"], [9, "PostedRoute", "l9"], [13, "TruckRoute", "l13"]];
  for (const [L, f, k] of layers) ((Q.roaddata || {})[L] || []).forEach(x => { const a = x.attributes; add(D[k], String(a.RouteID), [String(a.RouteID), a.FromMeasure, a.ToMeasure].concat(f.split(",").map(n => a[n]))); });
  for (const [L, kind] of STRUCT_LAYERS) ((Q.structures || {})[L] || []).forEach(x => { const a = Object.assign({kind}, x.attributes); add(D.posted, String(a.RTE_ID), a); });
  (Q.low || []).forEach(x => { const a = x.attributes; add(D.low, String(a.UNDERRTE_I), a); });
  (Q.nctn || []).forEach(x => { const a = x.attributes, ho = String(Math.round(a.GIS_Rte_Cd || 0)), rid = String(a.RID || "").trim();
    if (D.rids.has(ho)) add(D.nctn, ho, [ho, a.HO_MP_BGN, a.HO_MP_END, a]);
    if (/^\d{11}$/.test(rid) && D.rids.has(rid) && a.TMEAS > a.FMEAS) add(D.nctn, rid, [rid, a.FMEAS, a.TMEAS, a]); });
  return D;
}
function runSearch() {
  const ids = new Set([...answers.keys()].concat(G && G.auto ? [...G.auto.keys()] : [])), bans = new Set([...ids].filter(id => answerOf(id) === "no" && (id.startsWith("m:") || id.startsWith("e:"))));
  RESULT = search(bans); RESULT.bans = bans; SEL = 0;
}
function run(raw, opt) {
  opt = opt || {}; if (opt.cap) raw.capF = opt.cap;
  G = graphFromFeatures(raw, "file"); QUICK = quickRoutes(G); answers.clear(); (opt.no || []).forEach(id => answers.set(id, "no"));
  if (opt.questions) G.qd = questionData(opt.questions);
  runSearch();
  // a NO from data on a deciding question rules the movement out and the search runs again (up to 5 times)
  for (let round = 0; round < 5 && autoSync(); round++) runSearch();
  autoSync();
  return result();
}
const miles = ft => +(ft / 5280).toFixed(2);
function allRids() { const s = new Set(); allQs().forEach(q => { const c = q.ctx || {}; [c.a, c.b].concat(c.steps ? c.steps.map(x => x.e) : [], c.pieces || []).forEach(e => { if (e && ridOk(e)) s.add(e.rid); }); }); return [...s].sort(); }
function result() {
  const g = G, R = RESULT, pl = plan(), cam = x => x && {name: x.c.name, where: x.c.descr, ft_from_incident: x.ft};
  const q = x => { const a = answerOf(x.id), by = answeredBy(x.id), au = g.auto && g.auto.get(x.id), note = g.autoNote && g.autoNote.get(x.id);
    return {id: x.id, deciding: !!x.dq, text: x.text, answer: a || "open", by: by || null, how: au ? au.how : (g.qd && note ? note : x.why), camera: x.cam ? x.cam.name : null, at: x.p ? [Math.round(x.p[0]), Math.round(x.p[1])] : null}; };
  return {
    incident: {rid: g.rid, lrs: g.lrsShown, point_2264: [Math.round(g.P[0]), Math.round(g.P[1])], taken: g.taken || null},
    network: {segments: g.edges.length, junctions: g.nodes.length, box_ft: g.box, secondary_roads: !!g.secondary,
      carriageway: g.cw ? {route_ids: g.cw.rids, searched_up_mi: g.cw.upMi, searched_down_mi: g.cw.downMi, wanted_up_mi: g.cw.wantUpMi, wanted_down_mi: g.cw.wantDownMi, ends_inside_window: !!g.cw.short, forks: g.cw.forks} : null,
      county_line_joins: (g.countyJoins || []).length, ramp_crossings_kept_apart: g.crossings.length, bridge_records_read: !!g.bridgesRead,
      bridge_crossings_kept_apart: g.bridgeSplits.length, device_records_not_counted: g.devsDropped},
    quick_routes_mi: {normal: QUICK.normal && miles(QUICK.normal.ft), around_the_closure: QUICK.primary && miles(QUICK.primary.ft), second_way: QUICK.alternate && miles(QUICK.alternate.ft)},
    search: {partial_routes_examined: R.labels, stopped_at_limit: !!R.limit, length_limit_mi: miles(R.cap), ruled_out: R.cnt, movements_ruled_out_by_answers: [...R.bans]},
    courses: R.courses.map((c, i) => ({rank: i + 1, added_mi: miles(c.len), turns: c.turns, turns_without_camera: c.unc, sign_before_exit: c.ns ? null : (c.dms ? c.dms.name : true),
      secondary_mi: miles(c.sec), variants: c.variants, exit: c.exitName, rejoin: c.reName, main_roads: c.mainNames,
      legs: c.legs.map(l => ({road: l.nm, class: CLASS[l.c] || l.c, mi: miles(l.L)})), actions: c.acts, questions: c.qs.map(q),
      pieces: c.steps.filter(s => ridOk(s.e)).map(s => [s.e.rid, +(+s.e.mp0).toFixed(4), +(+s.e.mp1).toFixed(4)])})),
    plan: {verify_camera: cam(pl.cams.verify), also_at_the_incident: pl.cams.also.map(cam), queue_cameras: pl.cams.queue.map(x => Object.assign(cam(x), {mi_before: +x.mi.toFixed(2)})),
      downstream_camera: pl.cams.down ? Object.assign(cam(pl.cams.down), {mi_after: +pl.cams.down.mi.toFixed(2)}) : null,
      signs: pl.signs.map(x => ({name: x.d.name, where: x.d.descr, on: x.pos === "route" ? "the affected route" : x.road, mi: +x.mi.toFixed(2), facing_unclear: !!x.unclear})),
      sign_area_note: "signs come from the network file's own area; the 20 mi / 10 mi sign area of the method needs a wider pull (fetch.py network --box-mi)"},
    route_ids_of_courses: allRids(), question_data: g.qd ? {taken: g.qd.taken, truck_ordinances: g.qd.nctnState, clearances: g.qd.lowState} : null, log: LOG};
}
function text(r) {
  const L = [], n = r.network, cw = n.carriageway;
  L.push(`Incident: RouteID ${r.incident.rid}, LRS ${r.incident.lrs}, point ${r.incident.point_2264.join(", ")} (EPSG 2264)` + (r.incident.taken ? `; NCDOT data of ${r.incident.taken}` : ""));
  L.push(`Network: ${n.segments} segments, ${n.junctions} junctions, ${(n.box_ft / 5280).toFixed(0)} mi each way` + (n.secondary_roads ? ", secondary roads included" : ", no secondary roads"));
  if (cw) L.push(`Affected carriageway: ${cw.route_ids.join(" > ")}; searched ${cw.searched_up_mi} mi up, ${cw.searched_down_mi} mi down (wanted ${cw.wanted_up_mi} / ${cw.wanted_down_mi})` + (cw.ends_inside_window ? "; THE CARRIAGEWAY ENDS INSIDE THE WINDOW" : "") + (cw.forks.length ? "; forks at " + cw.forks.join(", ") : ""));
  L.push(`Kept apart: ${n.ramp_crossings_kept_apart} ramp crossings, ` + (n.bridge_records_read ? `${n.bridge_crossings_kept_apart} bridge crossings` : "BRIDGE RECORDS NOT READ (roads that pass over one another are not separated)") + `; ${n.county_line_joins} county-line joins; ${n.device_records_not_counted} device records not counted`);
  const qr = r.quick_routes_mi; L.push(`Shortest by distance (a cross-check, not a detour): normal ${qr.normal ?? "none"} mi; around the closure ${qr.around_the_closure ?? "none"} mi; second way ${qr.second_way ?? "none"} mi`);
  L.push(`Search: ${r.search.partial_routes_examined} partial routes examined` + (r.search.stopped_at_limit ? " (STOPPED AT THE LIMIT)" : "") + `, length limit ${r.search.length_limit_mi} mi; ruled out: ` + Object.entries(r.search.ruled_out).map(([k, v]) => k + " " + v).join(", "));
  if (r.search.movements_ruled_out_by_answers.length) L.push("Movements ruled out by answers: " + r.search.movements_ruled_out_by_answers.join(", "));
  L.push("");
  if (!r.courses.length) L.push("NO COURSE passes the rules in this area. Widen the area (fetch.py network --box-mi 6 --up 4 --down 5) before concluding there is none.");
  r.courses.forEach(c => {
    L.push(`Course ${c.rank}: +${c.added_mi} mi, ${c.turns} turns (${c.turns_without_camera} without a camera), ` + (c.sign_before_exit ? "message sign before the exit" + (c.sign_before_exit === true ? "" : " (" + c.sign_before_exit + ")") : "NO message sign before the exit") + (c.secondary_mi ? `, ${c.secondary_mi} mi on secondary roads` : "") + (c.variants > 1 ? `, best of ${c.variants} variants` : ""));
    L.push("  " + c.legs.map(l => `${l.road} ${l.mi}`).join(" > "));
    c.actions.forEach(a => L.push("  do: " + a));
    c.questions.forEach(q => L.push(`  ${q.answer === "open" ? "ASK" : q.answer.toUpperCase()}${q.deciding ? "" : " (not deciding)"}: ${q.text}` + (q.camera ? ` [camera ${q.camera}]` : "") + `\n      ${q.by ? "by " + q.by + ": " : ""}${q.how}`));
    L.push(""); });
  const p = r.plan; L.push("Cameras: verify with " + (p.verify_camera ? `${p.verify_camera.name} (${p.verify_camera.where}), ${p.verify_camera.ft_from_incident} ft from the incident` : "NONE FOUND") + (p.also_at_the_incident.length ? "; equally near: " + p.also_at_the_incident.map(x => x.name).join(", ") : ""));
  if (p.queue_cameras.length) L.push("  queue: " + p.queue_cameras.map(x => `${x.name} ${x.mi_before} mi before`).join("; "));
  if (p.downstream_camera) L.push(`  downstream: ${p.downstream_camera.name} ${p.downstream_camera.mi_after} mi after`);
  L.push("Message signs upstream: " + (p.signs.length ? p.signs.map(x => `${x.name} on ${x.on}, ${x.mi} mi` + (x.facing_unclear ? " (facing unclear)" : "")).join("; ") : "none in this area") + ". " + p.sign_area_note + ".");
  if (!r.question_data) L.push("Questions marked ASK were not looked up: run fetch.py questions with --rids from this result, then pass --questions.");
  else L.push(`Question data: NCDOT road data of ${r.question_data.taken}; truck restriction ordinances ${r.question_data.truck_ordinances === "live" ? "read" : "NOT READ (ArcGIS Online did not answer): truck answers stay open"}; bridge clearances (NCDOT's routing source of 2 Mar 2021) ${r.question_data.clearances === "live" ? "read" : "NOT READ: truck answers stay open"}.`);
  L.push("Every YES from data means no NCDOT record forbids it. Turn-prohibition signs and turn radii are not in NCDOT's data, clearances are from NCDOT's routing source of 2 Mar 2021, and temporary work zone limits (DriveNC's WZDx feed, developer key needed) are not read: check the leading course on imagery before it is used (references/review.md).");
  return L.join("\n");
}
// what a saved result is compared on: lengths, turns, legs, quick routes, splits
const digest = r => ({quick: r.quick_routes_mi, bridges: r.network.bridge_crossings_kept_apart, labels: r.search.partial_routes_examined,
  courses: r.courses.map(c => [c.added_mi, c.turns, c.turns_without_camera, c.sign_before_exit ? "sign" : "nosign", c.legs.map(l => l.road + " " + l.mi).join(" > ")])});
function selftest() {
  const dir = path.join(__dirname, "fixtures", "network_2026-11-18"); let bad = 0;
  const want = readJSON(path.join(dir, "expected.json"));
  for (const name of Object.keys(want)) { const w = want[name], raw = readJSON(path.join(dir, name)); LOG.length = 0;
    const got = digest(run(raw, {cap: w.cap || undefined})), ok = JSON.stringify(got) === JSON.stringify(w.result);
    console.log((ok ? "ok   " : "FAIL ") + name + ": " + got.courses.length + " courses, leading +" + (got.courses[0] ? got.courses[0][0] : "-") + " mi, quick " + JSON.stringify(got.quick)); if (!ok) { bad++; console.log("  want " + JSON.stringify(w.result).slice(0, 600) + "\n  got  " + JSON.stringify(got).slice(0, 600)); } }
  // Answers from NCDOT data, on scenario 1 with made-up rows in the shapes fetch.py questions saves (the real rows come from
  // NCDOT; these only test the reading): 1. no record at all: every open turn is YES and the truck question YES ("no record
  // forbids it"); 2. a light-traffic road (RoadData 9) on N Harrison Ave: trucks NO on both courses; 3. a positive barrier
  // median on Chapel Hill Rd (SR 3081) through the junction: course 2's left turn there is NO and that course is gone;
  // 4. ArcGIS Online not answering: truck answers stay open; 5. a structure with 12 ft 3 in under it over a course piece
  // (NCDOT's 2021 routing source): trucks NO on that course, naming it; 6. the clearance source not answering: truck answers
  // stay open; 7. every truck YES gives the 2021 clearance check and says temporary work zone limits are not read (20 Dec 2026).
  const raw = () => readJSON(path.join(dir, "s01.json.gz"));
  const r0 = run(raw()), rids = r0.route_ids_of_courses, Q = extra => Object.assign({rids, taken: "2026-12-18T00:00:00Z", roaddata: {}, structures: {}, nctn: [], low: []}, extra);
  const ans = r => r.courses.map(c => c.questions.map(q => q.answer));
  const t = [];
  const r1 = run(raw(), {questions: Q({})}); t.push(["no NCDOT record: open turns and trucks are YES", ans(r1).every(a => a.every(x => x === "yes")) && r1.courses.length === 2, JSON.stringify(ans(r1))]);
  const r2 = run(raw(), {questions: Q({roaddata: {9: [{attributes: {RouteID: "40001652092", FromMeasure: 0, ToMeasure: 4, PostedRoute: "99-001"}}]}})});
  t.push(["a light-traffic road on the course: trucks NO", r2.courses.every(c => c.questions.find(q => q.id.startsWith("c:truck")).answer === "no"), JSON.stringify(ans(r2))]);
  const r3 = run(raw(), {questions: Q({roaddata: {23: [{attributes: {RouteID: "40003081092", FromMeasure: 0, ToMeasure: 3, MedianType: "RPB"}}]}})});
  t.push(["a barrier median through a left turn: NO, and the course using it is gone", r3.search.movements_ruled_out_by_answers.includes("m:n853|1013|1260") && !r3.courses.some(c => c.questions.some(q => q.id === "m:n853|1013|1260")), JSON.stringify({bans: r3.search.movements_ruled_out_by_answers, n: r3.courses.length})]);
  const r4 = run(raw(), {questions: Q({nctn: null, nctn_error: "test"})});
  t.push(["truck ordinances not read: truck answers stay open", r4.courses.every(c => c.questions.find(q => q.id.startsWith("c:truck")).answer === "open"), JSON.stringify(ans(r4))]);
  const pc = r1.courses[0].pieces.find(x => x[0] === "40001652092" && Math.abs(x[2] - x[1]) > 0.01), mid = pc && (pc[1] + pc[2]) / 2;
  const r5 = run(raw(), {questions: Q({low: [{attributes: {BRDG_NBR: "TEST99", F_CARRIED: "TEST RR", FTR_INTRSC: "TEST", UNDERRTE_I: pc[0], UNDER_MP: mid, MIN_VERT_UND_CLR: 12.25}}]})});
  const tr5 = r5.courses.map(c => c.questions.find(q => q.id.startsWith("c:truck")));
  t.push(["a 12 ft 3 in structure over a course piece: trucks NO on that course, naming it", tr5[0].answer === "no" && /TEST RR \(structure TEST99\)/.test(tr5[0].how) && /12 ft 3 in under it/.test(tr5[0].how) && /2 Mar 2021/.test(tr5[0].how), JSON.stringify(tr5)]);
  const r6 = run(raw(), {questions: Q({low: null, low_error: "test"})});
  t.push(["bridge clearances not read: truck answers stay open", r6.courses.every(c => c.questions.find(q => q.id.startsWith("c:truck")).answer === "open"), JSON.stringify(ans(r6))]);
  const yes1 = r1.courses.map(c => c.questions.find(q => q.id.startsWith("c:truck")));
  t.push(["every truck YES gives the 2021 clearance check and says temporary work zone limits are not read", yes1.every(q => q.answer === "yes" && /no structure over them lower than 13 ft 6 in \(NCDOT routing source of 2 Mar 2021\)/.test(q.how) && /Temporary work zone limits are not read: they are in DriveNC's WZDx feed, which needs a developer key\.$/.test(q.how)), JSON.stringify(yes1)]);
  t.forEach(([n, ok, why]) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + why)); if (!ok) bad++; });
  console.log(bad ? bad + " FAILED" : "ALL PASS"); process.exit(bad ? 1 : 0);
}
function main() {
  const a = process.argv.slice(2); if (!a.length || a[0] === "-h" || a[0] === "--help") { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 15).map(l => l.replace(/^\/\/ ?/, "")).join("\n")); return; }
  loadReviewed();
  if (a[0] === "selftest") return selftest();
  const opt = {no: []}; let file = null;
  for (let i = 0; i < a.length; i++) { const k = a[i];
    if (k === "--cap") opt.cap = +a[++i]; else if (k === "--questions") opt.questions = readJSON(a[++i]); else if (k === "--no") opt.no.push(a[++i]);
    else if (k === "--json") opt.json = true; else if (k === "--rids") opt.rids = true; else if (k === "--digest") opt.digest = true; else if (k[0] === "-") { console.error("unknown option " + k); process.exit(2); } else file = k; }
  if (!file) { console.error("give a network file (python3 scripts/fetch.py network ... --out network.json)"); process.exit(2); }
  const r = run(readJSON(file), opt);
  if (opt.rids) console.log(r.route_ids_of_courses.join("\n")); else if (opt.digest) console.log(JSON.stringify(digest(r))); else if (opt.json) console.log(JSON.stringify(r, null, 1)); else console.log(text(r));
}
main();
