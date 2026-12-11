// The route editing behind the map (app/lib/editor.js) and the map's projection (app/lib/geo.js), in Node, on the
// workbench's saved scenario 1 network: snapping, following roads, control points with undo and redo, a course from
// the search as an editable route, selecting by polygon, avoiding roads, and the turn-by-turn text.
//
//   node tests/app/editor.test.mjs
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import {assemble, workbenchEngine} from "../../app/lib/engines.js";
import {snap, nearestRoad, routeBetween, legs, History, addPoint, movePoint, insertPoint, removePoint, removePoints, courseToPoints, selectIn, bansFor, directions, totalFt, pointInPolygon, subline, lineFt, dist, toGeoJSON, nearestLeg} from "../../app/lib/editor.js";
import {toLL, fromLL} from "../../app/lib/geo.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };
const src = await assemble(p => readFile(join(ROOT, p), "utf8"));
const eng = workbenchEngine(src.wb), g = await eng.graphFromEmbedded(); eng.G = g;
const ctx = {eng, g, cache: new Map()}, mi = ft => (ft / 5280).toFixed(2);

// ---- projection: NCDOT's own projection of the scenario 1 point (tests/fixtures/site/s1_incident.json)
const rec = JSON.parse(await readFile(join(ROOT, "tests/fixtures/site/s1_incident.json"), "utf8")).expected.point;
const back = fromLL(rec.lat, rec.lon), fwd = toLL(rec.x, rec.y);
ok(dist(back, [rec.x, rec.y]) < 5 && Math.abs(fwd[0] - rec.lat) < 2e-5 && Math.abs(fwd[1] - rec.lon) < 2e-5, `State Plane to latitude/longitude agrees with NCDOT's projection within ${dist(back, [rec.x, rec.y]).toFixed(1)} ft`);
const rt = fromLL(...toLL(2076207, 753492)); ok(dist(rt, [2076207, 753492]) < 0.01, "there and back gives the same point");

// ---- geometry
ok(pointInPolygon([1, 1], [[0, 0], [4, 0], [4, 4], [0, 4]]) && !pointInPolygon([5, 1], [[0, 0], [4, 0], [4, 4], [0, 4]]), "point in polygon");
const sl = subline([[0, 0], [10, 0], [10, 10]], 0.25, 0.75); ok(sl[0][0] === 5 && sl[sl.length - 1][1] === 5 && Math.abs(lineFt(sl) - 10) < 1e-9, "part of a line by fractions of its length");
ok(subline([[0, 0], [10, 0]], 0.8, 0.2)[0][0] === 8, "a part asked for backward runs backward");

// ---- snapping
const P = g.P, long = g.edges.filter(e => e.rf === 1).sort((a, b) => b.L - a.L)[0], mp = subline(long.pts, 0.5, 0.5)[0], q2 = subline(long.pts, 0.51, 0.51)[0], ux = (q2[0] - mp[0]) / dist(mp, q2), uy = (q2[1] - mp[1]) / dist(mp, q2);
const off = [mp[0] - uy * 12, mp[1] + ux * 12];
let s = snap(g, off, 40);
ok(s && s.kind === "road" && s.e === long && Math.abs(s.d - 12) < 0.5 && nearestRoad(g, s.p).d < 0.01, `a point 12 ft beside the carriageway snaps onto ${eng.nm(s.e)} (${s.kind}, ${s.d.toFixed(0)} ft)`);
ok(snap(g, off, 5) === null, "outside the tolerance nothing snaps");
const e0 = g.edges.find(e => e.c === "4" && e.L > 600), nearEnd = [e0.u.p[0] + 3, e0.u.p[1] + 3];
s = snap(g, nearEnd, 40); ok(s.kind === "node" && dist(s.p, e0.u.p) < 0.01, "near a road's end the snap is the junction itself");
s = snap(g, [P[0] + 12, P[1] + 9], 60, {points: [{p: [P[0] + 10, P[1] + 10], what: "a control point"}]});
ok(s.kind === "point" && s.ref.what === "a control point", "a listed point (control point, camera, sign) wins over the road");

