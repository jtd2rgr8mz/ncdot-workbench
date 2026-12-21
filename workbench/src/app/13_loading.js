// ---------- loading ----------
const setStatus = s => { $("status").textContent = s; $("status").dataset.base = s; };
const flash = s => { const el = $("status"); el.textContent = s; clearTimeout(flash.t); flash.t = setTimeout(() => { el.textContent = el.dataset.base || ""; }, 2500); };
function afterLoad() { answers.clear(); RESULT = null; SEL = 0; ROUTE.a = ROUTE.b = ROUTE.res = ROUTE.pick = null; ROUTE.via = []; ROUTE.kept = []; vb = null; VIEWS = {}; SCROLL = {}; SHOWN = null; REACHED = new Set(["courses", TAB]); FIRST = true; }
async function loadOffline() { if (restore("0|embedded")) return; stash(); setStatus("loading…"); $("sc").value = 0; G = await graphFromEmbedded(); SV = null; afterLoad(); QUICK = quickRoutes(G); runSearch();
  log("Offline network for scenario 1: " + G.edges.length + " segments, " + G.devsAll.length + " device records"); setStatus("Offline · data of 2 Nov 2026"); render(); }
function scenNow() { const s0 = SCEN[+$("sc").value], m = $("pos").value; return Object.assign({}, s0, {lrs: m === "nov2" ? s0.lrs2nov : s0.lrs, lrsSource: m === "nov2" ? "earlier estimate" : "measured (" + (s0.from || "device anchor") + ")"}); }
function useGraph(g, statusText) { stash(); G = g; SV = null; afterLoad(); $("sc").value = g.scen.id - 1; QUICK = quickRoutes(G);
  log((g.cw ? "affected carriageway: " + g.cw.rids.join(" → ") + "; searched " + g.cw.upMi + " mi up / " + g.cw.downMi + " mi down (wanted " + g.cw.wantUpMi + " / " + g.cw.wantDownMi + ")" + (g.cw.short ? "; the carriageway ends inside the window" : "") + (g.cw.forks.length ? "; forks at " + g.cw.forks.join(", ") : "") + "; " : "")
    + (g.countyJoins && g.countyJoins.length ? g.countyJoins.length + " county-line joins; " : "") + g.crossings.length + " ramp crossings kept apart; " + (g.bridgesRead ? g.bridgeSplits.length + " bridge crossings kept apart; " : "bridge records not read; ") + g.devsDropped + " device records not counted");
  setStatus(statusText); runSearch(); render(); }   // 1.9.16: every load goes straight to the detour (a live load and a file waited for "Find courses")
const dayGB = t => new Date(t).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"});
// Both loads search the 3-mile area first and widen to 6 miles only when it holds no diversion (diversion method, 19 Nov).
async function buildGraph(s, src, source) { let g = null;
  for (let t = 0; t < TRIES.length; t++) { const raw = await fetchNetwork(s, TRIES[t], {secondary: $("sr").checked}, src); g = graphFromFeatures(raw, source);
    if (quickRoutes(g).primary || t === TRIES.length - 1) break; log("No diversion in the 3-mi area; retrying with a 6-mi area and a 5-mi downstream end."); }
  return g; }
