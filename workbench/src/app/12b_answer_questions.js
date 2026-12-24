// ---------- the reviewer's questions: looked up before they are asked (1.9.8, 17 Dec 2026, L100) ----------
// Austin, 17 Dec 2026, 9:54 AM ET: the workbench "should use ... a questions script for querying the API/database for these
// answers, if not already answered elsewhere". So every question of every course is tried here first, and only what
// nothing answers is left for the reviewer. In this order:
//   1. The reviewer's own Yes or No always wins, and can overturn any answer below.
//   2. Answers already given: the 36 deciding questions of the 1.9.7 leading courses, settled by Claude on aerial imagery
//      on 15 Dec 2026 (L89, proposed/claude_review_2026-12-15/), keyed by the road pieces they name (RouteID and measures),
//      so a graph from any source finds them (data/reviewed_questions.json, made by
//      proposed/question_answers_2026-12-17/scripts/make_reviewed_questions.py).
//   3. The incident plan: a message sign it lists upstream of the course's exit (20 mi on the route, 10 mi on feeding
//      roads) answers "Is there another way to warn approaching traffic?".
//   4. NCDOT's data, read live from gis11 for the RouteIDs of every course (RoadNC_RoadData 16, 22, 23 and 27;
//      NCDOT_Structures weight postings), whatever network is shown:
//      - Ramp direction. The stored or loaded roads layer records the ramp piece as one-way, and the course drives it from
//        its first vertex; NCDOT's one-way pieces run along their own geometry (ways-of-working rule 11, checked 15 Dec on
//        every ramp of the leading courses). RoadData 16 must not say otherwise. Answered without a connection too.
//      - Turn. A left turn or U-turn across a positive barrier median (RoadData 23: RPB, SRPB, FPB) that runs through the
//        junction, 50 ft or more past it on both sides, is a NO. A turn lane recorded as "No Peak" (RoadData 22, 27) leaves
//        the question open with that note. Otherwise YES: the two roads meet at grade (bridge records and reviewed
//        crossings have kept grade separations apart since 1.9.7), one-way directions are kept, and no NCDOT record
//        forbids the movement; turn lanes recorded there are named. Turn-prohibition signs are not in NCDOT's data, and
//        the answer says so.
//      - Trucks (1.9.9, 18 Dec 2026, L104: Austin asked whether NCDOT has a truck route service to close these). A NO for
//        any of these on the course's own road pieces: a bridge, pipe, culvert, tunnel or other structure posted under 40
//        tons for a tractor-trailer (NCDOT_Structures 0, 1, 2, 4, 7: POSTED_TTST, the legal 80,000 lb load) or posted 0;
//        a truck restriction ordinance (NCDOT's "NCTN Truck Restricted Routes" layer on ArcGIS Online: weight, trailer
//        length and no-through-truck ordinances, placed by GIS_Rte_Cd + HO_MP_BGN/HO_MP_END, checked within 4 ft of the
//        roads layer 18 Dec, and by RID + FMEAS/TMEAS where given; a restriction to certain lanes is named, not a NO);
//        a light-traffic road (RoadData 9 "Posted Routes": axle weights over 13,000 lb prohibited by ordinance,
//        G.S. 20-118(b)(4)); RoadData 13 codes 2 and 4 (trucks prohibited). Code 3 (prohibited at certain times) leaves
//        it open; code 5 (designated truck route) is named. A linear record counts when it covers 0.01 mi or more of a
//        piece. (1.9.11, 20 Dec 2026, L115) Also a NO: a bridge, railroad or other structure over a course piece with less
//        than 13 ft 6 in under it (G.S. 20-116(c)), from NCDOT's statewide routing source of 2 Mar 2021
//        (NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded layer 3: MIN_VERT_UND_CLR, placed by UNDERRTE_I + UNDER_MP;
//        all 58 state-road rows statewide sit at that measure on today's roads layer, checked 20 Dec). It is the only
//        clearance NCDOT serves; the current structures layers have none, and the answer gives the record's date.
//        VERT_OVER_CLR is not used: it repeats the under clearance on rows such as I-85 bridge 900113. Otherwise YES,
//        saying what was checked and that turn radii are not in NCDOT's data (no layer records them; surveyed road edges
//        exist only for some right-of-way projects); with the ordinance layer or the 2021 source unreachable the question
//        stays open.
//   The signal-retiming question is no longer asked (scope, Austin 4 Dec 2026, L35).
// A NO on a deciding question rules the movement out, as a reviewer's NO does, and the search runs again.
const REVIEWED_Q = new Map(@@include(data/reviewed_questions.json)@@.map(r => [r[1], {a: r[2], scen: r[0]}]));
const ROADDATA = HOST + "NCDOT_RoadNC/RoadNC_RoadData/MapServer/";
const BARRIERS = {RPB: "rigid positive barrier", SRPB: "semi-rigid positive barrier", FPB: "flexible positive barrier"};
const THROUGH_MI = 50 / 5280, NEAR_MI = 0.05, POST_TTST = 40, AUTO_ROUNDS = 5, OVER_MI = 0.01;
const STRUCT_LAYERS = [[0, "bridge"], [1, "pipe"], [2, "culvert"], [4, "tunnel"], [7, "structure"]];
const PIMS = HOST + "NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3/query", LEGAL_FT = 13.5, PIMS_DATE = "2 Mar 2021";
// Temporary work zone limits (height, width, weight, no trucks) are in DriveNC's WZDx feed, www.drivenc.gov/api/wzdx (USDOT WZDx spec 4.2),
// which answers only with a DriveNC developer key; the project has none (20 Dec 2026), so a YES covers permanent restrictions only.
const WZDX_NOTE = " Temporary work zone limits are not read: they are in DriveNC's WZDx feed, which needs a developer key.";
const NCTN = "https://services.arcgis.com/NuWFvHYDMVmmxMeM/ArcGIS/rest/services/NCTN_Truck_Restricted_Routes_View/FeatureServer/0/query";
const TRUCK_CODES = {2: "Parkway, trucks and commercial vehicles prohibited", 3: "trucks and commercial vehicles prohibited during specific periods", 4: "trucks and commercial vehicles prohibited", 5: "designated truck route (federally approved)"};
const BY_TEXT = {review: "answered by Claude's review, 15 Dec", data: "answered from NCDOT data", plan: "answered by the incident plan"};
// what the reviewer sees: their own answer, else the one looked up
const answerOf = id => answers.get(id) || (G && G.auto && G.auto.has(id) ? G.auto.get(id).a : null);
const answeredBy = id => answers.has(id) ? "reviewer" : (G && G.auto && G.auto.has(id) ? G.auto.get(id).by : null);
const ridOk = e => /^\d{11}$/.test(e.rid || "") && e.mp0 != null && e.mp1 != null;
const fwdOn = (e, from) => from === e.u;
const rowsAt = (rows, m, pad) => (rows || []).filter(r => r[1] - pad <= m && r[2] + pad >= m);
const rowsOver = (rows, lo, hi) => (rows || []).filter(r => r[2] >= lo - 1e-6 && r[1] <= hi + 1e-6);
const roadName = e => link(e.c) ? "the ramp" + (e.sn ? " (" + e.sn + ")" : "") : (e.sn || e.rn || e.rid);
const timeOf = t => new Date(t).toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
// every question of every course of the current result
const allQs = () => RESULT ? RESULT.courses.flatMap(c => c.qs) : [];
// ---- NCDOT road data for a set of RouteIDs, read live, kept on the graph ----
// 1.9.20: what could not be read is asked for again on the next search, when the connection returns, or by "Try again". Each of the
// three sources (road data and structures; bridge clearances; truck ordinances) keeps its own set of the RouteIDs it has answered,
// and its state is "failed" only while one of them is still missing. A group's rows are kept only when all of it was read, so a
// second try never doubles them.
const qdWant = (D, rids) => { const all = new Set([...D.rids, ...rids]), miss = S => [...all].filter(r => !S.has(r)).sort(); return {main: miss(D.rids), low: miss(D.lowRids), nctn: miss(D.nctnRids)}; };
const newQd = () => ({rids: new Set(), lowRids: new Set(), nctnRids: new Set(), l16: new Map(), l22: new Map(), l23: new Map(), l27: new Map(), l9: new Map(), l13: new Map(), posted: new Map(), low: new Map(), lowState: "none", lowErr: null, nctn: new Map(), nctnState: "none", nctnErr: null, taken: null, state: "none", err: null});
const qdFailed = D => !!D && [D.state, D.lowState, D.nctnState].includes("failed");
async function readQuestionData(g, rids) {
  const D = g.qd || (g.qd = newQd());
  if (D.pending) { await D.pending; return D; }
  const W = qdWant(D, rids); if (!W.main.length && !W.low.length && !W.nctn.length) return D;
  let done; D.pending = new Promise(r => { done = r; });
  const add = (M, k, row) => (M.get(k) || M.set(k, []).get(k)).push(row), parts = L => { const out = []; for (let i = 0; i < L.length; i += 60) out.push(L.slice(i, i + 60)); return out; }, quoted = part => part.map(r => "'" + r + "'").join(",");
  const layers = [[16, "Direction,TravelDirection", "l16"], [22, "LeftTurnLaneType", "l22"], [23, "MedianType", "l23"], [27, "RightTurnLaneType", "l27"], [9, "PostedRoute", "l9"], [13, "TruckRoute", "l13"]];
  if (W.main.length) { D.state = "reading";
    try {
      for (const part of parts(W.main)) { const list = quoted(part), rows = [];
        for (const [L, f, k] of layers) { const fs = await qAll(ROADDATA + L + "/query", {where: "RouteID IN (" + list + ")", outFields: "RouteID,FromMeasure,ToMeasure," + f, returnGeometry: false});
          fs.forEach(x => { const a = x.attributes; rows.push([D[k], String(a.RouteID), [String(a.RouteID), a.FromMeasure, a.ToMeasure].concat(f.split(",").map(n => a[n]))]); }); }
        for (const [L, kind] of STRUCT_LAYERS) { const bs = await qAll(HOST + "NCDOT_Structures/MapServer/" + L + "/query", {where: "RTE_ID IN (" + list + ") AND (POSTED_TTST<" + POST_TTST + " OR POSTED_SV=0)", outFields: "BRDG_NBR,RTE_ID,MP,POSTED_SV,POSTED_TTST,F_CARRIED,FTR_INTRSC", returnGeometry: false});
          bs.forEach(x => { const a = Object.assign({kind}, x.attributes); rows.push([D.posted, String(a.RTE_ID), a]); }); }
        rows.forEach(r => add(...r)); part.forEach(r => D.rids.add(r)); D.taken = new Date().toISOString(); }
      D.state = "live"; D.err = null;
    } catch (e) { D.state = "failed"; D.err = e.message; log("ERROR (NCDOT road data for the questions) " + e.message); } }
  // the two sources beside the road data, for the RouteIDs it has answered
  const beside = async (want, S, k, what, read) => { let err = null;
    for (const part of parts(want.filter(r => D.rids.has(r)))) { try { await read(part, quoted(part)); part.forEach(r => S.add(r)); } catch (e) { err = e.message; log("ERROR (" + what + ") " + e.message); break; } }
    if (D.rids.size) { D[k + "State"] = [...D.rids].every(r => S.has(r)) ? "live" : "failed"; D[k + "Err"] = err; } };
  const W2 = qdWant(D, rids);
  await beside(W2.low, D.lowRids, "low", "NCDOT bridge clearances, 2021 routing source", async (part, list) => { const fs = await qAll(PIMS, {where: "UNDERRTE_I IN (" + list + ") AND MIN_VERT_UND_CLR>0 AND MIN_VERT_UND_CLR<" + LEGAL_FT, outFields: "BRDG_NBR,F_CARRIED,FTR_INTRSC,UNDERRTE_I,UNDER_MP,MIN_VERT_UND_CLR", returnGeometry: false});
    fs.forEach(x => { const a = x.attributes; add(D.low, String(a.UNDERRTE_I), a); }); });
  await beside(W2.nctn, D.nctnRids, "nctn", "NCDOT truck restriction ordinances, NCTN", async (part, list) => { const fs = await qAll(NCTN, {where: "GIS_Rte_Cd IN (" + part.join(",") + ") OR RID IN (" + list + ")", outFields: "GIS_Rte_Cd,HO_MP_BGN,HO_MP_END,RID,FMEAS,TMEAS,ORDINANCE,Effective_,FTR_TXT,DESCRIPTIO,LOC_ERROR", returnGeometry: false});
    fs.forEach(x => { const a = x.attributes, ho = String(Math.round(a.GIS_Rte_Cd || 0)), rid = String(a.RID || "").trim();
      if (part.includes(ho)) add(D.nctn, ho, [ho, a.HO_MP_BGN, a.HO_MP_END, a]);
      if (/^\d{11}$/.test(rid) && part.includes(rid) && a.TMEAS > a.FMEAS) add(D.nctn, rid, [rid, a.FMEAS, a.TMEAS, a]); }); });
  D.pending = null; done(); return D; }
