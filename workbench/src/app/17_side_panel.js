// ---------- side panel ----------
const XROW = '<div class="xrow"><button id="xCopy" title="Copy a text summary">Copy</button><button id="xShare" title="Share or save the result as JSON">Share</button><button id="xKmz" title="Save courses, plan and traced routes as one KMZ for Google Earth or a map app">KMZ</button><button id="xGeo" title="Save the incident, closure, detours, signs, cameras and routes as one standard GeoJSON file for ArcGIS, QGIS or another GIS program">GeoJSON</button></div>';
// the incident: its card, and the network note where it says something is wrong (all of it in Network details)
const noteMatters = n => /differs|could not|not checked|NCDOT could not/i.test(n || "");
function scenBlock(full) { const s = G ? G.scen : SV.s; return `<div class="scen"><b>${esc(s.t.replace(/^\d+\s+/, ""))}</b><br>${esc(s.card)}${s.corrected ? "<br>" + esc(s.corrected) : ""}${s.approx ? `<br><span class="warn">${esc(s.approx)}</span>` : ""}</div>${G && G.note && (full || noteMatters(G.note)) ? `<div class="${noteMatters(G.note) ? "alert" : "note"}">${esc(G.note)}</div>` : ""}`; }
const status = c => { const dq = c.qs.filter(q => q.dq), open = dq.filter(q => !answerOf(q.id)); return {dq, open, confirmed: open.length === 0}; };
// what the question look-up (12b_answer_questions.js) settled, in one line above the courses
function autoLine() { const s = autoSummary(); if (!s.questions) return "";
  const d = s.data.state === "live" ? "NCDOT road data read live " + timeOf(s.data.taken) : s.data.state === "reading" ? "reading NCDOT road data…" : "";
  const by = [s.byData ? s.byData + " from NCDOT data" : "", s.byReview ? s.byReview + " by Claude's 15 Dec review" : "", s.byPlan ? s.byPlan + " by the incident plan" : "", s.byReviewer ? s.byReviewer + " by you" : ""].filter(Boolean).join(", ");
  return `<div class="note autoline">Questions looked up before asking: ${s.questions - s.open} of ${s.questions} answered${by ? " (" + by + ")" : ""}; <b>${s.open} left for you</b>${s.decidingOpen ? ", " + s.decidingOpen + " of them deciding" : ""}.${d ? " " + esc(d) + "." : ""}</div>${retryLine()}`; }
// ---------- the incident flow (1.9.16): one panel, no tabs ----------
// The detour (the lead course unless another is chosen) as turn-by-turn directions, then only the questions nothing
// answered (NCDOT data, Claude's 15 Dec review, the incident plan), the other detours folded, the message signs and
// cameras, and the text for the log. How the other questions were answered is in Network details, opened on demand.
const askedQs = c => c.qs.filter(q => !answerOf(q.id) || answeredBy(q.id) === "reviewer");
const capFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
const sq = t => String(t || "").replace(/\s+/g, " ").trim();
const roadLabel = e => { const a = sq(e.sn), b = sq(e.rn); return a && b && a !== b ? a + " (" + b + ")" : (a || b || "unnamed road"); };
const rampTag = e => { const a = sq(e.sn); return a.length > 3 && !/^(RMP[- ]?\d+|ramp)$/i.test(a) ? " (" + a + ")" : ""; };   // NCDOT's ramp codes and bare "Ramp" or "Rd" say nothing
const DIR_WORD = {NB: "northbound", SB: "southbound", EB: "eastbound", WB: "westbound", CW: "clockwise", CCW: "counterclockwise"};
function incidentRoute() { const s = G.scen, ri = typeof MM_IDX !== "undefined" ? MM_IDX.get(s.rid) : null, lab = s.custom && s.dir ? s.dir : ri != null ? MMS.rids[ri][3] : "",   // an operator's incident says its own direction (1.9.17: an undivided road has two on one RouteID)
    ab = (String(s.t).match(/\b(NB|SB|EB|WB|CCW|CW)\b/) || [])[1];
  return G.routeLabel + (lab ? " " + lab.toLowerCase() : ab ? " " + DIR_WORD[ab] : ""); }