// ---- following roads
const res = eng.search(new Set()), c1 = res.courses[0], mid = c1.steps.filter(x => x.e.rf !== 1);
const A = {e: mid[0].e, t: 0.5}, B = {e: mid[mid.length - 1].e, t: 0.5}, r = routeBetween(eng, A, B);
ok(r && r.steps[0].e === A.e && r.steps[r.steps.length - 1].e === B.e && Math.abs(lineFt(r.pts) - r.ft) < r.ft * 0.01, `follow roads from the exit ramp to the re-entry ramp: ${mi(r.ft)} mi, ${r.steps.length} road pieces, drawn length agrees`);
ok(r.steps.every(x => !x.e.closed) && r.steps.every((x, i) => i === 0 || x.from === r.steps[i - 1].to), "it never uses the closed stretch, and each piece starts where the last ended");
ok(r.steps.every(x => !x.e.one || x.from === x.e.u), "one-way roads are driven in their direction only");
const cw = g.edges.filter(e => e.rf === 1 && !e.closed).sort((a, b) => a.beg - b.beg), up = cw[0], dn = cw[cw.length - 1];
ok(routeBetween(eng, {e: dn, t: 0.5}, {e: up, t: 0.5}) === null || routeBetween(eng, {e: dn, t: 0.5}, {e: up, t: 0.5}).steps.every(x => x.e.rf !== 1 || x.e === dn || x.e === up), "there is no driving back up a one-way carriageway");
const same = routeBetween(eng, {e: e0, t: 0.2}, {e: e0, t: 0.7}); ok(Math.abs(same.ft - 0.5 * e0.L) < 1e-6 && same.steps.length === 1, "two points on one road: the piece between them");
const banned = new Set(r.steps.slice(1, -1).map(x => x.e.i)), r2 = routeBetween(eng, A, B, {banned});
ok(!r2 || (r2.ft > r.ft && r2.steps.slice(1, -1).every(x => !banned.has(x.e.i))), r2 ? `with those roads avoided it goes another way: ${mi(r2.ft)} mi` : "with those roads avoided there is no way");

// ---- a course as an editable route
for (const [k, c] of res.courses.entries()) {
  const wps = courseToPoints(eng, g, c), ls = legs(ctx, wps), got = ls.flatMap(l => l.steps.map(x => x.e)).filter((e, i, a) => e !== a[i - 1]), want = c.steps.filter(x => x.e.rf !== 1).map(x => x.e);
  ok(ls.every(l => l.kind === "road") && got.length === want.length && got.every((e, i) => e === want[i]), `course ${k + 1} (${mi(c.len)} mi) becomes ${wps.length} control points whose route is the course's own ${want.length} road pieces (${mi(totalFt(ls))} mi off the carriageway)`);
}
const wps0 = courseToPoints(eng, g, c1), text = directions(eng, legs(ctx, wps0));
ok(text.length === 6 && /^Take the ramp \(I 40 Exit 287 Ramp EB\)/.test(text[0]) && text.some(t => /^Turn left onto NE Maynard Rd \(NC 54\) for 1\.4 mi\.$/.test(t)) && /ramp \(Chapel Hill Rd To I 40 Ramp EB\)/.test(text[5]), "turn by turn, one turn per sentence: " + text.join(" "));