// ---- one question, one answer: {a: "yes" | "no", by, how} or {open: note} or null ----
// An open note is what NCDOT's data does say, unless it carries a look-up state: "failed" (could not be read), "in progress", or
// "not available" (nothing to look up by). Those three are never given out as evidence (1.9.20).
const unread = (D, failed, reading) => D && D.state === "failed" ? {open: failed + " (" + D.err + ")", look: "failed"} : {open: reading, look: "in progress"};
function rampAnswer(q, D) {
  const notes = []; let no = null;
  for (const s of q.ctx.steps) { const e = s.e, fwd = fwdOn(e, s.from);
    const l16 = D && ridOk(e) && D.rids.has(e.rid) ? rowsOver(D.l16.get(e.rid), Math.min(e.mp0, e.mp1), Math.max(e.mp0, e.mp1)) : null;
    const oneLive = l16 && l16.length ? l16.every(r => r[4] === "One-way") : null;
    if (e.one && !fwd) no = (no || []).concat(roadName(e) + " is one-way the other way");
    if (!e.one && !fwd && oneLive === true) no = (no || []).concat(roadName(e) + " is one-way the other way (RoadData 16: " + l16.map(r => r[3]).join(", ") + ")");
    notes.push(roadName(e) + (e.one ? " one-way, driven along its drawn direction" : " two-way") + (l16 && l16.length ? " (RoadData 16: " + [...new Set(l16.map(r => r[3] + " " + r[4]))].join(", ") + ")" : "")); }
  if (no) return {a: "no", by: "data", how: no.join("; ") + "."};
  const t = notes.join("; "); return {a: "yes", by: "data", how: t[0].toUpperCase() + t.slice(1) + ". NCDOT's one-way pieces run along their own geometry (rule 11)" + (D && D.state === "live" ? "; read live " + timeOf(D.taken) : "; from the network shown, RoadData 16 not read") + "."}; }
