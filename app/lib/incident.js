// The incident the app carries from screen to screen: where it is (from the site lookup), what it is and how sure the
// operator is, and where it has been handed on (the incident log entry, the workbench scenario). No DOM here.
//
// Kept in this browser under STORE (localStorage), like the single-file pages keep theirs; exportable as JSON.
// The SOP is the guide for the rules below (sections cited), not a limit on them.

export const STORE = "ncdw.app.incidents";

// The incident log's own lists (incident_log/src/log/01_config.js), so an entry handed to it uses its values.
// tests/app/app.test.js checks that these still equal the log's.
export const LOG_KINDS = [["crash", "Vehicle crash"], ["dismissed_report", "Dismissed report"]];
export const LOG_SOURCES = ["CCTV", "Radio Traffic", "CAD Feed", "maps", "Media", "IMAP", "SHP", "LEO", "Citizen", "DOT", "Contractor"];

let seq = 0;
const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export function newIncident(now = new Date()) {
  return {v: 1, id: uid(), created: now.toISOString(), where: null,
    what: blankWhat(), links: {}};
}

// The incident's "what": lanes, expected times (until the lanes reopen, and until the incident is cleared), queue, peak
// hours, the cross street for the TIMS text, and the features the SOP's classes and alerts ask about.
export const FEATURES = [["injury", "Personal injury"], ["fatality", "Fatal or life-threatening"], ["multiVehicle", "More than one vehicle"],
  ["commercial", "Commercial vehicle"], ["overturnedCommercial", "Overturned commercial vehicle"], ["overturnedPassenger", "Overturned passenger vehicle"],
  ["hazmat", "HazMat"], ["structural", "Structural damage"], ["investigation", "On-scene crash investigation"]];
const blankWhat = () => ({kind: "crash", source: "", unitOnScene: false, lanesClosed: null, lanesTotal: null, roadMin: null, expectedMin: null,
  queueMi: null, peak: false, crossStreet: "", features: {}, note: ""});
// An incident stored by an earlier version gets the fields added since, empty.
export const normalize = inc => { inc.what = Object.assign(blankWhat(), inc.what); inc.what.features = inc.what.features || {}; inc.links = inc.links || {}; return inc; };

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

// What the site lookup says about the point, kept with the incident.
export function whereFromLookup(result) {
  const p = result.primary, pt = result.point;
  return {input: result.input, x: pt.x, y: pt.y, lat: pt.lat, lon: pt.lon,
    road: p.name, dir: p.dir, county: p.county, routeId: p.routeId, lrs: p.mpFromMeasures, oneWay: !!p.oneWay,
    ...routeParts(p.name),
    nearby: [...new Set((result.nearby || []).map(n => n.name).filter(n => n && n !== p.name))].slice(0, 6),
    crossOptions: crossOptions(result, p.name),
    junctions: result.junctions.length,
    movements: result.junctions.reduce((s, j) => s + j.movements.length, 0),
    structures: result.structures.length};
}

// Roads met at the site's junctions, nearest first, written as the TIMS Reason wants a cross street: "Wade Ave (SR 1728)".
// The exit number, where there is one, is the operator's to add: "Wade Ave (Exit 289)" (SOP 5.17).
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

// The incident log entry this incident becomes: the log's base fields that the lookup knows.
export function logBase(where) {
  return {prefix: where.prefix || "", number: where.number || "", direction: logDirection(where.dir), county: where.county || ""};
}

// The workbench scenario at the same place: same route and within half a mile of its LRS measure.
export function matchScenario(where, scenarios) {
  if (!where) return -1;
  let best = -1, bd = 0.5;
  (scenarios || []).forEach((s, i) => { const d = Math.abs((s.lrs ?? 1e9) - where.lrs); if (s.rid === where.routeId && d <= bd) { best = i; bd = d; } });
  return best;
}

export const label = inc => inc.where ? `${inc.where.road} ${inc.where.dir}, ${inc.where.county}` : "New incident (no location yet)";

export function loadIncidents(storage = globalThis.localStorage) {
  try { const a = JSON.parse(storage.getItem(STORE) || "[]"); return Array.isArray(a) ? a.filter(i => i && i.v === 1).map(normalize) : []; } catch (e) { return []; }
}
export function saveIncidents(list, storage = globalThis.localStorage) {
  try { storage.setItem(STORE, JSON.stringify(list)); return true; } catch (e) { return false; }
}
