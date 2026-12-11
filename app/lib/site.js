// Site lookup: what is at a point on NCDOT's road network. The stages of window.siteWorkflow (28 Nov 2026), without the DOM,
// so it runs in a browser or in Node. The app draws the result on its own map (app/map.js); the earlier image drawing (stages 8 and 9b, site_draw.js) was removed in D38.
//
//   const client = createClient();
//   const lookup = await siteLookup({x: 2075040, y: 743607}, client);     // or {lat, lon}; halfWidthFt (300), structureRadiusFt (1500)
//   lookup.result   -> point, primary road and milepost, nearby roads, structures, runs, junctions with answered movements
//
// Stages: 1 locate, 2 candidate road pieces (12 tries, since this layer's spatial replies can be partial), 3 distance to each,
// 4 the primary carriageway and its milepost (two methods), 5 structures in a buffer, 6 their positions confirmed with the
// locator, 7 which are on this road and on which side, 9 roadway runs, junctions and each movement answered from road data.
const M = "NCDOT_StateMaintainedRoadsQtr/MapServer/", G = "Utilities/Geometry/GeometryServer/";
export const pts = a => ({geometryType: "esriGeometryPoint", geometries: a});
export const line = paths => ({paths: paths.map(p => p.map(v => [v[0], v[1]]))});
export const near = (P, paths) => {let b = {d: 1e18}, run = 0; for (const p of paths) for (let i = 1; i < p.length; i++) {const a = p[i - 1], c = p[i], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (!L) continue;
  const t = Math.max(0, Math.min(1, ((P.x - a[0]) * dx + (P.y - a[1]) * dy) / (L * L))), x = a[0] + t * dx, y = a[1] + t * dy, d = Math.hypot(P.x - x, P.y - y);
  if (d < b.d) b = {d, x, y, ux: dx / L, uy: dy / L, along: run + t * L, m: a[2] + t * (c[2] - a[2])}; run += L;} return b;};

