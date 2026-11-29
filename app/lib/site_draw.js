// Drawing for a site lookup (browser only): stage 8 of window.siteWorkflow (frame, NCDOT's map image, legend, labelled
// canvas) and 9b (one close-up per junction, drawn from the road geometry, as the evidence for its answers).
//
//   const lookup = await siteLookup(input, client);
//   const {png, junctionPngs} = await drawSite(lookup, client);    // also fills lookup.result.map and .calls
import {line} from "./site.js";
const M = "NCDOT_StateMaintainedRoadsQtr/MapServer/", G = "Utilities/Geometry/GeometryServer/";

export async function drawSite(lookup, client, doc = globalThis.document) {
const {result} = lookup, {P, H, main, here, cand, found, pcs, J, junctions, nm} = lookup.draw, call = client.call;
// 8 frame, draw, legend
const keep = [...new Set(cand.map(c => c.id))];
const hullIn = cand.map(c => line(c.paths));
const hull = (await call("8 frame", G + "convexHull", {sr: "2264", geometries: {geometryType: "esriGeometryPolyline", geometries: hullIn}})).geometry;
const onP = found.filter(s => s.relation !== "off this road"), xs = [P.x, ...hull.rings.flat().map(v => v[0]), ...onP.map(s => s.x)], ys = [P.y, ...hull.rings.flat().map(v => v[1]), ...onP.map(s => s.y)];
let cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, W = Math.max((Math.max(...xs) - Math.min(...xs)) * 1.15, (Math.max(...ys) - Math.min(...ys)) * 1.15 * 4 / 3, 1600);
const bbox = [cx - W / 2, cy - W * 3 / 8, cx + W / 2, cy + W * 3 / 8].join(",");
const sym = (c, w, label) => ({renderer: {type: "simple", label, symbol: {type: "esriSLS", style: "esriSLSSolid", color: c, width: w}}});
const lyr = (i, where, di) => Object.assign({id: i, source: {type: "mapLayer", mapLayerId: 0}, drawingInfo: di}, where ? {definitionExpression: where} : {});
const others = keep.filter(k => k !== main.id);
const dyn = [lyr(101, "RouteID='" + main.id + "'", sym([200, 30, 30, 255], 4, "this carriageway"))];
if (others.length) dyn.push(lyr(102, "RouteID IN (" + others.map(k => "'" + k + "'").join(",") + ")", sym([20, 90, 200, 255], 2.5, "other roads near the point")));
dyn.push(lyr(103, null, sym([170, 170, 170, 255], 1, "other state roads")));
const view = {bbox, bboxSR: "2264", imageSR: "2264", size: "1200,900", dpi: "96", dynamicLayers: dyn};
// keep the largest of 4 exports: a faulty reply draws a near-empty image
const Img = doc.defaultView ? doc.defaultView.Image : Image;
let ex = null, img = null, size = 0; for (let t = 0; t < 4; t++) {const e = await call("8 draw", M + "export", {...view, format: "png32", transparent: "false"}); const r = await client.fetch(e.href); if (!r.ok) continue; const bl = await r.blob(); if (bl.size > size) {const i = new Img(); i.src = URL.createObjectURL(bl); try {await i.decode(); ex = e; img = i; size = bl.size;} catch (x) {}}}
if (!ex) throw new Error("no readable map image in 4 tries");
const lg = await call("8 legend", M + "queryLegends", view);
const HD = 106;   // header height: one more line than before, for the junctions
const cv = doc.createElement("canvas"); cv.width = 1200; cv.height = HD + 900; const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, 1200, HD + 900); c.drawImage(img, 0, HD);
const E = ex.extent, px = (x, y) => [(x - E.xmin) / (E.xmax - E.xmin) * 1200, HD + (E.ymax - y) / (E.ymax - E.ymin) * 900];
const used = [], [qx, qy] = px(P.x, P.y); used.push([qx - 10, qy - 10, qx + 10, qy + 10]);
c.font = "15px sans-serif";
for (const s of found) {const [u, v] = px(s.x, s.y); const on = s.relation !== "off this road"; c.fillStyle = on ? "#000" : "#888"; c.fillRect(u - 4, v - 4, 8, 8); if (on) {const text = s.no + " " + s.kind + ", " + Math.abs(Math.round(s.alongFt)) + " ft " + s.side + (s.relation === "on this route" ? "" : " (" + s.relation + ")"), wd = c.measureText(text).width; let x = u + 12 + wd > 1195 ? u - 12 - wd : u + 12, y = v + 5;
  while (used.some(r => x < r[2] && x + wd > r[0] && y - 14 < r[3] && y + 4 > r[1])) y += 20; used.push([x, y - 14, x + wd, y + 4]); c.fillText(text, x, y);}}
