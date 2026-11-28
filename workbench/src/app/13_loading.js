// ---------- loading ----------
const setStatus = s => { $("status").textContent = s; $("status").dataset.base = s; };
const flash = s => { const el = $("status"); el.textContent = s; clearTimeout(flash.t); flash.t = setTimeout(() => { el.textContent = el.dataset.base || ""; }, 2500); };
function afterLoad() { answers.clear(); RESULT = null; SEL = 0; ROUTE.a = ROUTE.b = ROUTE.res = ROUTE.pick = null; ROUTE.via = []; ROUTE.kept = []; vb = null; VIEWS = {}; SCROLL = {}; SHOWN = null; REACHED = new Set(["courses", TAB]); FIRST = true; }
async function loadOffline() { if (restore("0|embedded")) return; stash(); setStatus("loading…"); $("sc").value = 0; G = await graphFromEmbedded(); SV = null; afterLoad(); QUICK = quickRoutes(G); runSearch();
  log("Offline network for scenario 1: " + G.edges.length + " segments, " + G.devsAll.length + " device records"); setStatus("Offline · data of 2 Nov 2026"); render(); }
function scenNow() { const s0 = SCEN[+$("sc").value], m = $("pos").value; return Object.assign({}, s0, {lrs: m === "nov2" ? s0.lrs2nov : s0.lrs, lrsSource: m === "nov2" ? "earlier estimate" : "measured"}); }
function useGraph(g, statusText) { stash(); G = g; SV = null; afterLoad(); $("sc").value = g.scen.id - 1; QUICK = quickRoutes(G);
  log((g.cw ? "affected carriageway: " + g.cw.rids.join(" → ") + "; searched " + g.cw.upMi + " mi up / " + g.cw.downMi + " mi down (wanted " + g.cw.wantUpMi + " / " + g.cw.wantDownMi + ")" + (g.cw.short ? "; the carriageway ends inside the window" : "") + (g.cw.forks.length ? "; forks at " + g.cw.forks.join(", ") : "") + "; " : "")
    + (g.countyJoins && g.countyJoins.length ? g.countyJoins.length + " county-line joins; " : "") + g.crossings.length + " ramp crossings kept apart; " + (g.bridgesRead ? g.bridgeSplits.length + " bridge crossings kept apart; " : "bridge records not read; ") + g.devsDropped + " device records not counted");
  setStatus(statusText); render(); }
async function loadLive() {
  const s = scenNow(), i = +$("sc").value; setStatus("Loading…"); log("--- live load, scenario " + s.id + ", LRS " + s.lrs + " (" + s.lrsSource + ")");
  try { let g = null;
    for (let t = 0; t < TRIES.length; t++) { const raw = await fetchNetwork(s, TRIES[t], {secondary: $("sr").checked}); g = graphFromFeatures(raw, "live");
      if (quickRoutes(g).primary || t === TRIES.length - 1) break; log("No diversion in the 3-mi area; retrying with a 6-mi area and a 5-mi downstream end."); }
    useGraph(g, "Live · " + new Date().toLocaleTimeString()); loadWide();
  } catch (e) { log("ERROR " + e.message);
    await showSaved(i, "NCDOT could not be reached (" + e.message + "), so the saved view is shown."); }
}
async function loadFile(file) {
  try { const raw = JSON.parse(await file.text()); if (raw.kind !== "ncdot-detour-workbench-network" || !raw.segs) throw new Error("not a network file saved from this page");
    $("sc").value = raw.scenId - 1; log("--- network file " + file.name + ", scenario " + raw.scenId + ", taken " + raw.taken + (raw.wide ? "; with the " + SIGN_ROUTE_MI + " mi / " + SIGN_ADJ_MI + " mi sign area, taken " + raw.wide.taken : ""));
    const g = graphFromFeatures(raw, "file"); if (raw.wide && raw.wide.segs) { g.wide = graphFromFeatures(raw.wide, "wide"); g.wideState = "done"; }
    useGraph(g, "File · data of " + String(raw.taken).slice(0, 10));
  } catch (e) { setStatus("could not open the file: " + e.message); log("ERROR (file) " + e.message); }
}
let SNAPS = null;
async function showSaved(i, why) {
  try { $("sc").value = i; SNAPS = SNAPS || SNAP_DATA;
    const z = SNAPS[i], D = z[12], M = z[13] || null, s = Object.assign({}, SCEN[z[0]], M ? {lrs: M.lrs, lrsSource: M.lrsSource} : {lrs: SCEN[z[0]].lrs2nov, lrsSource: "earlier estimate"}), t = M ? {box: M.box, up: M.up, down: M.down} : TRIES[SAVED_TRY[i]], nodes = z[11].map(p => ({p}));
    const R = r => r && {stored: r[0], ft: r[1].reduce((a, e) => a + e[3], 0), path: r[1].map(e => ({rn: D[e[0]], sn: D[e[1]], c: D[e[2]], L: e[3], cross: D[e[4]], pts: dec(e[7], 10), ends: [nodes[e[5]], nodes[e[6]]]}))};
    const fix = r => { if (!r) return r; r.path.forEach((e, k) => { const nx = r.path[k + 1]; e.at = nx ? (e.ends.find(n => nx.ends.includes(n)) || e.ends[1]).p : e.ends[1].p; }); return r; };
    SV = {s, taken: M ? M.taken : null, P: z[1], box: t.box, up: t.up, down: t.down, digit: {joins: z[3][0], pairs: z[3][1]}, normal: z[4] == null ? null : {ft: z[4]}, primary: fix(R(z[7])), alternate: fix(R(z[8])), nseg: z[5], ndev: z[6], why,
      segs: z[10].map(g => ({c: D[g[0]], on: !!g[1], pts: dec(g[2], 20)})), devs: z[9].map(d => ({name: D[d[0]], descr: D[d[1]], dms: d[2] === 1, p: [d[3], d[4]]}))};
    stash(); G = null; afterLoad(); QUICK = {normal: SV.normal, primary: SV.primary, alternate: SV.alternate}; if (TAB === "router" || TAB === "plan") TAB = "courses";
    setStatus("Saved view · data of " + (SV.taken ? new Date(SV.taken).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : "2 Nov 2026")); render();
  } catch (e) { setStatus("failed: " + e.message); log("ERROR (saved view) " + e.message); }
}
function runSearch() { const bans = new Set([...answers].filter(([id, a]) => a === "no" && (id.startsWith("m:") || id.startsWith("e:"))).map(([id]) => id));
  const t0 = performance.now(); RESULT = search(bans); RESULT.bans = bans; RESULT.ms = Math.round(performance.now() - t0); SEL = 0;
  log("course search: " + RESULT.courses.length + " courses, " + RESULT.labels + " partial routes examined, " + RESULT.ms + " ms" + (RESULT.limit ? " (stopped at the limit)" : "")); }

