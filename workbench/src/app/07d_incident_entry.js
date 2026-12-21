// ---------- incident entry: start from any place (interstates 1.9.15, 20 Dec 2026, ledger L122; every route 1.9.17, L124) ----------
// Austin, 20 Dec 2026: the workbench should start from the operator's incident, not from the ten scenarios. An incident is
// placed by route, direction and mile marker, or by a click on the interstate on the map, and is then loaded, searched
// and planned exactly like a scenario (the same rid and LRS measure a scenario carries; the stored network answers any
// place on it, and Load live asks NCDOT for the same box). The ten scenarios stay in the list as worked examples and tests.
// Mile markers: NCDOT's mile-marker signs (NCDOT_Mile_Markers_Published_View, pulled 14 Dec 2026, data/mm_signs.json made
// by scripts/make_mm_signs.py with the off-pattern rules of 14 Dec, L75). The page inverts the rule of
// proposed/interstate_route_segments_2026-12-14/tools/signed_milepost.py: between two agreeing signs at most 2.5 mi apart
// the mile marker is interpolated; otherwise the nearest sign within 1 mi is carried at one sign mile per measure mile;
// otherwise the place is not given (enter it on the map instead). Every answer is checked by running the rule forwards.
const MMS = @@include(data/mm_signs.json)@@;
// Every route class (1.9.17, 20 Dec 2026, ledger L124; Austin: "NC-540 to NC-54" found nothing): NCDOT's exit table (every
// exit on I, US and NC routes) and the mile-marker signs of the routes other than interstates, pulled live 20 Dec 2026, made
// into data/route_refs.json by scripts/make_route_refs.py. The other routes' county routes and signs are added after the
// interstates' (so an interstate's index is as before); a two-way county route (an undivided road) carries both directions.
const RREF = @@include(data/route_refs.json)@@;
(() => { const off = MMS.rids.length; RREF.rids.forEach(r => MMS.rids.push(r)); RREF.anchors.forEach(a => MMS.anchors.push([a[0] + off, a[1], a[2], a[3]])); })();
const MM_SIGNS = (() => { const by = new Map(); MMS.anchors.forEach(a => { (by.get(a[0]) || by.set(a[0], []).get(a[0])).push(a); }); return by; })();
const MM_IDX = new Map(MMS.rids.map((r, i) => [r[0], i]));
const DIR_ABBR = {Northbound: "NB", Southbound: "SB", Eastbound: "EB", Westbound: "WB", Clockwise: "CW", Counterclockwise: "CCW"};
// the direction label of county route ri for mile markers numbered as `route` (I-85 numbers on I-40's RouteIDs take
// I-85's label for the same inventory digit)
function mmLabel(route, ri) { const r = MMS.rids[ri]; if (r[1] === route) return r[3];
  const o = MMS.rids.find(x => x[1] === route && x[0][2] === r[0][2]); return o ? o[3] : null; }
// does county route ri, numbered as `route`, carry direction dir; against: travel against its measure (a two-way county route)
const mmHas = (route, ri, dir) => mmLabel(route, ri) === dir || (MMS.rids[ri][7] === 1 && MMS.rids[ri][1] === route && MMS.rids[ri][8] === dir);
const RT_ORDER = {I: 0, US: 1, NC: 2, SR: 3};
const rtSort = (a, b) => ((RT_ORDER[a.split("-")[0]] ?? 9) - (RT_ORDER[b.split("-")[0]] ?? 9)) || (parseInt(a.split("-")[1]) - parseInt(b.split("-")[1])) || a.localeCompare(b);
// the routes the form offers: the interstates as before, then every other route NCDOT's signs number
const mmRoutes = () => [...new Set(MMS.rids.filter(r => /^I-/.test(r[1])).map(r => r[1]).concat(RREF.anchors.map(a => a[3])))].sort(rtSort);
const mmDirs = route => [...new Set(MMS.rids.filter(r => r[1] === route).flatMap(r => r[7] === 1 ? [r[3], r[8]] : [r[3]]))];
// forwards: the signed mile marker at measure m on county route ri (signed_milepost.py's signed_at)
function signedAt(ri, m) { const v = MM_SIGNS.get(ri) || [], r = MMS.rids[ri]; let a = null, b = null;
  for (const s of v) { if (s[1] <= m) a = s; else { b = s; break; } }
  if (a && b && a[3] === b[3] && b[1] - a[1] <= 2.5 && Math.abs(Math.abs(b[2] - a[2]) - (b[1] - a[1])) <= 0.35) {
    const t = b[1] > a[1] ? (m - a[1]) / (b[1] - a[1]) : 0; return {mm: +(a[2] + t * (b[2] - a[2])).toFixed(2), numbering: a[3], how: a[2] === b[2] ? `at NCDOT's mile-marker signs ${a[2]} (two signs carry the number)` : `between NCDOT's mile-marker signs ${a[2]} and ${b[2]}`}; }
  const near = [a, b].filter(s => s && Math.abs(s[1] - m) <= 1);
  if (near.length && r[4]) { const s = near.sort((p, q) => Math.abs(p[1] - m) - Math.abs(q[1] - m))[0];
    return {mm: +(s[2] + r[4] * (m - s[1])).toFixed(2), numbering: s[3], how: `from NCDOT's mile-marker sign ${s[2]}, ${Math.abs(s[1] - m).toFixed(2)} mi away`}; }
  return null; }