export async function siteLookup(input, client) {
const call = client.call, H = input.halfWidthFt || 300, R = input.structureRadiusFt || 1500;
// 1 input point in State Plane
let P = {x: input.x, y: input.y};
if (input.lat !== undefined) P = (await call("1 locate", G + "project", {inSR: "4326", outSR: "2264", geometries: pts([{x: input.lon, y: input.lat}])})).geometries[0];
const ll = (await call("1 locate", G + "project", {inSR: "2264", outSR: "4326", geometries: pts([P])})).geometries[0];
const mgrs = (await call("1 locate", G + "toGeoCoordinateString", {sr: "4326", coordinates: [[ll.x, ll.y]], conversionType: "MGRS", numOfDigits: "5"})).strings[0];
// 2 candidates: one pixel = one foot, so tolerance is in feet
// this layer's spatial replies can be silently partial or empty, so combine 12 of each and report how often the full set came back
const got = new Map(), replies = [], TRIES = 12;
for (let t = 0; t < TRIES; t++) {
  const sq = await call("2 candidates check", M + "0/query", {geometry: [P.x - H, P.y - H, P.x + H, P.y + H].join(","), geometryType: "esriGeometryEnvelope", inSR: "2264", spatialRel: "esriSpatialRelIntersects", returnIdsOnly: "true"});
  const one = await call("2 candidates", M + "identify", {geometry: P.x + "," + P.y, geometryType: "esriGeometryPoint", sr: "2264", layers: "all:0", tolerance: String(H), mapExtent: [P.x - 500, P.y - 500, P.x + 500, P.y + 500].join(","), imageDisplay: "1000,1000,96", returnGeometry: "true", returnM: "true"});
  for (const r of one.results) got.set(+r.attributes.OBJECTID, r);
  replies.push((sq.objectIds || []).map(Number), one.results.map(r => +r.attributes.OBJECTID));
  await client.pause(400);
}
const all = new Set(replies.flat()), fullReplies = replies.filter(r => r.length === all.size).length;
if (!got.size) throw new Error("identify returned no road in " + TRIES + " tries");
if ([...all].some(o => !got.has(o))) throw new Error("the query lists road pieces that identify never returned");
const check = {pieces: got.size, fullReplies, replies: replies.length, warning: fullReplies < 3 ? "full set seen fewer than 3 times; road list may be incomplete" : null};
const id = {results: [...got.values()]};
// 3 true distance to each candidate
const cand = []; for (const r of id.results) {const d = await call("3 distance", G + "distance", {sr: "2264", geometry1: {geometryType: "esriGeometryPoint", geometry: P}, geometry2: {geometryType: "esriGeometryPolyline", geometry: line(r.geometry.paths)}, distanceUnit: "9003", geodesic: "false"});
  const a = r.attributes; cand.push({id: a.RouteID, name: a.RouteName, dir: a.Direction, county: a.LocCntyCode, ft: d.distance, a, paths: r.geometry.paths});}
cand.sort((u, v) => u.ft - v.ft);
const main = cand[0];
// 4 whole primary carriageway, with measures
const fd = await call("4 route", M + "find", {searchText: main.id, contains: "false", searchFields: "RouteID", sr: "2264", layers: "0", returnGeometry: "true", returnM: "true"});
const pieces = fd.results.map(r => ({paths: r.geometry.paths, b: +r.attributes.BeginMp1, e: +r.attributes.EndMp1}));
const onRoute = Q => pieces.map(s => near(Q, s.paths)).reduce((a, c) => c.d < a.d ? c : a);
const here = onRoute(P);
// 4b second method: cut the segment at the point and compare lengths
const n = near(P, main.paths), w = 200;
const cut = await call("4 route check", G + "cut", {sr: "2264", cutter: {paths: [[[n.x - w * -n.uy, n.y - w * n.ux], [n.x + w * -n.uy, n.y + w * n.ux]]]}, target: {geometryType: "esriGeometryPolyline", geometries: [line(main.paths)]}});
const len = (await call("4 route check", G + "lengths", {sr: "2264", polylines: cut.geometries, lengthUnit: "9003", calculationType: "planar"})).lengths;
const start = main.paths[0][0];
const first = cut.geometries.findIndex(g => g.paths.some(p => p.some(v => Math.hypot(v[0] - start[0], v[1] - start[1]) < 0.1)));
const frac = len.length > 1 && first >= 0 ? len[first] / len.reduce((a, b) => a + b, 0) : null;
const mpCut = frac === null ? null : +main.a.BeginMp1 + frac * (+main.a.EndMp1 - +main.a.BeginMp1);
const sib = cand.find(k => k.name === main.name && k.id !== main.id && k.id[0] === main.id[0] && k.id.slice(3) === main.id.slice(3));
let opp = []; if (sib) {const f2 = await call("4 route", M + "find", {searchText: sib.id, contains: "false", searchFields: "RouteID", sr: "2264", layers: "0", returnGeometry: "true", returnM: "true"}); opp = f2.results.map(r => r.geometry.paths);}
const oneWay = main.a.TravelDirection === "One Direction";
// 5 structures inside a buffer; bridges (layer 0) also give what they carry and what they cross, for the junction checks in step 9
const buf = (await call("5 structures", G + "buffer", {geometries: pts([P]), inSR: "2264", outSR: "2264", bufferSR: "2264", distances: String(R), unit: "9003"})).geometries[0];
const found = [], seen = new Set(); for (const l of [0, 2, 3, 6]) for (let t = 0; t < 3; t++) {const q = await call("5 structures", "NCDOT_Structures/MapServer/" + l + "/query", {geometry: buf, geometryType: "esriGeometryPolygon", inSR: "2264", outSR: "2264", spatialRel: "esriSpatialRelIntersects", outFields: "BSIP_BRDG_NBR,BRDG_TYP_NM,ROUTE,SUBSTRUCTU" + (l === 0 ? ",F_CARRIED,FTR_INTRSC,RTE_ID" : "")});
  for (const f of q.features) if (!seen.has(l + ":" + f.attributes.BSIP_BRDG_NBR) && seen.add(l + ":" + f.attributes.BSIP_BRDG_NBR)) found.push(Object.assign({no: f.attributes.BSIP_BRDG_NBR, kind: ["bridge", "pipe", "culvert", "rail bridge", "tunnel", "pedestrian", "sign", "other"][l], route: f.attributes.ROUTE, desc: f.attributes.SUBSTRUCTU, x: f.geometry.x, y: f.geometry.y}, l === 0 ? {carried: f.attributes.F_CARRIED, crosses: f.attributes.FTR_INTRSC, rteId: f.attributes.RTE_ID} : {}));}
// 6 confirm structure positions with the locator
if (found.length) {const g = await call("6 confirm", "NCDOT_Locators/NCDOT_StructuresLocator/GeocodeServer/geocodeAddresses", {addresses: {records: found.map((s, i) => ({attributes: {OBJECTID: i + 1, SingleKey: s.no}}))}, outSR: "2264"});
  for (const l of g.locations) {const s = found[l.attributes.ResultID - 1]; s.locatorGapFt = l.score ? Math.hypot(l.location.x - s.x, l.location.y - s.y) : null;}}
// 7 which are on this road, and on which side of the point
const same = r => !!r && r[0] === main.id[0] && r.slice(3, 8) === main.id.slice(3, 8);
for (const s of found) {const k = onRoute(s); s.offFt = k.d; s.oppFt = opp.length ? Math.min(...opp.map(p => near(s, p).d)) : null;
  const mine = same(s.route) && Math.min(k.d, s.oppFt ?? 1e9) <= 150;
  s.relation = mine ? "on this route" : k.d <= 10 ? "crosses this line" : "off this road";
  if (mine) s.plottedOn = s.oppFt !== null && s.oppFt < k.d ? "other carriageway line" : "this carriageway line";
  if (s.relation !== "off this road") {s.mp = k.m; s.alongFt = (k.m - here.m) * 5280; s.side = oneWay ? (s.alongFt < 0 ? "upstream" : "downstream") : (s.alongFt < 0 ? "lower milepost" : "higher milepost");}}
// 9 roadway runs at the site, the junctions where two runs meet, and each movement between two roads answered from road data
// One answer per movement between two roads at a junction: of all the pairs of pieces that make it, the best one counts.
// A run is a connected stretch of road pieces with one route name and one street name (as in the workbench's roadway runs),
// here made from the pieces within H of the point. A movement is answered:
//   no:   a one-way piece is drawn against the movement;
//   open: a bridge within 300 ft carries one of the two roads over the other, a ramp named "A To B" doesn't name the other road,
//         the movement enters a ramp where the ramp passes through rather than starts, or it is a U-turn;
//   yes:  every check passes.
const nul = v => v == null || v === "Null" ? "" : String(v);
// identify gives coded fields as their descriptions ('One Direction', 'Ramp'); a query gives the codes ('One-way', '80'). Both are accepted.
const ONE = ["One Direction", "One-way"];
const plen = k => k.paths.reduce((t, p) => t + p.reduce((u, v, i) => i ? u + Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0, 0), 0);
const pcs = cand.map((k, i) => {const p = k.paths, f = p[0][0], z = p[p.length - 1][p[p.length - 1].length - 1];
  return {i, oid: +k.a.OBJECTID, rn: nul(k.a.RouteName), sn: nul(k.a.StreetName), rid: nul(k.a.RouteID), cls: nul(k.a.RouteClass), one: ONE.includes(nul(k.a.TravelDirection)), paths: p, ft: k.ft, len: plen(k), ends: [{x: f[0], y: f[1], at: "start"}, {x: z[0], y: z[1], at: "end"}]};});
const J = []; for (const p of pcs) for (const e of p.ends) {let j = J.find(q => Math.hypot(q.x - e.x, q.y - e.y) <= 1); if (!j) J.push(j = {x: e.x, y: e.y, at: []}); j.at.push({p, end: e.at});}
const par = pcs.map((_, i) => i), root = i => par[i] === i ? i : (par[i] = root(par[i]));
for (const j of J) for (const a of j.at) for (const b of j.at) if (a.p !== b.p && a.p.rn === b.p.rn && a.p.sn === b.p.sn) par[root(a.p.i)] = root(b.p.i);
const runs = []; for (const p of pcs) {const r = root(p.i); let u = runs.find(x => x.root === r); if (!u) runs.push(u = {root: r, pieces: []}); u.pieces.push(p); p.run = u;}
runs.sort((a, b) => Math.min(...a.pieces.map(p => p.ft)) - Math.min(...b.pieces.map(p => p.ft))).forEach((u, k) => {u.id = "run_" + (k + 1); u.rn = u.pieces[0].rn; u.sn = u.pieces[0].sn;});
const isRamp = p => /ramp/i.test(p.cls) || ["80", "81", "82"].includes(p.cls) || /^RMP-/.test(p.rn);
const nm = p => isRamp(p) ? "ramp " + p.rn + (p.sn ? " (" + p.sn + ")" : "") : (p.sn && p.rn && p.sn !== p.rn ? p.sn + " [" + p.rn + "]" : p.sn || p.rn || "(unnamed road)");
const norm = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").replace(/\b(RD|ROAD|AVE|AVENUE|ST|STREET|BLVD|DR|DRIVE|HWY|PKWY|EXPY|FWY|N|S|E|W|NE|NW|SE|SW|EB|WB|NB|SB|RAMP)\b/g, " ").replace(/\s+/g, " ").trim();
const rkeys = s => new Set([...String(s || "").toUpperCase().matchAll(/\b(I|US|NC|SR)\s*-?\s*0*(\d+)/g)].map(m => m[1] + m[2]));
const sameRoute = (r, rid) => !!r && !!rid && r[0] === rid[0] && r.slice(3, 8) === rid.slice(3, 8);
const named = (text, p) => {const k = rkeys(p.rn); if ([...rkeys(text)].some(x => k.has(x))) return true; const s = norm(p.sn); return !!s && String(text || "").split(/[,;/]/).some(t => norm(t) === s);};
const carries = (s, p) => sameRoute(nul(s.rteId), p.rid) || named(s.carried, p);
const rampEnds = sn => {const m = /^(.+?) To (.+?)(?: Ramp\b.*)?$/i.exec(sn || ""); return m ? {from: m[1], to: m[2]} : null;};
const sameRoad = (name, p) => {const x = norm(name); return !!x && [p.sn, p.rn].some(v => {const y = norm(v); return !!y && (y === x || y.includes(x) || x.includes(y));});};
// direction from the junction along a piece, to a point about 100 ft away: full-detail lines can bend sharply in the last few feet
const away = (p, end) => {const v = p.paths.flat(), q = end === "start" ? v : v.slice().reverse(), a = q[0]; let b = q[q.length - 1], d = 0; for (let i = 1; i < q.length; i++) {d += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (d >= 100) {b = q[i]; break;}}
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L];};
const turn = (a, ea, b, eb) => {const u = away(a.p, ea).map(v => -v), v = away(b.p, eb), deg = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI;
  return Math.abs(deg) < 30 ? "continue straight" : Math.abs(deg) > 150 ? "make a U-turn" : deg > 0 ? "turn left" : "turn right";};
