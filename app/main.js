// The application: one incident carried through one app. Four screens share the page:
//   Incidents         the incident being worked (app/screens/incident.js)
//   Site lookup       what is at a point (app/screens/site.js)
//   Detour workbench  the workbench page, unchanged, in a frame
//   Incident log      the incident log page, unchanged, in a frame
// Mode: Live asks NCDOT; Demo answers from recorded replies (app/lib/demo.js). The single-file app starts in Demo.
import {createClient} from "./lib/ncdot.js";
import {demoClient, demoPoints} from "./lib/demo.js";
import {logBase, matchScenario} from "./lib/incident.js";
import {mountSite} from "./screens/site.js";
import {mountIncidents} from "./screens/incident.js";
import {mountEmbedded} from "./screens/embedded.js";

const DATA = globalThis.__APP_DATA || null, MODE = "ncdw.app.mode", LOG_STORE = "tmc-incident-log-v1";
const $ = id => document.getElementById(id);
let recordings = DATA ? DATA.recordings : [];
const mode = () => { try { return localStorage.getItem(MODE) || (DATA ? "demo" : "live"); } catch (e) { return DATA ? "demo" : "live"; } };
const makeClient = () => mode() === "demo" ? demoClient(recordings) : createClient();

const wb = mountEmbedded($("screen-workbench"), {key: "workbench", title: "Detour workbench", src: "../workbench/dist/ncdot_detour_workbench.html"});
const log = mountEmbedded($("screen-log"), {key: "log", title: "TMC incident log", src: "../incident_log/dist/tmc_incident_log.html"});
const site = mountSite($("screen-site"), {makeClient});

function show(tab) {
  document.querySelectorAll("[data-screen]").forEach(s => s.hidden = s.dataset.screen !== tab);
  document.querySelectorAll("#tabs a").forEach(a => { const on = a.dataset.tab === tab; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (tab === "workbench") wb.open(); if (tab === "log") log.open();
  if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
}

// Hand an incident to the incident log: a new entry with the road, direction, county and how it was detected, saved in
// the log's own storage. Asked again, it shows the entry it made.
async function toLog(inc) {
  const w = await log.open(), L = w.IncidentLog;
  if (!L) throw new Error("the incident log did not start");
  const old = inc.links.log && L.state.incidents.find(e => e.id === inc.links.log.id);
  if (!old) {
    const e = L.makeIncident({source: inc.what.source, kind: inc.what.kind});
    Object.assign(e.base, logBase(inc.where));
    L.state.incidents.push(e); L.setState(L.state);
    w.localStorage.setItem(LOG_STORE, JSON.stringify(L.state));
    show("log"); return {id: e.id, n: e.n};
  }
  show("log"); return inc.links.log;
}

// Open the workbench at the scenario for the incident's location, if it holds one.
async function toWorkbench(inc) {
  const w = await wb.open();
  for (let i = 0; i < 100 && !(w.__t && w.__t.G); i++) await new Promise(r => setTimeout(r, 100));   // the workbench loads its network
  if (!w.__t) throw new Error("the workbench did not start");
  const i = matchScenario(inc.where, w.__t.SCEN);
  if (i < 0) return null;
  const sc = w.document.getElementById("sc");
  if (+sc.value !== i) { sc.value = String(i); sc.dispatchEvent(new Event("change")); }
  show("workbench"); return {scenario: w.__t.SCEN[i].id, title: w.__t.SCEN[i].t};
}

const incidents = mountIncidents($("screen-incidents"), {makeClient, demoPoints: () => mode() === "demo" ? demoPoints(recordings) : [], toLog, toWorkbench,
  showSite: input => { show("site"); site.fill(input); site.run(input); }});

$("mode").value = mode();
$("mode").onchange = () => { try { localStorage.setItem(MODE, $("mode").value); } catch (e) {} incidents.render(); };
document.querySelectorAll("#tabs a").forEach(a => a.onclick = ev => { ev.preventDefault(); show(a.dataset.tab); });
window.addEventListener("hashchange", () => show((location.hash || "#incidents").slice(1)));

// Under `npm run dev` the recordings are read from tests/fixtures/site/ (the single-file app carries them).
if (!DATA) fetch("demo/recordings.json").then(r => r.json()).then(names => Promise.all(names.map(n => fetch(`../tests/fixtures/site/${n}.json`).then(r => r.json()))))
  .then(rs => { recordings = rs; incidents.render(); }).catch(() => {});

const start = (location.hash || "#incidents").slice(1);
show(["incidents", "site", "workbench", "log"].includes(start) ? start : "incidents");
window.__app = {get incidents() { return incidents; }, wb, log, show, mode};