// backwards: every place on `route` `dir` where the signs give mile marker mm; [] when none does
function placeMM(route, dir, mm) { const out = [];
  MM_SIGNS.forEach((v, ri) => { if (!v.some(s => s[3] === route) || !mmHas(route, ri, dir)) return; const r = MMS.rids[ri], cand = [], against = r[7] === 1 && r[1] === route && r[8] === dir;
    for (let k = 0; k + 1 < v.length; k++) { const p = v[k], q = v[k + 1]; if (p[3] !== route || q[3] !== route || p[2] === q[2]) continue;
      if (mm >= Math.min(p[2], q[2]) && mm <= Math.max(p[2], q[2])) cand.push(p[1] + (mm - p[2]) / (q[2] - p[2]) * (q[1] - p[1])); }
    // carried from one sign only where no two signs bracket the mile marker on this county route (the forward rule's order)
    if (r[4] && !cand.length) v.forEach(s => { if (s[3] === route && Math.abs(mm - s[2]) <= 1) cand.push(s[1] + (mm - s[2]) / r[4]); });
    cand.forEach(m => { if (m < 0 || m > r[5]) return; const f = signedAt(ri, m);
      if (!f || f.numbering !== route || Math.abs(f.mm - mm) > 0.005) return;
      // where two signs carry the same number the rule gives that number over a stretch; it is one place, given at its
      // start in the county's measure (as 1.9.6 placed scenario #1), so hits within 0.25 mi on one county route are one
      const lrs = +m.toFixed(3), k = out.findIndex(o => o.ri === ri && Math.abs(o.lrs - lrs) < 0.25);
      const o = Object.assign({ri, rid: r[0], county: r[2], lrs, how: f.how}, against ? {against} : {});
      if (k < 0) out.push(o); else if (lrs < out[k].lrs) out[k] = o; }); });
  // county routes meet end to end, so a mile marker at a county line can come out at the end of one and the start of the
  // next: the same place, given once (at the start of the next county)
  return out.filter(o => !(o.lrs > MMS.rids[o.ri][5] - 0.05 && out.some(p => p.ri !== o.ri && p.lrs < 0.05))); }
// The operator's incidents join the scenario list (ids 11 and up) and are kept in this browser between visits.
const INC_KEY = "ncdw.incidents";
function addIncident(o, load) {
  const id = SCEN.length + 1, ab = DIR_ABBR[o.dir] || o.dir, what = (o.what || "").trim();
  const s = {id, t: `${id} ${what || "Incident"}, ${o.route} ${ab} ${o.place ? o.place : o.mm != null ? "MM " + o.mm : "LRS " + o.lrs} (${o.county})`, rid: o.rid, lrs: o.lrs, lrs2nov: o.lrs,
    from: o.from, card: what ? what + (o.lanes ? " · " + o.lanes : "") : (o.lanes || "Entered by the operator"), custom: true, entered: o.entered || new Date().toISOString(),
    route: o.route, dir: o.dir, mm: o.mm, county: o.county, what, lanes: o.lanes || "", place: o.place || ""};
  if (o.against) s.against = true;   // an undivided road, travelled against its county route's measure (1.9.17)
  SCEN.push(s); OG_MINE.prepend(new Option(s.t, id - 1));   // newest first
  try { localStorage.setItem(INC_KEY, JSON.stringify(SCEN.filter(x => x.custom).map(x => Object.assign({rid: x.rid, lrs: x.lrs, from: x.from, entered: x.entered, route: x.route, dir: x.dir, mm: x.mm, county: x.county, what: x.what, lanes: x.lanes, place: x.place}, x.against ? {against: true} : {}))));
  } catch (e) {}
  log("--- new incident " + id + ": " + s.t + " → RouteID " + s.rid + " LRS " + s.lrs + " (" + s.from + ")");
  if (load) loadStored(id - 1); return s; }
function restoreIncidents() { try { (JSON.parse(localStorage.getItem(INC_KEY) || "[]") || []).forEach(o => { if (o && o.rid && isFinite(o.lrs)) addIncident(o, false); }); } catch (e) {} }
// A network file saved for an operator's incident carries the incident (raw.scen); opening it adds the incident here.
function incidentOfFile(raw) { if (!raw.scen) return; const k = SCEN.find(x => x.custom && x.rid === raw.scen.rid && Math.abs(x.lrs - raw.scen.lrs) < 0.0005 && x.what === raw.scen.what);
  raw.scenId = (k || addIncident(raw.scen, false)).id; }
// a click on the map: the nearest interstate carriageway in the stored network, within 300 ft; failing that (1.9.17), the
// nearest piece of any other road with a RouteID (US, NC, SR), each of its directions offered
let INC_PICK = false;
async function pickIncident(p) { INC_PICK = false; $("lmap").style.cursor = ""; const E = await openStore(), t = E.main5, R = 300; let best = null;
  for (let i = 0; i < t.n; i++) { if (t.bb[4 * i] > p[0] + R || t.bb[4 * i + 2] < p[0] - R || t.bb[4 * i + 1] > p[1] + R || t.bb[4 * i + 3] < p[1] - R) continue;
    const pts = E.pts(t, i); let acc = 0;
    for (let j = 1; j < pts.length; j++) { const a = pts[j - 1], b = pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), u = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L))) : 0;
      const d = Math.hypot(a[0] + u * dx - p[0], a[1] + u * dy - p[1]); if (d <= R && (!best || d < best.d)) best = {i, d, at: acc + u * L, pts}; acc += L; } }
  if (!best) { await pickOther(E, p, R); return; }
  const at = f => E.val(t, f, best.i), rid = at("RouteID"), b0 = at("BeginMp1"), b1 = at("EndMp1"), lrs = +(b0 + (b1 - b0) * best.at / Math.max(1e-9, plen(best.pts))).toFixed(3);
  const ri = MM_IDX.get(rid), r = ri == null ? null : MMS.rids[ri], f = ri == null ? null : signedAt(ri, lrs);
  INC_FOUND = [{ri, rid, lrs, county: r ? r[2] : "county not known", route: r ? r[1] : at("RouteName"), dir: r ? r[3] : "", mm: f ? f.mm : null,
    how: "clicked on the map, " + Math.round(best.d) + " ft from the carriageway" + (f ? "; mile marker " + f.how : "; no mile-marker sign near")}];
  $("inc").open = true; incShow(); }
