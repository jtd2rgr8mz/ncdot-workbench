// The incident's entry in the incident log, kept in step with the incident. The log is the incident log's own state
// (logEngine's S: same shape, same storage key as the page), and every entry is made with the log's own functions, so
// the Shift Update line and the Mini-Update draft read it exactly as the page would. No DOM.
import {logBase, lanesPatch, logConditions} from "./incident.js";

export function loadLog(L, storage = globalThis.localStorage) {
  let o = null;
  try { o = JSON.parse(storage.getItem(L.STORE_KEY) || "null"); } catch (e) {}
  L.S = o && o.v === 1 && Array.isArray(o.incidents) ? o : L.freshState();
  L.renumber();
  return L.S;
}
export function saveLog(L, storage = globalThis.localStorage) {
  L.renumber();
  try { storage.setItem(L.STORE_KEY, JSON.stringify(L.S)); return true; } catch (e) { return false; }
}
export const entryOf = (L, inc) => (inc.links && inc.links.log && L.S.incidents.find(e => e.id === inc.links.log.id)) || null;



// Make the entry (once), then bring it up to date. Each difference between the incident and the entry's state becomes
// a chronology entry at `now`, as the log itself records changes; the first lanes and queue entries take the start time
// (the initial situation, as the log's own line does). Values the operator gave only in the log are not erased.
// Returns {entry, added: [event types]}.
export function syncLog(L, inc, now = new Date()) {
  const at = L.dateToDt(now), added = [];
  let e = entryOf(L, inc);
  if (!e) {
    e = L.makeIncident({at: L.dateToDt(new Date(inc.created)), source: inc.what.source, kind: inc.what.kind});
    e.app = inc.id; L.S.incidents.push(e); L.renumber(); added.push("detected");
  }
  const base = logBase(inc, L.allowedDirections);
  for (const [k, v] of Object.entries(base)) if (k !== "conc" && v) e.base[k] = v;
  if (!e.base.conc.length && base.conc.length) e.base.conc = base.conc;
  const first = L.sortedEvents(e).find(x => x.type === "detected");
  if (first) { if (inc.what.source) first.patch.source = inc.what.source; first.patch.kind = inc.what.kind; }
  const add = (type, patch) => { const st = L.fold(e), initial = (type === "lanes" || type === "queue") && st.startAt && !e.events.some(x => x.type === type);
    const ev = L.addEventTo(e, type, initial ? st.startAt : at, patch, ""); ev.src = "app"; added.push(type); };
  let st = L.fold(e);
  const lp = lanesPatch(inc.what, L);
  if (lp && (lp.blocked.length || e.events.some(x => x.type === "lanes")) &&
      (st.lanesClosed !== lp.lanesClosed || st.lanesTotal !== lp.lanesTotal || JSON.stringify(L.cleanBlocked(lp.layout, st.blocked)) !== JSON.stringify(lp.blocked))) add("lanes", lp);
  if (inc.what.queueMi != null && String(inc.what.queueMi) !== String(st.queue)) add("queue", {queue: String(inc.what.queueMi)});
  const c = logConditions(inc.what), diff = {};
  for (const k of Object.keys(c)) if (!!st.cond[k] !== c[k]) diff[k] = c[k];
  if (Object.keys(diff).length) add("cond", diff);
  inc.links.log = {id: e.id, n: e.n};
  return {entry: e, added};
}
// A timed entry the operator records: "reopened" or "cleared", now.
export function recordNow(L, inc, type, now = new Date()) {
  const e = entryOf(L, inc); if (!e) return null;
  const ev = L.addEventTo(e, type, L.dateToDt(now), {}, ""); ev.src = "app"; return ev;
}
