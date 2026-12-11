// The app runs the workbench's and the incident log's own logic from their source (app/lib/engines.js). This checks,
// in Node, that the logic taken that way gives the results the pages are known for, and that the app's incident,
// kept in step with a log entry (app/lib/logsync.js), reads as the log itself would write it.
//
//   node tests/app/engines.test.mjs
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import {assemble, workbenchEngine, logEngine} from "../../app/lib/engines.js";
import {LOG_KINDS, LOG_SOURCES, newIncident, sharedRoutes, logBase, matchScenario, searchable} from "../../app/lib/incident.js";
import {syncLog, recordNow, saveLog, loadLog, entryOf} from "../../app/lib/logsync.js";
import {nextMiniUpdate, nextShiftUpdate, overList} from "../../app/lib/duties.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };
const src = await assemble(p => readFile(join(ROOT, p), "utf8"));

// ---- the workbench's logic
const eng = workbenchEngine(src.wb), g = await eng.graphFromEmbedded(); eng.G = g;
ok(eng.VERSION === "1.9.2" && eng.SCEN.length === 10, `workbench ${eng.VERSION}, ${eng.SCEN.length} scenarios`);
ok(g.edges.length === 863 && g.nodes.length === 739, `the saved scenario 1 network: ${g.edges.length} road pieces, ${g.nodes.length} junctions`);
const res = eng.search(new Set()), lens = res.courses.map(c => (c.len / 5280).toFixed(2));
ok(lens.join(",") === "8.70,9.22", "scenario 1 courses, the decided result: " + lens.join(" then ") + " mi");
const q = eng.quickRoutes(g), qm = [q.normal.ft, q.primary.ft, q.alternate.ft].map(f => (f / 5280).toFixed(2));
ok(qm.join("/") === "7.46/8.70/10.41", "quick routes: " + qm.join(" / ") + " mi");
const plan = eng.plan();
ok(plan.signs.length >= 1 && plan.cams.verify && plan.cams.verify.c.name === "CCTV05-I40-289M_WADE", `the plan: ${plan.signs.length} sign(s), verify camera ${plan.cams.verify && plan.cams.verify.c.name}`);
let refused = ""; await eng.fetchNetwork({id: 1, rid: "10000040092", lrs: 5.95}, eng.TRIES[0], {}).catch(e => { refused = e.message; });
ok(/no connection/.test(refused), "without a fetch given, the engine asks NCDOT for nothing: " + refused);
// a network file through the same code: stored network 1 (taken live) gives courses too
const raw = JSON.parse(await readFile(join(ROOT, "tests/fixtures/networks/s01.json"), "utf8")), g1 = eng.graphFromFeatures(raw, "file"); eng.G = g1;
const r1 = eng.search(new Set());
ok(r1.courses.length >= 1, `stored live network 1: ${g1.edges.length} road pieces, ${r1.courses.length} course(s), shortest ${(r1.courses[0].len / 5280).toFixed(2)} mi`);

// ---- the incident log's logic
const L = logEngine(src.log, src.exits);
ok(JSON.stringify(L.INCIDENT_TYPES) === JSON.stringify(LOG_KINDS) && JSON.stringify(L.DETECTION_SOURCES.slice(1)) === JSON.stringify(LOG_SOURCES), "the app's incident kinds and detection sources are the incident log's");
ok(L.STORE_KEY === "tmc-incident-log-v1", "the log's storage key: " + L.STORE_KEY);

// ---- shared road segments (L61): named by the highest-order route
const sh = sharedRoutes({RouteName: "US-64", Route2Class: "Interstate", Route2Number: "40", Route3Class: "NC Route", Route3Number: "54", Route4Class: "Null"});
ok(sh.name === "I-40" && sh.also.join(",") === "US-64,NC-54", `US-64 sharing with I-40 and NC-54 is named ${sh.name}, with ${sh.also.join(", ")} as labels`);
const sh2 = sharedRoutes({RouteName: "US-70", Route2Class: "2", Route2Number: "1", Route3Class: "Ramp", Route3Number: "1222"});
ok(sh2.name === "US-1" && sh2.also.join(",") === "US-70", `same class: the lowest number (${sh2.name}, also ${sh2.also.join(", ")}); a ramp is not a shared route`);
ok(sharedRoutes({RouteName: "I-40", Route2: "Null", Route2Class: "Null"}).also.length === 0, "a road with no second route has no labels");