async function pickOther(E, p, R) { const t = E.segs; let best = null;
  for (let i = 0; i < t.n; i++) { if (t.bb[4 * i] > p[0] + R || t.bb[4 * i + 2] < p[0] - R || t.bb[4 * i + 1] > p[1] + R || t.bb[4 * i + 3] < p[1] - R) continue;
    if (link(E.val(t, "RouteClass", i)) || !ridRoute(E.val(t, "RouteID", i))) continue; const pts = E.pts(t, i);
    for (let j = 1; j < pts.length; j++) { const a = pts[j - 1], b = pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), u = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L))) : 0;
      const d = Math.hypot(a[0] + u * dx - p[0], a[1] + u * dy - p[1]); if (d <= R && (!best || d < best.d)) best = {i, d}; } }
  if (!best) { incMsg("No road with an NCDOT RouteID within " + R + " ft of that point. Click on the road itself."); $("inc").open = true; return; }
  const rid = E.val(t, "RouteID", best.i), route = ridRoute(rid), RW = await routeWays({route}); if (RW.err) { incMsg(esc(RW.err)); $("inc").open = true; return; }
  INC_FOUND = RW.ways.filter(x => x.rids.has(rid)).map(x => { const c = onCarriageway(E, p, {tab: t, rows: x.rows.filter(i => E.val(t, "RouteID", i) === rid), rids: x.rids}, R);
    if (!c) return null; const f = c.ri != null ? signedAt(c.ri, c.lrs) : null, r = c.ri != null ? MMS.rids[c.ri] : null;
    return Object.assign({ri: c.ri, rid, lrs: c.lrs, county: r ? r[2] : ridCounty(rid), route, dir: x.dir, mm: f ? f.mm : null, place: E.val(t, "StreetName", best.i) ? "on " + String(E.val(t, "StreetName", best.i)).trim() : "",
      how: "clicked on the map, " + Math.round(c.d) + " ft from the road" + (f ? "; mile marker " + f.how : "; no mile-marker sign near")}, c.against ? {against: true} : {}); }).filter(Boolean);
  $("inc").open = true; if (!INC_FOUND.length) { incMsg("That road's carriageway could not be found at the point; click nearer the road."); return; }
  incShow(INC_FOUND.length > 1 ? "Each direction of the road is listed: pick the one the incident is on." : ""); }
// the form (in the bar, "New incident")
let INC_FOUND = [];
const incMsg = h => { $("incres").innerHTML = h; };
function incShow(note) { if (!INC_FOUND.length) return;
  incMsg(INC_FOUND.map((o, k) => `<label class="incpick"><input type="radio" name="incpick" value="${k}"${k ? "" : " checked"}> ${esc(o.route)} ${esc(DIR_ABBR[o.dir] || o.dir)}${o.place ? " " + esc(o.place) : ""}${o.mm != null ? " MM " + o.mm : ""}, ${esc(o.county)} County · RouteID ${esc(o.rid)} LRS ${o.lrs}${o.against ? " (an undivided road: this direction runs against the county route's measure)" : ""}<br><small>${esc(o.how)}</small></label>`).join("")
    + (note ? `<small>${esc(note)}</small>` : INC_FOUND.length > 1 ? "<small>More than one place fits; pick one.</small>" : "")); $("incgo").disabled = false; }
function incFind() { const route = $("incroute").value, dir = $("incdir").value, mm = parseFloat($("incmm").value); $("incgo").disabled = true; INC_FOUND = [];
  if (!isFinite(mm)) { incMsg("Enter the mile marker (for example 289 or 289.4)."); return; }
  INC_FOUND = placeMM(route, dir, mm).map(o => Object.assign(o, {route, dir, mm}));
  if (!INC_FOUND.length) { incMsg(`NCDOT's mile-marker signs do not place ${esc(route)} ${esc(DIR_ABBR[dir] || dir)} MM ${mm}: no usable sign within a mile. Click "On the map" and click the place instead.`); return; }
  incShow(); }
function incGo() { const k = +((document.querySelector('input[name="incpick"]:checked') || {}).value || 0), o = INC_FOUND[k]; if (!o) return;
  $("inc").open = false; addIncident({rid: o.rid, lrs: o.lrs, county: o.county, route: o.route, dir: o.dir, mm: o.mm, place: o.place, against: o.against, what: $("incwhat").value, lanes: $("inclanes").value,
    from: (o.mm != null && !/clicked/.test(o.how) ? "NCDOT mile-marker signs of " + (/^I-/.test(o.route) ? "14" : "20") + " Dec 2026, " : "") + o.how}, true);
  INC_FOUND = []; incMsg(""); $("incgo").disabled = true; }
function initIncidentForm() {
  mmRoutes().forEach(r => $("incroute").add(new Option(r, r))); $("incroute").value = "I-40";
  const dirs = () => { const d = $("incdir"), v = d.value; d.innerHTML = ""; mmDirs($("incroute").value).forEach(x => d.add(new Option(x, x))); if ([...d.options].some(o => o.value === v)) d.value = v; };
  dirs(); $("incroute").onchange = () => { dirs(); INC_FOUND = []; incMsg(""); $("incgo").disabled = true; };
  $("incfind").onclick = incFind; $("incmm").onkeydown = ev => { if (ev.key === "Enter") incFind(); }; $("incgo").onclick = incGo;
  $("incwfind").onclick = incWords; $("incwords").onkeydown = ev => { if (ev.key === "Enter") incWords(); };
  $("incmap").onclick = () => { INC_PICK = true; $("inc").open = false; $("lmap").style.cursor = "crosshair"; flash("Click the incident's place on the road"); };
  restoreIncidents(); }
// ---------- location in words (1.9.16; every route and phrasing, 1.9.17) ----------
// The workbench's own reader of a location typed as an operator says it. 1.9.16 read interstates only; 1.9.17 (20 Dec 2026,
// ledger L124; Austin: "NC-540 to NC-54" should find NC-540 where it meets NC-54, exit 69) reads any route, I, US, NC or SR
// ("NC-540", "US 1", "US-70 Bypass", "US-17 Bus", "SR 1301"), or a street ("Capital Blvd"), and any of the usual ways of
// saying where on it: "NC-540 to NC-54", "US-1 N at Tryon Rd", "Capital Blvd & Spring Forest Rd", "I-40/I-440",
// "US-64 @ NC-50", "NC-540 near Davis Dr", "NC-147 x Alexander Dr", "exit 69 on NC-540", "NC-540 WB exit 69",
// "US-64 E MM 421", "I-85 northbound MM 60.4". The first route named is the one the incident is on; the other road is where.
// A direction is optional: with none, each direction of the route is offered and the operator picks one.
// The place comes from a mile marker (NCDOT's signs: interstates as before, other routes from the signs pulled 20 Dec), an exit
// (interstates: the ramps NCDOT names "Exit N", as before; then NCDOT's exit table, which numbers exits on every route), or a
// road (where a road of that name, or a piece carrying that route, comes within 300 ft of the route's carriageway: a crossing
// or a junction; the exit NCDOT's table puts within 0.75 mi of it is named beside it). Everything is read from the network
// and tables stored in the page; nothing is guessed: what the words don't settle is said, and the operator picks or clicks the
// map instead. The incident log has its own reader for its own entries (L114); the two apps stay separate (Austin, 20 Dec).
// (north, south, east and west alone only right after the route: "US-1 at East Main St" is not eastbound)
const WD_DIR = [["Northbound", /\b(nb|north ?bound)\b/], ["Southbound", /\b(sb|south ?bound)\b/], ["Eastbound", /\b(eb|east ?bound)\b/],
  ["Westbound", /\b(wb|west ?bound)\b/], ["Counterclockwise", /\b(ccw|counter ?clockwise|anti ?clockwise|outer|outer loop)\b/], ["Clockwise", /\b(cw|clockwise|inner|inner loop)\b/]];