// ---- control points, undo and redo
const h = History([]);
h.set(addPoint(h.value, wps0[0].p, "road")); h.set(addPoint(h.value, wps0[wps0.length - 1].p, "road"));
const direct = totalFt(legs(ctx, h.value));
const c2pts = courseToPoints(eng, g, res.courses[1]), line1 = legs(ctx, wps0).flatMap(l => l.pts);
const other = c2pts.map(w => ({w, d: Math.min(...line1.map(q => dist(q, w.p)))})).sort((a, b) => b.d - a.d)[0].w;   // the point of course 2 farthest from course 1
h.set(insertPoint(h.value, 0, other.p));
const via = totalFt(legs(ctx, h.value));
ok(h.value.length === 3 && via > direct, `a point pulled onto another road lengthens the route: ${mi(direct)} to ${mi(via)} mi`);
h.undo(); ok(h.value.length === 2 && Math.abs(totalFt(legs(ctx, h.value)) - direct) < 1e-6 && h.canRedo, "undo takes it back");
h.redo(); ok(h.value.length === 3 && !h.canRedo, "redo brings it again");
h.set(movePoint(h.value, 1, wps0[2].p)); ok(dist(h.value[1].p, wps0[2].p) === 0, "a point is moved");
h.set(removePoint(h.value, 1)); ok(h.value.length === 2, "and removed");
h.undo(); h.undo(); h.undo(); h.undo(); h.undo(); ok(h.value.length === 0 && !h.canUndo, "undo runs back to the start");
ok(removePoints([1, 2, 3, 4].map(x => ({p: [x, x], mode: "road"})), [0, 2]).length === 2, "several points removed at once");
const lineLegs = legs(ctx, [{p: wps0[0].p, mode: "road"}, {p: [wps0[0].p[0] + 3000, wps0[0].p[1]], mode: "line"}]);
ok(lineLegs[0].kind === "line" && Math.abs(lineLegs[0].ft - 3000) < 1e-6 && /drawn line/.test(directions(eng, lineLegs)[0]), "a straight-line leg is a straight line, and the text says so");
const far = legs(ctx, [{p: wps0[0].p, mode: "road"}, {p: [wps0[0].p[0] + 900000, wps0[0].p[1]], mode: "road"}]);
ok(far[0].kind === "gap" && /more than 500 ft/.test(far[0].why), "a follow-roads point far from any loaded road is marked as not a road route: " + far[0].why);
ok(legs({eng, g: null}, wps0)[0].kind === "gap", "with no roads loaded a follow-roads leg is marked, not guessed");
ok(nearestLeg(legs(ctx, wps0), wps0[2].p).d < 1, "the leg nearest a point is found (to insert a point on the line)");

// ---- selecting by polygon, and avoiding what is selected
const m = wps0[3].p, poly = [[m[0] - 1500, m[1] - 1500], [m[0] + 1500, m[1] - 1500], [m[0] + 1500, m[1] + 1500], [m[0] - 1500, m[1] + 1500]];
const sel = selectIn(g, poly, wps0);
ok(sel.edges.length > 0 && sel.wps.includes(3), `a polygon selects ${sel.edges.length} road pieces, ${sel.cams.length} camera(s), ${sel.signs.length} sign(s) and control point(s) ${sel.wps.map(i => i + 1).join(", ")}`);
const res2 = eng.search(bansFor(g, sel.edges)), used = new Set(sel.edges);
ok(res2.courses.every(c => c.steps.every(x => !used.has(x.e.i))) && (res2.courses.length === 0 || res2.courses[0].sig !== c1.sig), `the search avoiding them: ${res2.courses.length} course(s)${res2.courses.length ? ", first " + mi(res2.courses[0].len) + " mi via " + res2.courses[0].mainNames.join(" > ") : ""}`);
const gj = toGeoJSON({wps: wps0, legs: legs(ctx, wps0), ft: 1, text}, toLL);
ok(gj.features[0].geometry.type === "LineString" && gj.features.length === wps0.length + 1 && Math.abs(gj.features[0].geometry.coordinates[0][0] + 78.8) < 0.3, "the detour exports as GeoJSON in longitude, latitude");

console.log(fail ? `${fail} of ${n} FAILED` : `ALL PASS ${n}`);
process.exit(fail ? 1 : 0);