function turnAnswer(q, D) {
  const {a, aFrom, b, bFrom, dir} = q.ctx;
  if (!ridOk(a) || !ridOk(b)) return {open: "The network shown has no RouteIDs here, so NCDOT's road data can't be looked up.", look: "not available"};
  if (!D || !D.rids.has(a.rid) || !D.rids.has(b.rid)) return unread(D, "NCDOT's road data could not be reached, so this is not looked up yet", "Looking up NCDOT's road data…");
  const mA = fwdOn(a, aFrom) ? a.mp1 : a.mp0, mB = fwdOn(b, bFrom) ? b.mp0 : b.mp1, left = /(turn|bear) left|from the left|U-turn/.test(dir), right = /(turn|bear) right|from the right/.test(dir);
  const crossed = left ? [[a, mA], [b, mB]].filter(([e]) => !e.one && !link(e.c)) : [];
  for (const [e, m] of crossed) { const bar = (D.l23.get(e.rid) || []).find(r => BARRIERS[r[3]] && r[1] <= m - THROUGH_MI && r[2] >= m + THROUGH_MI);
    if (bar) return {a: "no", by: "data", how: `NCDOT records a ${BARRIERS[bar[3]]} median on ${roadName(e)} from ${(+bar[1]).toFixed(3)} to ${(+bar[2]).toFixed(3)} (${e.rid}), through this junction at ${(+m).toFixed(3)}: ${/^turn|U-turn/.test(dir) ? "a " + dir.replace("make a ", "") : "this movement"} can't cross it (RoadData 23, read live ${timeOf(D.taken)}).`}; }
  const lanes = left ? D.l22 : right ? D.l27 : null, lane = lanes ? rowsAt(lanes.get(a.rid), mA, NEAR_MI) : [];
  const noPeak = lane.find(r => r[3] === "No Peak");
  if (noPeak) return {open: `NCDOT records "No turns during peak time" for this ${left ? "left" : "right"} turn on ${roadName(a)} (RoadData ${left ? 22 : 27}, read live ${timeOf(D.taken)}): allowed off-peak only.`};
  const med = crossed.map(([e, m]) => rowsAt(D.l23.get(e.rid), m, 0).map(r => r[3]).filter(Boolean).map(t => roadName(e) + " median " + t)).flat();
  return {a: "yes", by: "data", how: [`The two roads meet at grade here and ${b.one ? roadName(b) + " is one-way in this direction" : "both directions are kept"}`,
    left ? (crossed.length ? "no barrier median to cross" + (med.length ? " (" + med.join("; ") + ")" : "") : "no two-way road to cross") : "",
    lane.length ? `${left ? "left" : "right"}-turn lane recorded on ${roadName(a)} (${lane.map(r => r[3] || "type not given").join(", ")})` : "",
    `no NCDOT record forbids it (RoadData 16, 22, 23, 27, read live ${timeOf(D.taken)}); turn-prohibition signs are not in NCDOT's data`].filter(Boolean).join("; ") + "."}; }
