// ---------- graph source 3: NCDOT's network stored in this page (1.9.5, 15 Dec 2026) ----------
// The page carries NCDOT's road network as pulled on 15 Dec 2026 (NET_STORE_B64: gzip, then base64; made by
// scripts/make_network_embed.py from proposed/embedded_routing_network_2026-12-15/full_pull/). Its extent: every road piece
// within 8.5 mi of an interstate (a 6-mile search box reaches 6 x 1.414 = 8.49 mi at its corners), within 8.5 mi of the ICM
// freeways US-52 and US-421, the 42 US and NC routes named in ICM detours whole, and every primary-class piece in the
// state; the cameras and message signs; every structure. It answers the questions a live load asks NCDOT, the same way
// NCDOT answers them: a road piece is in a box when any of its segments touches the box; a structure when its point is in
// the box; a device when its latitude and longitude are within the box's geographic bounds (NCDOT keeps devices in 4326
// and tests the box after projecting it, so its answer reaches a little past the square). Checked against live NCDOT for
// all ten scenarios and both search areas on 15 Dec 2026: the same input and the same courses and routes in all 20 runs.
// Live NCDOT stays the check: a live load is compared with the stored answer for the same box (checkAgainstStore).
let STORE = null;
async function openStore() {
  if (STORE) return STORE;
  if (typeof DecompressionStream === "undefined") throw new Error("this browser cannot unpack the stored network (it has no DecompressionStream)");
  const bin = Uint8Array.from(atob(NET_STORE_B64), ch => ch.charCodeAt(0));
  const E = JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).text()), D = E.dict;
  E.val = (t, k, i) => { const v = t.cols[k][i]; return t.kinds[k] === "s" ? (v === -1 ? null : D[v]) : v; };
  E.pts = (t, i) => { const fl = t.geom[i]; let x = fl[0], y = fl[1]; const p = [[x, y]]; for (let j = 2; j < fl.length; j += 2) { x += fl[j]; y += fl[j + 1]; p.push([x, y]); } return p; };
  E.feat = (t, i, keys) => { const a = {}; (keys || t.keys).forEach(k => { a[k] = E.val(t, k, i); });
    return {attributes: a, geometry: t.geom ? {paths: [E.pts(t, i)]} : {x: t.xy[i][0], y: t.xy[i][1]}}; };
  ["segs", "devs", "bridges", "main5", "ist60"].forEach(k => { const t = E[k]; t.n = t.cols[t.keys[0]].length; if (!t.geom) return;
    t.bb = new Float64Array(4 * t.n);
    for (let i = 0; i < t.n; i++) { const fl = t.geom[i]; let x = fl[0], y = fl[1], a = x, b = y, c = x, d = y;
      for (let j = 2; j < fl.length; j += 2) { x += fl[j]; y += fl[j + 1]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
      t.bb[4 * i] = a; t.bb[4 * i + 1] = b; t.bb[4 * i + 2] = c; t.bb[4 * i + 3] = d; } });
  E.devs.ll = E.devs.xy.map(p => LCC.toLL(p[0], p[1]));
  STORE = E; return E;
}
// does the segment p-q touch the box (clipping test, edges included)
function segHits(p, q, x0, y0, x1, y1) { const dx = q[0] - p[0], dy = q[1] - p[1]; let t0 = 0, t1 = 1;
  for (const [pp, qq] of [[-dx, p[0] - x0], [dx, x1 - p[0]], [-dy, p[1] - y0], [dy, y1 - p[1]]]) {
    if (pp === 0) { if (qq < 0) return false; } else { const r = qq / pp; if (pp < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); if (t0 > t1) return false; } }
  return true; }
// ROWOF: the stored row of each road piece a stored box gives (1.9.14), so the prebuilt graph can find its junctions;
// kept beside the feature, not in it, so the pieces and a saved network file are as before
const ROWOF = new WeakMap();
function cutLines(E, t, b, keep, keys) { const [x0, y0, x1, y1] = b, out = [];
  for (let i = 0; i < t.n; i++) { if (t.bb[4 * i] > x1 || t.bb[4 * i + 2] < x0 || t.bb[4 * i + 1] > y1 || t.bb[4 * i + 3] < y0 || (keep && !keep(i))) continue;
    const p = E.pts(t, i); let hit = false; for (let j = 1; j < p.length && !hit; j++) hit = segHits(p[j - 1], p[j], x0, y0, x1, y1);
    if (hit) { const f = E.feat(t, i, keys); if (t === E.segs) ROWOF.set(f, i); out.push(f); } }
  return out; }
