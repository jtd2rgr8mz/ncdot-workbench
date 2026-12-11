// The map: one view for the whole incident. It draws the loaded roads, the closed stretch, the incident, the site's
// junctions, the courses, the detour with its control points, cameras and signs, notes and the selection, and it turns
// the pointer into edits: place the incident, add / drag / insert / remove control points (snapping to roads, junctions,
// devices and other points), select by polygon, measure, add a note. The rules of each edit are in app/lib/editor.js;
// what an edit means for the incident is in app/main.js (the `app` actions called here).
import {toLL, fromLL} from "./lib/geo.js";
import {snap, dist, nearestLeg, selectIn, lineFt, nearestRoad} from "./lib/editor.js";

const BASES = {street: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri"],
  imagery: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Tiles © Esri, Maxar, Earthstar Geographics"]};
const STY = {"1": ["#56627a", 3], "2": ["#7b5ea7", 2.5], "3": ["#2f7d6b", 2.5], "4": ["#8a93a3", 1.3], "80": ["#6f7888", 1.3], "81": ["#6f7888", 1.3], "82": ["#6f7888", 1.3]};
const SNAP_PX = 14;
export const TOOLS = [["pan", "Move", "V", "Drag the map. Drag a control point to move it, or drag the detour line to pull it onto another road."],
  ["incident", "Place incident", "I", "Click the road where the incident is."],
  ["route", "Draw detour", "R", "Click to add control points. Follow roads or straight lines, as chosen beside this."],
  ["select", "Select area", "P", "Click the corners of a polygon; double-click or Enter closes it. Ctrl-click adds or removes one road, camera or sign."],
  ["measure", "Measure", "M", "Click points to measure a distance; double-click ends."],
  ["note", "Add note", "N", "Click to pin a note on the map."]];

export function createMap(app, el) {
  const L = globalThis.L, ll = p => toLL(p[0], p[1]), xy = latlng => fromLL(latlng.lat, latlng.lng);
  const map = L.map(el, {doubleClickZoom: false, boxZoom: false, zoomSnap: 0.5}).setView([35.6, -79.4], 8);
  map.createPane("net").style.zIndex = 410; map.createPane("course").style.zIndex = 420; map.createPane("sel").style.zIndex = 430; map.createPane("route").style.zIndex = 440;
  const canvas = L.canvas({pane: "net", padding: 0.4});
  const netLayer = L.layerGroup().addTo(map), over = L.layerGroup().addTo(map), draft = L.layerGroup().addTo(map);
  let base = null, netOf = null, drawing = [], hover = null, pull = null, measured = 0;
  const icon = (cls, html = "", size = 16) => L.divIcon({className: "mk " + cls, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2]});

  function setBase(v) { if (base) { map.removeLayer(base); base = null; } const b = BASES[v]; if (b) base = L.tileLayer(b[0], {maxZoom: 19, attribution: b[1]}).addTo(map); }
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
  function drawNetwork() {
    const g = app.graph; if (netOf === g) return; netOf = g; netLayer.clearLayers(); if (!g) return;
    for (const e of g.edges) { const s = STY[e.c] || STY["4"];
      L.polyline(e.pts.map(ll), {renderer: canvas, pane: "net", color: e.closed ? "#7d0a1c" : s[0], weight: e.closed ? 7 : s[1], opacity: e.rf === 2 ? 0.45 : 0.9, dashArray: e.closed ? "3 9" : null, interactive: false}).addTo(netLayer); }
  }
  function draw() {
    drawNetwork(); over.clearLayers();
    const inc = app.inc, g = app.graph; if (!inc) return;
    const sel = app.selection;
    if (sel && g) { sel.edges.forEach(i => { const e = g.edges[i]; if (e) L.polyline(e.pts.map(ll), {pane: "sel", color: "#f08c00", weight: 7, opacity: 0.7, interactive: false}).addTo(over); });
      if (sel.poly) L.polygon(sel.poly.map(ll), {pane: "sel", color: "#f08c00", weight: 1.5, dashArray: "5 4", fillOpacity: 0.08, interactive: false}).addTo(over); }
    if (g) app.avoided.forEach(i => { const e = g.edges[i]; if (e) L.polyline(e.pts.map(ll), {pane: "sel", color: "#7a1fa2", weight: 5, opacity: 0.55, dashArray: "2 7", interactive: false}).bindTooltip("avoided").addTo(over); });
    // courses (while choosing one)
    const res = app.net && app.net.result;
    if (res && app.step === "detour") res.courses.forEach((c, i) => { if (i !== app.selCourse) drawCourse(c, false); });
    if (res && app.step === "detour" && res.courses[app.selCourse]) drawCourse(res.courses[app.selCourse], true);
    // the detour
    const r = app.route;
    r.legs.forEach((l, i) => { const line = L.polyline(l.pts.map(ll), {pane: "route", color: l.kind === "gap" ? "#8a5a00" : "#e0245e", weight: 5, opacity: 0.95, dashArray: l.kind === "road" ? null : "8 7", className: "routeline"}).addTo(over);
      line.on("mousedown", ev => startPull(ev, i)); if (l.why) line.bindTooltip(l.why); });
    r.wps.forEach((w, i) => { const last = i === r.wps.length - 1, picked = app.pickedPoints.includes(i);
      const m = L.marker(ll(w.p), {icon: icon("wp" + (i === 0 ? " first" : last ? " last" : "") + (picked ? " picked" : ""), i === 0 ? "A" : last && r.wps.length > 1 ? "B" : "", 18), draggable: true, zIndexOffset: 500, title: "Control point " + (i + 1) + ": drag to move, right-click to remove"}).addTo(over);
      m.on("dragstart", () => { pull = {i}; }).on("drag", ev => showSnap(at(ev.latlng, ev.originalEvent)))
        .on("dragend", ev => { const s = at(m.getLatLng(), null); pull = null; showSnap(null); app.movePoint(i, s.p); })
        .on("click", ev => { L.DomEvent.stop(ev); app.pickPoint(i, ev.originalEvent.shiftKey || ev.originalEvent.ctrlKey); })
        .on("contextmenu", ev => { L.DomEvent.stop(ev); app.removePoint(i); }); });
    // the incident and the site's junctions
    if (inc.where) L.marker(ll([inc.where.x, inc.where.y]), {icon: icon("inc", "!", 22), zIndexOffset: 400, title: "Incident: " + inc.where.road + " " + inc.where.dir}).addTo(over);
    if (inc.site && app.step === "where") inc.site.junctions.forEach(j => L.marker(ll([j.x, j.y]), {icon: icon("jn", String(j.n), 18), title: "Junction " + j.n + ": " + j.roads.join("; ")}).addTo(over));
    // cameras and signs
    if (g && app.showDevices) g.devs.forEach(d => { const inPlan = (d.dms ? inc.devices.signs : inc.devices.cams).includes(d.name), picked = sel && (d.dms ? sel.signs : sel.cams).includes(d.name);
      L.marker(ll(d.p), {icon: icon((d.dms ? "dms" : "cam") + (inPlan ? " in" : "") + (picked ? " picked" : ""), "", d.dms ? 14 : 11), title: (d.dms ? "Message sign " : "Camera ") + d.name + (d.descr ? " · " + d.descr : "") + (inPlan ? " · in the plan" : ""), zIndexOffset: inPlan ? 300 : 0})
        .on("click", ev => { L.DomEvent.stop(ev); app.toggleDevice(d); }).addTo(over); });
    (inc.pois || []).forEach((n, i) => L.marker(ll(n.p), {icon: icon("note", "", 14), zIndexOffset: 350}).bindTooltip(n.text || "note", {permanent: true, direction: "right", className: "notetip"})
      .on("click", ev => { L.DomEvent.stop(ev); app.editNote(i); }).addTo(over));
  }
  function drawCourse(c, on) {
    const pts = []; c.steps.filter(s => s.e.rf !== 1).forEach(s => { const p = s.from === s.e.u ? s.e.pts : s.e.pts.slice().reverse(); pts.push(...(pts.length ? p.slice(1) : p)); });
    L.polyline(pts.map(ll), {pane: "course", color: on ? "#1f5fbf" : "#6c8fc7", weight: on ? 8 : 4, opacity: on ? 0.45 : 0.5, dashArray: on ? null : "6 6", interactive: false}).addTo(over);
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
    const pts = drawing.concat(cursor ? [cursor] : []); if (pts.length < 2) return;
    band = (app.tool === "select" ? L.polygon : L.polyline)(pts.map(ll), {color: app.tool === "select" ? "#f08c00" : "#17212b", weight: 2, dashArray: "5 4", fillOpacity: 0.08, interactive: false}).addTo(draft);
    if (app.tool === "measure") { measured = lineFt(pts); app.hint("Measured: " + (measured / 5280).toFixed(2) + " mi (" + Math.round(measured) + " ft)"); }
  }
  function cancel() { drawing = []; showBand(null); pull = null; }
  function finish() {
    if (app.tool === "select" && drawing.length >= 3) { const poly = drawing.slice(); drawing = []; showBand(null); app.select(Object.assign(selectIn(app.graph, poly, app.route.wps), {poly})); }
    else if (app.tool === "measure") { const ft = measured; drawing = []; showBand(null); if (ft) app.hint("Measured: " + (ft / 5280).toFixed(2) + " mi (" + Math.round(ft) + " ft)", true); }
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
    else if (app.tool === "measure") { drawing.push(s.p); showBand(null); }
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
      const c = app.net && app.net.result && app.net.result.courses[app.selCourse]; if (c && app.step === "detour") c.steps.filter(s => s.e.rf !== 1).forEach(s => all.push(s.e.u.p, s.e.v.p)); }
    if (!all.length) return;
    if (all.length === 1) return map.setView(ll(all[0]), Math.max(map.getZoom(), 15));
    map.fitBounds(L.latLngBounds(all.map(ll)).pad(0.15), {maxZoom: 16});
  }
  setBase("street");
  return {map, draw, fit, setBase, cancel, finish, get drawing() { return drawing.length; },
    setTool() { cancel(); showSnap(null); el.dataset.tool = app.tool; },
    focus(p, z = 16) { map.setView(ll(p), Math.max(map.getZoom(), z)); },
    scr(p) { const r = el.getBoundingClientRect(), c = map.latLngToContainerPoint(ll(p)); return [r.left + c.x, r.top + c.y]; }};   // page position of a State Plane point (tests)
}
