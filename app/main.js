// The application: one incident, one map, one panel. What used to be four interfaces (the incident steps, the site
// lookup, the detour workbench page and the incident log page) is one: the map shows and edits everything that has a
// place, and the panel beside it walks the incident's steps (Where, What, Rules, Detour, Signs and cameras, Log).
//
// This file holds the state and every action; app/map.js draws and turns the pointer into actions; app/panel.js is the
// panel. The logic is not here: the site lookup (lib/site.js), the rules (lib/rules.js), the route editing
// (lib/editor.js), and the workbench's and the incident log's own code run from their source (lib/engines.js).
//
// Mode: Live asks NCDOT; Demo answers the site lookup from recorded replies and uses the network saved in the
// workbench's source (scenario 1). The single-file app starts in Demo.
import {createClient} from "./lib/ncdot.js";
import {demoClient, demoPoints} from "./lib/demo.js";
import {siteLookup} from "./lib/site.js";
import {assemble, workbenchEngine, logEngine} from "./lib/engines.js";
import {newIncident, loadIncidents, saveIncidents, whereFromLookup, siteSummary, matchScenario, searchable, label, confirmation} from "./lib/incident.js";
import {assess} from "./lib/rules.js";
import {History, legs, directions, totalFt, addPoint, movePoint, removePoint, removePoints, insertPoint, courseToPoints, bansFor, nearestRoad, subline, toGeoJSON} from "./lib/editor.js";
import {loadLog, saveLog, syncLog, entryOf, recordNow} from "./lib/logsync.js";
import {toLL} from "./lib/geo.js";
import {createMap, TOOLS} from "./map.js";
import {createPanel} from "./panel.js";

const DATA = globalThis.__APP_DATA || null, MODE = "ncdw.app.mode", $ = id => document.getElementById(id);
const STEPS = ["where", "what", "rules", "detour", "devices", "log"];
let recordings = DATA ? DATA.recordings : [];

async function start() {
  const src = DATA ? DATA.engines : await assemble(p => fetch("../" + p).then(r => { if (!r.ok) throw new Error(p + ": " + r.status); return r.text(); }));
  const eng = workbenchEngine(src.wb, {fetch: (...a) => app.mode === "demo" ? Promise.reject(new Error("Demo mode does not ask NCDOT")) : globalThis.fetch(...a)});
  const L = logEngine(src.log, src.exits);
  loadLog(L);
  Object.assign(app, {eng, L});
  app.incidents = loadIncidents(); app.cur = app.incidents[0] ? app.incidents[0].id : null;
  app.mapView = createMap(app, $("map")); app.panel = createPanel(app, $("panel"));
  wire(); openIncident();
  if (!DATA) fetch("demo/recordings.json").then(r => r.json()).then(names => Promise.all(names.map(n => fetch(`../tests/fixtures/site/${n}.json`).then(r => r.json())))).then(rs => { recordings = rs; app.render(); }).catch(() => {});
}

