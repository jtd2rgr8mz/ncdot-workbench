// Site lookup screen: enter a point, see what is there on NCDOT's road network, with every movement at each junction
// answered from road data and the evidence for it.
//
//   mountSite(element, {makeClient})   makeClient() returns an NCDOT client (app/lib/ncdot.js); a test can pass its own
//
// Recent lookups are kept in this browser (localStorage), as the single-file pages keep their state. Results can be
// exported as JSON. If the map can't be drawn, the results are still shown and the screen says why.
import {createClient} from "../lib/ncdot.js";
import {siteLookup} from "../lib/site.js";
import {drawSite} from "../lib/site_draw.js";

const RECENT = "ncdw.app.site.recent", KEEP = 10, ORDER = {yes: 0, open: 1, no: 2};   // each junction lists Yes first, then Open, then No
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const ft = v => v == null || !isFinite(v) ? "–" : Math.round(v).toLocaleString() + " ft";
const num = (v, d = 3) => v == null || !isFinite(v) ? "–" : (+v).toFixed(d);
const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch (e) { return []; } };
const remember = r => { try { const list = recent().filter(x => JSON.stringify(x.input) !== JSON.stringify(r.input)); list.unshift(r); localStorage.setItem(RECENT, JSON.stringify(list.slice(0, KEEP))); } catch (e) {} };

