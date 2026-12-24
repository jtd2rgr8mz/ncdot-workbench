// Geometry map: the GeoJSON download says how to draw each feature (22 Dec 2026, L133, Austin: "advanced features like
// marker-symbol ... stroke colors"). Offline. The same features are drawn on the previous page and the new one:
//  1. the exports are the same apart from the added simplestyle 1.1.0 values; 2. every feature the page draws has valid values: points a
//  size and hex color (cameras and signs an icon), lines a stroke, areas a stroke and fill; 3. pasted GeoJSON keeps its own; 4. no page errors.
//   node tests/geometry_map/geojson_style.test.js <previous page> <new page>   (npm test: tests/reference/earlier_ncdot_geometry_map_offline.html, the 19 Dec page 293cd3d3…)
const path = require("path"), { chromium } = require("playwright"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const NAMES = ["marker-symbol", "marker-size", "marker-color", "stroke", "stroke-width", "stroke-opacity", "fill", "fill-opacity"];
(async () => { const b = await chromium.launch(), out = [], errs = [];
  for (const f of process.argv.slice(2, 4)) { const p = await b.newPage(); p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort()); await p.goto("file://" + path.resolve(f));
    out.push(JSON.parse(await p.evaluate(() => {
      drawSegments([["1", 35.78], ["4", 35.79], ["80", 35.80]].map(([c, y], i) => ({ attributes: { OBJECTID: i, RouteClass: c, RouteID: "10000040092", BeginMp1: 0, EndMp1: 1 }, geometry: { paths: [[[-78.7, y], [-78.69, y]]] } })), { wkid: 4326 }, null);
      Object.keys(DEVICE_LAYERS).forEach((k, i) => dot([35.77, -78.7 + i / 100], DEVICE_COLORS[k], 5, DEVICE_LAYERS[k], { Name: k })); dot([35.76, -78.7], "#ffeb3b", 8, "Input point", {});
      const paste = d => { document.getElementById("paste").value = JSON.stringify(d); drawPasted(); }, sr = { wkid: 4326 };
      paste({ features: [{ attributes: { a: 1 }, geometry: { paths: [[[-78.7, 35.7], [-78.6, 35.7]]] } }, { attributes: { a: 2 }, geometry: { rings: [[[-78.7, 35.6], [-78.7, 35.7], [-78.6, 35.7], [-78.7, 35.6]]] } }], spatialReference: sr });
      paste({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [-78.7, 35.7] }, properties: { "marker-color": "#123456", own: true } }] });
      return geojsonText(); }))); }
  const [o, n] = out, strip = f => { const q = Object.assign({}, f.properties); if (!q.own) NAMES.forEach(k => delete q[k]); return JSON.stringify([f.geometry, q]); };
  ok(o.features.length === n.features.length && o.features.every((f, i) => strip(f) === strip(n.features[i])), n.features.length + " features, the same as the previous page's apart from the styles");
  const hex = v => /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(v), unit = v => v > 0 && v <= 1;
  const wrong = n.features.filter(f => !f.properties.own).filter(f => { const q = f.properties, t = f.geometry.type; return t === "Point" ? !(["small", "medium", "large"].includes(q["marker-size"]) && hex(q["marker-color"])) : !(hex(q.stroke) && q["stroke-width"] > 0 && unit(q["stroke-opacity"]) && (!/Polygon/.test(t) || hex(q.fill) && unit(q["fill-opacity"]))); });
  ok(!wrong.length, "valid style values on every feature the page draws" + (wrong[0] ? " " + JSON.stringify(wrong[0]) : ""));
  const sym = l => n.features.filter(f => f.properties.layer === l).map(f => f.properties["marker-symbol"]).join(); ok(sym("Devices: cameras") === "attraction" && sym("Devices: message signs") === "information", "cameras and message signs have icons");
  const own = n.features.find(f => f.properties.own).properties; ok(own["marker-color"] === "#123456" && !("marker-size" in own), "pasted GeoJSON keeps its own style");
  ok(!errs.length, "no page errors" + (errs[0] || "")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0); })();