// turn-by-turn directions: one step per road of the course, the movement onto it from the turn rule (08_turn_rule.js)
function directions(c) { const rt = incidentRoute(), L = c.legs, out = [], asked = askedQs(c);
  L.forEach((g, i) => { const s0 = g.steps[0], ramp = link(g.c), to = ramp ? "the ramp" + rampTag(s0.e) : roadLabel(s0.e), last = i === L.length - 1;
    let text, t = null, at = null;
    if (i === 0) text = ramp ? (last ? "Leave " + rt + " by the ramp" + rampTag(s0.e) + " and follow it back onto " + rt : "Leave " + rt + " by the exit ramp" + rampTag(s0.e)) : "Leave " + rt + " onto " + to;
    else { const pv = L[i - 1].steps[L[i - 1].steps.length - 1]; t = moveAt(pv.e, pv.from, s0.e, s0.from); at = pv.to;
      if (ramp && link(L[i - 1].c) && !t) { const o = out[out.length - 1]; o.mi += g.L; if (last) { if (out.length === 1) o.text = "Leave " + rt + " by the ramp" + rampTag(L[0].steps[0].e) + " and follow it back onto " + rt; else o.text += " back onto " + rt; } return; }   // ramp after ramp, no turn: one step
      if (last && ramp) text = (t ? capFirst(t.dir) + " onto" : "Take") + " the ramp" + rampTag(s0.e) + " back onto " + rt;
      // off a ramp that was entered from a road (not the exit ramp), carrying straight on is a merge
      else if (t && /^(continue|bear)/.test(t.dir) && link(L[i - 1].c) && L.slice(0, i).some(x => !link(x.c))) text = "Merge onto " + to;
      else if (t && t.dir === "continue straight" && link(L[i - 1].c)) text = "Continue onto " + to;
      else if (t) text = capFirst(t.dir) + " onto " + to;
      else if (ramp) text = "Take " + to;
      else text = (link(L[i - 1].c) && fwy(g.c) ? "Merge onto " : "Continue onto ") + to; }
    const q = at ? asked.findIndex(x => x.id === "m:" + at.k + "|" + L[i - 1].steps[L[i - 1].steps.length - 1].e.i + "|" + s0.e.i) : -1;
    out.push({text, mi: g.L, turn: !!t, cam: t && at ? camNear(at.p) : null, q: q + 1}); });
  out.push({text: "Rejoin " + rt + " past the closure", mi: null, end: true});
  return out; }
function dataLine() { const d = G && G.qd; if (!d) return ""; return d.state === "live" ? "NCDOT road data read live " + timeOf(d.taken) : d.state === "reading" ? "Reading NCDOT road data…" : d.state === "failed" ? "NCDOT road data could not be reached" : ""; }
// 1.9.20: a look-up that failed says so, with a button to try it again
function retryLine() { if (!G || !qdFailed(G.qd) && !G.lookBusy) return ""; if (G.lookBusy) return G.qd && G.qd.state === "reading" ? "" : '<p class="note">Reading NCDOT data…</p>';
  const D = G.qd, what = D.state === "failed" ? "NCDOT road data" : [D.nctnState === "failed" ? "NCDOT's truck restriction ordinances" : "", D.lowState === "failed" ? "NCDOT's bridge clearances" : ""].filter(Boolean).join(" and ");
  return `<p class="note">${esc(what)} could not be reached; questions that need it stay open until it can be read. <button id="again" title="Ask NCDOT again for what could not be read">Try again</button></p>`; }
