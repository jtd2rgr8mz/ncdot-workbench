// ---------- map: Leaflet, with a background ----------
// Road data is in NC State Plane feet (EPSG 2264: NAD83, Lambert conformal conic, standard parallels 34°20' and 36°10',
// origin 33°45' N 79° W, false easting 2,000,000 US survey ft). The map is in latitude and longitude, so points are
// converted both ways here. NAD83 is used as WGS84 (about 3 ft apart, below what the map shows).
const LCC = (() => { const a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(2 * f - f * f), ft = 1200 / 3937, rad = Math.PI / 180;
  const p1 = (36 + 10 / 60) * rad, p2 = (34 + 20 / 60) * rad, p0 = 33.75 * rad, l0 = -79 * rad, x0 = 2000000 * ft;
  const m = p => Math.cos(p) / Math.sqrt(1 - e * e * Math.sin(p) ** 2), ts = p => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2);
  const n = Math.log(m(p1) / m(p2)) / Math.log(ts(p1) / ts(p2)), F = m(p1) / (n * Math.pow(ts(p1), n)), r0 = a * F * Math.pow(ts(p0), n);
  return {toLL(x, y) { const X = x * ft - x0, Y = y * ft, r = Math.hypot(X, r0 - Y), tt = Math.pow(r / (a * F), 1 / n), th = Math.atan2(X, r0 - Y); let p = Math.PI / 2 - 2 * Math.atan(tt);
      for (let i = 0; i < 6; i++) p = Math.PI / 2 - 2 * Math.atan(tt * Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2)); return [p / rad, (th / n + l0) / rad]; },
    fromLL(lat, lon) { const r = a * F * Math.pow(ts(lat * rad), n), th = n * (lon * rad - l0); return [(x0 + r * Math.sin(th)) / ft, (r0 - r * Math.cos(th)) / ft]; }}; })();
