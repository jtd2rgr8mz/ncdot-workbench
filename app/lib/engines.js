// The two pages' own logic, run inside the app without their pages.
//
// The detour workbench (workbench/src/app/) and the incident log (incident_log/src/log/) are each written as one script
// for one page. Their logic files are taken here exactly as they are, in page order, and run inside a function that
// stands in for the page: a `document` that holds nothing, the app's own `fetch`, and no page storage. Nothing in
// workbench/ or incident_log/ is changed, so both pages still build byte for byte, and the app's courses, sign plan,
// Shift Update line and Mini-Update draft come from the same code as the pages' (tests/app/engines.test.mjs compares them).
//
//   const src = await assemble(read);            // read(path) -> text of a repository file (fetch, or fs in Node)
//   const wb = workbenchEngine(src.wb, {fetch}); // graphFromFeatures, search, plan, ... and G (the graph in use)
//   const log = logEngine(src.log, src.exits);   // makeIncident, fold, composeIncident, miniUpdateText, ... and S (the log)

// The workbench's files: data, helpers, graph, turn rule, course search, quick routes, router, sign and camera plan,
// and its outputs (the result as JSON, the summary text, KML and KMZ). Left out: loading (13), the map (14), the side
// panel (17) and start (18), which are the page's interface; the app has its own.
export const WB_FILES = ["00_header", "01_small_helpers", "02_state", "03_which_device_records_count", "04_graph_finishing_step", "05_bridge_records",
  "06_graph_source_1", "07_graph_source_2", "08_turn_rule", "09_course_search", "10_quick_routes", "11_router", "12_incident_plan", "15_results_out", "16_kmz"].map(f => `workbench/src/app/${f}.js`);
// The incident log's files that hold its rules and wording: configuration, time, state, the fold of a chronology, the exit
// list, composing, event wording, the Mini-Update draft and criteria, lane impact. Left out: forms, NCDOT lookups, the
// snapshot map and the v32 page interface.
export const LOG_FILES = ["01_config", "02_small_helpers", "03_time_handling", "04_state", "05_incident_state_from_chronology", "06_exit_lookup", "07_composing",
  "08_event_descriptions_chronology_text", "09_carried_from_the_log", "11_mini_update_draft", "13_lane_impact",
  "v32_interface/00_interface_opening", "v32_interface/01_maximum_observed_queue", "v32_interface/02_chronology_as_an_account", "v32_interface/09_mini_update_criteria"].map(f => `incident_log/src/log/${f}.js`);
export const SNAP_KEY_FILE = "incident_log/src/log/v32_interface/12_location_snapshot.js";
export const EXIT_INDEX = "incident_log/data/exit_index.json";

// Put the sources together as the pages' build does: an @@include(path)@@ marker inside a line becomes that file without
// its final newline (build.mjs). Only the workbench's header has markers (its two data blocks).
export async function assemble(read) {
  const join = async (files, base) => {
    let out = "";
    for (const f of files) {
      let t = await read(f);
      for (const m of [...t.matchAll(/@@include\(([^)\n]+)\)@@/g)]) t = t.replace(m[0], () => "\u0000" + m[1] + "\u0000");
      const parts = t.split("\u0000");
      for (let i = 1; i < parts.length; i += 2) parts[i] = (await read(base + parts[i])).replace(/\n$/, "");
      out += parts.join("");
    }
    return out;
  };
  // 13_lane_impact (a rules file) compares a saved location snapshot's key with snapKey(), which is defined in the snapshot
  // file's interface code. That one line is taken from the file as it is, so the key can never differ from the page's.
  const snapKeyLine = (await read(SNAP_KEY_FILE)).match(/^function snapKey\(b\)\{[^\n]*\}$/m);
  if (!snapKeyLine) throw new Error("snapKey not found in " + SNAP_KEY_FILE);
  return {wb: await join(WB_FILES, "workbench/"), log: (await join(LOG_FILES, "incident_log/")) + snapKeyLine[0] + "\n", exits: await read(EXIT_INDEX)};
}

const noDocument = extra => ({getElementById: () => null, querySelector: s => (extra && extra[s]) || null, querySelectorAll: () => [], addEventListener() {}, activeElement: null});
const noStorage = {getItem: () => null, setItem() {}, removeItem() {}};

// The workbench's logic. `G` is the graph its functions work on (search, describe, plan, nearestEdge read it), so set
// it before calling them. `fetch` is used by fetchNetwork and fetchWide only.
// The outputs read the page's state, so the app sets it first: RESULT, SEL (the chosen course), QUICK, TAB (which part
// the summary text covers: "courses", "plan" or "router"), `answers` (a Map) and `status.dataset.base` (the data line).
export function workbenchEngine(src, {fetch: fetchFn, ll} = {}) {
  const tail = `
return {VERSION, HOST, SCEN, TRIES, CLOSE, CLASS, LOG, ROUTE, SIGN_ROUTE_MI, SIGN_ADJ_MI,
  get G() { return G; }, set G(g) { G = g; }, get RESULT() { return RESULT; }, set RESULT(r) { RESULT = r; },
  get SEL() { return SEL; }, set SEL(v) { SEL = v; }, get QUICK() { return QUICK; }, set QUICK(v) { QUICK = v; }, get TAB() { return TAB; }, set TAB(v) { TAB = v; },
  answers, OPEN, QSEC, status: document.getElementById("status"), resultJSON, summaryText, buildKml, kmzBlob, routeAB, routeStops,
  graphFromFeatures, graphFromEmbedded, fetchNetwork, fetchWide, quickRoutes, qSteps, search, describe, dijkstra, allowed, link, fwy, surf,
  turnAt, nm, nearestEdge, camNear, plan, planSigns, planCams, decode, plen, pointAt};`;
  const refuse = () => Promise.reject(new Error("no connection to NCDOT in this mode"));
  const doc = noDocument(), status = {dataset: {base: ""}, textContent: ""};
  doc.getElementById = id => id === "status" ? status : null;
  return new Function("document", "localStorage", "fetch", "ll", src + tail)(doc, noStorage, fetchFn || refuse, ll || (p => p));
}

// The incident log's logic. `S` is the log (the page's saved state, same shape and same storage key).
export function logEngine(src, exitIndexJson) {
  const tail = `
return {STORE_KEY, INCIDENT_TYPES, DETECTION_SOURCES, ROUTE_PREFIXES, COND, COUNTIES, AFFECT, LANE_NAMES, ERROR_STRING, USE_TIMS_NUMBER, USE_ATMS_NUMBER,
  get S() { return S; }, set S(o) { S = o; }, freshState, newBase, newConc, makeIncident, addEventTo, renumber, fold, sortedEvents,
  composeIncident: function (inc) { return composeIncident(inc, Object.assign({zoneIdx: zoneIndex(inc)}, context())); }, composeAll, zoneIndex, divisionOf,
  miniUpdateText, miniCriteria, MINI_UNKNOWN, lookupExit, buildExitGroups, allowedDirections, dirInfo, describeEvent, describeQueue, chronologyText, narrativeText,
  isBlankIncident, isDismissed, defaultLayout, laneKeys, laneName, deriveLanes, cleanBlocked, atTime, nowAt, dateToDt, minutesBetween, plain};`;
  const win = {addEventListener() {}}, doc = noDocument({"#exit-index": {textContent: exitIndexJson}});
  const e = new Function("window", "document", "localStorage", "'use strict';\n" + src + tail)(win, doc, noStorage);
  e.S = e.freshState();
  return e;
}
