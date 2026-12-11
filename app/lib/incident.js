// The incident the app carries: where it is (from the site lookup), what it is and how sure the operator is, its detour,
// its signs and cameras, and its entry in the incident log. No DOM here.
//
// Kept in this browser under STORE (localStorage); exportable as JSON. The incident log entry lives in the log's own
// storage, in the log's own shape (app/lib/engines.js, logEngine), so the incident log page opens the same log.
// The SOP is the guide for the rules below (sections cited), not a limit on them.

export const STORE = "ncdw.app.incidents";

// The incident log's own lists (incident_log/src/log/01_config.js). tests/app/engines.test.mjs checks they still equal the log's.
export const LOG_KINDS = [["crash", "Vehicle crash"], ["dismissed_report", "Dismissed report"]];
export const LOG_SOURCES = ["CCTV", "Radio Traffic", "CAD Feed", "maps", "Media", "IMAP", "SHP", "LEO", "Citizen", "DOT", "Contractor"];

let seq = 0;
const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export function newIncident(now = new Date()) {
  return {v: 1, id: uid(), created: now.toISOString(), where: null, site: null, what: blankWhat(), detour: null, avoid: [], answers: {},
    devices: {signs: [], cams: []}, pois: [], mini: [], done: {}, links: {}};
}

// The incident's "what": lanes, expected times (until the lanes reopen, and until the incident is cleared), queue, peak
// hours, the exit and cross street, and the features the SOP's classes and alerts ask about. `blocked` names the lanes
// and shoulders in the incident log's keys ("LS", "L0".., "RS"); lanesClosed is the count of travel lanes among them.
export const FEATURES = [["injury", "Personal injury"], ["fatality", "Fatal or life-threatening"], ["multiVehicle", "More than one vehicle"],
  ["commercial", "Commercial vehicle"], ["overturnedCommercial", "Overturned commercial vehicle"], ["overturnedPassenger", "Overturned passenger vehicle"],
  ["hazmat", "HazMat"], ["structural", "Structural damage"], ["investigation", "On-scene crash investigation"]];
const blankWhat = () => ({kind: "crash", source: "", unitOnScene: false, lanesClosed: null, lanesTotal: null, blocked: [], roadMin: null, expectedMin: null,
  queueMi: null, peak: false, exit: "", exitKey: "", crossStreet: "", atms: "", features: {}, note: ""});
// An incident stored by an earlier version gets the fields added since, empty.
export const normalize = inc => { const fresh = newIncident(); for (const k of Object.keys(fresh)) if (inc[k] === undefined) inc[k] = fresh[k];
  inc.what = Object.assign(blankWhat(), inc.what); inc.what.features = inc.what.features || {}; inc.what.blocked = inc.what.blocked || [];
  inc.devices = Object.assign({signs: [], cams: []}, inc.devices); return inc; };

// "I-40" -> {prefix: "I-", number: "40"} in the incident log's spelling (PREFIXES: "I-", "US", "NC", "SR"); ramps have none.
export function routeParts(name) {
  const m = /^(I|US|NC|SR)-(\d+)/.exec(String(name || ""));
  return m ? {prefix: m[1] === "I" ? "I-" : m[1], number: m[2]} : {prefix: "", number: ""};
}

// "Eastbound" -> "East"; the log's directions are North, South, East, West, Inner Loop, Outer Loop and others.
export function logDirection(dir) {
  const m = /^(North|South|East|West|Inner|Outer)/i.exec(String(dir || ""));
  if (!m) return "";
  const w = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  return w === "Inner" || w === "Outer" ? w + " Loop" : w;
}

