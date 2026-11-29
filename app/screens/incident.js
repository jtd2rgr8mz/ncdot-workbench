// Incidents screen: the incident the operator is working, carried through the app. Where it is (from the site lookup),
// what it is and how sure (confirmed or verified), then handed on: to the incident log as an entry, and to the detour
// workbench at the matching scenario. The app drafts and hands on; the operator decides.
//
//   mountIncidents(element, {makeClient, demoPoints, toLog, toWorkbench, showSite})
import {siteLookup} from "../lib/site.js";
import {LOG_KINDS, LOG_SOURCES, newIncident, whereFromLookup, confirmation, label, loadIncidents, saveIncidents} from "../lib/incident.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const SOURCE_NAMES = {maps: "Traffic map (HERE, Google)"};

export function mountIncidents(root, {makeClient, demoPoints = () => [], toLog, toWorkbench, showSite}) {
  let list = loadIncidents(), cur = list[0] ? list[0].id : null, busy = false, msg = {};
  const get = () => list.find(i => i.id === cur) || null;
  const store = () => { if (!saveIncidents(list)) msg.save = "Not saved: this browser's storage is unavailable. Use Export."; else delete msg.save; };
  const $ = id => root.querySelector("#" + id);

  function render() {
    const inc = get();
    root.innerHTML = `<div class="hub">
      <aside class="card list"><h2 style="margin-top:0">Incidents</h2>
        <button class="go" id="inew" type="button">New incident</button>
        <div id="ilist">${list.map(i => `<button type="button" class="pick${i.id === cur ? " on" : ""}" data-id="${esc(i.id)}">${esc(label(i))}<br><span class="muted">${esc(new Date(i.created).toLocaleString())}${i.links.log ? " · log #" + esc(i.links.log.n) : ""}</span></button>`).join("") || '<p class="muted">None yet. Start with New incident.</p>'}</div>
        ${msg.save ? `<p class="warn">${esc(msg.save)}</p>` : ""}
      </aside>
      <div>${inc ? body(inc) : `<section class="card"><p class="muted">Choose an incident, or start a new one. Each incident is kept in this browser and can be exported.</p></section>`}</div>
    </div>`;
    $("inew").onclick = () => { const i = newIncident(); list.unshift(i); cur = i.id; msg = {}; store(); render(); };
    root.querySelectorAll("#ilist .pick").forEach(b => b.onclick = () => { cur = b.dataset.id; msg = {}; render(); });
    if (inc) wire(inc);
  }

  function body(inc) {
    const w = inc.where, wh = inc.what, c = confirmation(wh), pts = demoPoints();
    const step1 = `<section class="card" data-testid="step-where"><h2 style="margin-top:0">1. Where</h2>
      <form class="look" id="iform">
        <fieldset aria-label="How the point is given"><label><input type="radio" name="imode" value="xy" checked> State Plane x / y (ft)</label>
          <label><input type="radio" name="imode" value="ll"> Latitude / longitude</label></fieldset>
        <div><label for="ia1" id="ia1l">x (ft)</label><input id="ia1" type="text" inputmode="decimal"></div>
        <div><label for="ia2" id="ia2l">y (ft)</label><input id="ia2" type="text" inputmode="decimal"></div>
        <button class="go" id="iwhere" type="submit"${busy ? " disabled" : ""}>Look up</button>
        ${pts.length ? `<div><label for="idemo">Or a recorded point (demo)</label><select id="idemo"><option value="">Choose…</option>${pts.map((p, i) => `<option value="${i}">${esc(p.label)}</option>`).join("")}</select></div>` : ""}
      </form>
      <div class="status${msg.where && msg.where.err ? " err" : ""}" id="iwstatus" role="status">${esc(msg.where ? msg.where.text : "")}</div>
      ${w ? `<table class="kv" data-testid="where"><tr><td>Road</td><td><b>${esc(w.road)}</b> ${esc(w.dir)}, ${esc(w.county)} County (${esc(w.routeId)})${w.oneWay ? ", one-way" : ""}</td></tr>
        <tr><td>Milepost (LRS)</td><td>${(+w.lrs).toFixed(3)}</td></tr>
        <tr><td>Position</td><td>${(+w.lat).toFixed(6)}, ${(+w.lon).toFixed(6)} · x ${Math.round(w.x)}, y ${Math.round(w.y)}</td></tr>
        <tr><td>Nearby roads</td><td>${esc(w.nearby.join(", ") || "–")}</td></tr>
        <tr><td>At the site</td><td>${w.junctions} junction(s), ${w.movements} movement(s) answered, ${w.structures} structure(s) <button type="button" id="isite">Site details</button></td></tr></table>` : ""}
    </section>`;
    const step2 = `<section class="card" data-testid="step-what"><h2 style="margin-top:0">2. What, and how sure</h2>
      <div class="look">
        <div><label for="ikind">Incident</label><select id="ikind">${LOG_KINDS.map(([v, t]) => `<option value="${v}"${wh.kind === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
        <div><label for="isrc">First detected by (SOP 15.4)</label><select id="isrc"><option value="">Choose…</option>${LOG_SOURCES.map(s => `<option value="${esc(s)}"${wh.source === s ? " selected" : ""}>${esc(SOURCE_NAMES[s] || s)}</option>`).join("")}</select></div>
        ${wh.source === "SHP" || wh.source === "LEO" ? `<div><label><input type="checkbox" id="iunit"${wh.unitOnScene ? " checked" : ""}> A unit is on scene</label></div>` : ""}
        <div><label for="iclosed">Lanes closed</label><input id="iclosed" class="short" type="number" min="0" max="12" value="${wh.lanesClosed ?? ""}"></div>
        <div><label for="itotal">of lanes</label><input id="itotal" class="short" type="number" min="1" max="12" value="${wh.lanesTotal ?? ""}"></div>
        <div><label for="idur">Expected duration (min)</label><input id="idur" class="short" type="number" min="0" max="10000" value="${wh.expectedMin ?? ""}"></div>
      </div>
      <p data-testid="confirmation">${c ? `<span class="ans ${c.status === "confirmed" ? "yes" : "open"}">${c.status.toUpperCase()}</span> <span class="muted">${esc(c.why)}</span>` : '<span class="muted">Choose how it was first detected to see whether it is confirmed or verified.</span>'}</p>
    </section>`;
    const ready = !!(w && wh.source), lg = inc.links.log, wb = inc.links.workbench;
    const step3 = `<section class="card" data-testid="step-handon"><h2 style="margin-top:0">3. Hand on</h2>
      <p><button class="go" id="tolog" type="button"${ready ? "" : " disabled"}>${lg ? "Open its incident log entry" : "Enter it in the incident log"}</button>
        <span class="${inc.links.logError ? "warn" : "muted"}" id="logmsg">${inc.links.logError ? "The incident log could not take it: " + esc(inc.links.logError) : lg ?`Entry #${esc(lg.n)} in the incident log, with the road, direction and county filled in.` : ready ? "Creates the entry with the road, direction, county and how it was detected." : "Needs a location and how it was first detected."}</span></p>
      <p><button id="towb" type="button"${w ? "" : " disabled"}>Plan the detour in the workbench</button>
        <span class="muted" id="wbmsg">${esc(msg.wb || (wb ? `Workbench scenario: ${wb.title}` : w ? "Opens the workbench at the scenario for this location." : "Needs a location."))}</span></p>
      <p><button id="iexp" type="button">Export this incident (JSON)</button> <button id="idel" type="button">Remove from this browser</button></p>
    </section>`;
    return step1 + step2 + step3;
  }

  function wire(inc) {
    const setMode = () => { const ll = root.querySelector("input[name=imode]:checked").value === "ll"; $("ia1l").textContent = ll ? "Latitude" : "x (ft)"; $("ia2l").textContent = ll ? "Longitude" : "y (ft)"; };
    root.querySelectorAll("input[name=imode]").forEach(r => r.onchange = setMode);
    if (inc.where && inc.where.input) { const ll = inc.where.input.lat !== undefined; root.querySelector(`input[name=imode][value=${ll ? "ll" : "xy"}]`).checked = true; setMode();
      $("ia1").value = ll ? inc.where.input.lat : inc.where.input.x; $("ia2").value = ll ? inc.where.input.lon : inc.where.input.y; }
    $("iform").onsubmit = ev => { ev.preventDefault();
      const ll = root.querySelector("input[name=imode]:checked").value === "ll", a = $("ia1").value.trim(), b = $("ia2").value.trim();
      if (!a || !b || !isFinite(+a) || !isFinite(+b)) { msg.where = {err: true, text: "Check the point: enter both numbers."}; render(); return; }
      locate(inc, ll ? {lat: +a, lon: +b} : {x: +a, y: +b}); };
    if ($("idemo")) $("idemo").onchange = () => { const p = demoPoints()[+$("idemo").value]; if (p) locate(inc, p.input); };
    if ($("isite")) $("isite").onclick = () => showSite(inc.where.input);
    const num = v => v === "" ? null : +v;
    const upd = patch => { Object.assign(inc.what, patch); store(); render(); };
    $("ikind").onchange = () => upd({kind: $("ikind").value});
    $("isrc").onchange = () => upd({source: $("isrc").value});
    if ($("iunit")) $("iunit").onchange = () => upd({unitOnScene: $("iunit").checked});
    for (const [id, k] of [["iclosed", "lanesClosed"], ["itotal", "lanesTotal"], ["idur", "expectedMin"]]) $(id).onchange = () => upd({[k]: num($(id).value)});
    $("tolog").onclick = async () => { try { inc.links.log = await toLog(inc); delete inc.links.logError; } catch (e) { inc.links.logError = e.message; } store(); render(); };
    $("towb").onclick = async () => { try { const r = await toWorkbench(inc); if (r) { inc.links.workbench = r; delete msg.wb; } else msg.wb = "The workbench has no network for this location yet: it holds its ten scenarios. Planning anywhere is a later step."; store(); } catch (e) { msg.wb = "The workbench could not be opened: " + e.message; } render(); };
    $("iexp").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(inc, null, 1)], {type: "application/json"}));
      a.download = `incident_${inc.id}.json`; document.body.appendChild(a); a.click(); a.remove(); };
    $("idel").onclick = () => { list = list.filter(i => i !== inc); cur = list[0] ? list[0].id : null; store(); render(); };
  }

  async function locate(inc, input) {
    busy = true; msg.where = {text: "Asking NCDOT…"}; render();
    try { const {result} = await siteLookup(input, makeClient()); inc.where = whereFromLookup(result); inc.lookup = {calls: result.calls}; msg.where = {text: `Found: ${result.calls} replies from NCDOT.`}; store(); }
    catch (e) { msg.where = {err: true, text: "The lookup stopped: " + e.message}; }
    busy = false; render();
  }

  render();
  return {get incidents() { return list; }, get current() { return get(); }, render};
}