function truckAnswer(q, D) {
  const P = q.ctx.pieces.filter(ridOk);
  if (!D || P.some(e => !D.rids.has(e.rid))) return unread(D, "NCDOT's structure and road records could not be reached, so truck restrictions are not checked yet", "Looking up NCDOT's truck restrictions and weight postings…");
  const T = timeOf(D.taken), no = [], seen = new Set(), notes = [], once = (k, t, L) => { if (!seen.has(k)) { seen.add(k); L.push(t); } };
  const span = e => [Math.min(e.mp0, e.mp1), Math.max(e.mp0, e.mp1)];
  const over = (rows, e) => { const [lo, hi] = span(e); return (rows || []).filter(r => Math.min(r[2], hi) - Math.max(r[1], lo) >= OVER_MI - 1e-9); };
  P.forEach(e => { const [lo, hi] = span(e);
    (D.low.get(e.rid) || []).forEach(b => { if (b.UNDER_MP >= lo - 0.002 && b.UNDER_MP <= hi + 0.002) { const ft = Math.floor(b.MIN_VERT_UND_CLR), inch = Math.round((b.MIN_VERT_UND_CLR - ft) * 12);
      once("c" + b.BRDG_NBR, `${b.F_CARRIED} (structure ${b.BRDG_NBR}) crosses over ${roadName(e)} at ${(+b.UNDER_MP).toFixed(3)} with ${inch === 12 ? ft + 1 + " ft" : ft + " ft " + inch + " in"} under it, below the 13 ft 6 in legal height (NCDOT routing source of ${PIMS_DATE})`, no); } });
    (D.posted.get(e.rid) || []).forEach(b => { if (b.MP >= lo - 0.002 && b.MP <= hi + 0.002) once("s" + b.kind + b.BRDG_NBR, `${b.kind || "bridge"} ${b.BRDG_NBR} on ${roadName(e)} (${b.F_CARRIED} over ${b.FTR_INTRSC}) is posted ${b.POSTED_SV === 0 || b.POSTED_TTST === 0 ? "closed (0 tons)" : b.POSTED_TTST + " tons for a tractor-trailer, " + b.POSTED_SV + " for a single unit"} (NCDOT structures)`, no); });
    over(D.nctn.get(e.rid), e).forEach(r => { const a = r[3], t = `NCDOT truck restriction ordinance ${a.ORDINANCE} (effective ${a.Effective_}) on ${roadName(e)} (${a.FTR_TXT}, ${(+r[1]).toFixed(3)} to ${(+r[2]).toFixed(3)}): "${String(a.DESCRIPTIO || "").trim()}"${/[.)]$/.test(String(a.DESCRIPTIO || "").trim()) ? "" : " (NCDOT's text ends there)"}`;
      once("n" + a.ORDINANCE, /\blanes?\b/i.test(a.DESCRIPTIO || "") ? t + " (a lane restriction, not a route ban)" : t, /\blanes?\b/i.test(a.DESCRIPTIO || "") ? notes : no); });
    over(D.l9.get(e.rid), e).forEach(r => once("p" + e.rid + ":" + r[1], `${roadName(e)} is a posted light-traffic road from ${(+r[1]).toFixed(3)} to ${(+r[2]).toFixed(3)} (RoadData 9, ordinance ${r[3]}): axle weights over 13,000 lb are prohibited (G.S. 20-118(b)(4))`, no));
    over(D.l13.get(e.rid), e).forEach(r => { const c = +r[3], t = `${roadName(e)}: ${TRUCK_CODES[c] || "truck network code " + c} (RoadData 13)`;
      once("t" + e.rid + c, t, c === 2 || c === 4 ? no : notes); }); });
  if (no.length) return {a: "no", by: "data", how: no.join("; ") + ` (read live ${T}). Trucks need another course; this one stays for other traffic.`};
  const timed = notes.filter(t => /specific periods/.test(t));
  if (timed.length) return {open: timed.join("; ") + `: allowed outside those periods only (read live ${T}).`};
  if (P.some(e => !D.nctnRids.has(e.rid))) return {open: `NCDOT's truck restriction ordinances (NCTN, ArcGIS Online) could not be reached${D.nctnErr ? " (" + D.nctnErr + ")" : ""}; no posted structure or light-traffic road on the course's ${P.length} road pieces (read live ${T}).`, look: "failed"};
  if (P.some(e => !D.lowRids.has(e.rid))) return {open: `NCDOT's bridge clearances (2021 routing source) could not be reached${D.lowErr ? " (" + D.lowErr + ")" : ""}; no posted structure, light-traffic road or truck restriction ordinance on the course's ${P.length} road pieces (read live ${T}).`, look: "failed"};
  const clr = `, and no structure over them lower than 13 ft 6 in (NCDOT routing source of ${PIMS_DATE})`;
  const sec = q.ctx.secRoads, checked = `no posted bridge, pipe or culvert, no light-traffic road, no truck restriction ordinance on the course's ${P.length} road pieces (NCDOT structures, RoadData 9 and 13, NCTN truck restrictions, read live ${T})` + clr
    + (notes.length ? "; " + [...new Set(notes)].join("; ") : "");
  if (!sec.length) return {a: "yes", by: "data", how: `Ramps and US or NC routes only; ${checked}.` + WZDX_NOTE};
  return {a: "yes", by: "data", how: `No NCDOT record restricts trucks on the secondary roads (${sec.join(", ")}): ${checked}. Turn radii are not in NCDOT's data.` + WZDX_NOTE}; }