const nets = new Map(), hists = new Map(), caches = new WeakMap();   // per incident: its loaded network and its route's undo history; per network: worked-out legs
const app = {
  eng: null, L: null, incidents: [], cur: null, step: "where", tool: "pan", follow: true, snapOn: true, showDevices: true, selCourse: 0,
  selection: null, pickedPoints: [], msg: {}, busy: {},
  get mode() { try { return localStorage.getItem(MODE) || (DATA ? "demo" : "live"); } catch (e) { return DATA ? "demo" : "live"; } },
  get inc() { return this.incidents.find(i => i.id === this.cur) || null; },
  get net() { return this.inc ? nets.get(this.inc.id) || null : null; },
  get graph() { const n = this.net; return n ? n.g : null; },
  get hist() { const i = this.inc; if (!i) return null; if (!hists.has(i.id)) hists.set(i.id, History(i.detour ? i.detour.wps : [])); return hists.get(i.id); },
  get demoPoints() { return this.mode === "demo" ? demoPoints(recordings) : []; },
  // the roads the operator has told the search and the router to avoid, as edge numbers of the loaded network
  get avoided() { const g = this.graph, i = this.inc; if (!g || !i) return []; if (!g._avoid || g._avoid.src !== i.avoid) { const s = []; for (const p of i.avoid) { const r = nearestRoad(g, p, 5); if (r) s.push(r.e.i); }
    Object.defineProperty(g, "_avoid", {value: {src: i.avoid, list: [...new Set(s)]}, enumerable: false, writable: true}); } return g._avoid.list; },
  // the detour as it stands: control points and the legs between them (from the network when one is loaded, else as stored)
  get route() {
    const i = this.inc, wps = i ? this.hist.value : [], g = this.graph;
    if (!i || !wps.length) return {wps: [], legs: [], ft: 0, text: []};
    if (!g && i.detour && i.detour.wps === wps) return i.detour;
    if (g && !caches.has(g)) caches.set(g, new Map());
    const ls = legs({eng: this.eng, g, cache: g ? caches.get(g) : null}, wps, {avoidClosed: true, banned: new Set(this.avoided)});
    return {wps, legs: ls, ft: totalFt(ls), text: g && ls.length ? directions(this.eng, ls) : []};
  },
  get assessment() { const i = this.inc; if (!i) return null; const c = confirmation(i.what), a = assess(i, !!(c && c.status === "confirmed"), i.timsImpact);
    const R = ["LOW", "MEDIUM", "HIGH"]; if (i.timsImpact == null || R.indexOf(a.impact.level) > R.indexOf(i.timsImpact)) i.timsImpact = a.impact.level; return a; },

  save() { const ok = saveIncidents(this.incidents); if (ok) delete this.msg.save; else this.msg.save = "Not saved: this browser's storage is unavailable. Use Export.";
    const i = this.inc; if (i && entryOf(this.L, i)) { syncLog(this.L, i); saveLog(this.L); } },
  render() { this.panel.render(); this.mapView.draw(); toolbar(); },
  hint(text, keep) { const el = $("hint"); if (keep) el.dataset.keep = text; el.textContent = text || el.dataset.keep || ""; },
  setStep(s) { if (!STEPS.includes(s)) return; this.step = s; if (s === "detour" && this.inc && this.inc.where && !this.net) this.loadNetwork(); this.render(); },
  setTool(t) { this.tool = t; this.mapView.setTool(); toolbar(); this.hint((TOOLS.find(x => x[0] === t) || [])[3] || "", true); },

  // ---------- incidents ----------
  newIncident() { const i = newIncident(); this.incidents.unshift(i); this.cur = i.id; this.msg = {}; this.step = "where"; this.save(); openIncident(); },
  open(id) { this.cur = id; this.msg = {}; openIncident(); },
  remove() { const i = this.inc; if (!i) return; this.incidents = this.incidents.filter(x => x !== i); nets.delete(i.id); hists.delete(i.id); this.cur = this.incidents[0] ? this.incidents[0].id : null; saveIncidents(this.incidents); openIncident(); },
  update(patch) { Object.assign(this.inc.what, patch); this.save(); this.render(); },
  exportIncident() { const i = this.inc, e = entryOf(this.L, i);
    download(`incident_${i.id}.json`, JSON.stringify(Object.assign({}, i, {assessment: this.assessment, logEntry: e, shiftUpdateLine: e ? this.L.plain(this.L.composeIncident(e).html) : null}), null, 1), "application/json"); },

  // ---------- where: the site lookup ----------
  async locate(input) {
    const i = this.inc; if (!i || this.busy.where) return;
    this.busy.where = true; this.msg.where = {text: "Asking NCDOT what is at this point…"}; this.setTool("pan"); this.render();
    try { const {result, draw} = await siteLookup(input, this.mode === "demo" ? demoClient(recordings) : createClient());
      i.where = whereFromLookup(result, draw.main.a); i.site = siteSummary(result); nets.delete(i.id);
      this.msg.where = {text: `Found from ${result.calls} replies from NCDOT.`}; this.save(); this.mapView.focus([i.where.x, i.where.y]);
      if (this.mode === "demo") this.loadNetwork();
    } catch (e) { this.msg.where = {err: true, text: "The lookup stopped: " + e.message + (this.mode === "demo" ? " Demo mode knows only its recorded points; choose one from the list, or switch to Live." : "")}; }
    this.busy.where = false; this.render();
  },

  // ---------- the road network and the course search (the workbench's own code) ----------
  async loadNetwork(file) {
    const i = this.inc, eng = this.eng; if (!i || !i.where || this.busy.net) return;
    this.busy.net = true; this.msg.net = {text: "Loading the roads around the incident…"}; this.render();
    try {
      let g, source;
      const k = matchScenario(i.where, eng.SCEN);
      if (file) { const raw = JSON.parse(await file.text()); if (raw.kind !== "ncdot-detour-workbench-network" || !raw.segs) throw new Error("not a network file saved from the workbench");
        g = eng.graphFromFeatures(raw, "file"); source = "network file, data of " + String(raw.taken).slice(0, 10); }
      else if (!searchable(i.where)) throw new Error(`the course search follows a one-way Interstate carriageway, and this point is on ${i.where.ncdotName || i.where.road} (${i.where.routeId}). The detour can still be drawn with straight lines.`);
      else if (this.mode === "demo") { if (k !== 0) throw new Error("Demo mode holds the roads for scenario 1 (I-40 Eastbound, Wake) only. Switch to Live, or open a network file.");
        g = await eng.graphFromEmbedded(); source = "saved network, data of 2 Nov 2026"; }
      else { let s = k >= 0 ? eng.SCEN[k] : eng.SCEN.find(x => x.app === i.id);
        if (!s) { s = {id: eng.SCEN.length + 1, t: label(i), rid: i.where.routeId, lrs: i.where.lrs, app: i.id}; eng.SCEN.push(s); }
        const at = Object.assign({}, s, {rid: i.where.routeId, lrs: +(+i.where.lrs).toFixed(3), lrsSource: "site lookup"});
        for (let t = 0; t < eng.TRIES.length; t++) { const raw = await eng.fetchNetwork(at, eng.TRIES[t], {secondary: true}); g = eng.graphFromFeatures(raw, "live");
          if (eng.quickRoutes(g).primary || t === eng.TRIES.length - 1) break; this.msg.net = {text: "No way around in the 3-mile area; trying 6 miles…"}; this.render(); }
        source = "live from NCDOT, " + new Date().toLocaleTimeString(); }
      nets.set(i.id, {g, source, result: null, quick: null, plan: null});
      if (i.answers.net !== g.taken) i.answers = {net: g.taken, map: {}};
      this.search(); this.msg.net = null;
    } catch (e) { this.msg.net = {err: true, text: "The roads could not be loaded: " + e.message}; }
    this.busy.net = false; this.save(); this.render(); if (this.graph && !this.route.wps.length) this.mapView.fit();
  },
  search() {
    const n = this.net; if (!n) return; const eng = this.eng, i = this.inc; eng.G = n.g;
    const bans = bansFor(n.g, this.avoided); for (const [id, a] of Object.entries(i.answers.map || {})) if (a === "no" && /^[me]:/.test(id)) bans.add(id);
    n.result = eng.search(bans); n.quick = eng.quickRoutes(n.g); n.plan = null; this.selCourse = 0;
  },
  plan() { const n = this.net; if (!n) return null; this.eng.G = n.g; return n.plan || (n.plan = this.eng.plan()); },
  async loadSigns() { const n = this.net; if (!n || this.busy.signs) return; this.busy.signs = true; this.msg.signs = {text: "Loading signs to 20 miles on the route and 10 on feeding roads…"}; this.render();
    try { n.g.wide = await this.eng.fetchWide(n.g); n.g._plan = null; n.plan = null; this.msg.signs = null; } catch (e) { this.msg.signs = {err: true, text: "The wider sign area could not be loaded: " + e.message}; }
    this.busy.signs = false; this.render(); },
  answer(id, a) { const m = this.inc.answers.map; if (m[id] === a) delete m[id]; else m[id] = a; this.search(); this.save(); this.render(); },
  useCourse(k) { const n = this.net, c = n && n.result.courses[k]; if (!c) return; this.eng.G = n.g;
    this.setRoute(courseToPoints(this.eng, n.g, c, {avoidClosed: true, banned: new Set(this.avoided)}), `course ${k + 1} of the search`); this.mapView.fit(); },

  // ---------- the detour: control points ----------
  setRoute(wps, source) { const i = this.inc; this.hist.set(wps); this.pickedPoints = []; storeDetour(i, source || "edited by the operator"); this.save(); this.render(); },
  addPoint(p) { this.setRoute(addPoint(this.hist.value, round(p), this.follow ? "road" : "line")); },
  movePoint(k, p) { this.setRoute(movePoint(this.hist.value, k, round(p))); },
  insertPoint(leg, p) { this.setRoute(insertPoint(this.hist.value, leg, round(p))); },
  removePoint(k) { this.setRoute(removePoint(this.hist.value, k)); },
  clearRoute() { if (this.hist.value.length) this.setRoute([]); },
  undo() { const i = this.inc; if (!i || !this.hist.canUndo) return; this.hist.undo(); this.pickedPoints = []; storeDetour(i); this.save(); this.render(); },
  redo() { const i = this.inc; if (!i || !this.hist.canRedo) return; this.hist.redo(); this.pickedPoints = []; storeDetour(i); this.save(); this.render(); },
  pickPoint(k, more) { this.pickedPoints = k == null ? [] : more ? (this.pickedPoints.includes(k) ? this.pickedPoints.filter(x => x !== k) : [...this.pickedPoints, k]) : [k]; this.render(); },
  deletePicked() { const idx = [...new Set([...this.pickedPoints, ...((this.selection && this.selection.wps) || [])])]; if (!idx.length) return false; if (this.selection) this.selection.wps = []; this.setRoute(removePoints(this.hist.value, idx)); return true; },
  exportRoute() { const i = this.inc, r = this.route; download(`detour_${i.id}.geojson`, JSON.stringify(toGeoJSON(r, toLL, {incident: label(i)}), null, 1), "application/geo+json"); },

  // ---------- selection ----------
  select(sel) { const any = sel && (sel.edges.length || sel.cams.length || sel.signs.length || sel.wps.length); this.selection = any ? sel : null; this.pickedPoints = []; if (!any) this.hint("Nothing inside that area.", true); this.render(); },
  toggleSelected(kind, v) { const s = this.selection || (this.selection = {edges: [], cams: [], signs: [], wps: []}); s[kind] = s[kind].includes(v) ? s[kind].filter(x => x !== v) : [...s[kind], v];
    if (!(s.edges.length || s.cams.length || s.signs.length || s.wps.length)) this.selection = null; this.render(); },
  avoidSelected() { const g = this.graph, i = this.inc, s = this.selection; if (!g || !s) return; const have = new Set(this.avoided);
    i.avoid = i.avoid.concat(s.edges.filter(k => !have.has(k) && !g.edges[k].closed && g.edges[k].rf !== 1).map(k => round(subline(g.edges[k].pts, 0.5, 0.5)[0])));
    this.selection = null; this.search(); storeDetour(i); this.save(); this.render(); },
  clearAvoid() { const i = this.inc; i.avoid = []; this.search(); storeDetour(i); this.save(); this.render(); },
  planSelected(on) { const i = this.inc, s = this.selection; if (!s) return; for (const [k, list] of [["signs", s.signs], ["cams", s.cams]]) i.devices[k] = on ? [...new Set(i.devices[k].concat(list))] : i.devices[k].filter(n => !list.includes(n));
    this.selection = null; this.save(); this.render(); },
  toggleDevice(d) { if (this.tool === "select") return this.toggleSelected(d.dms ? "signs" : "cams", d.name); const i = this.inc, k = d.dms ? "signs" : "cams";
    i.devices[k] = i.devices[k].includes(d.name) ? i.devices[k].filter(n => n !== d.name) : [...i.devices[k], d.name]; this.save(); this.render(); },
  setDevice(kind, name, on) { const i = this.inc; i.devices[kind] = on ? [...new Set([...i.devices[kind], name])] : i.devices[kind].filter(n => n !== name); this.save(); this.render(); },

  // ---------- notes ----------
  addNote(p) { const i = this.inc; i.pois.push({p: round(p), text: ""}); this.save(); this.render(); this.editNote(i.pois.length - 1); },
  editNote(k) { this.panel.editNote(k); },

  // ---------- the incident log ----------
  enterLog() { const i = this.inc; try { syncLog(this.L, i); saveLog(this.L); delete i.links.logError; } catch (e) { i.links.logError = e.message; } saveIncidents(this.incidents); this.render(); },
  record(type) { const i = this.inc; if (recordNow(this.L, i, type)) { saveLog(this.L); this.render(); } },
  miniSent() { const i = this.inc; i.mini.push(new Date().toISOString()); this.save(); this.render(); },
};

