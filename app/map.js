// The map: one view for the whole incident. It draws the loaded roads, the closed stretch, the incident, the site's
// junctions, the courses, the detour with its control points, cameras and signs, notes and the selection, and it turns
// the pointer into edits: place the incident, add / drag / insert / remove control points (snapping to roads, junctions,
// devices and other points), select by polygon, measure, add a note. The rules of each edit are in app/lib/editor.js;
// what an edit means for the incident is in app/main.js (the `app` actions called here).
import {toLL, fromLL} from "./lib/geo.js";
import {snap, dist, nearestLeg, selectIn, lineFt, nearestRoad, routeBetween} from "./lib/editor.js";

// NCDOT's own drawings of its roads, route shields and mileposts, asked for tile by tile from its map services' export
// operation, with the services, layers and image settings the workbench page uses (workbench/src/app/14_map.js).
const NC_LAYERS = {ncimg: ["NCDOT_StateMaintainedRoadsQtr", null, "Roads image: NCDOT", {opacity: 0.85, minZoom: 11}],
  shield: ["NCDOT_ShieldsQtr", "0", "Route shields: NCDOT", {tileSize: 512, updateWhenIdle: true, keepBuffer: 1}],
  mp: ["NCDOT_MilePostHatching", "1,2,3,4", "Mileposts: NCDOT", {tileSize: 512, updateWhenIdle: true, keepBuffer: 1}]};