function signAnswer(q) {
  const g = G; if (!g.wide) return {open: g.wideState === "loading" ? "Checking the incident plan's sign area…" : "The incident plan's " + SIGN_ROUTE_MI + " mi / " + SIGN_ADJ_MI + " mi sign area is not loaded.", look: g.wideState === "loading" ? "in progress" : g.wideState === "failed" ? "failed" : "not available"};
  const m = q.ctx.exitM, S = plan().signs.filter(x => !x.unclear && (x.pos === "route" ? x.d.m <= m + 1e-6 : -x.joinMi <= m + 1e-6));
  if (!S.length) return {open: `The incident plan lists no message sign upstream of this exit within ${SIGN_ROUTE_MI} mi on the route or ${SIGN_ADJ_MI} mi on feeding roads. Portable signs and live sign status are not in NCDOT's inventory.`};
  const x = S[0]; return {a: "yes", by: "plan", how: `${x.d.name}${x.d.descr ? " (" + x.d.descr + ")" : ""}, ${x.pos === "route" ? (m - x.d.m).toFixed(1) + " mi before the exit on the affected route" : "on " + x.road + ", " + x.mi.toFixed(1) + " mi from where it joins the affected route, " + (x.joinMi + m).toFixed(1) + " mi before the exit"}${S.length > 1 ? "; " + (S.length - 1) + " more in the incident plan" : ""}.`}; }