const ll = p => LCC.toLL(p[0], p[1]), lls = pts => pts.map(ll);
// Backgrounds: Esri's World Street Map and World Imagery, as map tiles;
// and NCDOT's own drawing of its roads, asked for tile by tile from the roads service's export operation.
const BASES = {street: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri"],
  imagery: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri, Maxar, Earthstar Geographics"]};
const STY = {"1": ["#56627a", 3], "2": ["#7b5ea7", 2.5], "3": ["#2f7d6b", 2.5], "4": ["#8a93a3", 1.3], "80": ["#6f7888", 1.3], "81": ["#6f7888", 1.3], "82": ["#6f7888", 1.3]};
let MAP = null, BASE = null, NCIMG = null, NETR = null, CAPTURE = null, MEASURE = null; const LAY = {}, TILES = {ok: 0, bad: 0, ncok: 0, ncbad: 0};
function tileNote() { const el = $("tilemsg"), msgs = [];
  if (BASE && TILES.bad && !TILES.ok) msgs.push("The background map is unavailable. Roads, courses and devices are still shown.");
  if (NCIMG && TILES.ncbad && !TILES.ncok) msgs.push("NCDOT's roads image is unavailable.");
  Object.keys(NC_ANN).forEach(k => { if (NCANN[k] && TILES[k + "bad"] && !TILES[k + "ok"]) msgs.push("NCDOT's " + NC_ANN[k][3] + " image is unavailable."); });
  el.style.display = msgs.length ? "block" : "none"; el.textContent = msgs.join(" "); }
function setBase() { if (BASE) { MAP.removeLayer(BASE); BASE = null; } TILES.ok = TILES.bad = 0; const b = BASES[$("base").value];
  if (b) { BASE = L.tileLayer(b[0], {maxZoom: 19, attribution: b[1], pane: "tilePane"}).on("tileload", () => { TILES.ok++; tileNote(); }).on("tileerror", () => { TILES.bad++; tileNote(); }).addTo(MAP); } tileNote(); draw(); }
function setNcImg() { if (NCIMG) { MAP.removeLayer(NCIMG); NCIMG = null; } TILES.ncok = TILES.ncbad = 0;
  if ($("ncimg").checked) { const Lyr = L.TileLayer.extend({getTileUrl(c) { const s = this.getTileSize().x, crs = L.CRS.EPSG3857, a = crs.project(MAP.unproject([c.x * s, (c.y + 1) * s], c.z)), b = crs.project(MAP.unproject([(c.x + 1) * s, c.y * s], c.z));
      return HOST + "NCDOT_StateMaintainedRoadsQtr/MapServer/export?bbox=" + [a.x, a.y, b.x, b.y].map(v => v.toFixed(2)).join(",") + "&bboxSR=3857&imageSR=3857&size=" + s + "," + s + "&format=png32&transparent=true&f=image"; }});
    NCIMG = new Lyr("", {pane: "ncimg", opacity: .85, attribution: "Roads image: NCDOT", minZoom: 11}).on("tileload", () => { TILES.ncok++; tileNote(); }).on("tileerror", () => { TILES.ncbad++; tileNote(); }).addTo(MAP); } tileNote(); }
// NCDOT's route shields and milepost marks, drawn by NCDOT's own map services for each tile's extent (the export operation),
// with the services, layers and image settings Route Tracer V8 used. Both are scale-dependent: NCDOT's services decide
// at which zooms they draw anything.
const NC_ANN = {shield: ["NCDOT_ShieldsQtr", "0", "Route shields: NCDOT", "route shields"], mp: ["NCDOT_MilePostHatching", "1,2,3,4", "Mileposts: NCDOT", "mileposts"]}, NCANN = {};
function setNcAnn(k) { if (NCANN[k]) { MAP.removeLayer(NCANN[k]); NCANN[k] = null; } TILES[k + "ok"] = TILES[k + "bad"] = 0;
  if ($("nc" + k).checked) { const [svc, show, attribution] = NC_ANN[k];
    const Lyr = L.TileLayer.extend({getTileUrl(c) { const s = this.getTileSize().x, crs = L.CRS.EPSG3857, a = crs.project(MAP.unproject([c.x * s, (c.y + 1) * s], c.z)), b = crs.project(MAP.unproject([(c.x + 1) * s, c.y * s], c.z));
      return HOST + svc + "/MapServer/export?" + new URLSearchParams({bbox: [a.x, a.y, b.x, b.y].map(v => v.toFixed(2)).join(","), bboxSR: 3857, imageSR: 3857, size: s + "," + s, dpi: 96, format: "png32", transparent: "true", layers: "show:" + show, f: "image"}); }});
    NCANN[k] = new Lyr("", {pane: "ncann", tileSize: 512, updateWhenIdle: true, keepBuffer: 1, bounds: L.latLngBounds([33.5, -85], [37, -74]), attribution})
      .on("tileload", () => { TILES[k + "ok"]++; tileNote(); }).on("tileerror", () => { TILES[k + "bad"]++; tileNote(); }).addTo(MAP); } tileNote(); }
// Distance measure: two markers, A and B. On the loaded roads it measures along them with the same junction rule as the course
// search and the router (interstate lanes meet only interstates and ramps; one-way roads only their way). Closures are not
// avoided: this measures along the roads, it is not a detour. Roads count at their stored lengths, as the search adds them,
// and a part of a road in proportion to its drawn line. "Fill from map data" takes the router's route on the Router tab,
// otherwise the selected course from its exit to its re-entry (a course's listed miles also include the interstate from the
// start of the searched window, so they are longer); that fill is measured along the drawn line (great-circle), which can
// differ from the stored lengths by a fraction of a percent (scenario 1, course 1: 5.145 against 5.151 mi).
function snapOn(p) { if (!G) return null; let best = null;
  for (const e of G.edges) { let acc = 0, near = null;   // an edge with no drawn length is a point (a loop at one node): roads meeting there are snapped to instead
    for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, sl = Math.hypot(dx, dy);
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), px = ax + t * dx, py = ay + t * dy, d = Math.hypot(px - p[0], py - p[1]);
      if (!near || d < near.d) near = {d, e, s: acc + t * sl, pt: [px, py]}; acc += sl; }
    if (near && acc > 0 && (!best || near.d < best.d)) { best = near; best.l = acc; } }
  if (best) best.g = G; return best; }