const BASES = {street: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri"],
  imagery: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri, Maxar, Earthstar Geographics"]};
const STY = {"1": ["#56627a", 3], "2": ["#7b5ea7", 2.5], "3": ["#2f7d6b", 2.5], "4": ["#8a93a3", 1.3], "80": ["#6f7888", 1.3], "81": ["#6f7888", 1.3], "82": ["#6f7888", 1.3]};
// The roads drawn as a map of their own, for when the background map is off or cannot be reached: casing and fill by
// road class (Interstate, US, NC, secondary, ramps), drawn in that order so the higher road is on top.
const MAPSTY = {"4": ["#ffffff", "#a8b0ba", 2.4], "80": ["#dfe5ee", "#8b95a5", 2], "81": ["#dfe5ee", "#8b95a5", 2], "82": ["#dfe5ee", "#8b95a5", 2], "3": ["#f6dc7e", "#a48a2c", 3.6], "2": ["#f0b25a", "#a66d14", 3.8], "1": ["#6f93c9", "#2f4d7c", 5.2]};
const ORDER = ["4", "80", "81", "82", "3", "2", "1"];
const SNAP_PX = 14;
export const TOOLS = [["pan", "Move", "V", "Drag the map. Drag a control point to move it, or drag the detour line to pull it onto another road."],
  ["incident", "Place incident", "I", "Click the road where the incident is."],
  ["route", "Draw detour", "R", "Click to add control points. Follow roads or straight lines, as chosen beside this."],
  ["select", "Select area", "P", "Click the corners of a polygon; double-click or Enter closes it. Ctrl-click adds or removes one road, camera or sign."],
  ["measure", "Measure", "M", "Click points to measure; double-click ends. With Follow roads on, the distance is along the roads."],
  ["note", "Add note", "N", "Click to pin a note on the map."]];

export function createMap(app, el) {
  const L = globalThis.L, ll = p => toLL(p[0], p[1]), xy = latlng => fromLL(latlng.lat, latlng.lng);
  const map = L.map(el, {doubleClickZoom: false, boxZoom: false, zoomSnap: 0.5}).setView([35.6, -79.4], 8);
  map.createPane("nc").style.zIndex = 405; map.getPane("nc").style.pointerEvents = "none";
  const ncLayers = {};
  function setNcLayer(k, on) {
    if (ncLayers[k]) { map.removeLayer(ncLayers[k]); ncLayers[k] = null; }
    if (!on) return;
    const [svc, show, attribution, opt] = NC_LAYERS[k];
    const Lyr = L.TileLayer.extend({getTileUrl(c) { const s = this.getTileSize().x, crs = L.CRS.EPSG3857, a = crs.project(map.unproject([c.x * s, (c.y + 1) * s], c.z)), b = crs.project(map.unproject([(c.x + 1) * s, c.y * s], c.z));
      const q = {bbox: [a.x, a.y, b.x, b.y].map(v => v.toFixed(2)).join(","), bboxSR: 3857, imageSR: 3857, size: s + "," + s, format: "png32", transparent: "true", f: "image"};
      if (show) Object.assign(q, {dpi: 96, layers: "show:" + show});
      return app.eng.HOST + svc + "/MapServer/export?" + new URLSearchParams(q); }});
    ncLayers[k] = new Lyr("", Object.assign({pane: "nc", attribution, bounds: L.latLngBounds([33.5, -85], [37, -74])}, opt)).addTo(map);
  }
  map.createPane("net").style.zIndex = 410; map.createPane("course").style.zIndex = 420; map.createPane("sel").style.zIndex = 430; map.createPane("route").style.zIndex = 440;
  const canvas = L.canvas({pane: "net", padding: 0.4});
  const netLayer = L.layerGroup().addTo(map), over = L.layerGroup().addTo(map), draft = L.layerGroup().addTo(map);
  let base = null, netOf = null, drawing = [], hover = null, pull = null, measured = 0;
  const icon = (cls, html = "", size = 16) => L.divIcon({className: "mk " + cls, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2]});

  // The background. If its tiles cannot be loaded (no connection to Esri from here), the roads are drawn as a map of
  // their own instead of lines on an empty canvas, and a note on the map says so.
  const tiles = {ok: 0, bad: 0, want: "street"}, labels = L.layerGroup().addTo(map);
  const own = () => tiles.want === "none" || (tiles.bad > 0 && tiles.ok === 0);       // true: draw the roads as the map
  function tileNote() { const el = document.getElementById("tilemsg"), was = el.dataset.own === "1", now = own();
    el.textContent = tiles.want !== "none" && now ? "The background map (Esri) can't be reached from here, so the map is drawn from NCDOT's road data." + (app.mode === "live" ? " Layers has NCDOT's own roads image." : "") : "";
    el.dataset.own = now ? "1" : "0"; el.parentNode.classList.toggle("ownmap", now);
    if (was !== now) { netOf = null; drawNetwork(); drawLabels(); } }
  function setBase(v) { if (base) { map.removeLayer(base); base = null; } tiles.ok = tiles.bad = 0; tiles.want = v; const b = BASES[v];
    if (b) base = L.tileLayer(b[0], {maxZoom: 19, attribution: b[1]}).on("tileload", () => { tiles.ok++; tileNote(); }).on("tileerror", () => { tiles.bad++; tileNote(); }).addTo(map);
    tileNote(); }
  const tolFt = (px = SNAP_PX) => { const c = map.getCenter(), q = map.containerPointToLatLng(map.latLngToContainerPoint(c).add([px, 0])); return dist(xy(c), xy(q)); };

  // where the pointer is, snapped (unless snapping is off, or Alt is held)
  function at(latlng, ev) {
    const p = xy(latlng), o = ev && (ev.originalEvent || ev);
    if (!app.snapOn || (o && o.altKey)) return {kind: "free", p};
    const inc = app.inc, g = app.graph, points = [];
    if (inc) { (app.route.wps || []).forEach((w, i) => { if (!pull || pull.i !== i) points.push({p: w.p, what: "control point " + (i + 1)}); });
      if (inc.where) points.push({p: [inc.where.x, inc.where.y], what: "the incident"}); }
    if (g) g.devs.forEach(d => points.push({p: d.p, what: (d.dms ? "sign " : "camera ") + d.name, dev: d}));
    return snap(g, p, tolFt(), {points}) || {kind: "free", p};
  }
  const snapText = s => s.kind === "free" ? "" : s.kind === "point" ? "snapped to " + s.ref.what : (s.kind === "node" ? "snapped to a junction on " : "snapped to ") + app.eng.nm(s.e);

  // ---------- drawing ----------
  const passes = () => app.tool === "measure" || app.tool === "note" || app.tool === "route";   // with these tools a click on a marker is a click on the map there
  function drawNetwork() {
    const g = app.graph; if (netOf === g) return; netOf = g; netLayer.clearLayers(); if (!g) return;
    const line = (e, color, weight, opacity = 1, dash = null) => L.polyline(e.pts.map(ll), {renderer: canvas, pane: "net", color, weight, opacity, dashArray: dash, interactive: false}).addTo(netLayer);
    if (own()) {   // the roads as the map: every casing first, then the fills, lower classes first
      const by = c => g.edges.filter(e => e.c === c);
      for (const c of ORDER) for (const e of by(c)) line(e, MAPSTY[c][1], MAPSTY[c][2] + 2.2);
      for (const c of ORDER) for (const e of by(c)) line(e, MAPSTY[c][0], MAPSTY[c][2]);
      for (const e of g.edges) if (!MAPSTY[e.c]) line(e, "#a8b0ba", 1.5);
    } else for (const e of g.edges) { const s = STY[e.c] || STY["4"]; line(e, s[0], s[1], e.rf === 2 ? 0.45 : 0.9); }
    for (const e of g.edges) if (e.closed) line(e, "#7d0a1c", 7, 1, "3 9");
  }
  // Road names and route shields, from the road data, shown with the roads-as-map drawing. One label per name in view,
  // on its longest piece; more roads are named as the map is zoomed in.
  function drawLabels() {
    labels.clearLayers(); const g = app.graph; if (!g || !own()) return;
    const z = map.getZoom(), b = map.getBounds().pad(0.05), inView = p => b.contains(ll(p)), mid = e => e.pts[Math.floor(e.pts.length / 2)];
    const names = new Map(), shields = new Map();
    for (const e of g.edges) { if (e.c === "80" || e.c === "81" || e.c === "82") continue; const m = mid(e); if (!inView(m)) continue;
      const major = e.c === "1" || e.c === "2" || e.c === "3", rn = String(e.rn || ""), sh = /^(I|US|NC)-(\d+)/.exec(rn);
      if (sh && z >= 10) { const k = sh[0] + "|" + Math.round(m[0] / (z >= 14 ? 6000 : 20000)) + "|" + Math.round(m[1] / (z >= 14 ? 6000 : 20000)), o = shields.get(k); if (!o || e.L > o.e.L) shields.set(k, {e, cls: sh[1], num: sh[2]}); }
      const sn = String(e.sn || "").replace(/\b(EB|WB|NB|SB)$/, "").trim(); if (!sn || /^I[- ]?\d/.test(sn) || z < (major ? 13 : 15)) continue;
      const o = names.get(sn); if (!o || e.L > o.e.L) names.set(sn, {e, major}); }
    const taken = [...shields.values()].map(o => map.latLngToLayerPoint(ll(mid(o.e)))), clear = (q, r) => taken.every(t => t.distanceTo(q) > r);
    [...names].sort((a, b2) => (b2[1].major - a[1].major) || (b2[1].e.L - a[1].e.L)).slice(0, 70).forEach(([text, o]) => { const p = o.e.pts;
      // a place on the piece that is clear of shields and of names already set (a third, a half or two thirds along)
      const i = [1 / 3, 1 / 2, 2 / 3].map(f => Math.max(1, Math.min(p.length - 2, Math.floor(p.length * f)))).find(k => clear(map.latLngToLayerPoint(ll(p[k])), 46)); if (i === undefined) return;
      taken.push(map.latLngToLayerPoint(ll(p[i]))); const a = ll(p[Math.max(0, i - 1)]), c = ll(p[Math.min(p.length - 1, i + 1)]);
      const A = map.latLngToLayerPoint(a), C = map.latLngToLayerPoint(c); let deg = Math.atan2(C.y - A.y, C.x - A.x) * 180 / Math.PI; if (deg > 90) deg -= 180; if (deg < -90) deg += 180;
      L.marker(ll(p[i]), {interactive: false, keyboard: false, zIndexOffset: -200, icon: L.divIcon({className: "roadname" + (o.major ? " major" : ""), html: `<span style="transform:rotate(${deg.toFixed(0)}deg)">${text.replace(/[<&]/g, "")}</span>`, iconSize: [0, 0]})}).addTo(labels); });
    shields.forEach(o => L.marker(ll(mid(o.e)), {interactive: false, keyboard: false, zIndexOffset: -100, icon: L.divIcon({className: "shield " + o.cls, html: (o.cls === "I" ? "" : o.cls + " ") + o.num, iconSize: [0, 0]})}).addTo(labels));
  }
  map.on("zoomend moveend", drawLabels);
  function draw() {
    const fresh = netOf !== app.graph; drawNetwork(); if (fresh) drawLabels(); over.clearLayers();
    const inc = app.inc, g = app.graph; if (!inc) return;
    const sel = app.selection;
    if (sel && g) { sel.edges.forEach(i => { const e = g.edges[i]; if (e) L.polyline(e.pts.map(ll), {pane: "sel", color: "#f08c00", weight: 7, opacity: 0.7, interactive: false}).addTo(over); });
      if (sel.poly) L.polygon(sel.poly.map(ll), {pane: "sel", color: "#f08c00", weight: 1.5, dashArray: "5 4", fillOpacity: 0.08, interactive: false}).addTo(over); }
    if (g) app.avoided.forEach(i => { const e = g.edges[i]; if (e) L.polyline(e.pts.map(ll), {pane: "sel", color: "#7a1fa2", weight: 5, opacity: 0.55, dashArray: "2 7", interactive: false}).bindTooltip("avoided").addTo(over); });
    // courses (while choosing one)
    const res = app.net && app.net.result;
    if (res && app.step === "detour") res.courses.forEach((c, i) => { if (i !== app.selCourse) drawCourse(c, false, i); });
    if (res && app.step === "detour" && res.courses[app.selCourse]) drawCourse(res.courses[app.selCourse], true, app.selCourse);
    // the detour
    const r = app.route;
    r.legs.forEach((l, i) => { const line = L.polyline(l.pts.map(ll), {pane: "route", color: l.kind === "gap" ? "#8a5a00" : "#e0245e", weight: 5, opacity: 0.95, dashArray: l.kind === "road" ? null : "8 7", className: "routeline"}).addTo(over);
      line.on("mousedown", ev => startPull(ev, i)); if (l.why) line.bindTooltip(l.why); });
    r.wps.forEach((w, i) => { const last = i === r.wps.length - 1, picked = app.pickedPoints.includes(i);
      const m = L.marker(ll(w.p), {icon: icon("wp" + (i === 0 ? " first" : last ? " last" : "") + (picked ? " picked" : ""), i === 0 ? "A" : last && r.wps.length > 1 ? "B" : "", 18), draggable: true, zIndexOffset: 500, title: "Control point " + (i + 1) + ": drag to move, right-click to remove"}).addTo(over);
      m.on("dragstart", () => { pull = {i}; }).on("drag", ev => showSnap(at(ev.latlng, ev.originalEvent)))
        .on("dragend", ev => { const s = at(m.getLatLng(), null); pull = null; showSnap(null); app.movePoint(i, s.p); })
        .on("click", ev => { L.DomEvent.stop(ev); if (passes()) return map.fire("click", {latlng: ev.latlng, originalEvent: ev.originalEvent}); app.pickPoint(i, ev.originalEvent.shiftKey || ev.originalEvent.ctrlKey); })
        .on("contextmenu", ev => { L.DomEvent.stop(ev); app.removePoint(i); }); });
    // the incident and the site's junctions
    if (inc.where) L.marker(ll([inc.where.x, inc.where.y]), {icon: icon("inc", "!", 22), zIndexOffset: 400, title: "Incident: " + inc.where.road + " " + inc.where.dir}).addTo(over);
    if (inc.site && app.step === "where") inc.site.junctions.forEach(j => L.marker(ll([j.x, j.y]), {icon: icon("jn", String(j.n), 18), title: "Junction " + j.n + ": " + j.roads.join("; ")}).addTo(over));
    // cameras and signs
    if (g && app.showDevices && app.showUncounted) g.devsAll.filter(d => !d.counts).forEach(d => L.marker(ll(d.p), {icon: icon((d.dms ? "dms" : "cam") + " off", "", 10), title: d.name + ": not counted. " + d.why}).addTo(over));
    if (g && app.showDevices) g.devs.forEach(d => { const inPlan = (d.dms ? inc.devices.signs : inc.devices.cams).includes(d.name), picked = sel && (d.dms ? sel.signs : sel.cams).includes(d.name);
      L.marker(ll(d.p), {icon: icon((d.dms ? "dms" : "cam") + (inPlan ? " in" : "") + (picked ? " picked" : ""), "", d.dms ? 14 : 11), title: (d.dms ? "Message sign " : "Camera ") + d.name + (d.descr ? " · " + d.descr : "") + (inPlan ? " · in the plan" : ""), zIndexOffset: inPlan ? 300 : 0})
        .on("click", ev => { L.DomEvent.stop(ev); if (passes()) return map.fire("click", {latlng: ev.latlng, originalEvent: ev.originalEvent}); app.toggleDevice(d); }).addTo(over); });
    (inc.pois || []).forEach((n, i) => L.marker(ll(n.p), {icon: icon("note", "", 14), zIndexOffset: 350}).bindTooltip(n.text || "note", {permanent: true, direction: "right", className: "notetip"})
      .on("click", ev => { L.DomEvent.stop(ev); app.editNote(i); }).addTo(over));
  }
  // a course is picked by clicking its line; clicking the chosen one again makes it the detour's starting line
  function drawCourse(c, on, i) {
    const pts = []; c.steps.filter(s => s.e.rf !== 1).forEach(s => { const p = s.from === s.e.u ? s.e.pts : s.e.pts.slice().reverse(); pts.push(...(pts.length ? p.slice(1) : p)); });
    L.polyline(pts.map(ll), {pane: "course", color: on ? "#1f5fbf" : "#6c8fc7", weight: on ? 8 : 4, opacity: on ? 0.45 : 0.5, dashArray: on ? null : "6 6", interactive: false}).addTo(over);
    L.polyline(pts.map(ll), {pane: "course", color: "#1f5fbf", weight: 16, opacity: 0.01, className: "courseline"})   // a wide, unseen line to click: a dashed line is hard to hit
      .bindTooltip(`Course ${i + 1}: ${(c.len / 5280).toFixed(2)} mi, ${c.turns} turns. ${on ? "Click to use it as the detour." : "Click to look at it."}`, {sticky: true})
      .on("click", ev => { if (app.tool !== "pan") return; L.DomEvent.stop(ev); if (on && !app.route.wps.length) app.useCourse(i); else { app.selCourse = i; app.render(); } }).addTo(over);
  }
  let snapMark = null;
  function showSnap(s) {
    if (snapMark) { draft.removeLayer(snapMark); snapMark = null; }
    hover = s; app.hint(s ? snapText(s) : "");
    if (s && s.kind !== "free") snapMark = L.circleMarker(ll(s.p), {radius: s.kind === "road" ? 6 : 9, color: "#0b7a3b", weight: 2.5, fillOpacity: 0.15, interactive: false}).addTo(draft);
  }
  let band = null;
  function showBand(cursor) {
    if (band) { draft.removeLayer(band); band = null; }
    let pts = drawing.concat(cursor ? [cursor] : []); if (pts.length < 2) return;
    if (app.tool === "measure") { const m = measurePath(pts); measured = m.ft; pts = m.pts; }
    band = (app.tool === "select" ? L.polygon : L.polyline)(pts.map(ll), {color: app.tool === "select" ? "#f08c00" : "#17212b", weight: 2, dashArray: "5 4", fillOpacity: 0.08, interactive: false}).addTo(draft);
    if (app.tool === "measure") app.hint("Measured " + (app.follow && app.graph ? "along the roads" : "in straight lines") + ": " + (measured / 5280).toFixed(2) + " mi (" + Math.round(measured) + " ft)");
  }
  // The measure: along the loaded roads when Follow roads is on (the same junction and one-way rules as the detour, but the
  // closed stretch is not avoided: it measures the road, it is not a detour), else straight from point to point.
  function measurePath(pts) {
    const g = app.graph, out = [pts[0]]; let ft = 0;
    for (let i = 1; i < pts.length; i++) { const A = app.follow && g && nearestRoad(g, pts[i - 1], 500), B = app.follow && g && nearestRoad(g, pts[i], 500), r = A && B && routeBetween(app.eng, A, B, {avoidClosed: false});
      if (r) { out.push(...r.pts); ft += r.ft; } else { out.push(pts[i]); ft += dist(pts[i - 1], pts[i]); } }
    return {pts: out, ft};
  }
  function cancel() { drawing = []; showBand(null); pull = null; }
  function finish() {
    if (app.tool === "select" && drawing.length >= 3) { const poly = drawing.slice(); drawing = []; showBand(null); app.select(Object.assign(selectIn(app.graph, poly, app.route.wps), {poly})); }
    else if (app.tool === "measure") { const ft = measured, how = app.follow && app.graph ? "along the roads" : "in straight lines"; drawing = []; showBand(null); if (ft) { app.measured = "Measured " + how + ": " + (ft / 5280).toFixed(2) + " mi (" + Math.round(ft) + " ft)"; app.hint(""); } }
    else cancel();
  }

  // pulling the detour line: a new control point is made on the leg and follows the pointer until the button is let go
  function startPull(ev, leg) {
    if (app.tool !== "pan" && app.tool !== "route") return;
    L.DomEvent.stop(ev); map.dragging.disable(); pull = {leg, moved: false, from: ev.latlng};
    const move = e => { pull.moved = pull.moved || map.latLngToContainerPoint(e.latlng).distanceTo(map.latLngToContainerPoint(pull.from)) > 4; showSnap(at(e.latlng, e)); };
    const up = e => { map.off("mousemove", move); map.off("mouseup", up); map.dragging.enable();
      const s = pull.moved ? at(e.latlng, e) : {p: nearestLeg(app.route.legs, xy(pull.from)).q}; pull = null; showSnap(null); app.insertPoint(leg, s.p);
      skipClick = true; setTimeout(() => { skipClick = false; }, 0); };
    map.on("mousemove", move); map.on("mouseup", up);
  }
  let skipClick = false;

  // ---------- the pointer ----------
  map.on("mousemove", ev => { if (pull) return; const s = app.tool === "pan" ? null : at(ev.latlng, ev); showSnap(s); if (drawing.length) showBand(s ? s.p : xy(ev.latlng)); });
  map.on("mouseout", () => { if (!pull) showSnap(null); });
  map.on("click", ev => {
    if (skipClick || !app.inc) return;
    const s = at(ev.latlng, ev), o = ev.originalEvent;
    if (app.tool === "incident") app.locate({x: Math.round(s.p[0] * 10) / 10, y: Math.round(s.p[1] * 10) / 10});
    else if (app.tool === "route") app.addPoint(s.p);
    else if (app.tool === "note") app.addNote(s.p);
    else if (app.tool === "measure") { if (!drawing.length) app.measured = ""; drawing.push(s.p); showBand(null); }
    else if (app.tool === "select") {
      if (o.ctrlKey || o.metaKey || o.shiftKey) { const r = app.graph && nearestRoad(app.graph, xy(ev.latlng), tolFt()); if (s.ref && s.ref.dev) app.toggleSelected(s.ref.dev.dms ? "signs" : "cams", s.ref.dev.name); else if (r) app.toggleSelected("edges", r.e.i); return; }
      const p = xy(ev.latlng);
      if (drawing.length >= 3 && dist(p, drawing[0]) <= tolFt()) return finish();
      drawing.push(p); showBand(null);
    }
    else if (app.tool === "pan" && app.pickedPoints.length) app.pickPoint(null);
  });
  map.on("dblclick", ev => { if (drawing.length) { if (drawing.length > 1 && dist(drawing[drawing.length - 1], drawing[drawing.length - 2]) < tolFt(3)) drawing.pop(); finish(); } });
  map.on("contextmenu", () => { if (drawing.length) cancel(); });

  function fit(pts) {
    const inc = app.inc, all = pts || [];
    if (!pts && inc) { app.route.legs.forEach(l => all.push(...l.pts)); if (inc.where) all.push([inc.where.x, inc.where.y]);
      if (app.net && app.net.result && app.step === "detour") app.net.result.courses.forEach(c => c.steps.filter(s => s.e.rf !== 1).forEach(s => all.push(s.e.u.p, s.e.v.p))); }   // every course in view, so any can be picked on the map
    if (!all.length) return;
    if (all.length === 1) return map.setView(ll(all[0]), Math.max(map.getZoom(), 15));
    map.fitBounds(L.latLngBounds(all.map(ll)).pad(0.15), {maxZoom: 16});
  }
  setBase("street");
  return {map, draw, fit, setBase, setNcLayer, cancel, finish, get drawing() { return drawing.length; },
    setTool() { cancel(); showSnap(null); el.dataset.tool = app.tool; },
    focus(p, z = 16) { map.setView(ll(p), Math.max(map.getZoom(), z)); },
    scr(p) { const r = el.getBoundingClientRect(), c = map.latLngToContainerPoint(ll(p)); return [r.left + c.x, r.top + c.y]; }};   // page position of a State Plane point (tests)
}
