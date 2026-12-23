// The workbench's GeoJSON export (21 Dec 2026, Austin: "allowing a standard GeoJSON export as an other non-novel export
// option"; it "shouldn't remove any existing functionality"). On the network stored in the page, offline:
//  1. the datum step gives NCDOT's own outSR 4326 answer for a road point read live on 10 Dec, and the polyline bridge's (an independent
//     implementation checked on NCDOT's server) for 41 more, within 0.05 ft;
//  2. for each of the ten scenarios, and one operator incident on NC-540, the export meets RFC 7946 (types, longitude
//     first, lines of 2 or more positions, no crs member) and every property is text, a number, true/false or null;
//  3. it holds what the workbench's own JSON holds: the incident with its RouteID and measure, a closure line at the
//     incident, one detour line per course with the same miles and turns, the same signs, cameras and shortest routes;
//  4. each detour_road piece has a RouteID, county and measures, and the measures span the piece's length;
//  5. the buttons: Copy, Share and KMZ are still there; GeoJSON saves a .geojson file that parses to the same features;
//  6. traced routes, and a saved view (no network), export too;
//  7. every feature has a title and valid simplestyle 1.1.0 values (22 Dec, Austin: "advanced features like marker-symbol"):
//     points an icon, size and color, lines a stroke; the incident, closure, signs and cameras each look different.
// Usage: node geojson_workbench.test.js <workbench page> [folder to keep the files in]
const {chromium} = require("playwright"), path = require("path"), fs = require("fs");
const page_ = process.argv[2], keep = process.argv[3]; if (keep) fs.mkdirSync(keep, {recursive: true});
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const LIVE = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/roaddata/ncdot_2264_to_4326_2026-12-10.json"), "utf8"));
const MAKI = ["road-accident", "caution", "information", "attraction", "circle", "cross", "marker"];   // Maki 8.2.0 icon names in use
const styled = f => { const q = f.properties, hex = v => /^#[0-9a-f]{6}$/.test(v), has = k => k in q, mk = ["marker-symbol", "marker-size", "marker-color"], sk = ["stroke", "stroke-width", "stroke-opacity"];
  return !!q.title && (f.geometry && f.geometry.type === "LineString" ? hex(q.stroke) && q["stroke-width"] > 0 && q["stroke-opacity"] > 0 && q["stroke-opacity"] <= 1 && !mk.some(has)
    : (MAKI.includes(q["marker-symbol"]) || /^[a-z0-9]$/.test(q["marker-symbol"])) && ["small", "medium", "large"].includes(q["marker-size"]) && hex(q["marker-color"]) && !sk.some(has)); };
