// What the rules say about an incident, and the drafts they lead to. No DOM; every function takes the app's incident
// record (app/lib/incident.js) and returns plain values with the reasons, so the screen can show why. The SOP is the
// guide (sections cited); the operator decides. Nothing here changes the incident log or the workbench: where they
// already decide something (the Mini-Update criteria, the DMS selection), their code is kept (agenda item 2, R1-R8).

const lanes = w => { const t = w.lanesTotal, c = w.lanesClosed;
  return {t, c, known: t != null && c != null, full: t != null && c != null && t >= 1 && c >= t, multi: t != null && t >= 2}; };
const longest = w => Math.max(w.roadMin ?? -1, w.expectedMin ?? -1);
const route = where => where ? {p: where.prefix || "", n: String(where.number || ""), ramp: /^RMP-/.test(where.road || "")} : {p: "", n: "", ramp: false};

// SOP 15.12: major, intermediate or minor (unplanned incidents on state-maintained roads; the app's incidents are
// unplanned). Intermediate is read as the band between minor and major (R6, decided 29 Nov): lanes closed, one of the
// listed features, and an expected clearance over 30 minutes that does not reach the major thresholds.
export function incidentClass(inc) {
  const w = inc.what, L = lanes(w), why = [];
  if (w.kind === "dismissed_report") return {cls: null, why: ["a dismissed report is not an incident"]};
  if (!L.known) return {cls: null, why: ["needs lanes closed and lanes in total"]};
  const road = w.roadMin, clear = w.expectedMin, f = w.features || {};
  if (L.multi && L.full) {
    if (road == null && clear == null) return {cls: null, why: ["full closure on a multi-lane road: major if the lanes are expected to stay closed 2 hours or more, or the incident to last 4 hours or more. Enter the expected times (15.12.2)"]};
    if ((road ?? 0) >= 120 || (clear ?? 0) >= 240) {
      why.push("full closure on a multi-lane road", (road ?? 0) >= 120 ? "lanes expected closed 2 hours or more" : "incident expected to last 4 hours or more");
      for (const [k, t] of [["overturnedCommercial", "overturned tractor trailer"], ["fatality", "fatal or life-threatening injuries"], ["hazmat", "HazMat"], ["structural", "structural damage"]]) if (f[k]) why.push(t);
      return {cls: "major", why: why.map(s => s + " (15.12.2)")};
    }
  }
  const inter = [["overturnedPassenger", "overturned passenger vehicle"], ["multiVehicle", "more than one vehicle"], ["injury", "personal injury"], ["commercial", "commercial vehicle"], ["overturnedCommercial", "overturned commercial vehicle"], ["fatality", "fatal or life-threatening injuries"], ["hazmat", "HazMat"]].filter(([k]) => f[k]).map(([, t]) => t);
  const long = longest(w);
  if (L.c >= 1 && inter.length && long > 30) return {cls: "intermediate", why: [`${L.c} of ${L.t} lane(s) closed`, ...inter, `expected clearance ${long} min: over 30 and short of the major thresholds`].map(s => s + " (15.12.4, read as the band between minor and major)")};
  if (long >= 0 && long <= 30 && !inter.length) return {cls: "minor", why: ["expected clearance 30 minutes or less, without injury, overturned or commercial vehicles (15.12.6)"]};
  if (long < 0) return {cls: null, why: ["needs the expected clearance time (15.12)"]};
  return {cls: null, why: [inter.length ? "lanes are open: an intermediate incident needs a lane closed (15.12.4)" : "no intermediate feature (injury, more than one vehicle, overturned or commercial vehicle) and over 30 minutes: not a listed class (15.12)"]};
}

const IMPACT = ["LOW", "MEDIUM", "HIGH"];
// SOP 5.9: the TIMS impact level, raised as conditions change and never lowered (5.9.2: `before` is the highest so far).
export function impactLevel(inc, cls, confirmed, before) {
  const w = inc.what, {p, ramp} = route(inc.where), L = lanes(w), why = [];
  let lvl;
  if (!confirmed) { lvl = "MEDIUM"; why.push("a reported incident or congestion is MEDIUM (5.9.1)"); }
  else if (cls === "major") { lvl = "HIGH"; why.push("a major incident (5.9.1)"); }
  else if (p === "I-" && L.c >= 1) { lvl = "HIGH"; why.push("an Interstate with a lane affected (5.9.1)"); }
  else if ((p === "US" || p === "NC") && L.known && L.c * 2 >= L.t && L.c >= 1) { lvl = "HIGH"; why.push("half or more of the lanes of a US/NC route affected (5.9.1)"); }
  else if (cls === "intermediate") { lvl = "MEDIUM"; why.push("an intermediate incident (5.9.1)"); }
  else if (p === "I-" || ramp) { lvl = "MEDIUM"; why.push("an Interstate, on or near the road with no lane affected (5.9.1)"); }
  else if ((p === "US" || p === "NC") && L.c >= 1) { lvl = "MEDIUM"; why.push("less than half of the lanes of a US/NC route affected (5.9.1)"); }
  else { lvl = "LOW"; why.push(p === "SR" ? "most incidents on an SR are LOW (5.9.1)" : "on or near a US/NC route with no lane affected, or a minor incident (5.9.1)"); }
  if (before && IMPACT.indexOf(before) > IMPACT.indexOf(lvl)) { why.push(`kept at ${before}: an impact level is not lowered once set (5.9.2)`); lvl = before; }
  return {level: lvl, why};
}