function sliceAlong(pts, t0, t1) {   // the points from distance t0 to t1 along pts (either order), as in Route Tracer V8
  if (t0 > t1) return sliceAlong(pts.slice().reverse(), plen(pts) - t0, plen(pts) - t1);
  const out = []; let acc = 0, started = false;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), a = acc, b = acc + d;
    const at = t => { const f = d ? (t - a) / d : 0; return [pts[i - 1][0] + f * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + f * (pts[i][1] - pts[i - 1][1])]; };
    if (!started && t0 <= b) { out.push(at(Math.max(t0, a))); started = true; }
    if (started) { if (t1 <= b) { out.push(at(t1)); return out; } out.push(pts[i]); }
    acc = b; }
  return out; }
function measureRoute(sa, sb) {   // sa, sb: snaps from snapOn; returns {pts, ft} or null
  const ea = sa.e, eb = sb.e, part = (x, s) => x.e.L * s / (x.l || 1);   // stored feet for the distance s along the drawn line
  if (ea === eb && (sb.s >= sa.s || !ea.one)) return {pts: sliceAlong(ea.pts, sa.s, sb.s), ft: Math.abs(part(sb, sb.s) - part(sa, sa.s))};
  const h = Heap(), dist = new Map(), prev = new Map(), K = (n, c) => n.k + "|" + c; let best = null;
  const start = (n, cost, pre) => { const k = K(n, ea.c); if (cost < (dist.get(k) ?? Infinity)) { dist.set(k, cost); prev.set(k, {pre}); h.push(cost, [n, ea.c]); } };
  start(ea.v, ea.L - part(sa, sa.s), sliceAlong(ea.pts, sa.s, sa.l)); if (!ea.one) start(ea.u, part(sa, sa.s), sliceAlong(ea.pts, sa.s, 0));
  while (h.size) { const [d, [n, c]] = h.pop(), k = K(n, c); if (d > (dist.get(k) ?? Infinity)) continue; if (best && d >= best.ft) break;
    const end = (cost, post) => { if (!best || d + cost < best.ft) best = {ft: d + cost, k, post}; };
    if (n === eb.u && allowed(c, eb.c)) end(part(sb, sb.s), sliceAlong(eb.pts, 0, sb.s));
    if (n === eb.v && !eb.one && allowed(c, eb.c)) end(eb.L - part(sb, sb.s), sliceAlong(eb.pts, sb.l, sb.s));
    for (const {e, to} of n.out) { if (!allowed(c, e.c)) continue; const nd = d + e.L, kk = K(to, e.c);
      if (nd < (dist.get(kk) ?? Infinity)) { dist.set(kk, nd); prev.set(kk, {k, e, from: n}); h.push(nd, [to, e.c]); } } }
  if (!best) return null;
  const mid = []; let k = best.k, pre; for (;;) { const p = prev.get(k); if (p.pre) { pre = p.pre; break; } mid.unshift(orient(p.e, p.from)); k = p.k; }
  const pts = pre.slice(); mid.concat([best.post]).forEach(seg => seg.forEach((q, i) => { if (i || !pts.length) pts.push(q); }));
  return {pts, ft: best.ft}; }
