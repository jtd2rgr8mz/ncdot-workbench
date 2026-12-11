// The panel beside the map: the incident's steps, one at a time, all reading and writing the one incident record.
//   Where     the site lookup: road, milepost, shared routes, junctions with each movement answered, structures
//   What      what it is and how sure: lanes (the incident log's lane names), times, queue, exit (the log's exit list)
//   Rules     the SOP drafts: class, detour or alternate route, Special Alert, the TIMS fields
//   Detour    the workbench's course search on the loaded roads, the chosen detour and its turn-by-turn text
//   Devices   the workbench's sign and camera plan, and what the operator added
//   Log       the incident log entry: chronology, Shift Update line, Mini-Update criteria and draft, what is due
import {LOG_KINDS, LOG_SOURCES, FEATURES, confirmation, label, logBase, searchable} from "./lib/incident.js";
import {entryOf} from "./lib/logsync.js";
import {nextMiniUpdate, nextShiftUpdate, overList, clock} from "./lib/duties.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const SOURCE_NAMES = {maps: "Traffic map (HERE, Google)"};
const STEPS = [["where", "Where"], ["what", "What"], ["rules", "Rules"], ["detour", "Detour"], ["devices", "Signs & cameras"], ["log", "Log"]];
const mi = ft => (ft / 5280).toFixed(2);
// the street an exit row names, for the cross street: of "To I-440 / US 1 north / Wade Avenue – Raleigh" the part that is a street, else the first road
const streetOf = t => { const parts = String(t || "").split(/\s[–-]\s/)[0].replace(/^To\s+/i, "").split(/\s*\/\s*/).map(x => x.replace(/\s+(north|south|east|west)$/i, "").trim()).filter(Boolean);
  return parts.find(x => /\b(Road|Rd|Avenue|Ave|Street|St|Boulevard|Blvd|Drive|Dr|Parkway|Pkwy|Highway|Hwy|Lane|Way)\b/i.test(x)) || parts[0] || ""; };