// ---- an incident kept in step with its log entry
const inc = newIncident(new Date(2026, 11, 11, 14, 5));
inc.where = {road: "I-40", also: ["US-64"], dir: "Eastbound", county: "Wake", routeId: "10000040092", lrs: 5.95, oneWay: true, prefix: "I-", number: "40"};
Object.assign(inc.what, {source: "SHP", unitOnScene: true, lanesTotal: 3, blocked: ["L0", "L1"], lanesClosed: 2, exit: "289", exitKey: "I-40|Wake", crossStreet: "Wade Avenue", atms: "12345678901"});
ok(matchScenario(inc.where, eng.SCEN) === 0 && searchable(inc.where) && !searchable({routeId: "20000064092", oneWay: true}), "the incident is at scenario 1; a US route is not searchable");
const b = logBase(inc, L.allowedDirections);
ok(b.prefix === "I-" && b.number === "40" && b.direction === "East" && b.conc.length === 1 && b.conc[0].prefix === "US" && b.conc[0].number === "64", "log base: I-40 East, with US 64 as the log's concurrent route");
const odd = logBase({where: Object.assign({}, inc.where, {dir: "Northbound"}), what: inc.what}, L.allowedDirections);
ok(odd.direction === "", "a direction the log does not allow for the route (North on I-40) is left for the operator, not written");
let s = syncLog(L, inc, new Date(2026, 11, 11, 14, 6));
ok(s.added.join(",") === "detected,lanes" && inc.links.log.n === 1, "entering it makes the entry with its lanes: " + s.added.join(", "));
let line = L.plain(L.composeIncident(s.entry).html);
ok(line === "2:05 PM, I-40 East/US 64 East near Exit 289 (Wade Avenue) - Wake County, 2 of 3 Lanes Closed, Detected via SHP, Incident Ongoing, Queue of *-ERROR-*, ATMS U12345678901.", "the Shift Update line, by the log's own code: " + line);
inc.what.queueMi = 1.5; inc.what.features.overturnedCommercial = true; inc.what.blocked = ["L0", "L1", "L2"]; inc.what.lanesClosed = 3;
s = syncLog(L, inc, new Date(2026, 11, 11, 14, 20));
ok(s.added.join(",") === "lanes,queue,cond", "later changes become chronology entries: " + s.added.join(", "));
ok(syncLog(L, inc, new Date(2026, 11, 11, 14, 21)).added.length === 0, "nothing changed, nothing added");
recordNow(L, inc, "reopened", new Date(2026, 11, 11, 15, 0)); recordNow(L, inc, "cleared", new Date(2026, 11, 11, 15, 30));
line = L.plain(L.composeIncident(entryOf(L, inc)).html);
// an entry that carries a location snapshot composes (the app once failed here: "snapKey is not defined")
{ const e = entryOf(L, inc); e.base.snap = {key: ["I-", "40", "", "East", "289", "Wake", "Wade Avenue"].join("|"), lat: 35.8, lon: -78.6};
  let t = ""; try { t = L.plain(L.composeIncident(e).html); } catch (x) { t = "ERROR " + x.message; }
  ok(!/^ERROR/.test(t), "an entry with a location snapshot composes: " + t.slice(0, 60)); }
ok(/Road Closed, Detected via SHP, Road Reopened at 3:00 PM, Incident Cleared at 3:30 PM, Incident Duration of 1 hour 25 minutes, Queue of 1.5 miles, ATMS U12345678901, Overturned Commercial Vehicle\. Updates: 2:05 PM 2 of 3 Lanes Closed \(Inner Left, Center\); 2:20 PM Road Closed; 3:00 PM All Lanes Open\.$/.test(line), "reopened and cleared: " + line);
const mc = L.miniCriteria(entryOf(L, inc));
ok(mc.offer && mc.met.some(m => /overturned/.test(m)), "Mini-Update criteria met: " + mc.met.join("; "));
ok(/^SUBJECT\nMini-Update: Overturned Commercial Vehicle, Crash – I-40 East – Wake County/.test(L.miniUpdateText(entryOf(L, inc))), "Mini-Update subject by the log's own code");
const store = new Map(), storage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v)};
saveLog(L, storage); const L2 = logEngine(src.log, src.exits); loadLog(L2, storage);
ok(L2.S.incidents.length === 1 && L.plain(L2.composeIncident(L2.S.incidents[0]).html) === line, "saved under the log's key and read back, the entry composes the same");