// ---- fill G.auto from everything above; the live part runs after ----
function answerOne(q, D) {
  if (q.key && REVIEWED_Q.has(q.key)) { const r = REVIEWED_Q.get(q.key); return {a: r.a, by: "review", how: "Settled on aerial imagery by Claude's review of 15 Dec 2026 (L89) for scenario " + r.scen + "'s leading course: " + (q.id.startsWith("e:") ? "the ramp carries traffic this way." : "an at-grade junction or a ramp merge or diverge with no barrier.")}; }
  if (q.id.startsWith("e:")) return rampAnswer(q, D);
  if (q.id.startsWith("m:")) return turnAnswer(q, D);
  if (q.id.startsWith("c:truck")) return truckAnswer(q, D);
  if (q.id.startsWith("c:sign")) return signAnswer(q);
  return null; }
function autoSync() { const g = G; if (!g || !RESULT) return false; const A = g.auto || (g.auto = new Map()), N = g.autoNote || (g.autoNote = new Map()), S = g.autoLook || (g.autoLook = new Map());
  let newNo = false;
  allQs().forEach(q => { const r = answerOne(q, g.qd); N.delete(q.id); S.set(q.id, r && r.a ? "answered" : r && r.look || (r ? "not settled" : "not available"));
    if (r && r.a) { const was = A.get(q.id); A.set(q.id, r); if (r.a === "no" && q.dq && (!was || was.a !== "no") && !answers.has(q.id)) newNo = true; }
    else { A.delete(q.id); if (r && r.open) N.set(q.id, r.open); } });
  return newNo; }