const round = p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
// keep the detour with the incident: its points, the worked-out lines (so it shows before the roads are loaded again), length and text
function storeDetour(i, source) {
  const r = app.route;
  if (!r.wps.length) { i.detour = null; return; }
  const kept = r.legs.map(l => ({kind: l.kind, why: l.why, ft: Math.round(l.ft), pts: l.pts.map(round)}));
  i.detour = {wps: r.wps, legs: kept, ft: Math.round(r.ft), text: r.text, source: source || (i.detour && i.detour.source) || "edited by the operator", at: new Date().toISOString()};
}
function download(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

function openIncident() {
  app.selection = null; app.pickedPoints = []; app.selCourse = 0;
  const i = app.inc;
  app.render();
  if (i && i.where) { app.mapView.fit(); if (app.mode === "demo" && !app.net && searchable(i.where) && matchScenario(i.where, app.eng.SCEN) === 0) app.loadNetwork(); }
}

function toolbar() {
  const bar = $("tools");
  if (!bar.dataset.made) { bar.dataset.made = "1";
    bar.innerHTML = TOOLS.map(([k, t, key, tip]) => `<button type="button" data-tool="${k}" title="${tip} (${key})"><span>${t}</span><kbd>${key}</kbd></button>`).join("") +
      `<span class="sep"></span><span class="seg" role="group" aria-label="How new detour legs are made"><button type="button" id="mroad" title="New legs follow the roads (F)">Follow roads</button><button type="button" id="mline" title="New legs are straight lines (F)">Straight lines</button></span>
       <label class="chk" title="Snap the pointer to roads, junctions, cameras, signs and control points (S). Hold Alt to place a point freely."><input type="checkbox" id="snap"> Snap</label>
       <span class="sep"></span><button type="button" id="undo" title="Undo (Ctrl+Z)">Undo</button><button type="button" id="redo" title="Redo (Ctrl+Y)">Redo</button>
       <button type="button" id="fit" title="Fit the map to the incident and its detour">Fit</button>
       <label class="chk"><input type="checkbox" id="devs"> Cameras and signs</label>`;
    bar.querySelectorAll("[data-tool]").forEach(b => b.onclick = () => app.setTool(b.dataset.tool));
    $("mroad").onclick = () => { app.follow = true; toolbar(); }; $("mline").onclick = () => { app.follow = false; toolbar(); };
    $("snap").onchange = () => { app.snapOn = $("snap").checked; }; $("devs").onchange = () => { app.showDevices = $("devs").checked; app.mapView.draw(); };
    $("undo").onclick = () => app.undo(); $("redo").onclick = () => app.redo(); $("fit").onclick = () => app.mapView.fit();
    }
  bar.querySelectorAll("[data-tool]").forEach(b => { b.classList.toggle("on", b.dataset.tool === app.tool); b.disabled = !app.inc; });
  $("mroad").classList.toggle("on", app.follow); $("mline").classList.toggle("on", !app.follow);
  $("snap").checked = app.snapOn; $("devs").checked = app.showDevices;
  $("undo").disabled = !app.inc || !app.hist.canUndo; $("redo").disabled = !app.inc || !app.hist.canRedo;
  selectionBar();
}
// what is selected, and what can be done with it
function selectionBar() {
  const s = app.selection, el = $("selbar"), n = app.pickedPoints.length;
  if (!s && !n) { el.hidden = true; return; }
  el.hidden = false;
  const parts = s ? [[s.edges.length, "road piece"], [s.cams.length, "camera"], [s.signs.length, "sign"], [s.wps.length, "control point"]].filter(x => x[0]).map(([c, t]) => `${c} ${t}${c === 1 ? "" : "s"}`) : [`${n} control point${n === 1 ? "" : "s"}`];
  el.innerHTML = `<b>Selected:</b> ${parts.join(", ")} ` +
    (s && s.edges.length ? `<button type="button" id="sAvoid" title="The course search and Follow roads will not use these roads">Avoid these roads</button>` : "") +
    (s && (s.cams.length || s.signs.length) ? `<button type="button" id="sPlan">Add to the plan</button><button type="button" id="sUnplan">Take out of the plan</button>` : "") +
    ((s && s.wps.length) || n ? `<button type="button" id="sDel" title="Delete">Delete control points</button>` : "") + `<button type="button" id="sClear" title="Esc">Clear</button>`;
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on("sAvoid", () => app.avoidSelected()); on("sPlan", () => app.planSelected(true)); on("sUnplan", () => app.planSelected(false)); on("sDel", () => app.deletePicked());
  on("sClear", () => { app.selection = null; app.pickedPoints = []; app.render(); });
}

function wire() {
  $("mode").value = app.mode; $("base").onchange = () => app.mapView.setBase($("base").value);
  $("mode").onchange = () => { try { localStorage.setItem(MODE, $("mode").value); } catch (e) {} app.render(); };
  document.addEventListener("keydown", ev => {
    if (ev.target.closest("input, select, textarea, [contenteditable]")) return;
    const k = ev.key.toLowerCase(), mod = ev.ctrlKey || ev.metaKey;
    if (mod && k === "z") { ev.preventDefault(); ev.shiftKey ? app.redo() : app.undo(); }
    else if (mod && k === "y") { ev.preventDefault(); app.redo(); }
    else if (mod || ev.altKey) return;
    else if (k === "escape") { if (app.mapView.drawing) app.mapView.cancel(); else if (app.selection || app.pickedPoints.length) { app.selection = null; app.pickedPoints = []; app.render(); } else app.setTool("pan"); }
    else if (k === "enter") app.mapView.finish();
    else if (k === "delete" || k === "backspace") { if (!app.deletePicked() && app.tool === "route" && app.hist && app.hist.value.length) { ev.preventDefault(); app.removePoint(app.hist.value.length - 1); } }
    else if (k === "f") { app.follow = !app.follow; toolbar(); }
    else if (k === "s") { app.snapOn = !app.snapOn; toolbar(); }
    else { const t = TOOLS.find(x => x[2].toLowerCase() === k); if (t && app.inc) app.setTool(t[0]); }
  });
  window.addEventListener("storage", ev => { if (ev.key === app.L.STORE_KEY) { loadLog(app.L); app.render(); } });
}

window.__app = app;
start().catch(e => { $("panel").innerHTML = `<p class="status err">The application could not start: ${String(e.message).replace(/[<&]/g, "")}</p>`; });