// ---- every stored log (the user's exports and test entries, the variants) through the app's log engine: nothing it calls is missing
{ const {readdir} = await import("node:fs/promises"); const errs = new Set(); let entries = 0, logs = 0;
  for (const d of ["tests/fixtures/incident_log", "tests/fixtures/variants", "tests/fixtures"]) for (const f of await readdir(join(ROOT, d))) { if (!f.endsWith(".json")) continue;
    let o; try { o = JSON.parse(await readFile(join(ROOT, d, f), "utf8")); } catch (e) { continue; }
    const st = o && o.v === 1 && Array.isArray(o.incidents) ? o : null; if (!st) continue; logs++;
    const E = logEngine(src.log, src.exits); E.S = st; const run = (name, fn) => { try { fn(); } catch (e) { errs.add(name + ": " + e.message); } };
    run("composeAll", () => E.composeAll());
    for (const i of st.incidents) { entries++; run("composeIncident", () => E.composeIncident(i)); run("miniUpdateText", () => E.miniUpdateText(i)); run("miniCriteria", () => E.miniCriteria(i)); run("chronologyText", () => E.chronologyText(i)); run("narrativeText", () => E.narrativeText(i)); run("buildExitGroups", () => E.buildExitGroups(i)); run("describeEvent", () => E.sortedEvents(i).forEach(e => E.describeEvent(e))); } }
  ok(logs >= 10 && entries >= 15 && errs.size === 0, `${entries} entries in ${logs} stored logs compose without a missing function${errs.size ? ": " + [...errs].join(" | ") : ""}`); }
// ---- the workbench's outputs, from the engine
{ const {toLL} = await import("../../app/lib/geo.js"); const e2 = workbenchEngine(src.wb, {ll: p => toLL(p[0], p[1])}), g2 = await e2.graphFromEmbedded(); e2.G = g2; e2.RESULT = e2.search(new Set()); e2.QUICK = e2.quickRoutes(g2); e2.status.dataset.base = "Offline";
  e2.TAB = "courses"; const t = e2.summaryText(), k = e2.buildKml(), j = e2.resultJSON();
  ok(/8\.70 mi, 4 turns \(2 without camera\), sign DMS05-I40-286E/.test(t) && k.lines > 0 && /<kml/.test(k.kml) && j.courses.length === 2 && j.plan.cameras.verify.name === "CCTV05-I40-289M_WADE", `the workbench's summary text, KML (${k.lines} lines, ${k.placemarks - k.lines} points) and result JSON come from the engine`); }

// ---- what is due
const t0 = new Date(2026, 11, 11, 14, 0), at = h => new Date(+t0 + h * 3600000).toISOString();
ok(nextMiniUpdate([], t0) === null, "no Mini-Update sent: nothing due");
let d = nextMiniUpdate([at(0)], new Date(+t0 + 20 * 60000)); ok(d.step === 1 && d.minutes === 40 && !d.late, "one sent: the next is due an hour later");
d = nextMiniUpdate([at(0), at(1), at(2), at(3), at(4)], new Date(+t0 + 4.5 * 3600000)); ok(d.step === 2 && d.minutes === 90, "after 4 hours: every 2 hours");
d = nextMiniUpdate([at(0)], new Date(+t0 + 90 * 60000)); ok(d.late, "past the hour: late");
ok(nextShiftUpdate(new Date(2026, 11, 11, 14, 0)).due.getHours() === 21 && nextShiftUpdate(new Date(2026, 11, 11, 22, 0)).due.getHours() === 5, "Shift Updates at 5:15, 13:15 and 21:15");
inc.devices.signs = ["DMS-1"]; inc.detour = {text: ["x"]}; inc.mini = [at(0)];
ok(overList(inc, {alert: {call: "yes"}}).map(o => o.key).join(",") === "dms,detour,tims,alert,mini,log", "when it is over: what was put in place is listed to take down");

console.log(fail ? `${fail} of ${n} FAILED` : `ALL PASS ${n}`);
process.exit(fail ? 1 : 0);