// The network stored in this page (1.9.5): any of the ten scenarios, with its courses, routes and sign plan, no connection
// needed. why: the reason it is shown in place of a live load, if any.
async function loadStored(i, why) {
  $("sc").value = i; const s = scenNow(); setStatus("Opening the stored network…"); log("--- stored network, scenario " + s.id + ", LRS " + s.lrs + " (" + s.lrsSource + ")");
  try { await openPrebuilt().catch(e => log("the prebuilt graph could not be opened (" + e.message + "); the box is joined anew"));
    const g = await buildGraph(s, STORED, "store"), day = dayGB(STORE.taken);
    g.note = (why ? why + " " : "") + "Network stored in this page: NCDOT data of " + day + (g.prebuilt ? ", junctions from the graph prebuilt for the whole stored network" : "") + ". Load live to check it against NCDOT today.";
    useGraph(g, "Stored network · NCDOT data of " + day); await loadWide(STORED);
  } catch (e) { log("ERROR (stored network) " + e.message);
    if (SCEN[i].custom) { setStatus("The stored network could not be opened: " + e.message); return; }   // an operator's incident has no saved view
    await showSaved(i, (why ? why + " " : "") + "The stored network could not be opened (" + e.message + "), so the saved view is shown."); }
}
async function loadLive() {
  const s = scenNow(), i = +$("sc").value; setStatus("Loading…"); log("--- live load, scenario " + s.id + ", LRS " + s.lrs + " (" + s.lrsSource + ")");
  let g = null;
  try { g = await buildGraph(s, LIVE, "live"); useGraph(g, "Live · " + new Date().toLocaleTimeString()); loadWide(LIVE); }
  catch (e) { log("ERROR " + e.message); return loadStored(i, "NCDOT could not be reached (" + e.message + "), so the stored network is shown."); }
  // live as the check: the stored answer for the same box, compared feature by feature
  try { const d = await checkAgainstStore(g.raw), day = dayGB(d.taken), part = k => d[k].onlyLive || d[k].onlyStore ? `${d[k].onlyLive} only live, ${d[k].onlyStore} only stored` : "same";
    log("check against the stored network of " + day + ": carriageway " + part("main") + "; road pieces " + part("segs") + " (" + d.segs.live + " live); devices " + part("devs") + "; bridges " + part("bridges"));
    g.note = d.same ? "Live NCDOT data gives exactly the network stored in this page (NCDOT data of " + day + ")."
      : "Live NCDOT data differs from the network stored in this page (NCDOT data of " + day + "): " + ["main", "segs", "devs", "bridges"].filter(k => d[k].onlyLive || d[k].onlyStore)
        .map(k => ({main: "carriageway pieces", segs: "road pieces", devs: "devices", bridges: "structures"})[k] + " " + d[k].onlyLive + " only live, " + d[k].onlyStore + " only stored").join("; ") + ". The live data is used.";
  } catch (e) { g.note = "Not checked against the stored network (" + e.message + ")."; log("check against the stored network not made: " + e.message); }
  if (G === g) render();
}
async function loadFile(file) {
  try { const raw = JSON.parse(await file.text()); if (raw.kind !== "ncdot-detour-workbench-network" || !raw.segs) throw new Error("not a network file saved from this page");
    incidentOfFile(raw); $("sc").value = raw.scenId - 1; log("--- network file " + file.name + ", scenario " + raw.scenId + ", taken " + raw.taken + (raw.wide ? "; with the " + SIGN_ROUTE_MI + " mi / " + SIGN_ADJ_MI + " mi sign area, taken " + raw.wide.taken : ""));
    const g = graphFromFeatures(raw, "file"); if (raw.wide && raw.wide.segs) { g.wide = graphFromFeatures(raw.wide, "wide"); g.wideState = "done"; }
    useGraph(g, "File · data of " + String(raw.taken).slice(0, 10));
  } catch (e) { setStatus("could not open the file: " + e.message); log("ERROR (file) " + e.message); }
}
let SNAPS = null;
async function showSaved(i, why) {
  if (SCEN[i] && SCEN[i].custom) { flash("Saved views exist for the ten scenarios only"); return; }
  try { $("sc").value = i; SNAPS = SNAPS || SNAP_DATA;
    const z = SNAPS[i], D = z[12], M = z[13] || null, s = Object.assign({}, SCEN[z[0]], M ? {lrs: M.lrs, lrsSource: M.lrsSource} : {lrs: SCEN[z[0]].lrs2nov, lrsSource: "earlier estimate"});
    if (Math.abs(s.lrs - SCEN[z[0]].lrs) > 0.005) s.approx = `This saved view is at LRS ${s.lrs}, an earlier position; the scenario is now placed at LRS ${SCEN[z[0]].lrs} (${SCEN[z[0]].from || "device anchor"}).`;
    const t = M ? {box: M.box, up: M.up, down: M.down} : TRIES[SAVED_TRY[i]], nodes = z[11].map(p => ({p}));
    const R = r => r && {stored: r[0], ft: r[1].reduce((a, e) => a + e[3], 0), path: r[1].map(e => ({rn: D[e[0]], sn: D[e[1]], c: D[e[2]], L: e[3], cross: D[e[4]], pts: dec(e[7], 10), ends: [nodes[e[5]], nodes[e[6]]]}))};
    const fix = r => { if (!r) return r; r.path.forEach((e, k) => { const nx = r.path[k + 1]; e.at = nx ? (e.ends.find(n => nx.ends.includes(n)) || e.ends[1]).p : e.ends[1].p; }); return r; };
    SV = {s, taken: M ? M.taken : null, P: z[1], box: t.box, up: t.up, down: t.down, digit: {joins: z[3][0], pairs: z[3][1]}, normal: z[4] == null ? null : {ft: z[4]}, primary: fix(R(z[7])), alternate: fix(R(z[8])), nseg: z[5], ndev: z[6], why,
      segs: z[10].map(g => ({c: D[g[0]], on: !!g[1], pts: dec(g[2], 20)})), devs: z[9].map(d => ({name: D[d[0]], descr: D[d[1]], dms: d[2] === 1, p: [d[3], d[4]]}))};
    stash(); G = null; afterLoad(); QUICK = {normal: SV.normal, primary: SV.primary, alternate: SV.alternate}; if (TAB === "router") WANT = TAB = "courses";
    setStatus("Saved view · data of " + (SV.taken ? new Date(SV.taken).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : "2 Nov 2026")); render();
  } catch (e) { setStatus("failed: " + e.message); log("ERROR (saved view) " + e.message); }
}
// bans: every movement answered NO, by the reviewer or from data (12b_answer_questions.js); a reviewer's YES overrides a NO from data
function runSearch() { const ids = new Set([...answers.keys()].concat(G && G.auto ? [...G.auto.keys()] : [])), bans = new Set([...ids].filter(id => answerOf(id) === "no" && (id.startsWith("m:") || id.startsWith("e:"))));
  const t0 = performance.now(); RESULT = search(bans); RESULT.bans = bans; RESULT.ms = Math.round(performance.now() - t0); SEL = 0;
  log("course search: " + RESULT.courses.length + " courses, " + RESULT.labels + " partial routes examined, " + RESULT.ms + " ms" + (RESULT.limit ? " (stopped at the limit)" : ""));
  autoAnswer().catch(e => log("ERROR (questions) " + e.message)); }