const junctions = J.filter(j => new Set(j.at.map(e => e.p.run)).size > 1 && Math.hypot(j.x - P.x, j.y - P.y) <= H).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).map((j, k) => {
  const bridges = found.filter(s => s.kind === "bridge").map(s => Object.assign({jft: Math.hypot(s.x - j.x, s.y - j.y)}, s)).filter(s => s.jft < 300).sort((a, b) => a.jft - b.jft);
  const say = s => "bridge " + s.no + ", " + Math.round(s.jft) + " ft away, carries " + (s.carried || "?") + " over " + (s.crosses || "?");
  // each pair of pieces at the junction is judged; a movement between two roads takes the best pair (yes over open over no)
  const passes = u => j.at.filter(e => e.p.run === u).length > 1;
  const judge = (A, B) => {const a = A.p, b = B.p, checks = [], notes = []; let against = false;
    checks.push({ok: true, text: nm(a) + " and " + nm(b) + " meet here (" + a.run.id + ", " + b.run.id + ")"});
    const sep = bridges.find(s => (carries(s, a) && named(s.crosses, b)) || (carries(s, b) && named(s.crosses, a)));
    checks.push({ok: !sep, text: sep ? say(sep) + ", one of these roads over the other" : bridges.length ? "no bridge within 300 ft carries one of these roads over the other (nearest: " + say(bridges[0]) + ")" : "no bridge within 300 ft"});
    if (a.one) {const ok = A.end === "end"; checks.push({ok, text: nm(a) + " is one-way, drawn " + (ok ? "toward" : "away from") + " the junction"}); if (!ok) against = true;} else notes.push(nm(a) + " is two-way");
    if (b.one) {const ok = B.end === "start"; checks.push({ok, text: nm(b) + " is one-way, drawn " + (ok ? "away from" : "toward") + " the junction"}); if (!ok) against = true;} else notes.push(nm(b) + " is two-way");
    // a ramp is entered where it starts: entering one that passes through this junction is not settled by the data
    if (isRamp(b) && passes(b.run)) checks.push({ok: false, text: nm(b) + " passes through this junction rather than starting here"});
    for (const [r, side, o] of [[a, "to", b], [b, "from", a]]) {if (!isRamp(r)) continue; const e = rampEnds(r.sn); if (!e) {notes.push(nm(r) + ' has no "A To B" name'); continue;}
      const ok = sameRoad(e[side], o); checks.push({ok, text: "the ramp's name \"" + r.sn + '" ' + (ok ? "names" : "does not name") + " " + (o.sn || o.rn)});}
    return {A, B, answer: against ? "no" : checks.every(c => c.ok) ? "yes" : "open", checks, notes};};
  const rank = {yes: 0, open: 1, no: 2}, roadsHere = [...new Set(j.at.map(e => e.p.run))], moves = [];
  for (const X of roadsHere) for (const Y of roadsHere) {if (X === Y) continue;
    // one answer per movement: from one road onto another, in one turn direction (a two-way road can be joined turning left or right)
    const byTurn = new Map(); for (const A of j.at.filter(e => e.p.run === X)) for (const B of j.at.filter(e => e.p.run === Y)) {const r = judge(A, B), k = turn(A, A.end, B, B.end); (byTurn.get(k) || byTurn.set(k, []).get(k)).push(r);}
    for (const [k, list] of byTurn) {const best = list.sort((u, v) => rank[u.answer] - rank[v.answer])[0];
      // whether a U-turn is allowed is not in the road data, so one the drawing allows stays open
      if (k === "make a U-turn" && best.answer === "yes") {best.answer = "open"; best.checks.push({ok: false, text: "a U-turn: whether it is allowed is not in the road data"});}
      moves.push({from: X.id, onto: Y.id, question: "Can traffic on " + nm(best.A.p) + " " + turn(best.A, best.A.end, best.B, best.B.end) + " onto " + nm(best.B.p) + " here?", answer: best.answer, answeredFrom: "road data",
        failed: best.checks.filter(c => !c.ok).map(c => c.text), checks: best.checks.map(c => (c.ok ? "pass: " : "fail: ") + c.text).concat(best.notes)});}}
  const roads = [...new Set(j.at.map(e => e.p.run))].map(u => ({run: u.id, road: nm(u.pieces[0]), here: j.at.filter(e => e.p.run === u).length > 1 ? "passes through" : "ends here"}));
  return {n: k + 1, x: j.x, y: j.y, ftFromPoint: Math.hypot(j.x - P.x, j.y - P.y), roads, bridgesWithin300ft: bridges.map(say), movements: moves};});