export function mountSite(root, {makeClient = () => createClient()} = {}) {
  root.innerHTML = `
  <section class="card" aria-labelledby="site-h">
    <h2 id="site-h" style="margin-top:0">Site lookup</h2>
    <p class="muted">What is at a point on NCDOT's road network: the road and its milepost, nearby roads, structures, the roadway runs, and the junctions, with each movement answered from road data (Yes, No, or Open with the reason).</p>
    <form class="look" id="lookForm">
      <fieldset aria-label="How the point is given">
        <label><input type="radio" name="mode" value="xy" checked> State Plane x / y (ft)</label>
        <label><input type="radio" name="mode" value="ll"> Latitude / longitude</label>
      </fieldset>
      <div><label for="a1" id="a1l">x (ft)</label><input id="a1" type="text" inputmode="decimal" required></div>
      <div><label for="a2" id="a2l">y (ft)</label><input id="a2" type="text" inputmode="decimal" required></div>
      <div><label for="hw">Roads within (ft)</label><input id="hw" class="short" type="number" min="50" max="2000" value="300"></div>
      <div><label for="sr">Structures within (ft)</label><input id="sr" class="short" type="number" min="100" max="5000" value="1500"></div>
      <button class="go" id="go" type="submit">Look up</button>
      <button id="exp" type="button" disabled>Export JSON</button>
    </form>
    <div class="status" id="status" role="status" aria-live="polite"></div>
    <div class="recent" id="recent"></div>
  </section>
  <div id="out"></div>`;
  const $ = id => root.querySelector("#" + id), out = $("out"), status = $("status");
  let last = null;
  const setMode = () => { const ll = root.querySelector("input[name=mode]:checked").value === "ll"; $("a1l").textContent = ll ? "Latitude" : "x (ft)"; $("a2l").textContent = ll ? "Longitude" : "y (ft)"; };
  root.querySelectorAll("input[name=mode]").forEach(r => r.onchange = setMode);
  const showRecent = () => { const list = recent();
    $("recent").innerHTML = list.length ? `<div class="muted" style="margin:8px 0 4px">Recent lookups in this browser</div>` + list.map((r, i) => `<button type="button" data-i="${i}">${esc(r.label)}<br><span class="muted">${esc(r.when)}</span></button>`).join("") : "";
    $("recent").querySelectorAll("button").forEach(b => b.onclick = () => { const r = recent()[+b.dataset.i]; fill(r.input); run(r.input); }); };
  const fill = input => { const ll = input.lat !== undefined; root.querySelector(`input[name=mode][value=${ll ? "ll" : "xy"}]`).checked = true; setMode();
    $("a1").value = ll ? input.lat : input.x; $("a2").value = ll ? input.lon : input.y; $("hw").value = input.halfWidthFt || 300; $("sr").value = input.structureRadiusFt || 1500; };
  const readInput = () => { const ll = root.querySelector("input[name=mode]:checked").value === "ll", a = +$("a1").value, b = +$("a2").value;
    if (!isFinite(a) || !isFinite(b) || $("a1").value.trim() === "" || $("a2").value.trim() === "") throw new Error("enter both numbers");
    const input = ll ? {lat: a, lon: b} : {x: a, y: b}; const hw = +$("hw").value, sr = +$("sr").value;
    if (hw && hw !== 300) input.halfWidthFt = hw; if (sr && sr !== 1500) input.structureRadiusFt = sr; return input; };

  async function run(input) {
    const client = makeClient(); $("go").disabled = true; $("exp").disabled = true; out.innerHTML = ""; status.className = "status";
    const tick = setInterval(() => { status.textContent = `Asking NCDOT… ${client.trace.length} replies so far`; }, 250);
    let lookup;
    try { lookup = await siteLookup(input, client); }
    catch (e) { clearInterval(tick); status.className = "status err"; status.textContent = "The lookup stopped: " + e.message; $("go").disabled = false; return; }
    clearInterval(tick); last = lookup.result; render(last, null); $("exp").disabled = false;
    status.textContent = `Drawing the map… (${client.trace.length} replies so far)`;
    let pics = null, drawErr = null;
    try { pics = await drawSite(lookup, client); } catch (e) { drawErr = e.message; }
    render(last, pics, drawErr);
    status.textContent = `Done: ${last.calls} replies from NCDOT.` + (drawErr ? " The map could not be drawn (see Map)." : "");
    const p = last.primary; remember({input, when: new Date().toLocaleString(), label: `${p.name} ${p.dir}, ${p.county} · ${last.junctions.length} junction(s)`});
    showRecent(); $("go").disabled = false;
  }

  function render(r, pics, drawErr) {
    const p = r.primary, pt = r.point, count = a => r.junctions.reduce((s, j) => s + j.movements.filter(m => m.answer === a).length, 0);
    let h = `<div class="grid">
      <section class="card"><h2 style="margin-top:0">The point</h2><table class="kv">
        <tr><td>Primary road</td><td><b>${esc(p.name)}</b> ${esc(p.dir)}, ${esc(p.county)} (${esc(p.routeId)})${p.oneWay ? ", one-way" : ""}</td></tr>
        <tr><td>Milepost (LRS)</td><td>${num(p.mpFromMeasures)} from measures${p.mpFromCut != null ? ", " + num(p.mpFromCut) + " by cutting the segment" : ""}</td></tr>
        <tr><td>Offset from the road</td><td>${ft(p.offsetFt)}</td></tr>
        <tr><td>Position</td><td>${num(pt.lat, 6)}, ${num(pt.lon, 6)} · MGRS ${esc(pt.mgrs)} · x ${Math.round(pt.x)}, y ${Math.round(pt.y)}</td></tr>
        <tr><td>Road pieces found</td><td>${r.identifyCheck.pieces} (full set in ${r.identifyCheck.fullReplies} of ${r.identifyCheck.replies} replies)${r.identifyCheck.warning ? ` <span class="warn">${esc(r.identifyCheck.warning)}</span>` : ""}</td></tr>
        <tr><td>Movements</td><td><span class="ans yes">${count("yes")} yes</span> <span class="ans no">${count("no")} no</span> <span class="ans open">${count("open")} open</span> at ${r.junctions.length} junction(s)</td></tr>
      </table></section>
      <section class="card map"><h2 style="margin-top:0">Map</h2>${pics ? `<img alt="Map of the site with numbered junctions" src="${pics.png}">` : drawErr ? `<p class="warn" data-testid="draw-error">The map could not be drawn: ${esc(drawErr)}. The results are complete without it.</p>` : `<p class="muted">Drawing…</p>`}</section>
    </div>`;
    h += `<h2>Junctions</h2>` + (r.junctions.length ? "" : `<p class="muted">No junction where two roads meet within ${r.input.halfWidthFt || 300} ft.</p>`);
    r.junctions.forEach((j, i) => {
      h += `<section class="card junction" data-testid="junction-${j.n}"><div>${pics && pics.junctionPngs[i] ? `<img alt="Junction ${j.n} close-up" src="${pics.junctionPngs[i]}">` : `<p class="muted">Close-up drawn with the map.</p>`}</div><div>
        <h3 style="margin-top:0">Junction ${j.n} <span class="muted">${ft(j.ftFromPoint)} from the point</span></h3>
        <p class="muted">${j.roads.map(x => `${esc(x.run)} ${esc(x.road)} (${esc(x.here)})`).join(" · ")}</p>
        <table><tr><th>Answer</th><th>Movement</th></tr>${[...j.movements].sort((a, b) => ORDER[a.answer] - ORDER[b.answer]).map(m => `<tr><td><span class="ans ${m.answer}">${m.answer.toUpperCase()}</span></td><td>${esc(m.question)}${m.failed.length ? `<div class="why">${m.failed.map(esc).join("; ")}</div>` : ""}<details class="checks"><summary>Checks</summary><ul>${m.checks.map(c => `<li>${esc(c)}</li>`).join("")}</ul></details></td></tr>`).join("")}</table>
      </div></section>`;
    });
    h += `<div class="grid"><section class="card"><h2 style="margin-top:0">Roadway runs at the site</h2><table><tr><th>Run</th><th>Road</th><th>Pieces</th><th>Length</th><th>Nearest</th></tr>${r.runs.map(u => `<tr><td>${esc(u.run)}</td><td>${esc(u.road)}</td><td>${u.pieces}</td><td>${ft(u.lengthFt)}</td><td>${ft(u.nearestFt)}</td></tr>`).join("")}</table></section>
      <section class="card"><h2 style="margin-top:0">Structures within ${r.input.structureRadiusFt || 1500} ft</h2><table><tr><th>Number</th><th>Kind</th><th>Where</th><th>Carries / crosses</th></tr>${r.structures.map(s => `<tr><td>${esc(s.no)}</td><td>${esc(s.kind)}</td><td>${esc(s.relation)}${s.side ? ", " + ft(Math.abs(s.alongFt)) + " " + esc(s.side) : ""}</td><td>${s.carried ? esc(s.carried) + " over " + esc(s.crosses) : '<span class="muted">–</span>'}</td></tr>`).join("") || '<tr><td colspan="4" class="muted">None</td></tr>'}</table></section></div>`;
    out.innerHTML = h;
  }

  $("exp").onclick = () => { if (!last) return; const a = document.createElement("a"), p = last.primary;
    a.href = URL.createObjectURL(new Blob([JSON.stringify(last, null, 1)], {type: "application/json"}));
    a.download = `site_lookup_${String(p.routeId || "point")}_${Math.round(last.point.x)}_${Math.round(last.point.y)}.json`; document.body.appendChild(a); a.click(); a.remove(); };
  $("lookForm").onsubmit = ev => { ev.preventDefault(); let input; try { input = readInput(); } catch (e) { status.className = "status err"; status.textContent = "Check the point: " + e.message; return; } run(input); };
  showRecent();
  return {run, fill, get result() { return last; }};
}
