// ---------- incident plan: message signs and cameras ----------
// Signs: on the affected route, every counted sign on the affected carriageway that traffic heading for the incident
// passes within SIGN_ROUTE_MI miles before it; on other primary roads, every sign from which traffic can drive onto that
// stretch of the affected carriageway within SIGN_ADJ_MI miles (ramps included, one-way directions kept, measured along
// the road). The search runs backward from the affected carriageway against the direction of travel.
const SIGN_ROUTE_MI = 20, SIGN_ADJ_MI = 10, SIGN_NEAR_FT = 300, SIGN_TIE_FT = 40, PRIMARY = new Set(["1", "2", "3", "80", "81", "82"]);
function projOn(p, e) { let bd = 1e12, ba = 0, acc = 0;
  for (let i = 1; i < e.pts.length; i++) { const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, sl = Math.sqrt(l2);
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2)), d = Math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]); if (d < bd) { bd = d; ba = acc + t * sl; } acc += sl; }
  return {d: bd, a: ba, L: acc || 1}; }
// Direction words are of three kinds, and only one kind can make a clash (14 Dec 2026):
//   route evidence: which carriageway a record belongs to. For a sign, the letter after the milepost in its name
//     (I540-2.6E, I885-11.5N) and a direction word right after its own route at the start of its description, or after
//     that route's milepost ("I-40 EB MM 291", "I-95 @ mm 09 NB"). For a road, a direction word right after its own
//     route at the start of a mainline name ("I 40 EB", "NC 540 Hwy SB"), and for interstate, US and NC routes the
//     RouteID's direction digit where it names one (4 Southbound, 6 Westbound; 0 and 8 can mean north or east, so they
//     say nothing here).
//   movement evidence: a ramp's name, or a name with "To" in it, says where the movement leads or which side of an
//     interchange it serves ("Aviation Pkwy To I 540 Ramp EB", "I 40 Exit 293 Ramp WB"), not the direction of the
//     piece the sign stands beside. Not compared.
//   interchange notes: words about another road in a sign's description ("NC540 @ MM 68.7 (S of NC 54 SB)",
//     "I-40 EB @ E of 440"). Not compared.
// Only route evidence against route evidence makes a clash (before 14 Dec every NB/SB/EB/WB word counted).
const dirWord = d => String(d).toUpperCase() + "B";
const ROUTE_HEAD = "^\\s*(?:I|US|NC|SR)\\s*-?\\s*\\d+[A-Z]?(?:\\s+(?:Hwy|Highway|Bus|Byp|Alt|Toll))?";
const SIGN_OWN = new RegExp(ROUTE_HEAD + "\\s+(?:@\\s*)?(?:mm\\s*[\\d.]+\\s*)?([NSEW])B\\b", "i");
const ROAD_OWN = new RegExp(ROUTE_HEAD + "\\s+([NSEW])B\\s*$", "i");
const signDirs = d => { const out = [...String(d.name || "").matchAll(/-\d+(?:\.\d+)?([NSEW])(?![A-Za-z0-9])/g)].map(m => m[1] + "B"), m = SIGN_OWN.exec(String(d.descr || ""));
  if (m) out.push(dirWord(m[1])); return [...new Set(out)]; };
const roadDirs = e => { const r = String(e.rid || ""), out = [];
  if (link(e.c)) return out;                                     // a ramp: its name is movement evidence
  [e.sn, e.rn].forEach(n => { n = String(n || ""); if (/\bTo\b/i.test(n)) return; const m = ROAD_OWN.exec(n); if (m) out.push(dirWord(m[1])); });
  if (/^[123]\d{10}$/.test(r)) { if (r[2] === "4") out.push("SB"); if (r[2] === "6") out.push("WB"); } return [...new Set(out)]; };
const OPPOSITE = {NB: "SB", SB: "NB", EB: "WB", WB: "EB"};
function dirClash(d, e) { const s = signDirs(d), r = roadDirs(e), c = s.find(x => r.includes(OPPOSITE[x]));
  return c ? "the sign's record says " + c + ", the road it sits on runs " + OPPOSITE[c] : null; }