const MEASURE_NET = {
  snap(at, tolPx, map) { const b = snapOn(LCC.fromLL(at.lat, at.lng)); if (!b) return null;
    const ftPerPx = 40075016.686 * Math.cos(at.lat * Math.PI / 180) / (256 * Math.pow(2, map.getZoom())) * 3.28083333;
    return b.d <= tolPx * ftPerPx ? {ll: L.latLng(ll(b.pt)), ref: b} : null; },
  route(sa, sb) { if (!G) return null;   // a snap made on an earlier graph is made again on the one loaded now
    const fresh = s => s.ref && s.ref.g === G ? s.ref : snapOn(LCC.fromLL(s.ll.lat, s.ll.lng)), a = fresh(sa), b = fresh(sb); if (!a || !b) return null;
    const r = measureRoute(a, b); return r ? {latlngs: r.pts.map(p => L.latLng(ll(p))), miles: r.ft / 5280} : null; }};
function measureAuto() { if (!G) return null;
  const path = steps => { const out = []; steps.forEach(s => orient(s.e, s.from).forEach((p, i) => { if (i || !out.length) out.push(L.latLng(ll(p))); })); return out; };
  const fill = (steps, note) => { const g = path(steps); return g.length > 1 ? {a: g[0], b: g[g.length - 1], path: g, note} : null; };
  if (TAB === "router" && ROUTE.res && ROUTE.res.path && ROUTE.res.path.length) return fill(ROUTE.res.path, "the router's route");
  const c = RESULT && RESULT.courses[SEL]; return c ? fill(c.steps.filter(s => s.e.rf !== 1), "course " + (SEL + 1) + " (exit to re-entry)") : null; }
function initMap() {
  MAP = L.map("lmap", {preferCanvas: false, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 90}).setView(ll(SCEN_START), 12);
  L.control.scale({metric: false, maxWidth: 140}).addTo(MAP);
  LEGEND = L.control({position: "topright"}); LEGEND.onAdd = () => { const d = L.DomUtil.create("div", "maplegend"); d.hidden = true; L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); return d; }; LEGEND.addTo(MAP);
  CAPTURE = L.control.mapCapture({position: "bottomright", filePrefix: "ncdot_detour", label: capLabel}).addTo(MAP);
  [["ncimg", 250], ["net", 410], ["ncann", 415], ["cw", 420], ["over", 430], ["dev", 440], ["measure", 450]].forEach(([n, z]) => { MAP.createPane(n).style.zIndex = z; });
  MEASURE = L.control.measure({pane: "measure", network: MEASURE_NET, auto: measureAuto}).addTo(MAP);   // under the zoom buttons
  NETR = L.canvas({pane: "net", padding: 0.3, tolerance: 6});   // thousands of road lines: one canvas; the few overlay lines are SVG above it and let presses through
  ["net", "cw", "over", "dev", "pts"].forEach(k => { LAY[k] = L.layerGroup().addTo(MAP); });
  MAP.on("click", ev => onTap(LCC.fromLL(ev.latlng.lat, ev.latlng.lng)));
  window.addEventListener("resize", () => MAP.invalidateSize());
  setBase(); setNcImg(); setNcAnn("shield"); setNcAnn("mp");
}
const SCEN_START = [2076207, 753492];
function fitTo(pts) { if (!pts.length || !MAP) return; MAP.invalidateSize(); MAP.fitBounds(L.latLngBounds(lls(pts)).pad(0.06), {animate: false}); }
function overlayPts() { const c = G && RESULT && RESULT.courses[SEL];
  const qk = TAB === "quick" || (TAB === "courses" && !c);
  if ((TAB === "courses" || TAB === "data") && c) return c.steps.filter(s => s.e.rf !== 1).flatMap(s => s.e.pts);
  if (TAB === "router" && ROUTE.res && ROUTE.res.path && ROUTE.res.path.length) return ROUTE.res.path.flatMap(s => s.e.pts);
  if (qk && QUICK && QUICK.primary) return QUICK.primary.path.filter(e => e.c !== "1" && e.c !== "1s").flatMap(e => e.pts).concat(QUICK.alternate ? QUICK.alternate.path.filter(e => e.c !== "1" && e.c !== "1s").flatMap(e => e.pts) : []);
  return []; }