const WD_DIR1 = {n: "Northbound", s: "Southbound", e: "Eastbound", w: "Westbound", north: "Northbound", south: "Southbound", east: "Eastbound", west: "Westbound"};   // only right after the route
const WD_OPP = {Northbound: "Southbound", Southbound: "Northbound", Eastbound: "Westbound", Westbound: "Eastbound", Clockwise: "Counterclockwise", Counterclockwise: "Clockwise"};
const WD_SUF = {avenue: "ave", av: "ave", road: "rd", street: "st", boulevard: "blvd", bv: "blvd", bvd: "blvd", parkway: "pkwy", pky: "pkwy", drive: "dr", highway: "hwy", hw: "hwy",
  expressway: "expy", expwy: "expy", freeway: "fwy", lane: "ln", court: "ct", place: "pl", circle: "cir", trail: "trl", north: "n", south: "s", east: "e", west: "w", mount: "mt", saint: "st"};
const wdNorm = t => String(t || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean).map(w => WD_SUF[w] || w).join(" ");
// a street name without NCDOT's carriageway suffix ("Capital Blvd NB" is Capital Blvd)
const wdStreet = t => wdNorm(t).replace(/\s+(nb|sb|eb|wb)$/, "");
const RT_PRE = {"1": "I-", "2": "US-", "3": "NC-", "4": "SR-"}, RT_QS = {"1": " ALT", "2": " BYP", "5": "E", "6": "W", "7": " CONN", "8": " TRK", "9": " BUS"};
const WD_Q = {bus: "9", business: "9", byp: "2", bypass: "2", alt: "1", alternate: "1", trk: "8", truck: "8", conn: "7", connector: "7"};
const rtLabel = (cls, num, q) => RT_PRE[cls] + num + (RT_QS[q] || "");
const ridRoute = rid => /^[1-4]\d{10}$/.test(String(rid)) ? rtLabel(rid[0], +rid.slice(3, 8), rid[1]) : null;
// NCDOT's county numbers (the last three digits of a RouteID) are the counties in alphabetical order (checked against the
// county names NCDOT's signs give for 79 of them, run 20 Dec 2026)
const COUNTIES = "Alamance Alexander Alleghany Anson Ashe Avery Beaufort Bertie Bladen Brunswick Buncombe Burke Cabarrus Caldwell Camden Carteret Caswell Catawba Chatham Cherokee Chowan Clay Cleveland Columbus Craven Cumberland Currituck Dare Davidson Davie Duplin Durham Edgecombe Forsyth Franklin Gaston Gates Graham Granville Greene Guilford Halifax Harnett Haywood Henderson Hertford Hoke Hyde Iredell Jackson Johnston Jones Lee Lenoir Lincoln Macon Madison Martin McDowell Mecklenburg Mitchell Montgomery Moore Nash New_Hanover Northampton Onslow Orange Pamlico Pasquotank Pender Perquimans Person Pitt Polk Randolph Richmond Robeson Rockingham Rowan Rutherford Sampson Scotland Stanly Stokes Surry Swain Transylvania Tyrrell Union Vance Wake Warren Washington Watauga Wayne Wilkes Wilson Yadkin Yancey".split(" ").map(c => c.replace("_", " "));
const ridCounty = rid => { const k = /^\d{11}$/.test(String(rid)) ? +String(rid).slice(8) : 0; return COUNTIES[k - 1] || "county not known"; };
const RT_RE = /(?:^|[^a-z0-9])(interstate|i|us|u s|nc|n c|sr|state road)\s*-?\s*0*(\d{1,4})(e|w)?(?![a-z0-9])(?:\s+(bus|business|byp|bypass|alt|alternate|trk|truck|conn|connector)\b)?/;
function rtFind(low) { const m = low.match(RT_RE); if (!m) return null; const cls = {interstate: "1", i: "1", us: "2", "u s": "2", nc: "3", "n c": "3", sr: "4", "state road": "4"}[m[1]];
  const q = m[3] ? (m[3] === "e" ? "5" : "6") : m[4] ? WD_Q[m[4]] : "0", at = m.index + m[0].indexOf(m[1]);
  return {cls, num: +m[2], q, label: rtLabel(cls, +m[2], q), index: at, end: m.index + m[0].length}; }
