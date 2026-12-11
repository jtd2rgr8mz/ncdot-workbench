// The single-file app (app/dist/ncdot_operator_app.html), opened from disk with every outside request refused, in Demo
// mode: one incident carried through the one interface (Where, What, Rules, Detour, Signs and cameras, Log), the map
// editing done with the pointer (draw, snap, drag, pull the line, remove, undo, polygon select, avoid), everything kept
// across a reload, and the app's courses, sign plan and log text compared with the two pages' own.
//
//   node tests/app/app.test.js [<app.html>] [<out dir>] [<workbench page>] [<incident log page>]   (build it first: npm run build:app)
//
// Exit 0 only if all pass.
const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), {pathToFileURL} = require("url");
const HERE = path.resolve(__dirname, "../.."), FILE = path.resolve(process.argv[2] || path.join(HERE, "app/dist/ncdot_operator_app.html")), OUT = process.argv[3];
const WB = path.resolve(process.argv[4] || path.join(HERE, "tests/reference/ncdot_detour_workbench.html")), LOG = path.resolve(process.argv[5] || path.join(HERE, "tests/reference/tmc_incident_log.html"));
let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };

(async () => {
  const html = fs.readFileSync(FILE, "utf8"), top = html.replace(/<script>window\.__APP_DATA = .*?;<\/script>/s, "");
  ok(!/<script[^>]+src=|<link[^>]+href=|<iframe/i.test(top), `one file: nothing loaded from elsewhere and no page in a frame (${(html.length / 1e6).toFixed(2)} MB)`);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true}), page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(e.message));
  const asked = [];
  await ctx.route(/^https?:/, r => { asked.push(r.request().url()); return r.abort(); });
  const shot = async name => { if (OUT) { fs.mkdirSync(OUT, {recursive: true}); await page.waitForTimeout(350); await page.screenshot({path: path.join(OUT, name + ".png")}); } };
  const A = f => page.evaluate(f), text = sel => page.textContent(sel).then(t => t.replace(/\s+/g, " ").trim()).catch(() => "");
  const step = async s => { await page.click(`[data-step=${s}]`); await page.waitForSelector(`[data-testid=step-${s}]`); };
  const scr = p => page.evaluate(q => window.__app.mapView.scr(q), p);
  const settle = () => page.waitForTimeout(450);   // the map's zoom animation
  await page.goto(pathToFileURL(FILE).href);
  ok(await page.inputValue("#mode") === "demo", "starts in Demo mode");
  ok(await page.$$eval("#tools [data-tool]", b => b.length) === 6 && await page.$$eval("[data-screen], nav#tabs", b => b.length) === 0, "one interface: a map with its tools and one panel, no separate screens");

  // ---- 0. first opening: a working map at once
  await page.waitForFunction(() => window.__app.graph && window.__app.net.result && window.__app.step === "detour", null, {timeout: 60000}); await settle(); await settle();
  ok(await A(() => window.__app.incidents.length === 1 && window.__app.step === "detour") && await page.$$eval("[data-course]", c => c.length) === 2 && await page.$$eval(".mk.inc", m => m.length) === 1,
    "opened for the first time, scenario 1 is already on the map with its roads and its two courses: nothing to set up before using the map");
  ok(/can't be reached/.test(await text("#tilemsg")) && await page.$$eval(".shield", x => x.length) > 0 && await page.$eval("#mapwrap", m => m.classList.contains("ownmap")),
    "with the background tiles refused, the map is drawn from NCDOT's road data (road classes, route shields, names when zoomed in), and a note says why: " + await text("#tilemsg"));
  // a course is picked on the map itself
  const c2line = await A(() => { const a = window.__app, c = a.net.result.courses[1], own = c.steps.filter(x => x.e.rf !== 1 && !a.net.result.courses[0].steps.some(y => y.e === x.e)), e = own[Math.floor(own.length / 2)].e; return e.pts[Math.floor(e.pts.length / 2)]; });
  let cc = await scr(c2line); await page.mouse.click(cc[0], cc[1]);
  ok(await A(() => window.__app.selCourse) === 1 && /on/.test(await page.getAttribute("[data-course='1']", "class")), "clicking a course's line on the map picks that course");
  await page.click("[data-course='0']");
  // the incident can be put anywhere along the saved carriageway with the Place incident tool, with no connection
  const up = await A(() => { const g = window.__app.graph, e = g.edges.filter(x => x.rf === 1).sort((x, y) => Math.abs((x.beg + x.end) / 2 - (g.lrs - 1)) - Math.abs((y.beg + y.end) / 2 - (g.lrs - 1)))[0]; return {p: e.pts[Math.floor(e.pts.length / 2)], lrs: g.lrs}; });
  await page.evaluate(p => window.__app.mapView.focus(p, 15), up.p); await settle();
  await page.keyboard.press("i"); let pc = await scr(up.p); await page.mouse.move(pc[0] + 4, pc[1] + 3); await page.mouse.click(pc[0] + 4, pc[1] + 3);
  await page.waitForFunction(l => window.__app.graph && Math.abs(window.__app.graph.lrs - l) > 0.5, up.lrs, {timeout: 20000});
  const moved = await A(() => { const a = window.__app, g = a.graph; return {lrs: g.lrs, closed: g.edges.filter(e => e.closed).length, courses: a.net.result.courses.map(c => (c.len / 5280).toFixed(2)), where: a.inc.where.lrs}; });
  ok(Math.abs(moved.lrs - moved.where) < 0.01 && moved.closed > 0 && moved.lrs < up.lrs - 0.5, `Place incident, clicked a mile upstream: the incident, the closed stretch and the search move there (milepost ${up.lrs} to ${moved.lrs.toFixed(2)}; courses now ${moved.courses.join(", ") || "none"} mi)`);
  // ---- 1. where: the site lookup, from the ten scenarios
  await step("where");
  ok(await page.$$eval("#iscen option", o => o.length) === 11, "the workbench's ten scenarios are offered as starting points");
  await page.selectOption("#iscen", "0");
  await page.waitForFunction(() => window.__app.incidents.length === 2 && window.__app.inc.site && window.__app.graph, null, {timeout: 60000});
  await step("where");
  await page.waitForSelector("[data-testid=where]", {timeout: 60000});
  const where = await text("[data-testid=where]");
  ok(/I-40/.test(where) && /Eastbound/.test(where) && /Wake County/.test(where), `Where: ${(await text("#iwstatus"))} ${where.slice(0, 80)}`);
  const jn = await page.$$eval("[data-testid=junction]", d => d.length), moves = await A(() => window.__app.inc.site.junctions.reduce((s, j) => s + j.movements.length, 0));
  ok(jn > 0 && moves > 0 && await page.$$eval(".mk.jn", m => m.length) === jn, `the site's ${jn} junction(s) are listed with ${moves} movement(s) answered, and drawn on the map`);
  await page.waitForFunction(() => window.__app.graph, null, {timeout: 20000});
  ok(await A(() => window.__app.graph.edges.length) === 863 && await page.$$eval(".mk.inc", m => m.length) === 1, "the roads around it load by themselves (863 pieces, the workbench's saved network), with the incident on the map");
  await shot("1_where");

  // ---- 2. what
  await step("what");
  await page.selectOption("#isrc", "SHP");
  ok(/VERIFIED/.test(await text("[data-testid=confirmation]")), "SHP, no unit on scene: " + await text("[data-testid=confirmation]"));
  await page.check("#iunit");
  ok(/CONFIRMED/.test(await text("[data-testid=confirmation]")), "with a unit on scene: confirmed");
  await page.fill("#itotal", "3"); await page.dispatchEvent("#itotal", "change");
  const laneNames = await page.$$eval("[data-lane]", b => b.map(x => x.textContent));
  ok(laneNames.join("|") === "Left Shoulder|Inner Left|Center|Inner Right|Right Shoulder", "3 lanes: the incident log's lane names: " + laneNames.join(", "));
  await page.click("[data-lane=L0]"); await page.click("[data-lane=L1]");
  ok(/^2 of 3 lanes closed/.test(await text("[data-testid=lanecount]")), "two lanes clicked: " + await text("[data-testid=lanecount]"));
  const exits = await page.$$eval("#iexit option", o => o.map(x => [x.value, x.textContent]));
  const e289 = exits.find(o => /^Exit 289 /.test(o[1]));
  ok(!!e289 && exits.every(o => !o[0] || /\|Wake$/.test(o[0])), `the exit list is the incident log's, for I-40 East in Wake County (${exits.length - 1} exits): ${e289 && e289[1]}`);
  await page.selectOption("#iexit", e289[0]);
  const cross = await page.inputValue("#icross");
  ok(/Wade Avenue/.test(cross) && !/^To /.test(cross), "choosing the exit fills the cross street from the exit list: " + cross);

  // ---- 3. rules
  await step("rules");
  let tims = await text("[data-testid=tims]");
  ok(/Vehicle Accident/.test(tims) && /HIGH/.test(tims) && /Lanes Closed/.test(tims) && tims.includes(`2 of 3 lanes are closed near ${cross} (Exit 289) due to a crash.`), "TIMS draft: " + tims.slice(0, 190));
  await step("what"); await page.click("[data-lane=L2]");
  await page.fill("#iroad", "150"); await page.dispatchEvent("#iroad", "change"); await page.check("[data-feat=overturnedCommercial]");
  await step("rules");
  ok(/MAJOR/.test(await text("[data-testid=rule-class]")) && /DETOUR/.test(await text("[data-testid=rule-route]")) && /YES/.test(await text("[data-testid=rule-alert]")), "all 3 lanes for 150 min with an overturned truck: major, a detour, a Special Alert");
  ok(/ConditionRoad ClosedCopy/.test(await text("[data-testid=tims]")) && !/with Detour/.test(await text("[data-testid=tims]")), "condition Road Closed, with no detour yet");

  // ---- 4. detour: the workbench's course search, in the app
  await step("detour");
  await page.waitForSelector("[data-testid=courses]");
  const courses = await A(() => window.__app.net.result.courses.map(c => ({mi: (c.len / 5280).toFixed(2), turns: c.turns, unc: c.unc, ns: c.ns, legs: c.legs.map(l => l.nm)})));
  ok(courses.map(c => c.mi).join(",") === "8.70,9.22", "courses: " + courses.map(c => c.mi).join(" then ") + " mi (the decided result for scenario 1)");
  await page.click("[data-use='0']"); await page.waitForSelector("[data-testid=turns]"); await settle();
  const turns = await page.$$eval("[data-testid=turns] li", l => l.map(x => x.textContent));
  const base = await A(() => ({n: window.__app.route.wps.length, ft: window.__app.route.ft, kinds: window.__app.route.legs.map(l => l.kind).join("")}));
  ok(turns.length === 6 && /Harrison/.test(turns.join(" ")) && base.n === 6 && Math.abs(base.ft / 5280 - 5.14) < 0.01, `course 1 used as the detour: ${(base.ft / 5280).toFixed(2)} mi, ${base.n} control points, ${turns.length} sentences: ${turns[3]}`);
  ok(await page.$$eval(".mk.wp", m => m.length) === 6 && await page.$$eval("path.routeline", m => m.length) === 5, "the detour is on the map with its control points");
  await shot("2_detour");
  await step("rules");
  tims = await text("[data-testid=tims]");
  ok(/Road Closed with Detour/.test(tims) && /DetourTake the ramp/.test(tims), "with the detour set, the TIMS condition is Road Closed with Detour and the detour text is offered");
  await step("detour");

  // ---- 5. editing on the map
  const route = () => A(() => ({n: window.__app.route.wps.length, ft: Math.round(window.__app.route.ft), wps: window.__app.route.wps.map(w => w.p), kinds: window.__app.route.legs.map(l => l.kind), text: window.__app.route.text.length}));
  // drag a control point onto another road: the route follows
  let r0 = await route();
  const tgt = await A(() => { const a = window.__app, g = a.graph, e = g.edges.find(x => /Cary Towne|Walnut|Reedy Creek|Trinity|Weston|Evans/i.test(x.sn) && x.c !== "1" && x.L > 800 && !x.one) || g.edges.find(x => x.c === "4" && x.L > 1500 && !a.route.legs.some(l => l.steps && l.steps.some(s => s.e === x))); const p = e.pts[Math.floor(e.pts.length / 2)]; return {p, name: a.eng.nm(e)}; });
  await A(() => { window.__app.mapView.fit(); }); await settle();
  let from = await scr(r0.wps[3]), to = await scr(tgt.p);
  await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, {steps: 4}); await page.mouse.move(to[0] + 3, to[1] + 2, {steps: 4});
  const snapped = await text("#hint");
  await page.mouse.up(); await settle();
  let r1 = await route();
  const onRoad = await A(() => { const a = window.__app, w = a.route.wps[3].p; let d = 1e9; for (const e of a.graph.edges) for (const q of e.pts) d = Math.min(d, Math.hypot(q[0] - w[0], q[1] - w[1])); return d; });
  ok(r1.n === 6 && r1.ft !== r0.ft && /snapped to/.test(snapped) && onRoad < 200, `a control point dragged to ${tgt.name}: "${snapped}", the detour goes ${(r0.ft / 5280).toFixed(2)} to ${(r1.ft / 5280).toFixed(2)} mi through it`);
  await shot("3_dragged");
  await page.keyboard.press("Control+z");
  ok((await route()).ft === r0.ft, "Ctrl+Z puts it back");
  await page.keyboard.press("Control+y");
  ok((await route()).ft === r1.ft, "Ctrl+Y does it again");
  await page.click("#undo");
  // pull the line itself: a new control point where it was grabbed
  const midLeg = await A(() => { const l = window.__app.route.legs[2].pts; return l[Math.floor(l.length / 2)]; });
  from = await scr(midLeg);
  await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move(from[0] + 40, from[1] - 60, {steps: 5}); await page.mouse.up(); await settle();
  r1 = await route();
  ok(r1.n === 7, `the detour line pulled aside: a new control point is made on it (${r1.n} points, ${(r1.ft / 5280).toFixed(2)} mi)`);
  // right-click removes a point
  const at3 = await scr(r1.wps[3]);
  await page.mouse.click(at3[0], at3[1], {button: "right"}); await settle();
  ok((await route()).n === 6, "right-click on a control point removes it");
  // click a point, Delete
  r1 = await route(); const at2 = await scr(r1.wps[2]);
  await page.mouse.click(at2[0], at2[1]);
  ok(/1 control point/.test(await text("#selbar")), "a clicked control point is selected: " + await text("#selbar"));
  await page.keyboard.press("Delete");
  ok((await route()).n === 5, "Delete removes the selected point");
  const sameAs0 = async () => JSON.stringify((await route()).wps) === JSON.stringify(r0.wps);
  let undone = 0; for (; undone < 8 && !(await sameAs0()); undone++) await page.keyboard.press("Control+z");
  ok(await sameAs0(), `undo, step by step (${undone} steps), returns to the course as chosen`);

  // draw: clear, then click points; snapping, and Alt for a free point
  await page.click("#rclear");
  ok((await route()).n === 0 && await page.$$eval(".mk.wp", m => m.length) === 0, "Clear the detour removes it (undo can bring it back)");
  await page.keyboard.press("r");
  ok(await page.getAttribute("#map", "data-tool") === "route", "R picks the Draw detour tool");
  const near = await A(() => { const a = window.__app, g = a.graph, e = g.edges.filter(x => x.c === "4" && x.L > 2500 && !x.one)[3], q = (t) => { const i = Math.floor(e.pts.length * t); return e.pts[i]; }; return {a: q(0.25), b: q(0.75), name: a.eng.nm(e)}; });
  await A(() => { window.__app.mapView.map.setZoom(15, {animate: false}); }); await page.evaluate(p => window.__app.mapView.focus(p, 15), near.a); await settle();
  let c = await scr(near.a); await page.mouse.move(c[0] + 6, c[1] + 5); await page.mouse.click(c[0] + 6, c[1] + 5);
  c = await scr(near.b); await page.mouse.move(c[0] - 5, c[1] + 6); await page.mouse.click(c[0] - 5, c[1] + 6); await settle();
  r1 = await route();
  const offRoad = await page.evaluate(() => { const a = window.__app; return a.route.wps.map(w => { let d = 1e9; for (const e of a.graph.edges) for (let i = 1; i < e.pts.length; i++) { const p = e.pts[i - 1], q = e.pts[i], dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((w.p[0] - p[0]) * dx + (w.p[1] - p[1]) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(p[0] + t * dx - w.p[0], p[1] + t * dy - w.p[1])); } return d; }); });
  ok(r1.n === 2 && r1.kinds[0] === "road" && offRoad.every(d => d < 0.2) && r1.text > 0, `two clicks a few pixels off ${near.name} snap onto the road and are joined along it (${(r1.ft / 5280).toFixed(2)} mi, points ${offRoad.map(d => d.toFixed(1)).join(" and ")} ft from the road)`);
  await page.keyboard.press("f");
  c = await scr(near.b); await page.keyboard.down("Alt"); await page.mouse.move(c[0] + 90, c[1] - 70); await page.mouse.click(c[0] + 90, c[1] - 70); await page.keyboard.up("Alt"); await settle();
  r1 = await route();
  ok(r1.n === 3 && r1.kinds[1] === "line", "F switches to straight lines, and with Alt held the point is placed freely: a straight leg");
  await page.keyboard.press("f"); await page.keyboard.press("Backspace");
  ok((await route()).n === 2, "Backspace takes off the last point while drawing");
  await shot("4_drawn");
  await page.keyboard.press("Escape");
  for (let i = 0; i < 10 && !(await sameAs0()); i++) await page.keyboard.press("Control+z");
  ok(await sameAs0(), "undo runs back through the drawing and the clearing to the chosen course");

  // polygon selection, and avoiding what is selected
  await A(() => { window.__app.mapView.fit(); }); await settle();
  const m = await A(() => { const a = window.__app, s = a.net.result.courses[0].steps.find(x => /Maynard/.test(x.e.sn)); return s.e.pts[Math.floor(s.e.pts.length / 2)]; });
  await page.keyboard.press("p");
  const mc = await scr(m), corners = [[-45, -45], [45, -45], [45, 45], [-45, 45]];
  for (const [dx, dy] of corners) await page.mouse.click(mc[0] + dx, mc[1] + dy, {delay: 20});
  await page.keyboard.press("Enter");
  const sel = await text("#selbar");
  ok(/road piece/.test(sel) && /Avoid these roads/.test(sel), "a polygon drawn around NE Maynard Rd selects what is inside: " + sel);
  await shot("5_selected");
  await page.click("#sAvoid"); await page.waitForTimeout(200);
  const after = await A(() => ({av: window.__app.avoided.length, courses: window.__app.net.result.courses.map(c => (c.len / 5280).toFixed(2) + " via " + c.mainNames.join(" > ")), kinds: window.__app.route.legs.map(l => l.kind).join(","), ft: window.__app.route.ft}));
  ok(after.av > 0 && !after.courses.some(x => /Maynard/.test(x)) && after.ft !== r0.ft, `avoided: ${after.av} road pieces; the search now gives ${after.courses.length ? after.courses.join("; ") : "no course"}, and the detour through them is rerouted or marked (${after.kinds})`);
  await page.click("#avclear");
  ok(await A(() => window.__app.avoided.length === 0 && window.__app.net.result.courses.length === 2) && (await route()).ft === r0.ft, "Stop avoiding them: the two courses and the detour are back");
  await page.keyboard.press("v");
  // a note on the map
  await page.keyboard.press("n"); const np = await scr(m); await page.mouse.click(np[0] + 120, np[1] + 40);
  await page.fill("#notetext", "IMAP staged here"); await page.click("#noteok");
  await settle();   // the old label fades out
  const notes = await A(() => window.__app.inc.pois.map(x => x.text)), tip = await text(".notetip");
  ok(notes.join("|") === "IMAP staged here" && /IMAP staged here/.test(tip), `a note is pinned on the map: ${JSON.stringify(notes)} "${tip}"`);
  await page.keyboard.press("v");

  // ---- the workbench's other parts, in the same step
  await step("detour");
  const quick = await text("[data-testid=quick]");
  ok(/7\.46 mi/.test(quick) && /8\.70 mi/.test(quick) && /10\.41 mi/.test(quick), "Shortest by distance (the workbench's quick routes): 7.46 staying on, 8.70 and 10.41 mi around");
  const data = await text("[data-testid=data]");
  ok(/863 road pieces, 739 junctions/.test(data) && /Search counts/.test(data) && /Ramp crossings kept apart/.test(data) && /Bridge crossings kept apart/.test(data) && /Request log/.test(data) && /Workbench 1\.9\.2/.test(data), "Data: the network's facts, search counts, crossings kept apart and the request log");
  const nq = await page.$$eval("[data-testid=questions] .q", q => q.length);
  await page.click("[data-testid=questions] summary");
  const truck = await page.$$eval("[data-testid=questions] .q", qs => qs.findIndex(q => /suitable for trucks/.test(q.textContent)));
  await page.click(`[data-testid=questions] .q:nth-of-type(${truck + 1}) [data-ans=no]`).catch(() => {});
  const ansState = await A(() => ({n: Object.values(window.__app.inc.answers.map).length, courses: window.__app.net.result.courses.length}));
  ok(nq === 6 && truck >= 0 && ansState.n === 1 && ansState.courses === 2 && await page.$eval("[data-testid=questions]", d => d.open), `all ${nq} questions of the course are there (turns, trucks, signals), and an answer to one that does not decide is kept without changing the search or closing the section`);
  const sum = await A(() => window.__app.summary());
  ok(/^1 Multi-vehicle crash, I-40 EB MM 289 \(Wake\)/.test(sum) && /8\.70 mi, 4 turns/.test(sum) && /NO: Is this course suitable for trucks/.test(sum) && /Message signs: 20 mi on I-40/.test(sum) && /Verify: CCTV05-I40-289M_WADE/.test(sum) && /Detour \(5\.14 mi\)/.test(sum), "Copy the summary: the workbench's own text for courses, signs and cameras, with the answer and the detour");
  const [dj] = await Promise.all([page.waitForEvent("download"), page.click("#ojson")]);
  const rj = JSON.parse(fs.readFileSync(await dj.path(), "utf8"));
  ok(rj.app === "NCDOT Detour Workbench" && rj.courses.length === 2 && rj.plan.signs.length >= 1 && rj.quick.shortest.miles === 8.7 && rj.detour.directions.length === 6, "Share (JSON): the workbench's result file, with the detour added");
  const [dk] = await Promise.all([page.waitForEvent("download"), page.click("#okmz")]);
  const kmz = fs.readFileSync(await dk.path());
  ok(kmz.slice(0, 2).toString() === "PK" && kmz.includes("doc.kml") && kmz.includes("<LineString>"), `KMZ: a zip holding doc.kml with the lines (${kmz.length} bytes)`);
  await page.click("#ansclear");
  // NCDOT's own layers, and measuring along the roads
  const askedBefore = asked.length;
  await page.click("#layers summary"); await page.check("#ly-shield"); await page.check("#ly-mp"); await page.check("#ly-ncimg"); await page.check("#ly-out"); await page.waitForTimeout(400);
  const nc = asked.slice(askedBefore);
  ok(["NCDOT_ShieldsQtr/MapServer/export", "NCDOT_MilePostHatching/MapServer/export", "NCDOT_StateMaintainedRoadsQtr/MapServer/export"].every(u => nc.some(x => x.includes(u))) && await page.$$eval(".mk.off", x => x.length) > 0,
    "Layers: NCDOT's roads image, route shields and mileposts are asked of NCDOT's map service, and the devices that don't count can be shown");
  for (const k of ["shield", "mp", "ncimg", "out"]) await page.uncheck("#ly-" + k); await page.keyboard.press("Escape"); await page.mouse.click(300, 500);
  await A(() => { window.__app.mapView.fit(); }); await settle(); await page.keyboard.press("m");
  const ms = await A(() => { const l = window.__app.route.legs, mid = k => l[k].pts[Math.floor(l[k].pts.length / 2)]; return [mid(1), mid(3)]; });
  for (const q of ms) { const c2 = await scr(q); await page.mouse.move(c2[0], c2[1]); await page.mouse.click(c2[0], c2[1]); }
  await page.keyboard.press("Enter");
  const meas = await text("#hint"), straight = Math.hypot(ms[0][0] - ms[1][0], ms[0][1] - ms[1][1]) / 5280, got = +(/: ([\d.]+) mi/.exec(meas) || [])[1];
  ok(/along the roads/.test(meas) && got > straight * 1.02, `Measure with Follow roads on: "${meas}" (straight line ${straight.toFixed(2)} mi)`);
  await page.keyboard.press("v");

  // ---- 6. signs and cameras: the workbench's plan
  await step("devices");
  const plan = await A(() => { const p = window.__app.plan(); return {signs: p.signs.map(s => s.d.name), verify: p.cams.verify.c.name}; });
  ok(plan.signs.length >= 1 && /CCTV05-I40-289M_WADE/.test(await text("[data-testid=cams]")), `the plan: ${plan.signs.length} sign(s) (${plan.signs.join(", ")}), verify camera ${plan.verify}`);
  await page.check(`[data-dev=signs]`); await page.check(`[data-dev=cams]`);
  ok(await A(() => window.__app.inc.devices.signs.length === 1 && window.__app.inc.devices.cams.length === 1) && await page.$$eval(".mk.in", x => x.length) === 2, "ticked devices are in the incident's plan and marked on the map");

  // ---- 7. the log
  await step("log");
  await page.click("#tolog"); await page.waitForSelector("[data-testid=suline]");
  let line = await text("[data-testid=suline]");
  ok(/I-40 East near Exit 289 \(.+\) - Wake County, Road Closed, Detected via SHP, Incident Ongoing/.test(line), "the Shift Update line, by the incident log's own code: " + line);
  ok(/Queue length is required/.test(await text("[data-testid=problems]")) && /ATMS number is required/.test(await text("[data-testid=problems]")), "what the log still needs is listed: " + await text("[data-testid=problems]"));
  await page.fill("#iatms", "12345678901"); await page.dispatchEvent("#iatms", "change");
  await step("what"); await page.fill("#iqueue", "2"); await page.dispatchEvent("#iqueue", "change"); await step("log");
  line = await text("[data-testid=suline]");
  ok(/Queue of 2 miles, ATMS U12345678901, Overturned Commercial Vehicle/.test(line) && !/ERROR/.test(line), "the queue entered under What reaches the log entry: " + line.slice(line.indexOf("Queue")));
  const stored = await A(() => JSON.parse(localStorage.getItem("tmc-incident-log-v1")));
  const le = stored.incidents[0];
  ok(stored.incidents.length === 1 && le.base.prefix === "I-" && le.base.number === "40" && le.base.direction === "East" && le.base.county === "Wake" && le.base.exit === "289" && le.events.map(e => e.type).join(",") === "detected,lanes,cond,queue",
    `the entry is in the incident log's own storage: I-40 East, Wake, Exit 289; chronology ${le.events.map(e => e.type).join(", ")}`);
  ok(/CRITERIA MET/.test(await text("[data-testid=minicrit]")) && /Mini-Update: Overturned Commercial Vehicle, Crash – I-40 East – Wake County/.test(await text("#minitext")), "Mini-Update: " + (await text("[data-testid=minicrit]")).slice(0, 90));
  await page.click("#minisent");
  ok(/1 sent; next follow-up due .* hourly/.test(await text("[data-testid=minidue]")), "a Mini-Update recorded as sent: " + await text("[data-testid=minidue]"));
  const over = await text("[data-testid=over]");
  ok(/Clear the message from 1 sign/.test(over) && /End the detour/.test(over) && /Cancel the Special Alert/.test(over) && /final Mini-Update/.test(over), "when it is over, what was put in place is listed: " + over.slice(0, 120));
  await page.click("#lreopen"); await page.click("#lclear");
  line = await text("[data-testid=suline]");
  ok(/Road Reopened\/Incident Cleared at|Road Reopened at .*Incident Cleared at/.test(line), "Reopened and Cleared recorded: " + line.slice(line.indexOf("Detected")));
  await step("rules");
  ok(/HIGH/.test(await text("[data-testid=tims]")), "the impact level stays HIGH (never lowered)");
  await shot("6_log");

  // ---- the same results as the two pages
  const appLog = await A(() => { const a = window.__app, e = a.L.S.incidents[0]; return {state: JSON.parse(JSON.stringify(a.L.S)), line: a.L.composeIncident(e).html, mini: a.L.miniUpdateText(e)}; });
  const lp = await ctx.newPage(); await lp.goto(pathToFileURL(LOG).href);
  const pageLog = await lp.evaluate(s => { const L = window.IncidentLog; L.setState(s); const e = L.state.incidents[0]; return {line: L.composeIncident(e).html, mini: L.miniUpdateText(e)}; }, appLog.state);
  ok(pageLog.line === appLog.line && pageLog.mini === appLog.mini, "the incident log page, given the app's log, writes the same Shift Update line and Mini-Update draft");
  await lp.close();
  const wp = await ctx.newPage(); await wp.goto(pathToFileURL(WB).href); await wp.waitForFunction(() => window.__t && window.__t.RESULT);
  const pageWb = await wp.evaluate(() => ({courses: __t.RESULT.courses.map(c => ({mi: (c.len / 5280).toFixed(2), turns: c.turns, unc: c.unc, ns: c.ns, legs: c.legs.map(l => l.nm)})), signs: __t.plan().signs.map(s => s.d.name), verify: __t.plan().cams.verify.c.name}));
  ok(JSON.stringify(pageWb.courses) === JSON.stringify(courses) && JSON.stringify(pageWb.signs) === JSON.stringify(plan.signs) && pageWb.verify === plan.verify, "the workbench page gives the same courses (length, turns, legs), signs and verify camera");
  await wp.close();

  // ---- kept across a reload
  const before = await A(() => JSON.stringify(window.__app.inc));
  await page.reload(); await page.waitForSelector("[data-step=where]");
  ok(await A(() => window.__app.incidents.length === 2) && await page.$$eval("path.routeline", x => x.length) === 5, "after a reload the incidents are kept, and the one being worked is shown with its detour");
  await page.waitForFunction(() => window.__app.graph, null, {timeout: 20000});
  const kept = await A(() => { const a = window.__app; return {same: JSON.stringify(a.inc), ft: Math.round(a.route.ft), text: a.route.text.length}; });
  ok(kept.ft === Math.round(r0.ft) && kept.text === 6 && JSON.parse(kept.same).detour.wps.length === 6 && JSON.parse(before).id === JSON.parse(kept.same).id, "and with the roads loaded again it is the same detour, from its control points");
  await step("log");
  ok(/Entry #1/.test(await text("[data-testid=entry]")), "its log entry is found again: " + await text("[data-testid=entry]"));
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#iexp")]);
  const exp = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  ok(exp.where.road === "I-40" && exp.detour.text.length === 6 && exp.assessment.cls.cls === "major" && exp.logEntry.base.exit === "289" && /I-40 East/.test(exp.shiftUpdateLine) && exp.devices.signs.length === 1, "Export gives the whole incident: where, what, assessment, detour with its text, devices, log entry and Shift Update line");
  await step("detour");
  const [d2] = await Promise.all([page.waitForEvent("download"), page.click("#rexp")]);
  const gj = JSON.parse(fs.readFileSync(await d2.path(), "utf8"));
  ok(gj.type === "FeatureCollection" && gj.features[0].geometry.coordinates.length > 50, "the detour exports as GeoJSON");

  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close();
  console.log(fail ? `${fail} of ${n} FAILED` : `ALL PASS ${n}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