// The two ways the workbench reads NCDOT's network: LIVE (gis11, as before 1.9.5) and STORED (this page's copy). Each
// answers the same four questions; fetchNetwork and fetchWide take either.
const LIVE = {
  name: "live", taken: () => new Date().toISOString(),
  main: (rid, lo, hi) => qAll(ROADS, {where: `RouteID='${rid}' AND EndMp1>=${lo} AND BeginMp1<=${hi}`, outFields: "RouteID,BeginMp1,EndMp1,StreetName,RouteName", returnGeometry: true, outSR: 2264, maxAllowableOffset: 5}),
  roads: (b, classes, off, fields) => qAll(ROADS, {where: classes.length > 1 ? "RouteClass IN (" + classes.map(c => "'" + c + "'").join(",") + ")" : "RouteClass='" + classes[0] + "'",
    geometry: b.join(","), geometryType: "esriGeometryEnvelope", inSR: 2264, outSR: 2264, returnGeometry: true, maxAllowableOffset: off, outFields: fields}),
  devs: (b, dmsOnly) => qAll(ITS, Object.assign(dmsOnly ? {where: "DeviceType='DMS'"} : {}, {geometry: b.join(","), geometryType: "esriGeometryEnvelope", inSR: 2264, outSR: 2264, outFields: "Name,LocationDescr,DeviceType", returnGeometry: true})),
  bridges: b => qAll(BRIDGES, {where: "1=1", geometry: b.join(","), geometryType: "esriGeometryEnvelope", inSR: 2264, outSR: 2264, outFields: "BRDG_NBR,F_CARRIED,FTR_INTRSC,RTE_ID,SERVICEUNDER", returnGeometry: true})};
const STORED = {
  name: "store", taken: () => STORE.taken,
  async main(rid, lo, hi) { const E = await openStore(), out = []; lo = +lo; hi = +hi;
    // main5 holds the interstates' carriageways; any other route's (1.9.17) are read from the road pieces, by RouteID, as
    // Load live asks NCDOT's roads layer
    for (const t of rid[0] === "1" ? [E.main5, E.segs] : [E.segs]) { for (let i = 0; i < t.n; i++) if (E.val(t, "RouteID", i) === rid && E.val(t, "EndMp1", i) >= lo && E.val(t, "BeginMp1", i) <= hi) out.push(E.feat(t, i, t === E.segs ? ["RouteID", "BeginMp1", "EndMp1", "StreetName", "RouteName"] : undefined)); if (out.length) break; }
    return out; },
  async roads(b, classes, off, fields) { const E = await openStore(), set = new Set(classes), t = off === 60 ? E.ist60 : E.segs;
    if (off !== 60 && off !== 15) throw new Error("the stored network holds roads at 15 ft and interstates at 60 ft, not " + off);
    return cutLines(E, t, b, i => set.has(E.val(t, "RouteClass", i)), fields.split(",")); },
  async devs(b, dmsOnly) { const E = await openStore(), t = E.devs, c = [[b[0], b[1]], [b[0], b[3]], [b[2], b[1]], [b[2], b[3]]].map(p => LCC.toLL(p[0], p[1]));
    const la0 = Math.min(...c.map(p => p[0])), la1 = Math.max(...c.map(p => p[0])), lo0 = Math.min(...c.map(p => p[1])), lo1 = Math.max(...c.map(p => p[1])), out = [];
    for (let i = 0; i < t.n; i++) { const [la, lo] = t.ll[i]; if (la < la0 || la > la1 || lo < lo0 || lo > lo1) continue;
      if (dmsOnly && E.val(t, "DeviceType", i) !== "DMS") continue; out.push(E.feat(t, i)); }
    return out; },
  async bridges(b) { const E = await openStore(), t = E.bridges, out = [];
    for (let i = 0; i < t.n; i++) { const [x, y] = t.xy[i]; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) out.push(E.feat(t, i)); } return out; }};
// Live as the check: the stored answer for the same scenario, position and box as a live load, compared feature by
// feature (attributes and geometry; order aside). Returns the differences by kind.
async function checkAgainstStore(raw) {
  const st = await fetchNetwork(Object.assign({}, SCEN[raw.scenId - 1], {lrs: raw.lrs, lrsSource: raw.lrsSource}), {box: raw.box, up: raw.up, down: raw.down}, {secondary: raw.secondary}, STORED);
  const key = f => JSON.stringify(Object.keys(f.attributes).sort().map(k => [k, f.attributes[k]])) + JSON.stringify(f.geometry), out = {};
  ["main", "segs", "devs", "bridges"].forEach(k => { const a = new Map(); (raw[k] || []).forEach(f => { const x = key(f); a.set(x, (a.get(x) || 0) + 1); });
    let onlyStore = 0; (st[k] || []).forEach(f => { const x = key(f), n = a.get(x) || 0; if (n) a.set(x, n - 1); else onlyStore++; });
    out[k] = {live: (raw[k] || []).length, store: (st[k] || []).length, onlyLive: [...a.values()].reduce((s, n) => s + n, 0), onlyStore}; });
  out.same = Object.values(out).every(d => !d.onlyLive && !d.onlyStore); out.taken = st.taken;
  return out; }