const wdRoute = t => { const r = rtFind(" " + String(t || "").toLowerCase() + " "); return r ? r.label : null; };
const WD_CONN = /^\s*(?:to|at|and|\/|near|by|x|approaching|before|past|after|under|over|on|with|from|between|meets?|crossing)\s+/;
const WD_JUNK = /\b(interchange|exit|overpass|underpass|bridge|crossing|ramp|the)\b/g;
// the original spelling of a stretch found in the lower-cased text
const wdOrig = (t, r) => { const k = t.toLowerCase().indexOf(r); return k >= 0 ? t.slice(k, k + r.length) : r; };
function wordsParse(text) { const t = String(text || "").trim();
  let low = " " + t.toLowerCase().replace(/@/g, " at ").replace(/&/g, " and ").replace(/\//g, " / ").replace(/[,;()]/g, " ").replace(/\s+/g, " ") + " ";
  const out = {}; let m;
  if ((m = low.match(/\b(?:mm|mile ?marker|mile ?post|milepost|mp|mile)\s*(\d+(?:\.\d+)?)\b/))) { out.mm = +m[1]; low = low.slice(0, m.index) + " " + low.slice(m.index + m[0].length); }
  else if ((m = low.match(/\bexit\s*#?\s*(\d+)\s*([abc])?\b/))) { out.exit = +m[1]; out.exitLetter = m[2] ? m[2].toUpperCase() : ""; low = low.slice(0, m.index) + " " + low.slice(m.index + m[0].length); }
  // full direction words anywhere; NB/SB/EB/WB anywhere; a lone n/s/e/w right after the route
  const dirOf = s => { const d = WD_DIR.map(([d, re]) => [d, s.match(re)]).filter(([d, x]) => x).sort((a, b) => a[1].index - b[1].index)[0]; return d ? {d: d[0], m: d[1]} : null; };
  let A = rtFind(low), rest, pre;
  // a street named first and a route after it ("Six Forks Rd at I-440"): the street is the one the incident is on
  if (A) { const c = low.slice(0, A.index).match(/^(.*\S)\s+(?:to|at|and|\/|near|by|x|approaching|before|past|after|under|over|with|meets?|crossing)\s*$/);
    if (c && !/^\s*(on|along|exit|northbound|southbound|eastbound|westbound|nb|sb|eb|wb)\b/.test(c[1]) && wdStreet(c[1].replace(/\b(nb|sb|eb|wb|north ?bound|south ?bound|east ?bound|west ?bound)\b/g, " "))) A = null; }
  if (A) { out.route = A.label; out.cls = A.cls; pre = low.slice(0, A.index); rest = low.slice(A.end);
    if ((m = rest.match(/^\s*(north|south|east|west|[nsew])\b/)) && !/^\s*(north|south|east|west|[nsew])\s+\w+\s+(st|ave|rd|blvd|dr|street|avenue|road)\b/.test(rest)) { out.dir = WD_DIR1[m[1]]; rest = rest.slice(m[0].length); } }
  else { const c = low.match(/\s(?:to|at|and|\/|near|by|x|approaching|before|past|after|under|over|with|meets?|crossing)\s/);
    if (!c) return {err: "Name the road and where on it, for example NC-540 at NC-54, I-40 EB exit 289, US-1 N MM 98 or Capital Blvd at Spring Forest Rd."};
    pre = ""; rest = low.slice(c.index); out.street = low.slice(0, c.index).trim(); }
  if (!out.dir) { const d = dirOf(rest) || dirOf(pre) || (out.street ? dirOf(" " + out.street + " ") : null);
    if (d) { out.dir = d.d; if (out.street && out.street.includes(d.m[0])) out.street = out.street.replace(d.m[0], " ").trim(); else rest = rest.replace(d.m[0], " "); pre = pre.replace(d.m[0], " "); } }
  if (out.street != null) { if (!wdStreet(out.street)) return {err: "Name the road the incident is on, for example Capital Blvd at Spring Forest Rd."}; out.street = wdOrig(t, out.street).trim(); }
  const clean = s => { let x = s.replace(/\s+/g, " "); for (let k = 0; k < 3; k++) x = x.replace(WD_CONN, " "); return x.replace(WD_JUNK, " ").replace(/\s+/g, " ").trim(); };
  let B = clean(rest); if (!B && pre) B = clean(pre.replace(/\b(on|along)\s*$/, " "));
  if (B) { const br = rtFind(" " + B + " "); if (br) { out.roadRoute = br.label; out.road = br.label; } else out.road = wdOrig(t, B).trim(); }
  if (out.road && out.mm == null && out.exit == null && /^\d+(\.\d+)?$/.test(out.road)) { out.mm = +out.road; delete out.road; }
  return out; }
// the carriageways of the route the words name: [{dir, tab (main5 for an interstate, segs otherwise), rows, rids: Map(RouteID ->
// travel against its measure)}]. An interstate's are its county routes as the mile-marker signs label them (as 1.9.16).
// Another route's are the pieces that carry it, by their own RouteID or a Route2-Route6 slot; a one-way piece's direction is
// its side (inventory 0 or 8, or 4, 6 or 9), named as the route's signs name it, else as NCDOT's street names end (NB, SB,
// EB, WB), else by the inventory digit (6 Westbound, 4 Southbound); a two-way piece (an undivided road) is in both directions,
// one with its measure and one against it. A street is the route most of its pieces carry, or else its own pieces.
const wdRids = (route, dir) => MMS.rids.map((r, i) => i).filter(i => (MMS.rids[i][1] === route && MMS.rids[i][3] === dir) || ((MM_SIGNS.get(i) || []).some(s => s[3] === route) && mmLabel(route, i) === dir));
const ALT_K = [2, 3, 4, 5, 6];
function pieceRoutes(E, t, i) { const r = String(E.val(t, "RouteID", i) || ""), out = [], own = ridRoute(r); if (own) out.push({label: own, side: sideOfInv(r[2])});
  for (const k of ALT_K) { const c = E.val(t, "Route" + k + "Class", i), n = E.val(t, "Route" + k + "Number", i), v = E.val(t, "Route" + k + "Inventory", i);
    if (!c || !n || v == null || !RT_PRE[c]) continue; out.push({label: rtLabel(c, +n, String(E.val(t, "Route" + k + "Qualifier", i) ?? "0")), side: sideOfInv(v)}); }
  return out; }
async function routeWays(w) { const E = await openStore(), t = E.segs;
  let label = w.route;
  if (label && /^I-/.test(label) && MMS.rids.some(r => r[1] === label && /^1/.test(r[0]))) {
    const ways = mmDirs(label).map(dir => { const rs = new Set(wdRids(label, dir).map(i => MMS.rids[i][0])), rows = []; for (let i = 0; i < E.main5.n; i++) if (rs.has(E.val(E.main5, "RouteID", i))) rows.push(i);
      return {dir, tab: E.main5, rows, rids: new Map([...rs].map(r => [r, false]))}; }).filter(x => x.rows.length);
    return {label, show: label, ways, interstate: true}; }
  const isLink = i => link(E.val(t, "RouteClass", i));
  let rows = [];   // [row, side]
  if (!label) { const want = wdStreet(w.street), mine = []; for (let i = 0; i < t.n; i++) if (!isLink(i) && wdStreet(E.val(t, "StreetName", i)) === want) mine.push(i);
    if (!mine.length) return {err: `No road named "${w.street}" is in the stored network. Check the spelling, name its route number, or click the place on the map.`};
    const votes = new Map(); mine.forEach(i => { const r = ridRoute(E.val(t, "RouteID", i)); if (r) votes.set(r, (votes.get(r) || 0) + 1); });
    const top = [...votes].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] * 2 >= mine.length) label = top[0];
    else rows = mine.map(i => [i, sideOfInv(String(E.val(t, "RouteID", i))[2] || "0")]); }
  if (label) for (let i = 0; i < t.n; i++) { if (isLink(i)) continue; const pr = pieceRoutes(E, t, i).find(x => x.label === label); if (pr) rows.push([i, pr.side]); }
  const name = label || w.street;
  if (!rows.length && label && / /.test(label) && t.n) { const base = label.split(" ")[0];
    for (let i = 0; i < t.n; i++) if (!isLink(i) && pieceRoutes(E, t, i).some(x => x.label === base)) return {err: `NCDOT's roads hold ${base} but no ${label} (NCDOT records only some bypasses and business routes under their own number). Name ${base}, or click the place on the map.`}; }
  if (!rows.length) return {err: `${name} is not in the stored network${/^SR-/.test(name) ? " (it holds secondary roads only within 8.5 mi of an interstate or an ICM route; load it live from its RouteID instead)" : ""}. Check the number, or click the place on the map.`};
  const one = i => E.val(t, "TravelDirection", i) === "One-way";
  // direction words: the signs' words, then NCDOT's street-name suffixes, per side
  const vote = {i: new Map(), o: new Map()}, add = (s, d, n) => vote[s].set(d, (vote[s].get(d) || 0) + n), SUF = {nb: "Northbound", sb: "Southbound", eb: "Eastbound", wb: "Westbound"};
  const ridsOf = new Set(rows.map(([i]) => E.val(t, "RouteID", i)));
  ridsOf.forEach(r => { const k = MM_IDX.get(r); if (k == null) return; const R = MMS.rids[k]; if (R[1] !== name || R[7] === 1 || !R[3]) return; add(sideOfInv(r[2]), R[3], 1e6); });
  rows.forEach(([i, s]) => { if (!one(i)) return; const m = String(E.val(t, "StreetName", i) || "").toLowerCase().match(/\b(nb|sb|eb|wb)\s*$/); if (m) add(s, SUF[m[1]], 1); });
  const best = s => [...vote[s]].sort((a, b) => b[1] - a[1])[0];
  // the better-attested side names both (the other is its opposite): NC-540's signs say Eastbound and Westbound where its
  // street names end NB and WB
  const bi = best("i"), bo = best("o"); let wi = null, wo = null;
  if (bi && (!bo || bi[1] >= bo[1])) { wi = bi[0]; wo = WD_OPP[wi]; } else if (bo) { wo = bo[0]; wi = WD_OPP[wo]; }
  const digits = new Set(rows.filter(([i]) => one(i)).map(([i, s]) => String(E.val(t, "RouteID", i))[2]));
  if (!wo) { wo = digits.has("6") ? "Westbound" : digits.has("4") ? "Southbound" : null; if (wo) wi = WD_OPP[wo]; }
  // two-way pieces, and one-way ones when nothing names either side: by the way the measure runs (the route's axis)
  let sx = 0, sy = 0; const headOf = new Map();
  ridsOf.forEach(r => { const mine = rows.filter(([i]) => E.val(t, "RouteID", i) === r).map(([i]) => i); if (!mine.length) return;
    const lo = mine.reduce((a, i) => E.val(t, "BeginMp1", i) < E.val(t, "BeginMp1", a) ? i : a), hi = mine.reduce((a, i) => E.val(t, "EndMp1", i) > E.val(t, "EndMp1", a) ? i : a);
    const p = E.pts(t, lo)[0], q = E.pts(t, hi).slice(-1)[0], v = [q[0] - p[0], q[1] - p[1]]; headOf.set(r, v); sx += Math.abs(v[0]); sy += Math.abs(v[1]); });
  const ew = sx >= sy, withWord = r => { const k = MM_IDX.get(r), R = k == null ? null : MMS.rids[k]; if (R && R[7] === 1 && R[1] === name) return R[3];
    const v = headOf.get(r) || [0, 0]; return ew ? (v[0] >= 0 ? "Eastbound" : "Westbound") : (v[1] >= 0 ? "Northbound" : "Southbound"); };
  if (!wi && !wo) { const r = [...ridsOf].find(x => String(x)[2] === "0" || String(x)[2] === "8"); wi = r ? withWord(r) : ew ? "Eastbound" : "Northbound"; wo = WD_OPP[wi]; }
  const ways = new Map(), put = (dir, i, r, against) => { let x = ways.get(dir); if (!x) ways.set(dir, x = {dir, tab: t, rows: [], rids: new Map()}); x.rows.push(i); x.rids.set(r, against); };
  rows.forEach(([i, s]) => { const r = E.val(t, "RouteID", i); if (one(i)) put(s === "i" ? wi : wo, i, r, false); else { const d = withWord(r); put(d, i, r, false); put(WD_OPP[d], i, r, true); } });
  return {label: name, show: w.street && label ? w.street + " (" + label + ")" : name, ways: [...ways.values()], street: !label}; }
// the nearest point of a carriageway's pieces to p within R ft: {rid, ri, d, lrs, against}
function onCarriageway(E, p, way, R) { const t = way.tab; let best = null;
  for (const i of way.rows) { if (t.bb[4 * i] > p[0] + R || t.bb[4 * i + 2] < p[0] - R || t.bb[4 * i + 1] > p[1] + R || t.bb[4 * i + 3] < p[1] - R) continue;
    const pts = E.pts(t, i); let acc = 0;
    for (let j = 1; j < pts.length; j++) { const a = pts[j - 1], b = pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), u = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L))) : 0;
      const d = Math.hypot(a[0] + u * dx - p[0], a[1] + u * dy - p[1]); if (d <= R && (!best || d < best.d)) best = {i, d, at: acc + u * L, pts}; acc += L; } }
  if (!best) return null; const rid = E.val(t, "RouteID", best.i), b0 = E.val(t, "BeginMp1", best.i), b1 = E.val(t, "EndMp1", best.i);
  return {rid, ri: MM_IDX.get(rid), d: best.d, lrs: +(b0 + (b1 - b0) * best.at / Math.max(1e-9, plen(best.pts))).toFixed(3), against: way.rids.get(rid) || false}; }