function check(g) { const bad = [], pos = c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && c[0] > -84.5 && c[0] < -75 && c[1] > 33.5 && c[1] < 36.8;
  if (g.type !== "FeatureCollection" || Object.keys(g)[0] !== "type" || "crs" in g || !g.features.length) bad.push("collection");
  g.features.forEach((f, i) => { const t = f.geometry && f.geometry.type, c = t && f.geometry.coordinates; if (f.type !== "Feature" || !f.properties) bad.push(i + " feature");
    if (!(t === "Point" ? pos(c) : t === "LineString" && c.length > 1 && c.every(pos))) bad.push(i + " " + t + " geometry");
    if (!styled(f)) bad.push(i + " style " + JSON.stringify(f.properties)); Object.entries(f.properties).forEach(([k, v]) => { if (!(v === null || ["string", "boolean"].includes(typeof v) || Number.isFinite(v)) || /undefined|NaN|\[object/.test(String(v))) bad.push(i + " " + k + " = " + v); }); });
  return bad; }
const feet = c => { let s = 0; for (let i = 1; i < c.length; i++) s += Math.hypot((c[i][0] - c[i - 1][0]) * 365221 * Math.cos(c[i][1] * Math.PI / 180), (c[i][1] - c[i - 1][1]) * 364000); return s; };
(async () => { const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1366, height: 768}, acceptDownloads: true}), p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await ctx.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); const wait = i => p.waitForFunction(i => window.__t && window.__t.G && window.__t.G.scen.id === i + 1 && window.__t.G.source === "store" && window.__t.RESULT, i, {timeout: 120000}); await wait(0);
  const off = await p.evaluate(P => Math.max(...P.map(([x, y, lat, lon]) => { const w = window.__t.gjPos([x, y]); return Math.hypot((w[1] - lat) * 364000, (w[0] - lon) * 365221 * Math.cos(lat * Math.PI / 180)); })), LIVE.live.concat(LIVE.bridge));
  ok(LIVE.bridge.length === 41 && off < 0.05, "the WGS84 step: within " + off.toFixed(3) + " ft of NCDOT's own 4326 answer (1 live point) and of the polyline bridge (41 points)");
  const get = () => p.evaluate(() => ({g: window.__t.resultGeoJSON(), j: window.__t.resultJSON(), P: window.__t.G ? window.__t.gjPos(window.__t.G.P) : null}));
  const one = (r, name) => { const {g, j} = r, by = l => g.features.filter(f => f.properties.layer === l), bad = check(g), inc = by("incident"), d = by("detour"), roads = by("detour_road");
    if (keep) fs.writeFileSync(path.join(keep, name + ".geojson"), JSON.stringify(g));
    const p0 = inc[0].properties, pl = j.plan, ncam = (pl.cameras.verify ? 1 : 0) + pl.cameras.verifyAlso.length + pl.cameras.queue.length + (pl.cameras.downstream ? 1 : 0);
    const near = by("closure").some(f => f.geometry.coordinates.some((c, i, a) => i && Math.abs(feet([a[i - 1], inc[0].geometry.coordinates]) + feet([inc[0].geometry.coordinates, c]) - feet([a[i - 1], c])) < 2));
    const same = inc.length === 1 && p0.route_id === j.scenario.routeId && p0.lrs_measure === j.scenario.lrs && !!p0.county && !!p0.direction && by("closure").length > 0 && near
      && d.length === j.courses.length && d.every((f, i) => f.properties.miles === j.courses[i].miles && f.properties.turns === j.courses[i].turns && f.properties.sign === j.courses[i].sign && Math.abs(feet(f.geometry.coordinates) / 5280 - f.properties.miles_off_route) < 0.01 * f.properties.miles_off_route + 0.02)
      && by("message_sign").length === pl.signs.length && by("camera").length === ncam && by("shortest_route").length === (j.quick ? (j.quick.shortest ? 1 : 0) + (j.quick.second ? 1 : 0) : 0);
    const mp = roads.filter(f => { const q = f.properties; return !(/^\d{11}$/.test(q.route_id) && q.county && q.mp_from != null && Math.abs(Math.abs(q.mp_to - q.mp_from) - q.miles) < 0.03 + 0.02 * q.miles); });
    ok(!bad.length && same && !mp.length, `${name}: ${g.features.length} features (${d.length} detours in ${roads.length} road pieces, ${by("closure").length} closure, ${by("message_sign").length} signs, ${by("camera").length} cameras), valid and the same as the JSON` + (bad.length ? " BAD " + bad.slice(0, 4) : "") + (same ? "" : " NOT THE SAME near=" + near) + (mp.length ? " MEASURES " + mp.length + " " + JSON.stringify(mp[0].properties) : "")); };
  for (let i = 0; i < 10; i++) { if (i) { await p.evaluate(i => window.__t.loadStored(i), i); await wait(i); } await p.waitForTimeout(100); one(await get(), "scenario_" + (i + 1)); }
  const lk = await get(), look = l => { const f = lk.g.features.find(f => f.properties.layer === l), q = f && f.properties; return q && (q.stroke ? q.stroke + " " + q["stroke-width"] : q["marker-symbol"] + " " + q["marker-size"] + " " + q["marker-color"]); };
  const L = ["incident", "closure", "detour", "message_sign", "camera"].map(l => l + " " + look(l)); ok(look("incident") === "road-accident large #de08c2" && look("closure") === "#d01010 8" && /^information /.test(look("message_sign")) && /^attraction /.test(look("camera")) && new Set(lk.g.features.filter(f => f.properties.layer === "detour").map(f => f.properties.stroke)).size === lk.j.courses.length, "styles: " + L.join(", ") + "; each detour its own color");
  const own = await p.evaluate(async () => { const t = window.__t, w = await t.placeWords("NC-540 EB at NC-54"), o = w.found[0]; t.addIncident({rid: o.rid, lrs: o.lrs, county: o.county, route: o.route, dir: o.dir, mm: o.mm, place: o.place, against: o.against, what: "Test crash", lanes: "2 of 3", from: o.how}, false); return t.SCEN.length - 1; });
  await p.evaluate(i => window.__t.loadStored(i), own); await wait(own); const o = await get(); one(o, "nc540_at_nc54");
  const ip = o.g.features[0].properties; ok(ip.operator_incident && ip.route === "NC-540" && ip.what === "Test crash" && ip.lanes === "2 of 3", "an operator's incident carries its route, what happened and lanes");
  // 5
  const before = await p.evaluate(() => [...document.querySelectorAll("#out .xrow button")].map(x => x.id)); ok(["xCopy", "xShare", "xKmz", "xGeo"].every(x => before.includes(x)), "Copy, Share, KMZ and GeoJSON buttons: " + before.join(", "));
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#xGeo")]), f = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  ok(/^detour_s\d+_[\d-]+\.geojson$/.test(dl.suggestedFilename()) && f.features.length === o.g.features.length && !check(f).length, "the button saves " + dl.suggestedFilename());
  for (const [id, ext] of [["xShare", "json"], ["xKmz", "kmz"]]) { const [d2] = await Promise.all([p.waitForEvent("download"), p.click("#" + id)]); ok(d2.suggestedFilename().endsWith("." + ext), "#" + id + " still saves " + d2.suggestedFilename()); }
  // 6
  const tr = await p.evaluate(() => { const t = window.__t, G = t.G, c = t.RESULT.courses[0].steps.filter(x => x.e.rf !== 1), pt = e => e.pts[Math.floor(e.pts.length / 2)], A = c[1] || c[0], B = c[c.length - 2] || c[c.length - 1];
    t.ROUTE.a = Object.assign(t.nearestEdge(pt(A.e)), {p: pt(A.e)}); t.ROUTE.b = Object.assign(t.nearestEdge(pt(B.e)), {p: pt(B.e)}); t.routeAB(); const g = t.resultGeoJSON(), n = l => g.features.filter(f => f.properties.layer === l).length; return {g, r: n("traced_route"), s: n("traced_route_stop"), t: n("traced_route_turn"), want: t.ROUTE.res.turns.length}; });
  ok(tr.r === 1 && tr.s === 2 && tr.t === tr.want && !check(tr.g).length, `a traced route: 1 line, 2 stops, ${tr.t} turns`);
  await p.evaluate(() => window.__t.showSaved(1, "")); await p.waitForFunction(() => window.__t.SV); await p.waitForTimeout(200);
  const sv = await p.evaluate(() => window.__t.resultGeoJSON()); ok(!check(sv).length && sv.features[0].properties.layer === "incident" && sv.features.some(f => f.properties.layer === "shortest_route"), "a saved view exports its incident and shortest routes (" + sv.features.length + " features)");
  ok(!errs.length, "no page errors" + (errs.length ? ": " + errs[0] : "")); await b.close(); console.log(fail ? fail + " failed" : "all passed"); process.exit(fail ? 1 : 0); })();
