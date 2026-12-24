// ---------- start ----------
// the list: the operator's own incidents first (1.9.15, kept in this browser), then the ten scenarios as worked examples
// and tests (1.9.16); an option's value stays its place in SCEN
const OG_MINE = document.createElement("optgroup"), OG_EX = document.createElement("optgroup");
OG_MINE.label = "Your incidents"; OG_EX.label = "Worked examples (the ten scenarios, kept as tests)"; $("sc").append(OG_MINE, OG_EX);
SCEN.forEach((s, i) => OG_EX.append(new Option(s.t, i)));
initIncidentForm();
const closeMore = () => { $("more").open = false; $("tools").open = false; };
document.querySelectorAll("#tools button[data-tool]").forEach(b => b.onclick = () => { closeMore(); goTab(b.dataset.tool); });
$("bOff").onclick = () => loadStored(+$("sc").value); $("bLive").onclick = () => loadLive();
$("bSaved").onclick = () => { closeMore(); showSaved(+$("sc").value, ""); };
$("bFile").onclick = () => { closeMore(); $("file").click(); }; $("file").onchange = ev => { const f = ev.target.files[0]; if (f) loadFile(f); ev.target.value = ""; };
$("saveNet").onclick = () => { closeMore(); try { saveFile(`ncdot_network_s${G.scen.id}_${String(G.taken).slice(0, 10)}.json`, JSON.stringify(G.wide && G.wide.raw ? Object.assign({}, G.raw, {wide: G.wide.raw}) : G.raw)); } catch (e) { flash("Saving is blocked here"); } };
$("sc").onchange = () => { const i = +$("sc").value; if (LAST.has(i) && restore(LAST.get(i))) return; loadStored(i); };
["dev", "devout", "net"].forEach(id => $(id).onchange = () => draw()); $("ncimg").onchange = setNcImg; $("ncshield").onchange = () => setNcAnn("shield"); $("ncmp").onchange = () => setNcAnn("mp");
const syncSat = () => { $("sat").textContent = $("base").value === "imagery" ? "Street" : "Imagery"; };
$("base").onchange = () => { setBase(); syncSat(); }; $("sat").onclick = () => { $("base").value = $("base").value === "imagery" ? "street" : "imagery"; setBase(); syncSat(); };
document.addEventListener("click", ev => { if (($("more").open || $("tools").open) && !ev.target.closest("#more") && !ev.target.closest("#tools")) closeMore(); if ($("inc").open && !ev.target.closest("#inc") && !ev.target.closest("#lmap")) $("inc").open = false; });
$("fit").onclick = () => { const o = overlayPts(); if (o.length) fitTo(o); else fitAll(); }; $("fitall").onclick = fitAll;
initMap();
window.__t = {turnAt, moveAt, retryLookups, MMS, placeMM, placeWords, wordsParse, directions, askedQs, signedAt, addIncident, pickIncident, mmRoutes, mmDirs, get G() { return G; }, get SV() { return SV; }, get RESULT() { return RESULT; }, get QUICK() { return QUICK; }, ROUTE, answers, answerOf, answeredBy, autoAnswer, autoSummary, REVIEWED_Q, SCEN, TRIES, LOG, graphFromFeatures, graphFromEmbedded, quickRoutes, search, runSearch, routeAB, nearestEdge, useGraph, render, showSaved, loadLive, loadOffline, loadStored, openStore, fetchNetwork, checkAgainstStore, LIVE, STORED, resultJSON, summaryText, buildKml, kmzBlob, saveKmz, resultGeoJSON, gjPos, routeStops, get CAPTURE() { return CAPTURE; }, get MEASURE() { return MEASURE; }, snapOn, measureRoute, MEASURE_NET, NCANN, setNcAnn, planSigns, dirClash, signDirs, roadDirs, plan, planSigns, planCams, loadWide, fetchWide,
  setTab(t) { goTab(t); }, get TAB() { return TAB; }, get WANT() { return WANT; }, SESS, LAST, get VIEWS() { return VIEWS; }, get REACHED() { return REACHED; }, get LEGEND() { return LEGEND; }, get LAY() { return LAY; }, get SCROLL() { return SCROLL; }, OPEN, stash, restore, LCC, TILES, get MAP() { return MAP; }, scr(p) { const r = $("lmap").getBoundingClientRect(), c = MAP.latLngToContainerPoint(ll(p)); return [r.left + c.x, r.top + c.y]; }};
{ const mine = SCEN.filter(s => s.custom); loadStored(mine.length ? mine[mine.length - 1].id - 1 : 0).catch(e => { $("out").innerHTML = '<div class="alert">Failed to start: ' + esc(e.message) + "</div>"; }); }   // the newest of the operator's incidents, else scenario 1