// places where road pieces matching `keep` come within R ft of the carriageway, one per 0.5 mi of one county route
async function wdContacts(way, keep, R) { const E = await openStore(), t = E.segs, M = way.tab, hits = [];
  const near = i => way.rows.some(k => !(t.bb[4 * i] > M.bb[4 * k + 2] + R || t.bb[4 * i + 2] < M.bb[4 * k] - R || t.bb[4 * i + 1] > M.bb[4 * k + 3] + R || t.bb[4 * i + 3] < M.bb[4 * k + 1] - R));
  // the bounding box of the carriageway first, so most pieces are passed over at once
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; way.rows.forEach(k => { x0 = Math.min(x0, M.bb[4 * k]); y0 = Math.min(y0, M.bb[4 * k + 1]); x1 = Math.max(x1, M.bb[4 * k + 2]); y1 = Math.max(y1, M.bb[4 * k + 3]); });
  for (let i = 0; i < t.n; i++) { if (t.bb[4 * i] > x1 + R || t.bb[4 * i + 2] < x0 - R || t.bb[4 * i + 1] > y1 + R || t.bb[4 * i + 3] < y0 - R) continue;
    if (!keep(E, t, i) || !near(i)) continue; const pts = E.pts(t, i); let best = null;
    for (const p of pts) { const c = onCarriageway(E, p, way, R); if (c && (!best || c.d < best.d)) best = c; } if (best) hits.push(Object.assign(best, {row: i})); }
  const out = []; hits.sort((a, b) => a.d - b.d).forEach(h => { if (!out.some(o => o.rid === h.rid && Math.abs(o.lrs - h.lrs) < 0.5)) out.push(h); });
  return out; }