function planSigns(g) {
  const lo = g.lrs - SIGN_ROUTE_MI, route = g.dms.filter(d => d.side !== "other" && d.m <= g.lrs + 1e-6 && d.m >= lo)
    .map(d => ({d, pos: "route", mi: g.lrs - d.m, unclear: d.side === "unclear"})).sort((a, b) => a.mi - b.mi);
  const taken = new Set(route.map(x => x.d));
  // backward search from the affected carriageway, upstream of the incident, over primary roads and ramps
  const into = new Map(), add = (n, x, from) => (into.get(n) || into.set(n, []).get(n)).push({x, from});
  g.edges.forEach(x => { if (x.rf === 1 || x.rf === 2 || !PRIMARY.has(x.c)) return; add(x.v, x, x.u); if (!x.one) add(x.u, x, x.v); });
  const joinM = new Map(); g.edges.forEach(e => { if (e.rf !== 1) return; [[e.u, e.beg], [e.v, e.end]].forEach(([n, m]) => { if (m <= g.lrs + 1e-6 && m >= lo) joinM.set(n, m); }); });
  // A path may not use both carriageways of one numbered route: that is a U-turn through an interchange, not a way onto the
  // route. Each state carries the one-way carriageways its path has used (class, qualifier and number from the RouteID, and
  // which side: inventory digits 0/8 or 4/6/9). A two-way segment carries both directions (on an undivided stretch the
  // inventory RouteID is the whole road), so it counts as neither side; ramps have their own numbers and are not counted.
  const side = x => { const r = String(x.rid || ""); if (!x.one || !/^[123]\d{10}$/.test(r)) return null; const k = r[0] + r[1] + r.slice(3, 8), i = "08".includes(r[2]);
    return {me: "<" + k + (i ? "i" : "o") + ">", opp: "<" + k + (i ? "o" : "i") + ">"}; };
  const LIM = SIGN_ADJ_MI * 5280, dist = new Map(), reach = new Map(), h = Heap(), K = (n, c, u) => n.k + "|" + c + "|" + u;
  const c0 = g.cwC || "1"; joinM.forEach((m, n) => { dist.set(K(n, c0, ""), 0); h.push(0, {n, c: c0, join: n, used: ""}); });
  while (h.size) { const [d, s] = h.pop(); if (d > (dist.get(K(s.n, s.c, s.used)) ?? Infinity)) continue;
    for (const {x, from} of into.get(s.n) || []) { if (!allowed(x.c, s.c)) continue;
      const sd = side(x); if (sd && s.used.includes(sd.opp)) continue;
      const used = sd && !s.used.includes(sd.me) ? s.used + sd.me : s.used;
      const r = reach.get(x); if (!r || d < r.d) reach.set(x, {d, end: s.n, join: s.join});
      const nd = d + x.L, kk = K(from, x.c, used); if (nd > LIM || nd >= (dist.get(kk) ?? Infinity)) continue; dist.set(kk, nd); h.push(nd, {n: from, c: x.c, join: s.join, used}); } }
  const cand = g.edges.filter(e => PRIMARY.has(e.c)), adjacent = [];
  g.dms.forEach(d => { if (taken.has(d)) return; let r = null, o = null;       // r: nearest road the search reached; o: nearest other road
    cand.forEach(e => { const q = projOn(d.p, e); if (q.d > SIGN_NEAR_FT + SIGN_TIE_FT) return; q.e = e; if (reach.has(e)) { if (!r || q.d < r.d) r = q; } else if (!o || q.d < o.d) o = q; });
    if (!r || r.d > SIGN_NEAR_FT || (o && r.d - o.d >= SIGN_TIE_FT)) return;
    const R = reach.get(r.e), along = (R.end === r.e.v ? r.L - r.a : r.a) * r.e.L / r.L, total = R.d + along; if (total > LIM) return;
    const tie = !!o && Math.abs(r.d - o.d) < SIGN_TIE_FT, clash = dirClash(d, r.e);
    adjacent.push({d, pos: "adjacent", mi: total / 5280, road: nm(r.e), joinMi: g.lrs - joinM.get(R.join), unclear: tie || !!clash,
      why: [tie ? "another road is as near" : "", clash].filter(Boolean).join("; ") || null}); });
  adjacent.sort((a, b) => a.mi - b.mi);
  return route.concat(adjacent); }
// Cameras no more than CAM_TIE_FT farther from the incident than the nearest one are equally near: each of them verifies
// (several views of the incident), and none of them is listed as a queue or downstream camera.
const CAM_TIE_FT = SIGN_TIE_FT;
function planCams(g) {
  const rf1 = g.edges.filter(e => e.rf === 1);
  const all = g.cams.map(c => { let b = {d: 1e12, m: 0}; rf1.forEach(e => { const q = projOn(c.p, e); if (q.d < b.d) b = {d: q.d, m: e.beg + (e.end - e.beg) * q.a / q.L}; });
    return {c, off: b.d, m: b.m, ft: Math.round(Math.hypot(c.p[0] - g.P[0], c.p[1] - g.P[1]))}; });
  const byFt = all.slice().sort((a, b) => a.ft - b.ft), verify = byFt[0] || null, also = verify ? byFt.slice(1).filter(x => x.ft - verify.ft <= CAM_TIE_FT) : [];
  const on = all.filter(x => x.off <= 500 && x !== verify && !also.includes(x));
  return {verify, also, queue: on.filter(x => x.m < g.lrs).sort((a, b) => b.m - a.m).map(x => Object.assign(x, {mi: g.lrs - x.m})),
    down: on.filter(x => x.m >= g.lrs).sort((a, b) => a.m - b.m).map(x => Object.assign(x, {mi: x.m - g.lrs}))[0] || null}; }