const STEPNAME = {quick: "Shortest", courses: "Detour", plan: "Signs", router: "Router"};
function showLegend(rows) { const d = LEGEND && LEGEND.getContainer(); if (!d) return; d.hidden = !rows.length;
  d.innerHTML = rows.map(([s, on, h]) => `<div class="${on ? "on" : ""}"><b>${STEPNAME[s]}</b>${h}</div>`).join(""); }
function bringInto(pts) { MAP.invalidateSize(); const b = L.latLngBounds(lls(pts)).pad(0.04), cur = MAP.getBounds(); if (!cur.contains(b)) MAP.fitBounds(cur.extend(b), {animate: false}); }
function fitAll() { const src = G || SV; if (!src) return; const b = src.box || 15840, P = src.P; fitTo([[P[0] - b, P[1] - b], [P[0] + b, P[1] + b]]); }
function draw() {
  if (!MAP) return; Object.values(LAY).forEach(g => g.clearLayers()); const src = G || SV; if (!src) return;
  if (vb === 2) { const v = VIEWS.all; vb = v ? 1 : null; FIRST = !v; if (v) { MAP.invalidateSize(); MAP.setView(v.c, v.z, {animate: false}); } }
  if (!vb) { const o = overlayPts(); if (FIRST) { if (o.length) fitTo(o); else fitAll(); FIRST = false; } else if (o.length) bringInto(o); vb = 1; }
  const onBg = !!BASE, line = (pts, o, grp) => L.polyline(lls(pts), Object.assign({lineCap: "round", lineJoin: "round"}, o)).addTo(grp);
  const num = (p, n, cls) => L.marker(ll(p), {icon: L.divIcon({className: "", html: `<div class="num ${cls || ""}">${n}</div>`, iconSize: [22, 22], iconAnchor: [11, 11]}), interactive: false, keyboard: false}).addTo(LAY.pts);
  // the road lines the search and router use (thinner and lighter over a background, which already shows the roads)
  if (G) G.edges.forEach(e => { const own = e.closed || e.rf === 1; if (!own && !$("net").checked) return; const [col, w] = STY[e.c0 || e.c] || ["#999", 1.2];
    const l = own ? line(e.pts, {pane: "cw", color: e.closed ? "#d01010" : "#1f5fbf", weight: e.closed ? 7 : 5, opacity: .9}, LAY.cw) : line(e.pts, {renderer: NETR, color: col, weight: w, opacity: onBg ? .7 : .95}, LAY.net);
    l.bindTooltip(`${esc(e.sn || "")} ${esc(e.rn || "")} (${CLASS[e.c0 || e.c] || e.c0 || e.c})${e.one ? " one-way" : ""}${e.closed ? " · closed stretch" : e.rf === 1 ? " · affected carriageway" : e.rf === 2 ? " · opposite carriageway" : ""}`, {sticky: true}); });
  else SV.segs.forEach(sg => { if (!sg.on && !$("net").checked) return; const [col, w] = STY[sg.c] || ["#999", 1.2]; if (sg.on) line(sg.pts, {pane: "cw", color: "#1f5fbf", weight: 5, opacity: .9, interactive: false}, LAY.cw); else line(sg.pts, {renderer: NETR, color: col, weight: w, opacity: onBg ? .7 : .95, interactive: false}, LAY.net); });
  if (G && G.crossings) G.crossings.forEach(x => L.circleMarker(ll(x.at), {pane: "dev", radius: 5, color: "#fff", weight: 1.5, fillColor: "#6a1b9a", fillOpacity: 1}).addTo(LAY.dev)
    .bindTooltip(`Ramp crossing, not a junction: ${esc(x.ramp)} continues across ${esc(x.with)} here, so the two are not joined. Read from the road data; not confirmed on imagery.`));
  const ov = {pane: "over"}, LEG = [];
  // each workflow step reached stays drawn; the open tab's step is drawn last, at full strength, the others fainter
  const stages = {
    quick(on) { if (!QUICK) return; const a = on ? 1 : .3, dp = (r, o) => r && L.polyline(r.path.map(e => lls(e.pts)), Object.assign({opacity: .9 * a, interactive: false}, ov, o)).addTo(LAY.over);
      dp(QUICK.alternate, {color: "#e08a00", weight: on ? 5 : 3, dashArray: "9 8"}); dp(QUICK.primary, {color: "#12a150", weight: on ? 7 : 4});
      if (on && QUICK.primary) qJunctions(QUICK.primary).forEach((j, n) => num(j.p, n + 1));
      if (QUICK.primary) LEG.push(["quick", on, `<i style="border-top:4px solid #12a150"></i>shortest${QUICK.alternate ? ` <i style="border-top:3px dashed #e08a00"></i>second` : ""}`]); },
    courses(on) { if (!(G && RESULT)) return; const C = RESULT.courses, sel = C[SEL], parts = c => c.steps.filter(s => s.e.rf !== 1).map(s => lls(orient(s.e, s.from)));
      if (on) C.forEach((c, i) => { if (i !== SEL) L.polyline(parts(c), Object.assign({color: "#e08a00", weight: 4, dashArray: "8 7", opacity: .9, interactive: false}, ov)).addTo(LAY.over); });
      if (!sel) return; const col = SEL === 0 ? "#12a150" : "#1f5fbf";
      L.polyline(parts(sel), Object.assign({color: col, weight: on ? 7 : 5, opacity: on ? .9 : .55, interactive: false}, ov)).addTo(LAY.over);
      if (on) askedQs(sel).forEach((q, n) => { if (q.p) num(q.p, n + 1, answerOf(q.id) || ""); });   // only the questions the panel shows
      LEG.push(["courses", on, `<i style="border-top:5px solid ${col}"></i>detour ${SEL + 1}, ${mi(sel.len)} mi${on && C.length > 1 ? ` <i style="border-top:3px dashed #e08a00"></i>others` : ""}`]); },
    plan(on) { if (!G) return; const pl = plan(), a = on ? 1 : .6;
      if (on && G.wide) G.wide.edges.forEach(e => { if (e.rf === 1 && e.beg <= 0.3 && e.end >= -(SIGN_ROUTE_MI + 0.2)) line(e.pts, {pane: "cw", color: "#1f5fbf", weight: 3, opacity: .75, dashArray: "6 6", interactive: false}, LAY.cw); });
      pl.signs.forEach((x, n) => L.marker(ll(x.d.p), {opacity: a, icon: L.divIcon({className: "", html: `<div class="sg ${x.pos === "adjacent" ? "adj" : ""}">${n + 1}</div>`, iconSize: [26, 18], iconAnchor: [13, 9]}), keyboard: false}).addTo(LAY.pts)
        .bindTooltip("Message sign " + esc(x.d.name) + (x.d.descr ? " · " + esc(x.d.descr) : "")));
      if (pl.cams.verify) [pl.cams.verify, ...(pl.cams.also || [])].forEach(x => L.circleMarker(ll(x.c.p), {pane: "dev", radius: 10, color: "#d01010", weight: 2.5, opacity: a, fill: false, interactive: false}).addTo(LAY.dev));
      LEG.push(["plan", on, `<i class="lg-sg"></i>${pl.signs.length} sign${pl.signs.length === 1 ? "" : "s"}${pl.cams.verify ? ' <i class="lg-ring"></i>verify camera' : ""}`]); },
    router(on) { if (!G) return; const a = on ? 1 : .55, r = ROUTE.res;
      ROUTE.kept.forEach(k => L.polyline(k.res.path.map(s => lls(orient(s.e, s.from))), Object.assign({color: "#8e24aa", weight: on ? 5 : 4, opacity: .75 * a, dashArray: "10 6", interactive: false}, ov)).addTo(LAY.over));
      if (on) ROUTE.via.forEach((x, i) => L.marker(ll(x.p), {icon: L.divIcon({className: "", html: `<div class="ab">${i + 1}</div>`, iconSize: [26, 26], iconAnchor: [13, 13]}), interactive: false, keyboard: false}).addTo(LAY.pts));
      if (r && r.path) { L.polyline(r.path.map(s => lls(orient(s.e, s.from))), Object.assign({color: "#c2185b", weight: on ? 7 : 4, opacity: .9 * a, interactive: false}, ov)).addTo(LAY.over); if (on) r.turns.forEach((t, n) => num(t.p, n + 1, "rt")); }
      if (on) [["A", ROUTE.a, r && r.a], ["B", ROUTE.b, r && r.b]].forEach(([nme, pt, node]) => { if (!pt) return;
        L.marker(ll(node ? node.p : pt.p), {icon: L.divIcon({className: "", html: `<div class="ab">${nme}</div>`, iconSize: [26, 26], iconAnchor: [13, 13]}), interactive: false, keyboard: false}).addTo(LAY.pts); });
      if (ROUTE.kept.length || (r && r.path)) LEG.push(["router", on, `${r && r.path ? `<i style="border-top:4px solid #c2185b"></i>route, ${mi(r.ft)} mi ` : ""}${ROUTE.kept.length ? `<i style="border-top:3px dashed #8e24aa"></i>${ROUTE.kept.length} kept` : ""}`]); }
  };
  // the incident flow (and Network details) draws the detour and its message signs; a tool draws its own result on top of a faint detour
  REACHED.add(TAB); const flow = TAB === "courses" || TAB === "data";
  if (!G) stages.quick(true);
  else if (flow) { stages.courses(true); stages.plan(true); }
  else { stages.courses(false); if (stages[TAB]) stages[TAB](true); if (TAB !== "router" && ROUTE.kept.length) stages.router(false); }
  const LO = ["courses", "plan", "quick", "router"]; showLegend(LEG.sort((x, y) => LO.indexOf(x[0]) - LO.indexOf(y[0])));
  if ($("dev").checked) (G ? G.devsAll : SV.devs).forEach(v => { if (G && !v.counts && !$("devout").checked) return; const off = G && !v.counts;
    const tip = (v.dms ? "Message sign " : "Camera ") + esc(v.name) + (v.descr ? " · " + esc(v.descr) : "") + (off ? " · doesn't count: " + esc(v.why) : v.wrongRoute ? " · names another interstate: never picked as this carriageway's sign" : "") + " · inventory record, not live status";
    (v.dms ? L.marker(ll(v.p), {pane: "dev", icon: L.divIcon({className: "", html: `<div class="dms ${off ? "off" : ""}"></div>`, iconSize: [14, 10], iconAnchor: [7, 5]}), keyboard: false})
      : L.circleMarker(ll(v.p), {pane: "dev", radius: 4.5, color: "#0b4f6e", weight: 1.2, fillColor: off ? "#9a9a9a" : "#29a3d9", fillOpacity: 1})).addTo(LAY.dev).bindTooltip(tip); });
  L.marker(ll(src.P), {icon: L.divIcon({className: "", html: '<div class="inc">✕<span>Incident</span></div>', iconSize: [26, 26], iconAnchor: [9, 13]}), interactive: false, keyboard: false}).addTo(LAY.pts);
}
function onTap(p) { if (INC_PICK) { pickIncident(p); return; } if (!G || TAB !== "router" || !ROUTE.pick) return; const hit = nearestEdge(p); if (!hit) return;
  if (ROUTE.pick === "via") ROUTE.via.push(Object.assign(hit, {p})); else { ROUTE[ROUTE.pick] = Object.assign(hit, {p}); ROUTE.pick = ROUTE.pick === "a" && !ROUTE.b ? "b" : null; } routeAB(); render(); }