// NCDOT's exit table: the exits of `route` numbered n (and letter), and the one nearest a place on a county route
const exitNo = s => { const m = String(s || "").toUpperCase().match(/^(\d+)([A-Z]?)/); return m ? {n: +m[1], l: m[2]} : null; };
const exitsOf = (route, n, l) => RREF.exits.filter(e => e[6] === route && (x => x && x.n === n && (!l || x.l === l))(exitNo(e[2])));
// an exit's name names a road: a route ("NC-54", not NC-540) or a street ("Wade Avenue" is Wade Ave)
const exitNames = (e, road, roadRoute) => roadRoute ? new RegExp("\\b" + roadRoute.replace(/[-\s]/g, "[-\\s]?") + "(?![0-9])", "i").test(e[3] || "") : !!road && (" " + wdNorm(e[3]) + " ").includes(" " + wdStreet(road) + " ");
// the exit at a place: one whose name names the road there first (an exit's point is where its ramp leaves, up to a few
// tenths of a mile before the crossing, so a nearer exit of another road can lie between), else the nearest
const exitNear = (rid, lrs, route, mi, road, roadRoute) => RREF.exits.filter(e => e[0] === rid && e[2] && (!route || e[6] === route) && Math.abs(e[1] - lrs) <= mi)
  .sort((a, b) => (exitNames(b, road, roadRoute) - exitNames(a, road, roadRoute)) || (Math.abs(a[1] - lrs) - Math.abs(b[1] - lrs)))[0] || null;