function plan() { const g = G; if (!g._plan) { const w = g.wide || g, rf1 = w.edges.filter(e => e.rf === 1), up = w.lrs - Math.min(...rf1.map(e => e.beg));
    g._plan = {signs: planSigns(w), cams: planCams(g), full: !!g.wide, upMi: +Math.min(up, SIGN_ROUTE_MI).toFixed(1), ends: !!g.wide && up < SIGN_ROUTE_MI - 0.05, taken: w.taken || null}; }
  return g._plan; }
const planTurns = () => { const c = RESULT && RESULT.courses[SEL]; return c ? c.qs.map((q, n) => ({n: n + 1, q})).filter(x => x.q.p) : []; };
// The wider download the sign rule needs: first the interstates around the incident, to trace the affected carriageway
// SIGN_ROUTE_MI miles back; then primary roads, ramps and message signs within SIGN_ADJ_MI miles of that stretch.
async function fetchWide(g, src) {
  src = src || LIVE;     // LIVE asks NCDOT; STORED (1.9.5) asks the network stored in this page the same questions
  const s = {rid: g.rid, lrs: g.lrsShown, against: g.scen && g.scen.against}, P = g.P, R = (SIGN_ROUTE_MI + 1) * 5280, fields = "RouteID,RouteName,StreetName,RouteClass,TravelDirection,BeginMp1,EndMp1";
  // an interstate is traced on the interstates at 60 ft, as before; another route (1.9.17) on its own class's roads at 15 ft,
  // with the Route2-Route6 slots, so its shared stretches are followed too
  const anyR = g.rid[0] !== "1", cls = g.rid[0];
  const ist = await src.roads([P[0] - R, P[1] - R, P[0] + R, P[1] + R].map(Math.round), anyR ? [...new Set([cls, "1", "2", "3"])] : ["1"], anyR ? 15 : 60, anyR ? fields + "," + ALT_FIELDS : fields);
  const grid = new Map(), node = p => { const gx = Math.floor(p[0] / 6), gy = Math.floor(p[1] / 6);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const n of grid.get((gx + dx) + "," + (gy + dy)) || []) if (Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) <= 6) return n;
    const n = {p}, k = gx + "," + gy; (grid.get(k) || grid.set(k, []).get(k)).push(n); return n; };
  const loose = []; ist.forEach(f => { const pts = f.geometry && f.geometry.paths && f.geometry.paths[0], a = f.attributes; if (!pts || pts.length < 2) return;
    loose.push({u: node(pts[0]), v: node(pts[pts.length - 1]), L: plen(pts), c: anyR ? String(a.RouteClass) : "1", one: a.TravelDirection === "One-way", rid: String(a.RouteID), alt: anyR ? altRoutes(a) : undefined, mp0: a.BeginMp1, mp1: a.EndMp1, pts}); });
  loose.forEach((e, i) => { e.i = i; }); joinCountyLines(loose);
  const cw = carriageway(loose, s, SIGN_ROUTE_MI, 0.5, 0); if (!cw) throw new Error("the segment holding the incident is not among the " + (anyR ? "roads" : "interstates") + " downloaded");
  const sp = [P]; cw.pos.forEach((x, e) => { if (x + e.L >= -(SIGN_ROUTE_MI + 0.3) * 5280 && x <= 2640) sp.push(...e.pts); });
  const pad = (SIGN_ADJ_MI + 0.3) * 5280, xs = sp.map(q => q[0]), ys = sp.map(q => q[1]), box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad].map(Math.round);
  const segs = await src.roads(box, ["1", "2", "3", "80", "81", "82"].concat(cls === "4" ? ["4"] : []), 15, anyR ? fields + "," + ALT_FIELDS : fields);
  const devs = (await src.devs(box, true)).filter(f => f.attributes.DeviceType === "DMS");
  return graphFromFeatures({scenId: g.scen.id, lrs: s.lrs, lrsSource: g.lrsSource, box: 0, up: SIGN_ROUTE_MI, down: 0.5, taken: src.taken(),
    main: segs.filter(f => f.attributes.RouteID === s.rid), segs, devs}, "wide"); }
async function loadWide(src) { const g = G; if (!g || g.wide || g.wideState === "loading") return; g.wideState = "loading"; if (TAB === "plan") render();
  log("--- signs to " + SIGN_ROUTE_MI + " mi on the route / " + SIGN_ADJ_MI + " mi on feeding roads" + (src === STORED ? ", from the stored network" : ""));
  try { let w; try { w = await fetchWide(g, src); }
    catch (e) { if (src === STORED) throw e; log("ERROR (signs, live) " + e.message + "; the sign area is taken from the network stored in the page instead"); w = await fetchWide(g, STORED); }
    g.wide = w; g._plan = null; g.wideState = "done"; if (G === g && autoSync()) { rerunFromAuto(g); return; }
    log("sign area: " + w.edges.length + " segments, " + w.dms.length + " message signs; carriageway traced " + w.cw.upMi + " mi upstream (" + w.cw.rids.join(" → ") + ")" + (w.cw.short ? "; it ends inside the window" : ""));
  } catch (e) { g.wideState = "failed"; log("ERROR (signs) " + e.message); }
  if (G === g && (TAB === "courses" || TAB === "data")) render(); }