async function autoAnswer() { const g = G; if (!g || !RESULT) return;
  if (autoSync()) return rerunFromAuto(g);
  const rids = new Set(); allQs().forEach(q => { const c = q.ctx || {};
    [c.a, c.b].concat(c.steps ? c.steps.map(s => s.e) : [], c.pieces || []).forEach(e => { if (e && ridOk(e)) rids.add(e.rid); }); });
  if (!rids.size) return;
  if (g.qd) { const W = qdWant(g.qd, rids); if (!W.main.length && !W.low.length && !W.nctn.length) return; }
  g.lookBusy = (g.lookBusy || 0) + 1;
  if (G === g && (TAB === "courses" || TAB === "data")) render();
  try { await readQuestionData(g, rids); if (g.qd.state !== "failed" && qdWant(g.qd, rids).main.length) await readQuestionData(g, rids); } finally { g.lookBusy--; }   // a read already under way was for an earlier search: then read what this one adds
  if (G !== g) return;
  log("questions looked up: " + rids.size + " RouteIDs, NCDOT road data " + g.qd.state + (g.qd.state === "live" ? " (" + g.qd.taken + ")" : ""));
  if (autoSync()) return rerunFromAuto(g);
  render(); }
function rerunFromAuto(g) { g.autoRounds = (g.autoRounds || 0) + 1;
  if (g.autoRounds > AUTO_ROUNDS) { log("questions: " + AUTO_ROUNDS + " searches in a row ruled out movements from data; stopping here"); render(); return; }
  log("questions: NCDOT data rules out a movement on a course; searching again"); runSearch(); vb = null; render(); }
// the failed look-ups again: by the "Try again" button, and by themselves when the browser says the connection is back
function retryLookups() { const g = G; if (!g || !RESULT || g.lookBusy || !qdFailed(g.qd)) return; log("questions: trying the failed look-ups again"); autoAnswer().catch(e => log("ERROR (questions) " + e.message)); }
window.addEventListener("online", retryLookups);
// each question's look-up for the exports: its state, the reason where it failed, and evidence only where data was read
function lookOf(id) { const look = G.autoLook && G.autoLook.get(id) || null, note = G.autoNote && G.autoNote.get(id) || null, au = G.auto && G.auto.get(id), read = look === "answered" || look === "not settled";
  return {status: look, error: look === "failed" ? note : null, evidence: answers.has(id) || !read ? null : au ? au.how : note}; }
// summary for the panel and the outputs
function autoSummary() { const Q = allQs(), un = new Set(), out = {questions: 0, byReviewer: 0, byReview: 0, byData: 0, byPlan: 0, open: 0, deciding: 0, decidingOpen: 0};
  Q.forEach(q => { if (un.has(q.id)) return; un.add(q.id); out.questions++; if (q.dq) out.deciding++;
    const by = answeredBy(q.id); if (by === "reviewer") out.byReviewer++; else if (by === "review") out.byReview++; else if (by === "data") out.byData++; else if (by === "plan") out.byPlan++; else { out.open++; if (q.dq) out.decidingOpen++; } });
  out.data = G && G.qd ? {state: G.qd.state, taken: G.qd.taken, error: G.qd.err} : {state: "none"}; return out; }