const result = {input, identifyCheck: check, point: {x: P.x, y: P.y, lat: ll.y, lon: ll.x, mgrs},
  primary: {name: main.name, dir: main.dir, county: main.county, routeId: main.id, offsetFt: main.ft, mpFromMeasures: here.m, mpFromCut: mpCut, pieces: pieces.length, oneWay},
  nearby: cand.filter((k, i) => cand.findIndex(j => j.id === k.id) === i).map(k => ({name: k.name, dir: k.dir, routeId: k.id, ft: k.ft})),
  structures: [...found].sort((a, b) => (a.alongFt ?? 1e12) - (b.alongFt ?? 1e12)),
  runs: runs.map(u => ({run: u.id, road: nm(u.pieces[0]), routeName: u.rn, streetName: u.sn, pieces: u.pieces.length, lengthFt: Math.round(u.pieces.reduce((s, p) => s + p.len, 0)), nearestFt: Math.min(...u.pieces.map(p => p.ft)), objectIds: u.pieces.map(p => p.oid)})),
  junctions, map: null, calls: client.trace.length, trace: client.trace};
// what drawing needs, kept out of the result (found keeps the order the structures were found in, as the labels are placed in it)
const draw = {P, H, main, here, cand, found, pcs, J, junctions, nm};
Object.defineProperty(result, "_draw", {value: draw, enumerable: false});
return {result, draw};
}
