// ---------- side panel ----------
const XROW = '<div class="xrow"><button id="xCopy" title="Copy a text summary">Copy</button><button id="xShare" title="Share or save the result as JSON">Share</button><button id="xKmz" title="Save courses, plan and traced routes as one KMZ for Google Earth or a map app">KMZ</button></div>';
function scenBlock() { const s = G ? G.scen : SV.s; return `<div class="scen">${esc(s.card)}${s.corrected ? "<br>" + esc(s.corrected) : ""}${s.approx ? `<br><span class="warn">${esc(s.approx)}</span>` : ""}</div>${G && G.note ? `<div class="alert">${esc(G.note)}</div>` : ""}`; }
const status = c => { const dq = c.qs.filter(q => q.dq), open = dq.filter(q => !answers.has(q.id)); return {dq, open, confirmed: open.length === 0}; };
function panelCourses() {
  if (!RESULT) return scenBlock() + '<p><button id="find" class="on big">Find courses</button></p>';
  const r = RESULT, C = r.courses; let h = scenBlock() + XROW;
  if (r.limit) h += '<div class="alert">Search stopped at its limit. The list may be incomplete.</div>';
  if (!C.length) h += '<div class="alert"><b>No course found</b> in this area.</div>';
  const qhtml = (q, n) => { const a = answers.get(q.id); return `<div class="q ${a || ""}" data-id="${esc(q.id)}" title="${esc(q.why)}"><b>${n}.</b> ${esc(q.text)}${q.dq ? ' <span class="tag dq">decides</span>' : ""}
      <div class="cam">${q.cam ? "Camera " + esc(q.cam.name) + " · " + q.cam.ft + " ft" : q.p ? '<span class="warn">No camera within 1,000 ft</span>' : ""}</div>
      <button data-a="yes" class="${a === "yes" ? "on" : ""}">Yes</button><button data-a="no" class="${a === "no" ? "on" : ""}">No</button></div>`; };
  C.forEach((c, i) => { const st = status(c);
    h += `<div class="course ${i === 0 ? "lead" : ""} ${i === SEL ? "sel" : ""}" data-i="${i}" tabindex="0"><b>${i + 1}. ${esc(c.mainNames.join(" → ") || "Ramps only")}</b>
      <div class="chips"><span class="chip"><b>${mi(c.len)}</b> mi</span><span class="chip">${c.turns} turns</span><span class="chip ${c.unc ? "w" : ""}">${c.unc} without camera</span><span class="chip ${c.ns ? "w" : "g"}">${c.ns ? "no sign" : "sign"}</span>${i === 0 ? `<span class="chip ${st.confirmed ? "g" : ""}">${st.confirmed ? "confirmed" : st.open.length + " to confirm"}</span>` : ""}</div>
      ${i === SEL ? `<div class="crit">Exit <b>${esc(c.exitName)}</b> · rejoin <b>${esc(c.reName)}</b></div><ol class="legs">${c.legs.map(g => `<li>${esc(g.nm)} · ${mi(g.L)} mi</li>`).join("")}</ol>
        ${c.acts.length ? `<ul class="legs">${c.acts.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}${c.qs.map((q, n) => qhtml(q, n + 1)).join("")}` : ""}</div>`; });
  if (answers.size) h += '<p><button id="reset">Clear answers</button></p>';
  if (QUICK) h += `<details class="sec"><summary>${QSEC}</summary>${panelQuick(true)}</details>`;
  return h;
}
function panelPlan() {
  const g = G, pl = plan(), rt = "I-" + g.routeNum, S = pl.signs, nR = S.filter(x => x.pos === "route").length, C = pl.cams, T = planTurns();
  const srow = (x, n) => `<tr><td>${n + 1}</td><td><b>${esc(x.d.name)}</b>${x.d.descr ? `<br><span class="note">${esc(x.d.descr)}</span>` : ""}</td><td>${x.pos === "route" ? x.mi.toFixed(1) + " mi before" : esc(x.road) + "<br>" + x.mi.toFixed(1) + " mi to " + rt}${x.unclear ? '<br><span class="warn">facing unclear' + (x.why ? ': ' + esc(x.why) : '') + '</span>' : ""}</td></tr>`;
  const crow = (k, x, d) => `<tr><td>${k}</td><td>${x ? `<b>${esc(x.c.name)}</b>${x.c.descr ? `<br><span class="note">${esc(x.c.descr)}</span>` : ""}` : '<span class="warn">none</span>'}</td><td>${x ? d : ""}</td></tr>`;
  let h = scenBlock() + XROW + "<h2>Message signs</h2>";
  if (g.wideState === "loading") h += `<div class="alert">Checking signs to ${SIGN_ROUTE_MI} mi / ${SIGN_ADJ_MI} mi…</div>`;
  else if (!pl.full) h += `<div class="alert">${g.wideState === "failed" ? (g.source === "store" ? "The stored network could not answer. " : "NCDOT could not be reached. ") : ""}Checked ${pl.upMi} mi before the incident and the loaded area only. <button id="wide">Check ${SIGN_ROUTE_MI} mi / ${SIGN_ADJ_MI} mi</button></div>`;
  else if (pl.ends) h += `<div class="note">The ${rt} carriageway ends ${pl.upMi} mi before the incident.</div>`;
  h += `<h3>On ${rt} · ${SIGN_ROUTE_MI} mi before the incident (${nR})</h3>` + (nR ? "<table>" + S.map((x, n) => x.pos === "route" ? srow(x, n) : "").join("") + "</table>" : '<p class="warn">None found</p>');
  h += `<h3>On roads feeding ${rt} · ${SIGN_ADJ_MI} mi out (${S.length - nR})</h3>` + (S.length > nR ? "<table>" + S.map((x, n) => x.pos === "adjacent" ? srow(x, n) : "").join("") + "</table>" : '<p class="warn">None found</p>');
  h += '<p class="note">Inventory records' + (pl.taken ? ', NCDOT data of ' + esc(String(pl.taken).slice(0, 10)) : '') + '. Live status and current messages not checked.</p><h2>Cameras</h2><table>' + crow("Verify", C.verify, C.verify ? C.verify.ft + " ft" : "") + (C.also || []).map(x => crow("Verify (equally near)", x, x.ft + " ft")).join("")
    + (C.queue.length ? C.queue.map((x, n) => crow("Queue " + (n + 1), x, x.mi.toFixed(1) + " mi before")).join("") : crow("Queue", null)) + crow("Downstream", C.down, C.down ? C.down.mi.toFixed(1) + " mi past" : "") + "</table>";
  if (T.length) h += `<h3>Course ${SEL + 1} turns</h3><table>` + T.map(x => `<tr><td>${x.n}</td><td>${x.q.cam ? `<b>${esc(x.q.cam.name)}</b>` : '<span class="warn">no camera within 1,000 ft</span>'}</td><td>${x.q.cam ? x.q.cam.ft + " ft" : ""}</td></tr>`).join("") + "</table>";
  return h;
}
function panelQuick(inner) {
  const src = G || SV, {normal, primary, alternate} = QUICK;
  const legs = r => "<table>" + qSteps(r).map((l, n) => `<tr><td>${n + 1}</td><td>${esc(l.nm)}</td><td>${mi(l.L)}</td></tr>`).join("") + "</table>";
  const cams = (G ? G.cams : SV.devs.filter(d => !d.dms)), near = p => { let b = null, bd = 1e9; cams.forEach(c => { const dd = Math.hypot(c.p[0] - p[0], c.p[1] - p[1]); if (dd < bd) { bd = dd; b = c; } }); return b && bd < 1000 ? esc(b.name) + " · " + bd.toFixed(0) + " ft" : "<span class='warn'>none</span>"; };
  const ja = primary ? qJunctions(primary) : [];
  return (inner ? "" : scenBlock() + XROW) + `
   ${SV && SV.why ? `<div class="alert">${esc(SV.why)}</div>` : ""}${SV ? '<div class="alert">Saved view: the shortest routes as stored from NCDOT data of ' + esc(SV.taken ? new Date(SV.taken).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : "2 Nov 2026") + '. This page shows them as stored and does not recompute them; a saved view holds no courses and no sign plan. Load live, or the stored network, for courses and a sign plan.</div>' : ""}
   ${primary ? `<h2><span class="k" style="background:#12a150"></span>Shortest · ${mi(primary.ft)} mi <span class="note">normal ${normal ? mi(normal.ft) : "?"} mi</span></h2>${legs(primary)}` : '<div class="alert"><b>No route found</b> in this area.</div>'}
   ${alternate ? `<h2><span class="k" style="background:#e08a00"></span>Second · ${mi(alternate.ft)} mi</h2>${legs(alternate)}` : ""}
   ${ja.length ? `<details class="sec"><summary>Route changes on the shortest (${ja.length})</summary><table><tr><th>#</th><th>Change</th><th>Camera</th></tr>${ja.map((j, n) => `<tr><td>${n + 1}</td><td>${esc(j.from)} → ${esc(j.to)}</td><td>${near(j.p)}</td></tr>`).join("")}</table></details>` : ""}`;
}
function panelRouter() {
  const r = ROUTE.res, pt = x => x ? esc(nm(x.e)) : '<span class="note">not set</span>';
  let h = `${scenBlock()}<div class="row"><button id="rA" class="${ROUTE.pick === "a" ? "on" : ""}">Set A</button><button id="rB" class="${ROUTE.pick === "b" ? "on" : ""}">Set B</button><button id="rVia" class="${ROUTE.pick === "via" ? "on" : ""}" title="Each tap on the map adds a stop the route passes through, in order">Add stops</button><button id="rSwap" ${ROUTE.a && ROUTE.b ? "" : "disabled"}>Swap</button><button id="rClear" ${ROUTE.a || ROUTE.b || ROUTE.via.length ? "" : "disabled"}>Clear</button><button id="rKeep" ${r && r.path ? "" : "disabled"} title="Keep this route on the map and in the KMZ, and start a new one">Keep</button></div>
    <p><label><input type="checkbox" id="rAvoid" ${ROUTE.avoid ? "checked" : ""}> Avoid the closed stretch</label></p>
    <table><tr><th>A</th><td>${pt(ROUTE.a)}</td></tr>${ROUTE.via.map((x, i) => `<tr><th>${i + 1}</th><td>${esc(nm(x.e))} <button class="rDelVia" data-i="${i}" title="Remove this stop">×</button></td></tr>`).join("")}<tr><th>B</th><td>${pt(ROUTE.b)}</td></tr></table>`;
  if (r && r.none) h += '<div class="alert"><b>No route</b> between these points.</div>';
  else if (r) h += `${XROW}<div class="chips"><span class="chip"><b>${mi(r.ft)}</b> mi</span><span class="chip">${r.turns.length} turns</span><span class="chip ${r.turns.some(t => !t.cam) ? "w" : ""}">${r.turns.filter(t => !t.cam).length} without camera</span>${r.usesClosed ? '<span class="chip w">through the closed stretch</span>' : ""}</div>
      <table>${r.legs.map((l, n) => `<tr><td>${n + 1}</td><td>${esc(l.nm)}</td><td>${mi(l.L)}</td></tr>`).join("")}</table>
      ${r.turns.length ? `<h3>Turns</h3><table>${r.turns.map((t, n) => `<tr><td>${n + 1}</td><td>${esc(t.from)}: ${t.dir} onto ${esc(t.to)}</td><td>${t.cam ? esc(t.cam.name) + " · " + t.cam.ft + " ft" : "<span class='warn'>no camera</span>"}</td></tr>`).join("")}</table>` : ""}`;
  if (ROUTE.kept.length) h += `${r && r.path ? "" : XROW}<h3>Kept routes (${ROUTE.kept.length})</h3><table>${ROUTE.kept.map((k, i) => `<tr><td>${i + 1}</td><td>${esc(k.name)}</td><td>${mi(k.res.ft)} mi</td><td><button class="rDelKept" data-i="${i}" title="Remove">×</button></td></tr>`).join("")}</table>`;
  return h;
}
function panelData() {
  const src = G || SV, s = G ? G.scen : SV.s; let h = scenBlock() + `<table><tr><td>Carriageway</td><td>${esc(s.rid)}</td></tr><tr><td>Incident</td><td>LRS ${G ? G.lrsShown : SV.s.lrs} · ${esc(G ? G.lrsSource : SV.s.lrsSource)}</td></tr>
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
  const has = !!G; document.querySelectorAll("#tabs button").forEach(b => { b.hidden = !tabOk(b.dataset.tab); });
  TAB = tabOk(WANT) ? WANT : ORDER.find(tabOk) || "quick";
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === TAB));
  $("bOff").hidden = !!(G && G.source === "store" && G.scen.id - 1 === +$("sc").value); $("saveNet").disabled = !(G && G.raw);
  $("pickhint").style.display = TAB === "router" && ROUTE.pick ? "block" : "none"; $("pickhint").textContent = ROUTE.pick ? "Press a road to set " + ROUTE.pick.toUpperCase() : "";
  $("lmap").style.cursor = TAB === "router" && ROUTE.pick ? "crosshair" : "";
  draw(); if (MEASURE) MEASURE.refreshAuto(); const out = $("out"); if (!(G || SV)) { out.innerHTML = ""; return; }
  rememberPanel();
  out.innerHTML = TAB === "courses" ? (G ? panelCourses() : panelQuick()) : TAB === "plan" ? panelPlan() : TAB === "quick" ? panelQuick() : TAB === "router" ? panelRouter() : panelData();
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  if ($("log")) $("log").textContent = LOG.join("\n");
  out.querySelectorAll("details").forEach(d => { if (OPEN.has(TAB + ":" + detKey(d))) d.open = true;
    d.addEventListener("toggle", () => { const k = TAB + ":" + detKey(d); if (d.open) OPEN.add(k); else OPEN.delete(k); keepOpen(); if (detKey(d) === QSEC) draw(); }); });
  SHOWN = TAB; out.scrollTop = SCROLL[TAB] || 0;
  out.querySelectorAll(".course").forEach(el => { const pick = ev => { if (ev.target.closest(".q")) return; SEL = +el.dataset.i; vb = null; render(); }; el.onclick = pick; el.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(ev); } }; });
  out.querySelectorAll(".q button").forEach(b => b.onclick = ev => { ev.stopPropagation(); const id = b.closest(".q").dataset.id, was = answers.get(id); if (was === b.dataset.a) answers.delete(id); else answers.set(id, b.dataset.a);
    if ((id.startsWith("m:") || id.startsWith("e:")) && (b.dataset.a === "no" || was === "no")) { runSearch(); vb = null; } render(); });
  on("find", () => { flash("Searching…"); setTimeout(() => { runSearch(); vb = null; render(); }, 30); });
  on("reset", () => { answers.clear(); runSearch(); vb = null; render(); });
  on("rA", () => { ROUTE.pick = ROUTE.pick === "a" ? null : "a"; render(); }); on("rB", () => { ROUTE.pick = ROUTE.pick === "b" ? null : "b"; render(); });
  on("rSwap", () => { [ROUTE.a, ROUTE.b] = [ROUTE.b, ROUTE.a]; ROUTE.via.reverse(); routeAB(); vb = null; render(); }); on("rClear", () => { ROUTE.a = ROUTE.b = ROUTE.res = ROUTE.pick = null; ROUTE.via = []; render(); });
  on("rVia", () => { ROUTE.pick = ROUTE.pick === "via" ? null : "via"; render(); });
  on("rKeep", () => { if (!ROUTE.res || !ROUTE.res.path) return; ROUTE.kept.push({name: "Route " + (ROUTE.kept.length + 1) + ": " + nm(ROUTE.a.e) + " to " + nm(ROUTE.b.e), res: ROUTE.res, stops: routeStops()}); ROUTE.a = ROUTE.b = ROUTE.res = null; ROUTE.via = []; ROUTE.pick = "a"; render(); });
  document.querySelectorAll(".rDelVia").forEach(b => b.onclick = () => { ROUTE.via.splice(+b.dataset.i, 1); routeAB(); render(); });
  document.querySelectorAll(".rDelKept").forEach(b => b.onclick = () => { ROUTE.kept.splice(+b.dataset.i, 1); render(); });
  if ($("rAvoid")) $("rAvoid").onchange = ev => { ROUTE.avoid = ev.target.checked; routeAB(); render(); };
  on("wide", () => loadWide(G && G.source === "store" ? STORED : LIVE));
  on("copyLog", () => copyText(LOG.join("\n"), "Log copied")); on("xCopy", () => copyText(summaryText(), "Copied")); on("xShare", shareResult); on("xKmz", saveKmz);
}