function panelFlow() {
  if (!RESULT) return scenBlock() + '<p><button id="find" class="on big">Find the detour</button></p>';
  const r = RESULT, C = r.courses; let h = scenBlock();
  if (r.limit) h += '<div class="alert">Search stopped at its limit. Other detours may exist.</div>';
  if (!C.length) return h + '<div class="alert"><b>No detour found</b> in this area. Open <a href="#" data-tool="quick">Shortest routes</a> or <a href="#" data-tool="router">Route between points</a>.</div>' + flowSigns();
  const c = C[SEL] || C[0], st = status(c), asked = askedQs(c), open = asked.filter(q => !answerOf(q.id));
  h += `<section class="flow"><h2>Detour${C.length > 1 ? ` ${SEL + 1} of ${C.length}` : ""}: ${esc(c.mainNames.join(" → ") || "on the ramps")}</h2>
    <div class="chips"><span class="chip"><b>${mi(c.len)}</b> mi</span><span class="chip">${c.turns} turns</span><span class="chip ${c.unc ? "w" : ""}">${c.unc} without camera</span><span class="chip ${c.ns ? "w" : "g"}">${c.ns ? "no sign upstream" : "sign upstream"}</span><span class="chip ${st.confirmed ? "g" : "w"}">${st.confirmed ? "confirmed" : st.open.length + " to answer"}</span></div>
    <ol class="tbt">${directions(c).map(d => `<li class="${d.end ? "end" : d.turn ? "turn" : ""}">${esc(d.text)}${d.mi != null ? ` <span class="d">${mi(d.mi)} mi</span>` : ""}${d.q ? ` <span class="tag dq" title="Question ${d.q} below">?${d.q}</span>` : ""}${d.turn ? `<div class="cam">${d.cam ? "Camera " + esc(d.cam.name) + " · " + d.cam.ft + " ft" : '<span class="warn">No camera within 1,000 ft</span>'}</div>` : ""}</li>`).join("")}</ol>
    ${c.acts.length ? `<ul class="legs">${c.acts.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}`;
  if (asked.length) { const dl = dataLine();
    h += `<h3>${open.length ? `Left for you (${open.length})` : "Your answers"}</h3>${qdFailed(G.qd) || G.lookBusy && G.qd && G.qd.state !== "reading" ? retryLine() : open.length && dl ? `<p class="note">${esc(dl)}; it does not settle these.</p>` : ""}`
      + asked.map((q, n) => { const a = answerOf(q.id), mine = answeredBy(q.id) === "reviewer", note = !a && G.autoNote ? G.autoNote.get(q.id) : null;
        return `<div class="q ${a || ""}" data-id="${esc(q.id)}" title="${esc(q.why)}"><b>${n + 1}.</b> ${esc(q.text)}${q.dq ? ' <span class="tag dq">decides</span>' : ""}
          ${note ? `<div class="how open">${esc(note)}</div>` : ""}<div class="cam">${q.cam ? "Camera " + esc(q.cam.name) + " · " + q.cam.ft + " ft" : q.p ? '<span class="warn">No camera within 1,000 ft</span>' : ""}</div>
          <button data-a="yes" class="${mine && a === "yes" ? "on" : ""}">Yes</button><button data-a="no" class="${mine && a === "no" ? "on" : ""}">No</button></div>`; }).join("");
    if (answers.size) h += '<p><button id="reset">Clear my answers</button></p>'; }
  else h += G.qd && G.qd.state === "reading" ? `<p class="note">${esc(dataLine())}</p>` : retryLine();
  h += "</section>";
  if (C.length > 1) h += `<details class="sec"><summary>Other detours (${C.length - 1})</summary>${C.map((x, i) => i === SEL ? "" : `<div class="course" data-i="${i}" tabindex="0"><b>${i + 1}. ${esc(x.mainNames.join(" → ") || "Ramps only")}</b>
      <div class="chips"><span class="chip"><b>${mi(x.len)}</b> mi</span><span class="chip">${x.turns} turns</span><span class="chip ${x.unc ? "w" : ""}">${x.unc} without camera</span><span class="chip ${x.ns ? "w" : "g"}">${x.ns ? "no sign" : "sign"}</span>${i === 0 ? '<span class="chip">lead</span>' : ""}</div></div>`).join("")}</details>`;
  return h + flowSigns() + `<section class="flow"><h2>For the log</h2><div class="xrow"><button id="xCopy" class="on" title="Copy the detour, signs and cameras as text for the incident log">Copy for the log</button><button id="xShare" title="Share or save the result as JSON">Share</button><button id="xKmz" title="Save the detour, signs and any traced routes as one KMZ for Google Earth or a map app">KMZ</button><button id="xGeo" title="Save the incident, closure, detours, signs, cameras and routes as one standard GeoJSON file for ArcGIS, QGIS or another GIS program">GeoJSON</button></div></section>`;
}
function flowSigns() { const g = G, pl = plan(), rt = g.routeLabel, S = pl.signs, nR = S.filter(x => x.pos === "route").length, Cm = pl.cams;
  const srow = (x, n) => `<tr><td>${n + 1}</td><td><b>${esc(x.d.name)}</b>${x.d.descr ? `<br><span class="note">${esc(x.d.descr)}</span>` : ""}</td><td>${x.pos === "route" ? x.mi.toFixed(1) + " mi before" : esc(x.road) + "<br>" + x.mi.toFixed(1) + " mi to " + rt}${x.unclear ? '<br><span class="warn">facing unclear' + (x.why ? ': ' + esc(x.why) : '') + '</span>' : ""}</td></tr>`;
  const crow = (k, x, d) => `<tr><td>${k}</td><td>${x ? `<b>${esc(x.c.name)}</b>${x.c.descr ? `<br><span class="note">${esc(x.c.descr)}</span>` : ""}` : '<span class="warn">none</span>'}</td><td>${x ? d : ""}</td></tr>`;
  let h = `<section class="flow"><h2>Message signs (${S.length})</h2>`;
  if (g.wideState === "loading") h += `<p class="note">Checking signs to ${SIGN_ROUTE_MI} mi on ${rt} and ${SIGN_ADJ_MI} mi on feeding roads…</p>`;
  else if (!pl.full) h += `<div class="alert">${g.wideState === "failed" ? (g.source === "store" ? "The stored network could not answer. " : "NCDOT could not be reached. ") : ""}Checked ${pl.upMi} mi before the incident and the loaded area only. <button id="wide">Check ${SIGN_ROUTE_MI} mi / ${SIGN_ADJ_MI} mi</button></div>`;
  else if (pl.ends) h += `<p class="note">The ${rt} carriageway ends ${pl.upMi} mi before the incident.</p>`;
  h += `<h3>On ${rt}, ${SIGN_ROUTE_MI} mi before the incident (${nR})</h3>` + (nR ? "<table>" + S.map((x, n) => x.pos === "route" ? srow(x, n) : "").join("") + "</table>" : '<p class="warn">None found</p>');
  h += `<h3>On roads feeding ${rt}, ${SIGN_ADJ_MI} mi out (${S.length - nR})</h3>` + (S.length > nR ? "<table>" + S.map((x, n) => x.pos === "adjacent" ? srow(x, n) : "").join("") + "</table>" : '<p class="warn">None found</p>');
  h += '<p class="note">Inventory records' + (pl.taken ? ', NCDOT data of ' + esc(String(pl.taken).slice(0, 10)) : '') + '. Live status and current messages not checked.</p></section>';
  return h + '<section class="flow"><h2>Cameras</h2><table>' + crow("Verify", Cm.verify, Cm.verify ? Cm.verify.ft + " ft" : "") + (Cm.also || []).map(x => crow("Verify (equally near)", x, x.ft + " ft")).join("")
    + (Cm.queue.length ? Cm.queue.map((x, n) => crow("Queue " + (n + 1), x, x.mi.toFixed(1) + " mi before")).join("") : crow("Queue", null)) + crow("Downstream", Cm.down, Cm.down ? Cm.down.mi.toFixed(1) + " mi past" : "") + "</table></section>";
}
// a tool opened on demand: its name, and the way back to the incident
const TOOLS = {quick: "Shortest routes", router: "Route between points", data: "Network details"};
const toolHead = t => `<div class="toolhead"><button id="back" class="on">← Back to the incident</button><h2>${TOOLS[t]}</h2></div>`;
function panelQuick(inner) {
  const src = G || SV, {normal, primary, alternate} = QUICK;
  const legs = r => "<table>" + qSteps(r).map((l, n) => `<tr><td>${n + 1}</td><td>${esc(l.nm)}</td><td>${mi(l.L)}</td></tr>`).join("") + "</table>";
  const cams = (G ? G.cams : SV.devs.filter(d => !d.dms)), near = p => { let b = null, bd = 1e9; cams.forEach(c => { const dd = Math.hypot(c.p[0] - p[0], c.p[1] - p[1]); if (dd < bd) { bd = dd; b = c; } }); return b && bd < 1000 ? esc(b.name) + " · " + bd.toFixed(0) + " ft" : "<span class='warn'>none</span>"; };
  const ja = primary ? qJunctions(primary) : [];
  return (inner ? "" : (G ? toolHead("quick") + '<p class="note">The shortest ways around the closed stretch by distance alone, without the detour rules: for comparison with the detour.</p>' : scenBlock()) + XROW) + `
   ${SV && SV.why ? `<div class="alert">${esc(SV.why)}</div>` : ""}${SV ? '<div class="alert">Saved view: the shortest routes as stored from NCDOT data of ' + esc(SV.taken ? new Date(SV.taken).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : "2 Nov 2026") + '. This page shows them as stored and does not recompute them; a saved view holds no courses and no sign plan. Load live, or the stored network, for courses and a sign plan.</div>' : ""}
   ${primary ? `<h2><span class="k" style="background:#12a150"></span>Shortest · ${mi(primary.ft)} mi <span class="note">normal ${normal ? mi(normal.ft) : "?"} mi</span></h2>${legs(primary)}` : '<div class="alert"><b>No route found</b> in this area.</div>'}
   ${alternate ? `<h2><span class="k" style="background:#e08a00"></span>Second · ${mi(alternate.ft)} mi</h2>${legs(alternate)}` : ""}
   ${ja.length ? `<details class="sec"><summary>Route changes on the shortest (${ja.length})</summary><table><tr><th>#</th><th>Change</th><th>Camera</th></tr>${ja.map((j, n) => `<tr><td>${n + 1}</td><td>${esc(j.from)} → ${esc(j.to)}</td><td>${near(j.p)}</td></tr>`).join("")}</table></details>` : ""}`;
}
function panelRouter() {
  const r = ROUTE.res, pt = x => x ? esc(nm(x.e)) : '<span class="note">not set</span>';
  let h = `${toolHead("router")}<p class="note">Trace a route between any two points on the loaded roads, through stops if you add them. Kept routes go into the KMZ and the copied text.</p><div class="row"><button id="rA" class="${ROUTE.pick === "a" ? "on" : ""}">Set A</button><button id="rB" class="${ROUTE.pick === "b" ? "on" : ""}">Set B</button><button id="rVia" class="${ROUTE.pick === "via" ? "on" : ""}" title="Each tap on the map adds a stop the route passes through, in order">Add stops</button><button id="rSwap" ${ROUTE.a && ROUTE.b ? "" : "disabled"}>Swap</button><button id="rClear" ${ROUTE.a || ROUTE.b || ROUTE.via.length ? "" : "disabled"}>Clear</button><button id="rKeep" ${r && r.path ? "" : "disabled"} title="Keep this route on the map and in the KMZ, and start a new one">Keep</button></div>
    <p><label><input type="checkbox" id="rAvoid" ${ROUTE.avoid ? "checked" : ""}> Avoid the closed stretch</label></p>
    <table><tr><th>A</th><td>${pt(ROUTE.a)}</td></tr>${ROUTE.via.map((x, i) => `<tr><th>${i + 1}</th><td>${esc(nm(x.e))} <button class="rDelVia" data-i="${i}" title="Remove this stop">×</button></td></tr>`).join("")}<tr><th>B</th><td>${pt(ROUTE.b)}</td></tr></table>`;
  if (r && r.none) h += '<div class="alert"><b>No route</b> between these points.</div>';
  else if (r) h += `${XROW}<div class="chips"><span class="chip"><b>${mi(r.ft)}</b> mi</span><span class="chip">${r.turns.length} turns</span><span class="chip ${r.turns.some(t => !t.cam) ? "w" : ""}">${r.turns.filter(t => !t.cam).length} without camera</span>${r.usesClosed ? '<span class="chip w">through the closed stretch</span>' : ""}</div>
      <table>${r.legs.map((l, n) => `<tr><td>${n + 1}</td><td>${esc(l.nm)}</td><td>${mi(l.L)}</td></tr>`).join("")}</table>
      ${r.turns.length ? `<h3>Turns</h3><table>${r.turns.map((t, n) => `<tr><td>${n + 1}</td><td>${esc(t.from)}: ${t.dir} onto ${esc(t.to)}</td><td>${t.cam ? esc(t.cam.name) + " · " + t.cam.ft + " ft" : "<span class='warn'>no camera</span>"}</td></tr>`).join("")}</table>` : ""}`;
  if (ROUTE.kept.length) h += `${r && r.path ? "" : XROW}<h3>Kept routes (${ROUTE.kept.length})</h3><table>${ROUTE.kept.map((k, i) => `<tr><td>${i + 1}</td><td>${esc(k.name)}</td><td>${mi(k.res.ft)} mi</td><td><button class="rDelKept" data-i="${i}" title="Remove">×</button></td></tr>`).join("")}</table>`;
  return h;
}
// how every question was answered before it was asked: shown only here, on demand; an answer from data can be overridden
function panelAnswers() { if (!G || !RESULT) return ""; const seen = new Set(), rows = [];
  RESULT.courses.forEach((c, ci) => c.qs.forEach(q => { if (seen.has(q.id)) return; seen.add(q.id); const by = answeredBy(q.id); if (!by || by === "reviewer") return; rows.push({q, ci, by, a: answerOf(q.id), how: G.auto.get(q.id).how}); }));
  return autoLine() + (rows.length ? `<details class="sec"><summary>Answers found before asking (${rows.length})</summary>${rows.map(x => `<div class="q ${x.a} auto" data-id="${esc(x.q.id)}" title="${esc(x.q.why)}"><b>Detour ${x.ci + 1}.</b> ${esc(x.q.text)} <span class="tag auto">${esc(BY_TEXT[x.by])}</span>
      <div class="how">${x.a === "yes" ? "Yes" : "No"}: ${esc(x.how)} Your own answer overrides it.</div><button data-a="yes">Yes</button><button data-a="no">No</button></div>`).join("")}</details>` : ""); }
function panelData() {
  const src = G || SV, s = G ? G.scen : SV.s; let h = toolHead("data") + scenBlock(true) + panelAnswers() + `<table><tr><td>Carriageway</td><td>${esc(s.rid)}</td></tr><tr><td>Incident</td><td>LRS ${G ? G.lrsShown : SV.s.lrs} · ${esc(G ? G.lrsSource : SV.s.lrsSource)}</td></tr>
    <tr><td>Search window</td><td>${src.up} mi up · ${src.down} mi down · ${(src.box / 5280).toFixed(0)} mi area</td></tr>`;
  if (G) { const out = G.devsAll.filter(d => !d.counts), k = RESULT && RESULT.cnt;
    h += `<tr><td>Road segments</td><td>${G.edges.length}</td></tr><tr><td>Junctions</td><td>${G.nodes.length}</td></tr><tr><td>Cameras</td><td>${G.cams.length}</td></tr><tr><td>Signs</td><td>${G.dms.length}</td></tr></table>`;
    if (G.cw) h += `<div class="${G.cw.short ? "alert" : "note"}">${G.cw.rids.map(esc).join(" → ")}${G.cw.short ? " · the carriageway ends inside the search window" : ""}${G.cw.forks.length ? " · forks at " + esc(G.cw.forks.join(", ")) : ""}</div>`;
    if (G.crossings.length) h += `<details class="sec"><summary>Ramp crossings kept apart (${G.crossings.length})</summary><table>${G.crossings.map(x => `<tr><td>${esc(x.ramp)}</td><td>× ${esc(x.with)}</td></tr>`).join("")}</table></details>`;
    if (G.countyJoins && G.countyJoins.length) h += `<details class="sec"><summary>Roads joined at county lines (${G.countyJoins.length})</summary><table>${G.countyJoins.map(x => `<tr><td>${esc(x.road)}</td><td>${esc(x.from)} → ${esc(x.to)}</td><td>${x.ft} ft gap</td></tr>`).join("")}</table></details>`;
    if (!G.bridgesRead) h += `<div class="alert">Bridge records were not read. Roads that pass over one another may show as junctions.</div>`;
    else if (G.bridgeSplits.length) h += `<details class="sec"><summary>Bridge crossings kept apart (${G.bridgeSplits.length})</summary><table>${G.bridgeSplits.map(x => `<tr><td>${esc(x.with.join(", "))}</td><td>over ${esc(x.over.join(", "))}</td><td>bridge ${esc(x.nbr)}</td></tr>`).join("")}</table></details>`;
    if (out.length) h += `<details class="sec"><summary>Devices that don't count (${out.length})</summary><table>${out.map(d => `<tr><td>${esc(d.name)}</td><td>${esc(d.why)}</td></tr>`).join("")}</table></details>`;
    if (k) h += `<details class="sec"><summary>Search counts</summary><table><tr><td>Courses</td><td>${RESULT.courses.length}</td></tr><tr><td>Length limit</td><td>${mi(RESULT.cap)} mi</td></tr><tr><td>Into the closed stretch</td><td>${k.closed}</td></tr><tr><td>Onto the opposite carriageway</td><td>${k.opposite}</td></tr><tr><td>Interstate without a ramp</td><td>${k.rampOnly}</td></tr><tr><td>Rejoining before the closure ends</td><td>${k.earlyRejoin}</td></tr><tr><td>Leaving again after rejoining</td><td>${k.leftAgain}</td></tr><tr><td>Passing a junction twice</td><td>${k.twice}</td></tr><tr><td>Ruled out by answers</td><td>${k.reviewer}</td></tr><tr><td>Over the length limit</td><td>${k.cap}</td></tr><tr><td>Beaten partial routes</td><td>${k.beaten}</td></tr></table></details>`;
  } else h += `<tr><td>Road segments</td><td>${SV.nseg}</td></tr><tr><td>Devices</td><td>${SV.ndev}</td></tr></table>`;
  return h + `<details class="sec"><summary>Request log</summary><p><button id="copyLog">Copy log</button></p><div id="log"></div></details><p class="note">Version ${VERSION}</p>`;
}
function render() {
  TAB = tabOk(WANT) ? WANT : "courses"; if (!G && SV) TAB = WANT === "data" ? "data" : "courses";
  $("bOff").hidden = !!(G && G.source === "store" && G.scen.id - 1 === +$("sc").value); $("saveNet").disabled = !(G && G.raw);
  document.querySelectorAll("#tools button[data-tool]").forEach(b => { b.disabled = !tabOk(b.dataset.tool); b.classList.toggle("on", b.dataset.tool === TAB); });
  $("pickhint").style.display = TAB === "router" && ROUTE.pick ? "block" : "none"; $("pickhint").textContent = ROUTE.pick ? "Press a road to set " + ROUTE.pick.toUpperCase() : "";
  $("lmap").style.cursor = TAB === "router" && ROUTE.pick ? "crosshair" : "";
  draw(); if (MEASURE) MEASURE.refreshAuto(); const out = $("out"); if (!(G || SV)) { out.innerHTML = ""; return; }
  rememberPanel();
  out.innerHTML = TAB === "courses" ? (G ? panelFlow() : panelQuick()) : TAB === "quick" ? panelQuick() : TAB === "router" ? panelRouter() : panelData();
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  if ($("log")) $("log").textContent = LOG.join("\n");
  out.querySelectorAll("details").forEach(d => { if (OPEN.has(TAB + ":" + detKey(d))) d.open = true;
    d.addEventListener("toggle", () => { const k = TAB + ":" + detKey(d); if (d.open) OPEN.add(k); else OPEN.delete(k); keepOpen(); }); });
  SHOWN = TAB; out.scrollTop = SCROLL[TAB] || 0;
  out.querySelectorAll(".course").forEach(el => { const pick = ev => { if (ev.target.closest(".q")) return; SEL = +el.dataset.i; vb = null; render(); }; el.onclick = pick; el.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(ev); } }; });
  out.querySelectorAll(".q button").forEach(b => b.onclick = ev => { ev.stopPropagation(); const id = b.closest(".q").dataset.id, was = answers.get(id); if (was === b.dataset.a) answers.delete(id); else answers.set(id, b.dataset.a);
    if ((id.startsWith("m:") || id.startsWith("e:")) && (b.dataset.a === "no" || was === "no")) { runSearch(); vb = null; } render(); });
  on("back", () => goTab("courses")); out.querySelectorAll("[data-tool]").forEach(a => a.onclick = ev => { ev.preventDefault(); goTab(a.dataset.tool); });
  on("find", () => { flash("Searching…"); setTimeout(() => { runSearch(); vb = null; render(); }, 30); });
  on("reset", () => { answers.clear(); runSearch(); vb = null; render(); });
  on("rA", () => { ROUTE.pick = ROUTE.pick === "a" ? null : "a"; render(); }); on("rB", () => { ROUTE.pick = ROUTE.pick === "b" ? null : "b"; render(); });
  on("rSwap", () => { [ROUTE.a, ROUTE.b] = [ROUTE.b, ROUTE.a]; ROUTE.via.reverse(); routeAB(); vb = null; render(); }); on("rClear", () => { ROUTE.a = ROUTE.b = ROUTE.res = ROUTE.pick = null; ROUTE.via = []; render(); });
  on("rVia", () => { ROUTE.pick = ROUTE.pick === "via" ? null : "via"; render(); });
  on("rKeep", () => { if (!ROUTE.res || !ROUTE.res.path) return; ROUTE.kept.push({name: "Route " + (ROUTE.kept.length + 1) + ": " + nm(ROUTE.a.e) + " to " + nm(ROUTE.b.e), res: ROUTE.res, stops: routeStops()}); ROUTE.a = ROUTE.b = ROUTE.res = null; ROUTE.via = []; ROUTE.pick = "a"; render(); });
  document.querySelectorAll(".rDelVia").forEach(b => b.onclick = () => { ROUTE.via.splice(+b.dataset.i, 1); routeAB(); render(); });
  document.querySelectorAll(".rDelKept").forEach(b => b.onclick = () => { ROUTE.kept.splice(+b.dataset.i, 1); render(); });
  if ($("rAvoid")) $("rAvoid").onchange = ev => { ROUTE.avoid = ev.target.checked; routeAB(); render(); };
  on("again", retryLookups);
  on("wide", () => loadWide(G && G.source === "store" ? STORED : LIVE));
  on("copyLog", () => copyText(LOG.join("\n"), "Log copied")); on("xCopy", () => copyText(summaryText(), "Copied")); on("xShare", shareResult); on("xKmz", saveKmz); on("xGeo", saveGeoJSON);
}