// Shared road segments (the user's rule of 10 Dec, L61): one carriageway that carries two or more routes is named once,
// by its higher-order route (Interstate, then US, then NC, then SR; within a class the lowest number), and the other
// routes are its labels. `attrs` are NCDOT's road attributes for the piece at the incident (RouteName, RouteClass,
// RouteNumber, Route2Class, Route2Number ... Route6), as the identify reply gives them ("US Route") or as a query does ("2").
const ORDER = ["I", "US", "NC", "SR"], CLASSES = {"1": "I", "2": "US", "3": "NC", "4": "SR", interstate: "I", "us route": "US", "nc route": "NC", "secondary route": "SR", "sr route": "SR"};
export function sharedRoutes(attrs) {
  const nul = v => v == null || v === "Null" ? "" : String(v).trim(), list = [];
  const own = /^(I|US|NC|SR)-(\d+)/.exec(nul(attrs.RouteName));
  if (own) list.push({cls: own[1], num: +own[2]});
  for (let k = 2; k <= 6; k++) { const c = CLASSES[nul(attrs[`Route${k}Class`]).toLowerCase()], n = parseInt(nul(attrs[`Route${k}Number`]), 10); if (c && n) list.push({cls: c, num: n}); }
  const uniq = list.filter((r, i) => list.findIndex(x => x.cls === r.cls && x.num === r.num) === i);
  uniq.sort((a, b) => ORDER.indexOf(a.cls) - ORDER.indexOf(b.cls) || a.num - b.num);
  const names = uniq.map(r => `${r.cls}-${r.num}`);
  return {name: names[0] || nul(attrs.RouteName), also: names.slice(1)};
}

// What the site lookup says about the point, kept with the incident. `attrs` are the road attributes of the nearest
// piece (the lookup's draw.main.a); with them the road is named by the shared-segment rule above.
export function whereFromLookup(result, attrs) {
  const p = result.primary, pt = result.point, sh = attrs ? sharedRoutes(attrs) : {name: p.name, also: []};
  return {input: result.input, x: pt.x, y: pt.y, lat: pt.lat, lon: pt.lon,
    road: sh.name, ncdotName: p.name, also: sh.also, dir: p.dir, county: p.county, routeId: p.routeId, lrs: p.mpFromMeasures, oneWay: !!p.oneWay,
    ...routeParts(sh.name),
    nearby: [...new Set((result.nearby || []).map(n => n.name).filter(n => n && n !== p.name))].slice(0, 6),
    crossOptions: crossOptions(result, p.name),
    junctions: result.junctions.length,
    movements: result.junctions.reduce((s, j) => s + j.movements.length, 0),
    structures: result.structures.length};
}
// The parts of the site lookup the interface shows after a reload: junctions with each movement's answer, and structures.
export function siteSummary(result) {
  return {calls: result.calls, warning: result.identifyCheck && result.identifyCheck.warning,
    junctions: result.junctions.map(j => ({n: j.n, x: j.x, y: j.y, ft: Math.round(j.ftFromPoint), roads: j.roads.map(r => r.road + " (" + r.here + ")"), bridges: j.bridgesWithin300ft,
      movements: j.movements.map(m => ({question: m.question, answer: m.answer, failed: m.failed}))})),
    structures: result.structures.map(s => ({no: s.no, kind: s.kind, relation: s.relation, x: s.x, y: s.y, carried: s.carried || "", crosses: s.crosses || ""}))};
}

