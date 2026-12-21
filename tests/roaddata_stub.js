// Answers the workbench's question look-ups (1.9.8, 12b_answer_questions.js) from NCDOT responses recorded live on
// 17 Dec 2026 (tests/fixtures/roaddata/roaddata_questions_2026-12-17.json, sha256 137ad9e4…): RoadNC_RoadData layers 16, 22, 23 and
// 27 by RouteID, and NCDOT_Structures weight postings by RTE_ID, for the RouteIDs of the ten scenarios' courses. Rows were
// kept within 0.06 mi of each question's spot (turn junctions, ramp pieces); a RouteID outside the recording gets no rows.
// handle(url) returns the JSON body for one of those queries, or null for anything else (which the caller blocks).
const fs = require("fs"), path = require("path");
const F = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/roaddata/roaddata_questions_2026-12-17.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/roaddata/clearance_ncdot_pims_2026-12-20.json"), "utf8"));
const T = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/roaddata/truck_questions_2026-12-18.json"), "utf8"));
const FIELDS = {16: ["Direction", "TravelDirection"], 22: ["LeftTurnLaneType"], 23: ["MedianType"], 27: ["RightTurnLaneType"]};
const ridsIn = w => [...String(w).matchAll(/'(\d{11})'/g)].map(m => m[1]);
function handle(url, extra) {   // extra: {23: [[RouteID, from, to, type], ...]} rows added for a test
  const u = new URL(url), w = u.searchParams.get("where") || "", off = +(u.searchParams.get("resultOffset") || 0);
  const m = u.pathname.match(/RoadNC_RoadData\/MapServer\/(\d+)\/query$/);
  if (m && FIELDS[m[1]]) { const want = new Set(ridsIn(w)), f = ["RouteID", "FromMeasure", "ToMeasure"].concat(FIELDS[m[1]]);
    const rows = (F.layers[m[1]] || []).concat((extra && extra[m[1]]) || []).filter(r => want.has(r[0])).map(r => ({attributes: Object.fromEntries(f.map((k, i) => [k, r[i]]))}));
    return {features: off ? [] : rows}; }
  if (/NCDOT_Structures\/MapServer\/0\/query$/.test(u.pathname) && /POSTED_TTST/.test(w)) { const want = new Set(ridsIn(w));
    return {features: off ? [] : F.posted.concat((extra && extra.posted) || []).filter(b => want.has(b.RTE_ID)).map(b => ({attributes: b}))}; }
  // 1.9.9 truck look-ups, recorded live 18 Dec 2026 (tests/fixtures/roaddata/truck_questions_2026-12-18.json, sha256 14cdf28f…; taken =
  // RoadData 9, 13 and structures, taken2 = NCTN): RoadData 9 and 13, NCDOT_Structures 1, 2, 4, 7, NCTN on ArcGIS Online.
  const t = u.pathname.match(/RoadNC_RoadData\/MapServer\/(9|13)\/query$/);
  if (t) { const want = new Set(ridsIn(w)), f = ["RouteID", "FromMeasure", "ToMeasure", t[1] === "9" ? "PostedRoute" : "TruckRoute"];
    const rows = T["l" + t[1]].concat((extra && extra[t[1]]) || []).filter(r => want.has(r[0])).map(r => ({attributes: Object.fromEntries(f.map((k, i) => [k, r[i]]))}));
    return {features: off ? [] : rows}; }
  const s = u.pathname.match(/NCDOT_Structures\/MapServer\/(1|2|4|7)\/query$/);
  if (s && /POSTED_TTST/.test(w)) { const want = new Set(ridsIn(w));
    return {features: off ? [] : (T.structures[s[1]] || []).filter(b => want.has(b.RTE_ID)).map(b => ({attributes: b}))}; }
  // 1.9.11 clearance look-up: NCDOT's 2021 routing source (PIMS layer 3), every row statewide under 13 ft 6 in recorded live
  // 20 Dec 2026 (tests/fixtures/roaddata/clearance_ncdot_pims_2026-12-20.json, sha256 aac8920c…); extra.low adds rows, extra.lowDown fails it.
  if (/NCDOT_PIMSNetworkSourceUploaded\/MapServer\/3\/query$/.test(u.pathname)) { if (extra && extra.lowDown) return {error: {code: 500, message: "test: routing source unreachable"}};
    const want = new Set(ridsIn(w)), f = C.fields, lim = +(w.match(/MIN_VERT_UND_CLR<([\d.]+)/) || [0, 0])[1];
    const rows = C.rows.map(r => Object.fromEntries(f.map((k, i) => [k, r[i]]))).concat((extra && extra.low) || []).filter(a => want.has(a.UNDERRTE_I) && a.MIN_VERT_UND_CLR > 0 && a.MIN_VERT_UND_CLR < lim);
    return {features: off ? [] : rows.map(a => ({attributes: a}))}; }
  if (/NCTN_Truck_Restricted_Routes_View\/FeatureServer\/0\/query$/.test(u.pathname)) { if (extra && extra.nctnDown) return {error: {code: 500, message: "test: NCTN unreachable"}};
    const nums = new Set([...w.matchAll(/\b(\d{11})\b/g)].map(m => m[1]));
    return {features: off ? [] : T.nctn.concat((extra && extra.nctn) || []).filter(a => nums.has(String(a.GIS_Rte_Cd)) || nums.has(String(a.RID).trim())).map(a => ({attributes: a}))}; }
  return null; }
module.exports = {handle, taken: F.taken};