async function placeWords(text) { const w = wordsParse(text); if (w.err) return {err: w.err};
  const RW = await routeWays(w); if (RW.err) return {err: RW.err};
  const route = RW.label; let ways = RW.ways;
  if (w.dir) { ways = ways.filter(x => x.dir === w.dir); if (!ways.length) return {err: `${route} has no ${w.dir.toLowerCase()} carriageway in NCDOT's data; say ${RW.ways.map(x => x.dir.toLowerCase()).join(" or ")}.`}; }
  const both = !w.dir && ways.length > 1, sum = r => r.found && both ? Object.assign(r, {note: "No direction was given, so each direction is listed: pick the one the incident is on."}) : r;
  const where = w.road ? "at " + w.road : w.exit != null ? "at exit " + w.exit + w.exitLetter : "";
  const mk = (c, how, dir, place) => { const f = c.ri != null ? signedAt(c.ri, c.lrs) : null, r = c.ri != null ? MMS.rids[c.ri] : null;
    return Object.assign({ri: c.ri, rid: c.rid, lrs: c.lrs, county: r ? r[2] : ridCounty(c.rid), route: RW.show, dir, mm: f ? f.mm : null, place: place != null ? place : where,
      how: how + (f ? "; mile marker " + f.how + (f.numbering !== route ? " (" + f.numbering + " numbering: the routes share this pavement)" : "") : "; no mile-marker sign near")}, c.against ? {against: true} : {}); };
  if (w.mm != null) { const f = ways.flatMap(x => placeMM(route, x.dir, w.mm).map(o => Object.assign(o, {route: RW.show, dir: x.dir, mm: w.mm, how: "read from the words; " + o.how})));
    return f.length ? sum({found: f}) : {err: `NCDOT's mile-marker signs do not place ${route}${w.dir ? " " + DIR_ABBR[w.dir] : ""} MM ${w.mm}${MMS.rids.some(r => r[1] === route) ? "" : ` (NCDOT has no mile-marker signs on ${route} in its sign table)`}. Name the crossing road or exit, or click the place on the map.`}; }
  if (w.exit != null) { const ex = w.exit + w.exitLetter, found = [];
    for (const way of ways) {
      // an interstate: the ramps NCDOT names for the exit, as 1.9.16
      if (RW.interstate) { const num = route.slice(2), ab = DIR_ABBR[way.dir], other = {NB: "SB", SB: "NB", EB: "WB", WB: "EB"}[ab];
        const re = new RegExp("\\bexit\\s*0*" + w.exit + (w.exitLetter ? "\\s*" + w.exitLetter : "[a-c]?") + "\\b", "i"), num_re = new RegExp("\\bi\\s*-?\\s*" + num + "\\b", "i");
        const keep = (E, t, i) => { const c = E.val(t, "RouteClass", i); if (c !== "80" && c !== "82") return false; const sn = E.val(t, "StreetName", i) || "";
          return re.test(sn) && num_re.test(sn) && !(other && new RegExp("\\b" + other + "\\b|^" + other[0] + "\\s+i", "i").test(sn)); };
        const hits = await wdContacts(way, keep, 300);
        if (hits.length) { const by = new Map(); hits.forEach(h => (by.get(h.rid) || by.set(h.rid, []).get(h.rid)).push(h));
          const f = [...by.values()].map(v => { const lo = Math.min(...v.map(h => h.lrs)), hi = Math.max(...v.map(h => h.lrs)); return hi - lo > 2 ? null : mk(Object.assign({}, v[0], {lrs: +((lo + hi) / 2).toFixed(3)}), v.length > 1 ? `exit ${ex}: the middle of the interchange, between the ${v.length} places where ramps NCDOT names for it meet the carriageway (${(hi - lo).toFixed(2)} mi apart)` : `exit ${ex}: where the ramp NCDOT names for it meets the carriageway`, way.dir); }).filter(Boolean);
          if (f.length) { found.push(...f); continue; } } }
      // NCDOT's exit table (every route): the exit's point, on the county route that carries it now
      const rows = exitsOf(route, w.exit, w.exitLetter).filter(e => way.rids.has(e[0]));
      const seen = []; rows.forEach(e => { if (seen.some(o => o.rid === e[0] && Math.abs(o.lrs - e[1]) < 0.5)) return; seen.push({rid: e[0], lrs: e[1]});
        found.push(mk({rid: e[0], ri: MM_IDX.get(e[0]), lrs: e[1], against: way.rids.get(e[0])}, `exit ${e[2]} (${e[3] || "no name"}): NCDOT's exit table, its point on the county route`, way.dir)); }); }
    if (found.length) return sum({found});
    // no ramp and no row: North Carolina numbers interstate exits by mile marker, so the exit number is taken as one
    if (RW.interstate) { const f = ways.flatMap(x => placeMM(route, x.dir, w.exit).map(o => Object.assign(o, {route: RW.show, dir: x.dir, mm: w.exit, place: where, how: `APPROXIMATE: no ramp in NCDOT's road data is named for exit ${ex} and NCDOT's exit table has no such exit, so the exit number is taken as mile marker ${w.exit} (North Carolina numbers interstate exits by mile marker; the interchange can lie up to a mile from it); ` + o.how})));
      return f.length ? sum({found: f}) : {err: `No ramp NCDOT names "${route} Exit ${ex}" and no exit ${ex} in NCDOT's exit table${w.dir ? " on the " + w.dir.toLowerCase() + " carriageway" : ""}, and the signs do not place mile marker ${w.exit}.`}; }
    const have = [...new Set(RREF.exits.filter(e => e[6] === route && e[2]).map(e => e[2]))].sort((a, b) => parseInt(a) - parseInt(b));
    return {err: `NCDOT's exit table has no exit ${ex} on ${route}${have.length ? " (its exits: " + have.slice(0, 30).join(", ") + (have.length > 30 ? ", …" : "") + ")" : " (it numbers no exits on it)"}. Name the crossing road instead, for example "${route} at Main St".`}; }
  if (w.road) { const want = wdStreet(w.road), wr = w.roadRoute, mine = new Set(RW.ways.flatMap(x => x.rows));
    // a street's name as NCDOT spells it, or (when no piece has exactly that name) names that hold it as whole words ("Alexander
    // Dr" finds "S Alexander Dr"), said in the answer
    let loose = false;
    const named = (E, t, i) => { const sn = wdStreet(E.val(t, "StreetName", i)); return loose ? (" " + sn + " ").includes(" " + want + " ") : sn === want; };
    const keep = (E, t, i) => { const c = E.val(t, "RouteClass", i); if (link(c)) return false;
      if (wr) { const pr = pieceRoutes(E, t, i); return pr.some(x => x.label === wr) && !pr.some(x => x.label === route); }
      return named(E, t, i) && !(t === RW.ways[0].tab && mine.has(i)); };
    const found = [], hitsOf = new Map();
    for (const way of ways) hitsOf.set(way, await wdContacts(way, keep, 300));
    if (!wr && ![...hitsOf.values()].some(h => h.length)) { loose = true; for (const way of ways) hitsOf.set(way, await wdContacts(way, keep, 300)); }
    const E = await openStore();
    for (const way of ways) { const hits = hitsOf.get(way);
      hits.slice(0, 4).forEach(h => { const ex = exitNear(h.rid, h.lrs, route, 0.75, w.road, wr), place = "at " + w.road + (ex ? " (exit " + ex[2] + ")" : ""), sn = String(E.val(E.segs, "StreetName", h.row) || "").trim();
        found.push(mk(h, `where ${w.road}${loose && sn ? ` (NCDOT's name: ${sn})` : ""} meets the carriageway (${Math.round(h.d)} ft away in NCDOT's road data)` + (ex ? `; NCDOT's exit table: exit ${ex[2]}, ${ex[3] || "no name"}, ${Math.abs(ex[1] - h.lrs).toFixed(2)} mi away` : ""), way.dir, place)); }); }
    // no road of that name: a town or a place an exit is signed for ("US-70 Bypass near Clayton")
    if (!found.length && !wr) { const rows = RREF.exits.filter(e => e[6] === route && e[2] && exitNames(e, w.road) && ways.some(x => x.rids.has(e[0])));
      rows.forEach(e => ways.filter(x => x.rids.has(e[0])).forEach(x => found.push(mk({rid: e[0], ri: MM_IDX.get(e[0]), lrs: e[1], against: x.rids.get(e[0])}, `no road named "${w.road}" meets ${route}; NCDOT's exit table signs exit ${e[2]} for it (${e[3]}): its point on the county route`, x.dir, "at exit " + e[2] + " (" + w.road + ")")))); }
    if (!found.length) return {err: `No ${wr ? "piece of " + wr : `road named "${w.road}"`} comes within 300 ft of ${route}${w.dir ? " " + DIR_ABBR[w.dir] : ""} in the stored network${wr ? "" : ", and no exit on it is signed for it"}. Check the spelling, or click the place on the map.`};
    return sum({found}); }
  return {err: `Say where on ${route}: a mile marker, an exit or a road, for example "${route}${w.dir ? " " + DIR_ABBR[w.dir] : ""} at Main St".`}; }
async function incWords() { const t = $("incwords").value; $("incgo").disabled = true; INC_FOUND = []; if (!t.trim()) { incMsg("Type the location, for example NC-540 at NC-54, I-440 EB at Wade Ave or US-1 N exit 98."); return; }
  incMsg("Reading…"); const r = await placeWords(t).catch(e => ({err: e.message}));
  if (r.err) { incMsg(esc(r.err)); return; } INC_FOUND = r.found; incShow(r.note); }