// Roads met at the site's junctions, nearest first, written as the TIMS Reason wants a cross street: "Wade Ave (SR 1728)".
export function crossOptions(result, primary) {
  const out = [];
  for (const j of [...result.junctions].sort((a, b) => a.ftFromPoint - b.ftFromPoint)) for (const r of j.roads) {
    const m = /^(.*?)\s*\[([A-Z]+)-(\d+)\]$/.exec(r.road || ""), id = m ? `${m[2]}-${m[3]}` : "";
    if (!m || id === primary || /^RMP/.test(id)) continue;
    const t = m[2] === "I" ? `I-${m[3]}` : `${m[1]} (${m[2]} ${m[3]})`;
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

// Confirmed or verified (SOP 4.2-4.4), from how the incident was first reported. Confirmed: seen on camera, reported by
// NCDOT or IMAP (or a contractor for NCDOT), or by SHP/law enforcement with a unit on scene. Anything else, with an
// impact seen, is verified. Returns null when no source is chosen.
export function confirmation(what) {
  const s = what.source;
  if (!s) return null;
  if (s === "CCTV") return {status: "confirmed", why: "seen on camera (SOP 4.3)"};
  if (s === "IMAP" || s === "DOT" || s === "Contractor") return {status: "confirmed", why: "reported by NCDOT personnel (SOP 4.3)"};
  if (s === "SHP" || s === "LEO") return what.unitOnScene
    ? {status: "confirmed", why: "reported by law enforcement with a unit on scene (SOP 4.3)"}
    : {status: "verified", why: "law enforcement report without a unit on scene yet (SOP 4.4)"};
  return {status: "verified", why: `a ${s === "maps" ? "traffic map" : s} report: confirm it by camera, IMAP or a unit on scene (SOP 4.4, 4.5)`};
}

// The incident log entry's base fields, from everything the incident knows: the road by the shared-segment rule with the
// other routes as the log's concurrent routes, the direction (only if the log allows it for that route: `allowed` is the
// log's own allowedDirections list), county, exit, cross street and ATMS number.
export function logBase(inc, allowed) {
  const w = inc.where || {}, wh = inc.what || {}, dir = logDirection(w.dir), ok = d => !allowed || allowed(d).includes(d.direction);
  const base = {prefix: w.prefix || "", number: w.number || "", direction: dir, county: w.county || "", exit: wh.exit || "", exitKey: wh.exitKey || "",
    crossStreet: wh.crossStreet || "", atms: wh.atms || ""};
  if (!ok(base)) base.direction = "";
  base.conc = (w.also || []).slice(0, 4).map(n => { const r = routeParts(n), c = {prefix: r.prefix, number: r.number, suffix: "", direction: dir, tims: ""}; if (!ok(c)) c.direction = ""; return c; });
  return base;
}
// The lanes the incident closes, as the log's lanes entry: its layout and blocked keys, with the counts it derives.
export function lanesPatch(what, L) {
  if (what.lanesTotal == null) return null;
  const lay = L.defaultLayout(what.lanesTotal), bl = L.cleanBlocked(lay, what.blocked || []), d = L.deriveLanes(lay, bl, "");
  return {layout: lay, blocked: bl, affecting: d.affecting, lanesClosed: String(d.closed), lanesTotal: String(d.total)};
}
// The log's conditions that the incident's features set.
export const logConditions = what => ({overturned: !!what.features.overturnedCommercial, fatality: !!what.features.fatality, hazmat: !!what.features.hazmat});

// The workbench scenario at the same place: same route and within half a mile of its LRS measure.
export function matchScenario(where, scenarios) {
  if (!where) return -1;
  let best = -1, bd = 0.5;
  (scenarios || []).forEach((s, i) => { const d = Math.abs((s.lrs ?? 1e9) - where.lrs); if (s.rid === where.routeId && d <= bd) { best = i; bd = d; } });
  return best;
}
// Whether the course search can run here: it follows a one-way Interstate carriageway (RouteID class 1).
export const searchable = where => !!where && /^1\d{10}$/.test(String(where.routeId || "")) && !!where.oneWay;

export const label = inc => inc.where ? `${inc.where.road} ${inc.where.dir}, ${inc.where.county}` : "New incident (no location yet)";

export function loadIncidents(storage = globalThis.localStorage) {
  try { const a = JSON.parse(storage.getItem(STORE) || "[]"); return Array.isArray(a) ? a.filter(i => i && i.v === 1).map(normalize) : []; } catch (e) { return []; }
}
export function saveIncidents(list, storage = globalThis.localStorage) {
  try { storage.setItem(STORE, JSON.stringify(list)); return true; } catch (e) { return false; }
}