const dot = (u, v, r, fill, label) => {c.beginPath(); c.arc(u, v, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = "#000"; c.stroke(); if (label) {c.fillStyle = "#000"; c.font = "bold 13px sans-serif"; c.textAlign = "center"; c.fillText(label, u, v + 5); c.textAlign = "left";}};
for (const j of junctions) {const [u, v] = px(j.x, j.y); dot(u, v, 10, "#fff", String(j.n));}
const [u, v] = px(P.x, P.y); dot(u, v, 9, "#fc0");
const t = main.name + " " + main.dir + ", " + main.county + ", LRS about " + here.m.toFixed(2);
c.fillStyle = "#fff"; c.fillRect(0, 0, 1200, HD); c.fillStyle = "#000"; c.font = "bold 18px sans-serif"; c.fillText(t, 10, 24); c.font = "14px sans-serif";
c.fillText("Red: this carriageway. Blue: other roads within " + H + " ft (" + ([...new Set(cand.slice(1).map(k => k.name))].join(", ") || "none") + ").", 10, 50); c.fillText("Grey: other state roads. Yellow: point. Squares: structures (direction served not determined).", 10, 72);
c.fillText("Numbers: junctions where two roads meet; result.junctions answers each movement there from road data.", 10, 94);
// 9b one close-up per junction, as the evidence for its answers, drawn from the road geometry itself: every road piece near the
// point in grey, each road meeting at the junction in its own colour, an arrow on each one-way piece in its drawn direction
const COL = ["#d0342c", "#1f5fbf", "#0a8f3c", "#a64ac9", "#e08a00", "#008b8b"];
const junctionPngs = junctions.map(j => {const hw = 260, hh = 195, k = doc.createElement("canvas"); k.width = 640; k.height = 520; const g = k.getContext("2d");
  const kx = (x, y) => [(x - (j.x - hw)) / (2 * hw) * 640, 40 + ((j.y + hh) - y) / (2 * hh) * 480];
  g.fillStyle = "#fff"; g.fillRect(0, 0, 640, 520); g.save(); g.beginPath(); g.rect(0, 40, 640, 480); g.clip();
  const stroke = (p, col, wd) => {g.strokeStyle = col; g.lineWidth = wd; g.lineCap = "round"; g.lineJoin = "round"; for (const path of p.paths) {g.beginPath(); path.forEach((q, m) => {const [x, y] = kx(q[0], q[1]); m ? g.lineTo(x, y) : g.moveTo(x, y);}); g.stroke();}};
  const arrow = (p, col) => {const v = p.paths.flat(); let d = 0, half = p.len / 2; for (let i = 1; i < v.length; i++) {const s = Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]); if (d + s >= half && s > 0) {const t = (half - d) / s, [x, y] = kx(v[i - 1][0] + t * (v[i][0] - v[i - 1][0]), v[i - 1][1] + t * (v[i][1] - v[i - 1][1])), [x2, y2] = kx(v[i][0], v[i][1]), [x1, y1] = kx(v[i - 1][0], v[i - 1][1]), a = Math.atan2(y2 - y1, x2 - x1);
    g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 12 * Math.cos(a), y + 12 * Math.sin(a)); g.lineTo(x + 8 * Math.cos(a + 2.4), y + 8 * Math.sin(a + 2.4)); g.lineTo(x + 8 * Math.cos(a - 2.4), y + 8 * Math.sin(a - 2.4)); g.closePath(); g.fill(); g.stroke(); return;} d += s;}};
  for (const p of pcs) stroke(p, "#b8b8b8", 2);
  const runsHere = [...new Set(J.find(q => q.x === j.x && q.y === j.y).at.map(e => e.p.run))];
  runsHere.forEach((r, i) => r.pieces.forEach(p => stroke(p, COL[i % COL.length], 6)));
  runsHere.forEach((r, i) => r.pieces.forEach(p => {if (p.one) arrow(p, COL[i % COL.length]);}));
  const [x, y] = kx(j.x, j.y); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = "#ffd400"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#111"; g.stroke(); g.restore();
  const cnt = a => j.movements.filter(m => m.answer === a).length;
  g.font = "bold 14px sans-serif"; g.fillStyle = "#000"; g.fillText("Junction " + j.n + " (" + Math.round(j.ftFromPoint) + " ft from the point): " + cnt("yes") + " yes, " + cnt("no") + " no, " + cnt("open") + " open. Arrows: one-way, as drawn", 8, 16);
  g.font = "12px sans-serif"; let lx = 8; runsHere.forEach((r, i) => {const s = r.id + " " + nm(r.pieces[0]); g.fillStyle = COL[i % COL.length]; g.fillRect(lx, 26, 14, 6); g.fillStyle = "#000"; g.fillText(s, lx + 18, 33); lx += g.measureText(s).width + 30;});
  g.strokeStyle = "#999"; g.lineWidth = 1; g.strokeRect(0.5, 40.5, 639, 479); g.fillStyle = "#555"; g.fillText("100 ft", 12, 508); g.fillRect(12, 511, 100 / (2 * hw) * 640, 3);
  return k.toDataURL("image/png");});
result.map = {bbox, href: ex.href, legend: lg.layers.map(l => ({id: l.layerId, items: l.legend.map(e => e.label)}))};
result.calls = client.trace.length;
return {png: cv.toDataURL("image/png"), junctionPngs};
}