// SOP 7.1, 7.2: whether a detour or an alternate route is called for.
export function routeAdvice(inc) {
  const w = inc.what, L = lanes(w), long = longest(w);
  if (!L.known) return {call: null, why: ["needs lanes closed and lanes in total"]};
  if (L.full) return long >= 0 && long < 15
    ? {call: "maybe-detour", why: ["all lanes closed, but only briefly: a detour may not be needed (7.1.1)"]}
    : {call: "detour", why: ["all lanes closed for an extended period: plan a detour (7.1.1)"]};
  if (L.c * 2 >= L.t && L.c >= 1 && w.peak && (w.queueMi ?? 0) >= 1 && !(long >= 0 && long < 30))
    return {call: "alternate", why: ["half or more of the lanes closed at peak hours with a queue of a mile or more (7.2.1)", "not expected to clear within 30 minutes (7.2.3)"]};
  const miss = [];
  if (!(L.c * 2 >= L.t && L.c >= 1)) miss.push("less than half of the lanes closed");
  if (!w.peak) miss.push("not at peak hours");
  if (!((w.queueMi ?? 0) >= 1)) miss.push("queue under a mile");
  if (long >= 0 && long < 30) miss.push("expected to clear within 30 minutes (7.2.3)");
  return {call: "none", why: ["no detour or alternate route called for: " + miss.join(", ") + " (7.1, 7.2)"]};
}

// SOP 10.7: whether a Special Alert is called for. Confirmed incidents on a 2-digit Interstate (not BUS or ALT) or NC 12.
export function specialAlert(inc, confirmed) {
  const w = inc.what, {p, n} = route(inc.where), L = lanes(w), f = w.features || {};
  const onRoute = (p === "I-" && /^\d{2}$/.test(n)) || (p === "NC" && n === "12");
  if (!onRoute) return {call: "no", why: ["Special Alerts are for 2-digit Interstates and NC 12 (10.7.1)"]};
  if (!confirmed) return {call: "not-yet", why: ["only for confirmed incidents (10.7.1); confirm it first"]};
  const b = [["overturnedCommercial", "an overturned commercial vehicle"], ["fatality", "a fatal or life-threatening crash"], ["investigation", "an on-scene crash investigation"], ["hazmat", "HazMat with evacuation, detour or spill"], ["structural", "structural damage to the roadway"]].filter(([k]) => f[k]).map(([, t]) => t);
  if (L.full && b.length) return {call: "yes", why: ["full road closure (criterion A)", ...b.map(t => t + " (criterion B)"), "send a Mini-Update within 30 minutes of activating it (14.3.3)"].map(s => /\(/.test(s) ? s : s + " (10.7.3)")};
  if ((w.queueMi ?? 0) > 5) return {call: "yes", why: [`congestion of ${w.queueMi} mi, over 5 mi (10.7.3 congestion criteria)`]};
  return {call: "no", why: [L.full ? "full closure, but no criterion B feature (10.7.3)" : "no full closure, and congestion is not over 5 mi (10.7.3)"]};
}

// A detour is in place when the incident carries one (set in the Detour step) with its turn-by-turn text.
const hasDetour = inc => !!((inc.detour && inc.detour.text && inc.detour.text.length) || (inc.links && inc.links.detourText));

// SOP 5.8, 5.10, 5.17, 5.20: the TIMS fields drafted from the incident. The operator reviews them before saving (5.22).
export function timsDraft(inc, confirmed) {
  const w = inc.what, L = lanes(w), {ramp} = route(inc.where), cross = (w.crossStreet || "").trim(), exit = String(w.exit || "").trim(),
    at = cross ? ` near ${cross}${exit && !/exit/i.test(cross) ? ` (Exit ${exit})` : ""}` : exit ? ` near Exit ${exit}` : " near [cross street (Exit #)]";
  const type = w.kind === "crash" ? (confirmed ? "Vehicle Accident" : "Reported Incident") : null;
  let condition;
  if (!confirmed) condition = "Congestion";
  else if (!L.known) condition = "[lanes]";
  else if (L.full) condition = ramp ? "Ramp Closed" : (hasDetour(inc) ? "Road Closed with Detour" : "Road Closed");
  else if (L.c === 0) condition = "Shoulder Closed";
  else condition = L.c === 1 ? "Lane Closed" : "Lanes Closed";
  const what = !L.known ? "[Which lanes] are closed" : L.full ? "All lanes are closed" : L.c === 0 ? "The shoulder is closed" : L.c === 1 ? "One lane is closed" : `${L.c} of ${L.t} lanes are closed`;
  const reason = confirmed ? `${what}${at} due to a crash.` : `There is congestion${at} due to a reported incident.`;
  const src = {maps: "HERE", "Radio Traffic": "radio traffic", "CAD Feed": "CAD feed"}[w.source] || w.source || "[source]";
  const how = !confirmed ? "Not yet confirmed." : w.source === "CCTV" ? "Confirmed via CCTV [camera]." : `Confirmed via ${src}${(w.source === "SHP" || w.source === "LEO") ? " (unit on scene)" : ""}.`;
  const detour = hasDetour(inc) && L.full ? (inc.detour ? inc.detour.text.join(" ") : inc.links.detourText) : null;
  return {type, condition, reason, detour, notes: `Detected via ${src}. ${how} [initials]`,
    why: ["type: \"Reported Incident\" until confirmed, then \"Vehicle Accident\" (5.8, 5.23.2)", "condition from the lanes closed (5.10)", "Reason: \"Crash\" and \"Closed\", the cross street with its exit, no mile markers (5.17)", "DOT Notes: how it was detected and confirmed, and your initials (5.20.2)"]};
}

// Everything at once, for the screen and the export. `before` is the highest impact level set so far.
export function assess(inc, confirmed, before) {
  const c = incidentClass(inc);
  return {cls: c, impact: impactLevel(inc, c.cls, confirmed, before), route: routeAdvice(inc), alert: specialAlert(inc, confirmed), tims: timsDraft(inc, confirmed)};
}