const li = xs => `<ul class="why">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const status = m => m ? `<div class="status${m.err ? " err" : ""}" role="status">${esc(m.text)}</div>` : "";
const copyRow = (id, name, text) => `<tr><td>${name}</td><td><span id="${id}">${esc(text ?? "–")}</span></td><td>${text ? `<button type="button" class="copy" data-copy="${id}">Copy</button>` : ""}</td></tr>`;

export function createPanel(app, root) {
  const $ = id => root.querySelector("#" + id), all = s => root.querySelectorAll(s);
  let noteAt = null; const openState = {};

  // which steps have what they need, shown as a tick on the step's tab
  function done(inc) {
    const e = entryOf(app.L, inc), w = inc.what;
    return {where: !!inc.where, what: !!(w.source && w.lanesTotal != null), rules: !!(w.source && w.lanesTotal != null && inc.where), detour: !!(inc.detour && inc.detour.legs.length),
      devices: inc.devices.signs.length + inc.devices.cams.length > 0, log: !!e};
  }

  function render() {
    const inc = app.inc, keep = root.querySelector(".body") ? root.querySelector(".body").scrollTop : 0, d = inc ? done(inc) : {};
    // sections the operator opened or closed stay that way when the panel is drawn again
    const dkey = el => app.step + ":" + (el.querySelector("summary") ? el.querySelector("summary").textContent.replace(/\(.*$/, "").trim().slice(0, 40) : "");
    root.querySelectorAll(".body details").forEach(el => { openState[dkey(el)] = el.open; });
    root.innerHTML = `<div class="incbar"><select id="ipick" aria-label="Incident">${app.incidents.map(i => `<option value="${esc(i.id)}"${i.id === app.cur ? " selected" : ""}>${esc(label(i))} · ${esc(new Date(i.created).toLocaleString([], {month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"}))}</option>`).join("") || "<option>No incident yet</option>"}</select>
        <button class="go" id="inew" type="button">New incident</button></div>
      ${app.msg.save ? `<p class="warn">${esc(app.msg.save)}</p>` : ""}
      ${inc ? `<div class="steps" role="tablist">${STEPS.map(([k, t], n) => `<button type="button" role="tab" data-step="${k}" class="${app.step === k ? "on" : ""}${d[k] ? " done" : ""}" aria-selected="${app.step === k}"><i>${d[k] ? "✓" : n + 1}</i>${t}</button>`).join("")}</div>
        <div class="body" data-testid="step-${app.step}">${({where, what, rules, detour, devices, log})[app.step](inc)}</div>
        <div class="foot"><button id="iexp" type="button">Export incident (JSON)</button> <button id="idel" type="button">Remove incident</button></div>`
      : `<div class="body"><p class="muted">Start with <b>New incident</b>. One incident is carried through every step here and on the map; it is kept in this browser and can be exported.</p></div>`}`;
    $("inew").onclick = () => app.newIncident();
    $("ipick").onchange = () => app.open($("ipick").value);
    if (!inc) return;
    all("[data-step]").forEach(b => b.onclick = () => app.setStep(b.dataset.step));
    $("iexp").onclick = () => app.exportIncident(); $("idel").onclick = () => app.remove();
    all("[data-copy]").forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); b.textContent = "Copied"; } catch (e) { b.textContent = "Select and copy"; } });
    all("[data-go]").forEach(b => b.onclick = () => app.setStep(b.dataset.go));
    all("[data-tool]").forEach(b => b.onclick = () => app.setTool(b.dataset.tool));
    all("[data-focus]").forEach(b => b.onclick = () => app.mapView.focus(b.dataset.focus.split(",").map(Number)));
    ({where: wireWhere, what: wireWhat, rules: () => {}, detour: wireDetour, devices: wireDevices, log: wireLog})[app.step](inc);
    root.querySelectorAll(".body details").forEach(el => { const k = dkey(el); if (k in openState) el.open = openState[k]; el.addEventListener("toggle", () => { openState[k] = el.open; }); });
    root.querySelector(".body").scrollTop = keep;
  }

  // ---------- 1. where ----------
  function where(inc) {
    const w = inc.where, pts = app.demoPoints, s = inc.site, ANS = {yes: "yes", no: "no", open: "open"};
    return `<p><button class="go" type="button" data-tool="incident"${app.busy.where ? " disabled" : ""}>Place it on the map</button> <span class="muted">or give the point:</span></p>
      <form class="look" id="iform">
        <fieldset aria-label="How the point is given"><label><input type="radio" name="imode" value="xy" checked> State Plane x / y (ft)</label>
          <label><input type="radio" name="imode" value="ll"> Latitude / longitude</label></fieldset>
        <div><label for="ia1" id="ia1l">x (ft)</label><input id="ia1" type="text" inputmode="decimal"></div>
        <div><label for="ia2" id="ia2l">y (ft)</label><input id="ia2" type="text" inputmode="decimal"></div>
        <button id="iwhere" type="submit"${app.busy.where ? " disabled" : ""}>Look up</button>
        ${pts.length ? `<div><label for="idemo">Or a recorded point (demo)</label><select id="idemo"><option value="">Choose…</option>${pts.map((p, i) => `<option value="${i}">${esc(p.label)}</option>`).join("")}</select></div>` : ""}
      </form>
      <div class="look"><div><label for="iscen">Or start from one of the workbench's ten scenarios${app.mode === "demo" ? " (Demo holds scenario 1)" : ""}</label><select id="iscen"><option value="">Choose…</option>${app.eng.SCEN.slice(0, 10).map((x, k) => `<option value="${k}"${app.mode === "demo" && k ? " disabled" : ""}>${esc(x.t)}</option>`).join("")}</select></div></div>
      <div id="iwstatus">${status(app.msg.where)}</div>
      ${w && w.fromNetwork ? `<p class="muted">Placed on the saved network, not looked up at NCDOT: the junction answers and structures are not available for this point in Demo mode.</p>` : ""}
      ${w ? `<table class="kv" data-testid="where"><tr><td>Road</td><td><b>${esc(w.road)}</b> ${esc(w.dir)}, ${esc(w.county)} County${w.oneWay ? ", one-way" : ""} <span class="muted">(${esc(w.routeId)})</span></td></tr>
        ${w.also && w.also.length ? `<tr><td>Shared with</td><td data-testid="shared">${esc(w.also.join(", "))} <span class="muted">one road carrying several routes: named by the highest (Interstate, US, NC, SR), the others kept as its labels</span></td></tr>` : ""}
        <tr><td>Milepost (LRS)</td><td>${(+w.lrs).toFixed(3)} <span class="muted">county mile, not the signed mile marker</span></td></tr>
        <tr><td>Position</td><td>${(+w.lat).toFixed(6)}, ${(+w.lon).toFixed(6)} · x ${Math.round(w.x)}, y ${Math.round(w.y)}</td></tr>
        <tr><td>Nearby roads</td><td>${esc(w.nearby.join(", ") || "–")}</td></tr></table>
        ${s ? `<h3>At the site <span class="muted">${s.junctions.length} junction(s), ${w.movements} movement(s) answered from road data, ${s.structures.length} structure(s)</span></h3>
          ${s.warning ? `<p class="warn">${esc(s.warning)}</p>` : ""}
          ${s.junctions.map(j => `<details class="jn" data-testid="junction"><summary><button type="button" class="link" data-focus="${j.x},${j.y}">Junction ${j.n}</button> · ${j.ft} ft · ${esc(j.roads.join("; "))}</summary>
            <table>${j.movements.map(m => `<tr><td><span class="ans ${ANS[m.answer]}">${m.answer.toUpperCase()}</span></td><td>${esc(m.question)}${m.failed.length ? `<div class="muted">${esc(m.failed.join("; "))}</div>` : ""}</td></tr>`).join("")}</table>
            ${j.bridges.length ? `<p class="muted">${esc(j.bridges.join("; "))}</p>` : ""}</details>`).join("") || '<p class="muted">No junction within 300 ft of the point.</p>'}
          ${s.structures.length ? `<details><summary>Structures within 1,500 ft (${s.structures.length})</summary><table>${s.structures.map(x => `<tr><td>${esc(x.no)}</td><td>${esc(x.kind)}</td><td>${esc(x.relation)}</td><td>${x.carried ? esc(x.carried) + " over " + esc(x.crosses) : ""}</td></tr>`).join("")}</table></details>` : ""}` : ""}
        <p class="next"><button class="go" type="button" data-go="what">Next: what it is</button></p>` : `<p class="muted">The lookup gives the road, direction, county and milepost, the roads and junctions around the point, and whether each turn there can be made.</p>`}`;
  }
  function wireWhere(inc) {
    const setMode = () => { const ll = root.querySelector("input[name=imode]:checked").value === "ll"; $("ia1l").textContent = ll ? "Latitude" : "x (ft)"; $("ia2l").textContent = ll ? "Longitude" : "y (ft)"; };
    all("input[name=imode]").forEach(r => r.onchange = setMode);
    if (inc.where && inc.where.input) { const ll = inc.where.input.lat !== undefined; root.querySelector(`input[name=imode][value=${ll ? "ll" : "xy"}]`).checked = true; setMode();
      $("ia1").value = ll ? inc.where.input.lat : inc.where.input.x; $("ia2").value = ll ? inc.where.input.lon : inc.where.input.y; }
    $("iform").onsubmit = ev => { ev.preventDefault();
      const ll = root.querySelector("input[name=imode]:checked").value === "ll", a = $("ia1").value.trim(), b = $("ia2").value.trim();
      if (!a || !b || !isFinite(+a) || !isFinite(+b)) { app.msg.where = {err: true, text: "Check the point: enter both numbers."}; render(); return; }
      app.locate(ll ? {lat: +a, lon: +b} : {x: +a, y: +b}); };
    $("iscen").onchange = () => { if ($("iscen").value !== "") app.startScenario(+$("iscen").value); };
    if ($("idemo")) $("idemo").onchange = () => { const p = app.demoPoints[+$("idemo").value]; if (p) app.locate(p.input); };
  }

  // ---------- 2. what ----------
  function exits(inc) {   // the incident log's exit list for this route and direction, this county first
    if (!inc.where || inc.where.prefix !== "I-") return [];
    const g = app.L.buildExitGroups({base: Object.assign(app.L.newBase(), logBase(inc, app.L.allowedDirections), {exit: "", exitKey: ""})});
    return g.groups.flatMap(gr => gr.items.filter(it => !it.hidden).map(it => Object.assign({group: gr.label}, it)));
  }
  function what(inc) {
    const w = inc.where, wh = inc.what, c = confirmation(wh), L = app.L, lay = wh.lanesTotal ? L.defaultLayout(wh.lanesTotal) : null;
    const ex = exits(inc), here = ex.filter(x => w && x.county === w.county), list = here.length ? here : ex;
    return `<div class="look">
        <div><label for="ikind">Incident</label><select id="ikind">${LOG_KINDS.map(([v, t]) => `<option value="${v}"${wh.kind === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
        <div><label for="isrc">First detected by (SOP 15.4)</label><select id="isrc"><option value="">Choose…</option>${LOG_SOURCES.map(s => `<option value="${esc(s)}"${wh.source === s ? " selected" : ""}>${esc(SOURCE_NAMES[s] || s)}</option>`).join("")}</select></div>
        ${wh.source === "SHP" || wh.source === "LEO" ? `<div><label class="inline"><input type="checkbox" id="iunit"${wh.unitOnScene ? " checked" : ""}> A unit is on scene</label></div>` : ""}
      </div>
      <p data-testid="confirmation">${c ? `<span class="ans ${c.status === "confirmed" ? "yes" : "open"}">${c.status.toUpperCase()}</span> <span class="muted">${esc(c.why)}</span>` : '<span class="muted">Choose how it was first detected to see whether it is confirmed or verified.</span>'}</p>
      <h3>Lanes</h3>
      <div class="look"><div><label for="itotal">Travel lanes here</label><input id="itotal" class="short" type="number" min="1" max="8" value="${wh.lanesTotal ?? ""}"></div>
        ${lay ? `<div><label>Closed (click each lane or shoulder)</label><div class="lanes" data-testid="lanes">${L.laneKeys(lay).map(k => `<button type="button" data-lane="${k}" class="${wh.blocked.includes(k) ? "on" : ""}${/S$/.test(k) ? " sh" : ""}" aria-pressed="${wh.blocked.includes(k)}">${esc(L.laneName(lay, k))}</button>`).join("")}</div></div>` : ""}</div>
      ${lay ? `<p class="muted" data-testid="lanecount">${wh.lanesClosed ?? 0} of ${wh.lanesTotal} lanes closed${wh.blocked.some(k => /S$/.test(k)) ? ", shoulder closed" : ""}. The same lane names go into the incident log entry.</p>` : ""}
      <h3>Times and queue</h3>
      <div class="look">
        <div><label for="iroad">Lanes reopen in (min)</label><input id="iroad" class="short" type="number" min="0" max="10000" value="${wh.roadMin ?? ""}"></div>
        <div><label for="idur">Cleared in (min)</label><input id="idur" class="short" type="number" min="0" max="10000" value="${wh.expectedMin ?? ""}"></div>
        <div><label for="iqueue">Queue (mi)</label><input id="iqueue" class="short" type="number" min="0" max="100" step="0.25" value="${wh.queueMi ?? ""}"></div>
        <div><label class="inline"><input type="checkbox" id="ipeak"${wh.peak ? " checked" : ""}> Peak hours</label></div>
      </div>
      <h3>Exit and cross street</h3>
      <div class="look">
        ${list.length ? `<div><label for="iexit">Nearest exit (the incident log's exit list${here.length ? ", " + esc(w.county) + " County" : ""})</label><select id="iexit"><option value="">Choose…</option>${list.map(x => `<option value="${esc(x.val)}"${wh.exit === x.exit && (!wh.exitKey || wh.exitKey === x.route + "|" + x.county) ? " selected" : ""}>Exit ${esc(x.exit)} · MM ${esc(x.mile || "?")} · ${esc(String(x.loc).slice(0, 40))}${here.length ? "" : " (" + esc(x.county) + ")"}</option>`).join("")}</select></div>`
          : `<div><label for="iexitT">Exit number</label><input id="iexitT" class="short" type="text" maxlength="5" value="${esc(wh.exit)}"></div>`}
        <div><label for="icross">Cross street</label><input id="icross" type="text" list="icrosslist" placeholder="Wade Ave" value="${esc(wh.crossStreet)}">
          <datalist id="icrosslist">${(w && w.crossOptions || []).map(o => `<option value="${esc(o)}">`).join("")}</datalist></div>
      </div>
      <fieldset class="feats" aria-label="What is involved"><legend>Involved (as confirmed)</legend>${FEATURES.map(([k, t]) => `<label><input type="checkbox" data-feat="${k}"${wh.features[k] ? " checked" : ""}> ${esc(t)}</label>`).join("")}</fieldset>
      <p class="next"><button class="go" type="button" data-go="rules">Next: what the rules say</button></p>`;
  }
  function wireWhat(inc) {
    const num = v => v === "" ? null : +v, wh = inc.what, L = app.L;
    const count = bl => bl.filter(k => /^L\d/.test(k)).length;
    $("ikind").onchange = () => app.update({kind: $("ikind").value});
    $("isrc").onchange = () => app.update({source: $("isrc").value});
    if ($("iunit")) $("iunit").onchange = () => app.update({unitOnScene: $("iunit").checked});
    $("itotal").onchange = () => { const n = num($("itotal").value), t = n == null ? null : Math.max(1, Math.min(8, Math.round(n))), bl = t ? L.cleanBlocked(L.defaultLayout(t), wh.blocked) : [];
      app.update({lanesTotal: t, blocked: bl, lanesClosed: t ? count(bl) : null}); };
    all("[data-lane]").forEach(b => b.onclick = () => { const k = b.dataset.lane, bl = wh.blocked.includes(k) ? wh.blocked.filter(x => x !== k) : [...wh.blocked, k]; app.update({blocked: bl, lanesClosed: count(bl)}); });
    for (const [id, k] of [["iroad", "roadMin"], ["idur", "expectedMin"], ["iqueue", "queueMi"]]) $(id).onchange = () => app.update({[k]: num($(id).value)});
    $("ipeak").onchange = () => app.update({peak: $("ipeak").checked});
    if ($("iexit")) $("iexit").onchange = () => { const [route, exit, county] = $("iexit").value.split("|"); if (!exit) return app.update({exit: "", exitKey: ""});
      const rows = L.lookupExit({base: Object.assign(L.newBase(), logBase(inc, L.allowedDirections), {exit, exitKey: route + "|" + county})}), row = rows[0] && rows[0].row;
      app.update({exit, exitKey: route + "|" + county, crossStreet: wh.crossStreet || (row ? streetOf(row[4] || row[3]) : "")}); };
    if ($("iexitT")) $("iexitT").onchange = () => app.update({exit: $("iexitT").value.trim(), exitKey: ""});
    $("icross").onchange = () => app.update({crossStreet: $("icross").value});
    all("[data-feat]").forEach(b => b.onchange = () => app.update({features: Object.assign({}, wh.features, {[b.dataset.feat]: b.checked})}));
  }

  // ---------- 3. rules ----------
  function rules(inc) {
    const a = app.assessment, BADGE = {major: "no", intermediate: "open", minor: "yes"}, CALL = {detour: "DETOUR", "maybe-detour": "DETOUR?", alternate: "ALTERNATE ROUTE", none: "NONE", yes: "YES", no: "NO", "not-yet": "NOT YET"};
    const wants = a.route.call === "detour" || a.route.call === "maybe-detour" || a.route.call === "alternate";
    return `<p class="muted">Drafts from the SOP, for you to check. Each gives its reasons with the SOP section.</p>
      <div class="rules">
        <div data-testid="rule-class"><b>Incident class</b> ${a.cls.cls ? `<span class="ans ${BADGE[a.cls.cls]}">${a.cls.cls.toUpperCase()}</span>` : '<span class="muted">not yet</span>'}${li(a.cls.why)}</div>
        <div data-testid="rule-route"><b>Detour or alternate route</b> ${a.route.call ? `<span class="ans ${a.route.call === "none" ? "yes" : "open"}">${CALL[a.route.call]}</span>` : '<span class="muted">not yet</span>'}${li(a.route.why)}
          ${wants ? `<button type="button" class="go" data-go="detour">${inc.detour ? "Open the detour" : "Plan it"}</button>` : ""}</div>
        <div data-testid="rule-alert"><b>Special Alert</b> <span class="ans ${a.alert.call === "yes" ? "open" : "yes"}">${CALL[a.alert.call]}</span>${li(a.alert.why)}</div>
      </div>
      <h3>TIMS draft</h3>
      <table class="kv" data-testid="tims">${copyRow("t-type", "Incident type", a.tims.type)}${copyRow("t-impact", "Impact level", a.impact.level)}${copyRow("t-cond", "Condition", a.tims.condition)}${copyRow("t-reason", "Reason", a.tims.reason)}${a.tims.detour ? copyRow("t-detour", "Detour", a.tims.detour) : ""}${copyRow("t-notes", "DOT Notes", a.tims.notes)}</table>
      <details class="checks"><summary>Why these</summary>${li([...a.impact.why, ...a.tims.why])}</details>
      <p class="next"><button class="go" type="button" data-go="detour">Next: the detour</button></p>`;
  }

  // ---------- 4. detour ----------
  function detour(inc) {
    const n = app.net, r = app.route, res = n && n.result, cs = res ? res.courses : [], c = cs[app.selCourse], normal = n && n.quick && n.quick.normal;
    const q = c ? c.qs : [], ans = inc.answers.map || {}, av = app.avoided.length, g = n && n.g, qk = n && n.quick, k = res && res.cnt;
    const legs = r => app.eng.qSteps(r).map(l => `${esc(l.nm)} ${mi(l.L)}`).join("; ");
    const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    return `${!inc.where ? '<p class="muted">Needs a location first.</p>' : ""}
      <div class="card" data-testid="network"><b>Roads</b> ${n ? `<span class="muted">${n.g.edges.length} road pieces, ${n.g.devs.length} cameras and signs · ${esc(n.source)}</span>` : '<span class="muted">not loaded</span>'}
        <button type="button" id="netload"${!inc.where || app.busy.net ? " disabled" : ""}>${n ? "Load again" : "Load the roads"}</button> <button type="button" id="netfile">Open a network file</button><input type="file" id="netfileIn" accept=".json,application/json" hidden>
        ${status(app.msg.net)}${inc.where && !searchable(inc.where) && !n ? `<p class="muted">The course search follows a one-way Interstate carriageway. Here the detour is drawn by hand.</p>` : ""}</div>
      ${res ? `<h3>Courses found <span class="muted">${cs.length ? "ranked: a sign before the exit, then distance, then fewer turns" : ""}</span></h3>
        ${cs.length ? `<div class="courses" data-testid="courses">${cs.map((x, i) => `<div class="course${i === app.selCourse ? " on" : ""}" data-course="${i}"><div><b>${i + 1}. ${mi(x.len)} mi</b>${normal ? ` <span class="muted">(${mi(normal.ft)} mi staying on)</span>` : ""} · ${x.turns} turn${x.turns === 1 ? "" : "s"}${x.unc ? `, ${x.unc} without a camera` : ""} · ${x.ns ? "no sign before the exit" : "sign before the exit"}</div>
            <div class="muted">${esc(x.exitName)} → ${esc(x.mainNames.join(" → ") || "ramps only")} → ${esc(x.reName)}</div>
            ${i === app.selCourse ? `<button type="button" class="go" data-use="${i}">Use as the detour</button>` : ""}</div>`).join("")}</div>` : `<p class="warn" data-testid="nocourse">No course passes the rules on the loaded roads${av ? " with " + av + " road piece(s) avoided" : ""}.</p>`}
        ${q.length ? `<details class="checks" data-testid="questions"><summary>Questions the road data cannot settle on course ${app.selCourse + 1} (${q.length}, ${q.filter(x => x.dq && !ans[x.id]).length} deciding ones open)</summary>
          ${c.acts.length ? `<ul class="why">${c.acts.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
          ${q.map(x => `<div class="q"><div>${esc(x.text)}${x.dq ? ' <span class="ans open">decides</span>' : ""}${x.p ? ` <button type="button" class="link" data-focus="${x.p[0]},${x.p[1]}">show</button>` : ""}</div><div class="muted">${esc(x.why)}${x.cam ? " Camera " + esc(x.cam.name) + ", " + x.cam.ft + " ft." : " No camera within 1,000 ft."}</div>
            <span class="seg"><button type="button" data-ans="yes" data-q="${esc(x.id)}" class="${ans[x.id] === "yes" ? "on" : ""}">Yes</button><button type="button" data-ans="no" data-q="${esc(x.id)}" class="${ans[x.id] === "no" ? "on" : ""}">No</button></span></div>`).join("")}
          <p class="muted">A No to a deciding question removes that movement and searches again. The other answers are kept with the incident and go into the summary.</p>
          ${Object.keys(ans).length ? '<p><button type="button" id="ansclear">Clear answers</button></p>' : ""}</details>` : ""}
        ${qk && (qk.primary || qk.alternate) ? `<details class="checks" data-testid="quick"><summary>Shortest by distance (no ranking rules)</summary><table>
          ${qk.normal ? row("Staying on the route", mi(qk.normal.ft) + " mi") : ""}${qk.primary ? row("Shortest way around", `<b>${mi(qk.primary.ft)} mi</b><div class="muted">${legs(qk.primary)}</div>`) : ""}${qk.alternate ? row("Second, on other roads", `<b>${mi(qk.alternate.ft)} mi</b><div class="muted">${legs(qk.alternate)}</div>`) : ""}</table></details>` : ""}
        ${Object.values(ans).includes("no") ? `<p class="muted">${Object.values(ans).filter(v => v === "no").length} movement(s) answered No are left out of the search.</p>` : ""}` : ""}
      ${av ? `<p data-testid="avoided">${av} road piece(s) avoided by the search and by Follow roads. <button type="button" id="avclear">Stop avoiding them</button></p>` : ""}
      ${res ? `<p data-testid="outputs"><button type="button" id="osum">Copy the summary</button> <button type="button" id="ojson">Share (JSON)</button> <button type="button" id="okmz">KMZ</button> <span class="muted" id="omsg">courses, signs, cameras and the detour, as the workbench writes them</span></p>` : ""}
      ${g ? `<details class="checks" data-testid="data"><summary>Data: how the road network was read</summary>
        <table>${row("Source", esc(n.source))}${row("Incident", `LRS ${g.lrsShown} on ${esc(g.rid)} (${esc(g.lrsSource)})`)}${row("Searched", `${g.up} mi upstream, ${g.down} mi downstream; closed ${g.close} mi each side`)}
          ${row("Roads and devices", `${g.edges.length} road pieces, ${g.nodes.length} junctions, ${g.devsAll.length} device records (${g.devsDropped} not counted)`)}
          ${g.digit ? row("Carriageway drawn in travel order", `${g.digit.joins} of ${g.digit.pairs} joins`) : ""}${row("Bridge records", g.bridgesRead ? `${g.bridgeSplits.length} crossings kept apart` : "not read: roads that pass over one another are not separated")}</table>
        ${k ? `<details><summary>Search counts</summary><table>${row("Courses", res.courses.length)}${row("Length limit", mi(res.cap) + " mi")}${row("Into the closed stretch", k.closed)}${row("Onto the opposite carriageway", k.opposite)}${row("Interstate without a ramp", k.rampOnly)}${row("Rejoining before the closure ends", k.earlyRejoin)}${row("Leaving again after rejoining", k.leftAgain)}${row("Passing a junction twice", k.twice)}${row("Ruled out by answers or avoided roads", k.reviewer)}${row("Over the length limit", k.cap)}${row("Beaten partial routes", k.beaten)}</table></details>` : ""}
        ${g.crossings.length ? `<details><summary>Ramp crossings kept apart (${g.crossings.length})</summary><table>${g.crossings.map(x => row(esc(x.ramp), "× " + esc(x.with))).join("")}</table></details>` : ""}
        ${g.countyJoins && g.countyJoins.length ? `<details><summary>Roads joined at county lines (${g.countyJoins.length})</summary><table>${g.countyJoins.map(x => row(esc(x.road), `${esc(x.from)} → ${esc(x.to)}, ${x.ft} ft gap`)).join("")}</table></details>` : ""}
        ${g.bridgeSplits.length ? `<details><summary>Bridge crossings kept apart (${g.bridgeSplits.length})</summary><table>${g.bridgeSplits.map(x => row(esc(x.with.join(", ")), `over ${esc(x.over.join(", "))} · bridge ${esc(x.nbr)}`)).join("")}</table></details>` : ""}
        ${g.devsDropped ? `<details><summary>Devices that don't count (${g.devsDropped})</summary><table>${g.devsAll.filter(d => !d.counts).map(d => row(esc(d.name), esc(d.why))).join("")}</table></details>` : ""}
        <details><summary>Request log (${app.eng.LOG.length} lines)</summary><pre class="out" id="reqlog">${esc(app.eng.LOG.join("\n") || "No request has been made: the roads came from the saved network.")}</pre><button type="button" class="copy" data-copy="reqlog">Copy log</button></details>
        <p class="muted">Workbench ${esc(app.eng.VERSION)}</p></details>` : ""}
      <h3>The detour</h3>
      ${r.wps.length ? `<div class="card" data-testid="detour"><b>${r.legs.length ? mi(r.ft) + " mi" : "1 point"}</b> · ${r.wps.length} control point${r.wps.length === 1 ? "" : "s"} <span class="muted">· ${esc(inc.detour ? inc.detour.source : "")}</span>
          ${r.legs.some(l => l.kind === "gap") ? `<p class="warn">Part of it is not a road route: ${esc([...new Set(r.legs.filter(l => l.kind === "gap").map(l => l.why))].join("; "))}.</p>` : ""}
          ${r.text.length ? `<ol class="turns" id="turns" data-testid="turns">${r.text.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
            <p><button type="button" class="copy" data-copy="turns">Copy the directions</button> <button type="button" id="rexp">Export (GeoJSON)</button> <button type="button" id="rclear">Clear the detour</button></p>
            <p class="muted">A draft from NCDOT's road names, one turn per sentence (SOP 7.4–7.6). Add exit numbers and local names before it goes into TIMS.</p>`
          : `<p><button type="button" id="rclear">Clear the detour</button></p>${n ? "" : '<p class="muted">Load the roads to get the turn-by-turn text and to edit along roads.</p>'}`}</div>`
        : `<p class="muted">None yet. Use a course above, or draw one.</p>`}
      <p><button type="button" data-tool="route" class="${app.tool === "route" ? "on" : ""}">Draw or extend it on the map</button> <button type="button" data-tool="select">Select an area to avoid</button></p>
      <details class="checks"><summary>Editing on the map</summary><ul class="why"><li>Draw detour: each click adds a control point; the leg follows the roads, or is a straight line, as set in the toolbar.</li>
        <li>Drag a control point to move it. Drag the line itself to pull it onto another road. Right-click a point, or select it and press Delete, to remove it.</li>
        <li>The pointer snaps to roads, junctions, cameras, signs and other points; hold Alt to place a point freely.</li>
        <li>Select area: click a polygon around roads, then “Avoid these roads”: the search and Follow roads go around them.</li><li>Undo and Redo: Ctrl+Z and Ctrl+Y.</li></ul></details>
      <p class="next"><button class="go" type="button" data-go="devices">Next: signs and cameras</button></p>`;
  }
  function wireDetour(inc) {
    $("netload").onclick = () => app.loadNetwork();
    $("netfile").onclick = () => $("netfileIn").click();
    $("netfileIn").onchange = ev => { const f = ev.target.files[0]; if (f) app.loadNetwork(f); };
    all("[data-course]").forEach(el => el.onclick = ev => { if (ev.target.closest("button")) return; app.selCourse = +el.dataset.course; app.render(); app.mapView.fit(); });
    all("[data-use]").forEach(b => b.onclick = () => app.useCourse(+b.dataset.use));
    all("[data-ans]").forEach(b => b.onclick = () => app.answer(b.dataset.q, b.dataset.ans));
    if ($("avclear")) $("avclear").onclick = () => app.clearAvoid();
    if ($("ansclear")) $("ansclear").onclick = () => app.clearAnswers();
    if ($("osum")) { $("osum").onclick = async () => { const t = app.summary(); try { await navigator.clipboard.writeText(t); $("omsg").textContent = "Summary copied (" + t.split("\n").length + " lines)."; } catch (e) { $("omsg").textContent = "Copy is blocked here; use Share (JSON)."; } };
      $("ojson").onclick = () => app.shareJSON(); $("okmz").onclick = () => app.saveKmz(); }
    if ($("rclear")) $("rclear").onclick = () => app.clearRoute();
    if ($("rexp")) $("rexp").onclick = () => app.exportRoute();
  }

  // ---------- 5. signs and cameras ----------
  function devices(inc) {
    const n = app.net, p = n ? app.plan() : null, d = inc.devices, box = (kind, name) => `<input type="checkbox" data-dev="${kind}" data-name="${esc(name)}"${d[kind].includes(name) ? " checked" : ""} aria-label="In the plan">`;
    if (!n) return `<p class="muted">The sign and camera plan is worked out on the loaded roads.</p><p><button type="button" class="go" data-go="detour">Load the roads in the Detour step</button></p>${chosen(inc, new Set())}`;
    const listed = new Set([...p.signs.map(s => s.d.name), ...[p.cams.verify, ...p.cams.also, ...p.cams.queue, p.cams.down].filter(Boolean).map(c => c.c.name)]);
    const cam = (x, role) => x ? `<tr><td>${box("cams", x.c.name)}</td><td><button type="button" class="link" data-focus="${x.c.p[0]},${x.c.p[1]}">${esc(x.c.name)}</button><div class="muted">${esc(x.c.descr || "")}</div></td><td>${role}</td><td>${x.mi != null ? x.mi.toFixed(1) + " mi" : x.ft + " ft"}</td></tr>` : "";
    return `<p class="muted">The workbench's plan: message signs traffic passes on its way to the incident (to ${p.upMi} mi on the route${p.full ? ", 10 mi on feeding roads" : "; feeding roads only inside the loaded area"}), and the cameras that see it. Tick what you use; click a camera or sign on the map to add any other.</p>
      ${app.mode === "live" && !p.full ? `<p><button type="button" id="wide"${app.busy.signs ? " disabled" : ""}>Load signs to 20 miles</button></p>` : ""}${status(app.msg.signs)}
      <h3>Message signs (${p.signs.length})</h3>
      <table data-testid="signs"><tr><th></th><th>Sign</th><th>Where</th><th>Before the incident</th></tr>${p.signs.map(s => `<tr><td>${box("signs", s.d.name)}</td><td><button type="button" class="link" data-focus="${s.d.p[0]},${s.d.p[1]}">${esc(s.d.name)}</button><div class="muted">${esc(s.d.descr || "")}</div></td>
        <td>${s.pos === "route" ? "on the route" : "feeds it: " + esc(s.road)}${s.unclear ? `<div class="warn">facing unclear${s.why ? ": " + esc(s.why) : ""}</div>` : ""}</td><td>${s.mi.toFixed(1)} mi</td></tr>`).join("") || '<tr><td colspan="4" class="muted">None found in the loaded area.</td></tr>'}</table>
      <h3>Cameras</h3>
      <table data-testid="cams"><tr><th></th><th>Camera</th><th>Use</th><th>From the incident</th></tr>${cam(p.cams.verify, "verify the incident")}${p.cams.also.map(x => cam(x, "also sees the incident")).join("")}${p.cams.queue.map(x => cam(x, "queue, upstream")).join("")}${cam(p.cams.down, "downstream")}
        ${p.cams.verify ? "" : '<tr><td colspan="4" class="muted">No camera in the loaded area.</td></tr>'}</table>
      ${chosen(inc, listed)}
      <p class="next"><button class="go" type="button" data-go="log">Next: the log</button></p>`;
  }
  const chosen = (inc, listed) => { const extra = [...inc.devices.signs.map(n => ["signs", n]), ...inc.devices.cams.map(n => ["cams", n])].filter(([, n]) => !listed.has(n));
    return extra.length ? `<h3>Added by you</h3><table data-testid="extra">${extra.map(([k, n]) => `<tr><td><input type="checkbox" data-dev="${k}" data-name="${esc(n)}" checked aria-label="In the plan"></td><td>${esc(n)}</td><td>${k === "signs" ? "message sign" : "camera"}</td></tr>`).join("")}</table>` : ""; };
  function wireDevices() {
    all("[data-dev]").forEach(b => b.onchange = () => app.setDevice(b.dataset.dev, b.dataset.name, b.checked));
    if ($("wide")) $("wide").onclick = () => app.loadSigns();
  }

  // ---------- 6. the log ----------
  function log(inc) {
    const L = app.L, e = entryOf(L, inc), ready = !!(inc.where && inc.what.source), a = app.assessment, now = new Date(), su = nextShiftUpdate(now);
    const due = m => m < 0 ? `${-m} min ago` : m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`;
    if (!e) return `<p><button class="go" id="tolog" type="button"${ready ? "" : " disabled"}>Enter it in the incident log</button></p>
      <p class="${inc.links.logError ? "warn" : "muted"}" id="logmsg">${inc.links.logError ? "The incident log could not take it: " + esc(inc.links.logError) : ready ? "Makes the entry from everything known so far: road, direction, county, exit, lanes, queue, conditions and how it was detected. After that the entry follows the incident." : "Needs a location and how it was first detected."}</p>
      <p class="muted">Next Shift Update: ${clock(su.due)} (${due(su.minutes)}).</p>`;
    const cx = L.composeIncident(e), st = cx.state, line = L.plain(cx.html), mc = L.miniCriteria(e), nm = nextMiniUpdate(inc.mini, now), over = overList(inc, a);
    return `<p data-testid="entry">Entry <b>#${e.n}</b> in the incident log · ${st.status === "cleared" ? "cleared" : st.status === "reopened" ? "lanes reopened" : "active"} <span class="muted">· kept in step with this incident</span></p>
      <div class="look"><div><label for="iatms">ATMS event number (11 digits)</label><input id="iatms" type="text" inputmode="numeric" maxlength="11" value="${esc(inc.what.atms)}"></div>
        <div><button type="button" id="lreopen"${st.reopenedAt && !st.reclosed ? " disabled" : ""}>Lanes reopened now</button> <button type="button" id="lclear"${st.clearedAt ? " disabled" : ""}>Cleared now</button></div></div>
      <h3>Chronology</h3>
      <table data-testid="chrono">${L.sortedEvents(e).map(ev => `<tr><td>${esc(L.atTime(ev.at, false))}</td><td>${esc(L.describeEvent(ev))}</td></tr>`).join("")}</table>
      <h3>Shift Update line</h3>
      <p id="suline" class="out" data-testid="suline">${esc(line)}</p>
      ${cx.problems.length ? `<ul class="why" data-testid="problems">${cx.problems.map(p => `<li class="${p.level === "warn" ? "" : "warn"}">${esc(p.msg)}</li>`).join("")}</ul>` : ""}
      <p><button type="button" class="copy" data-copy="suline">Copy the line</button> <span class="muted">Next Shift Update: ${clock(su.due)} (${due(su.minutes)}).</span></p>
      <details class="checks"><summary>The whole Shift Update (${L.S.incidents.length} entr${L.S.incidents.length === 1 ? "y" : "ies"} in the log)</summary><div class="out" id="suall">${L.composeAll().html.replace(/<br>/g, "\n").split("\n").map(t => esc(L.plain(t))).join("<br>")}</div><button type="button" class="copy" data-copy="suall">Copy</button></details>
      <h3>Mini-Update</h3>
      ${mc.dismissed ? '<p class="muted">No Mini-Update: a dismissed report.</p>' : `<p data-testid="minicrit">${mc.offer ? `<span class="ans open">CRITERIA MET</span> ${esc(mc.met.join("; "))}` : `<span class="ans yes">NONE MET</span> <span class="muted">of the criteria the log can check (SOP 14.3.1, 14.3.3). ${esc(L.MINI_UNKNOWN)}</span>`}</p>
        <details class="checks"${mc.offer ? " open" : ""}><summary>Draft</summary><pre id="minitext" class="out">${esc(L.miniUpdateText(e))}</pre><button type="button" class="copy" data-copy="minitext">Copy the draft</button></details>
        <p><button type="button" id="minisent">A Mini-Update was sent now</button> <span data-testid="minidue" class="${nm && nm.late ? "warn" : "muted"}">${nm ? `${inc.mini.length} sent; next follow-up due ${clock(nm.due)} (${due(nm.minutes)}; ${nm.step === 1 ? "hourly for the first 4 hours" : "every 2 hours after 4 hours"})` : "None recorded as sent yet."}</span></p>`}
      <h3>When it is over <span class="muted">SOP 2.4: lanes and responders clear</span></h3>
      <div data-testid="over">${over.map(o => `<label class="todo"><input type="checkbox" data-done="${o.key}"${inc.done[o.key] ? " checked" : ""}> ${esc(o.text)}</label>`).join("")}</div>`;
  }
  function wireLog(inc) {
    if ($("tolog")) { $("tolog").onclick = () => app.enterLog(); return; }
    $("iatms").onchange = () => app.update({atms: $("iatms").value.replace(/\D/g, "")});
    $("lreopen").onclick = () => app.record("reopened"); $("lclear").onclick = () => app.record("cleared");
    if ($("minisent")) $("minisent").onclick = () => app.miniSent();
    all("[data-done]").forEach(b => b.onchange = () => { inc.done[b.dataset.done] = b.checked; app.save(); });
  }

  // a note on the map: its text is edited here, in a small box over the panel
  function editNote(k) {
    const inc = app.inc, n = inc && inc.pois[k]; if (!n) return;
    noteAt = k;
    const box = document.createElement("div"); box.className = "notebox"; box.innerHTML = `<label for="notetext">Note on the map</label><input id="notetext" type="text" maxlength="80" value="${esc(n.text)}"><button type="button" class="go" id="noteok">Save</button><button type="button" id="notedel">Delete</button>`;
    root.querySelectorAll(".notebox").forEach(x => x.remove()); root.prepend(box);
    const input = box.querySelector("#notetext"), close = () => { box.remove(); noteAt = null; };
    const saveIt = () => { n.text = input.value.trim(); close(); app.save(); app.render(); };
    input.focus(); input.onkeydown = ev => { if (ev.key === "Enter") saveIt(); if (ev.key === "Escape") close(); };
    box.querySelector("#noteok").onclick = saveIt;
    box.querySelector("#notedel").onclick = () => { inc.pois.splice(k, 1); close(); app.save(); app.render(); };
  }
  return {render, editNote, get noteAt() { return noteAt; }};
}
