// ---------- the turn rule ----------
const camNear = p => { let b = null, bd = 1e9; G.cams.forEach(c => { const d = Math.hypot(c.p[0] - p[0], c.p[1] - p[1]); if (d < bd) { bd = d; b = c; } }); return bd <= 1000 ? {name: b.name, ft: Math.round(bd)} : null; };
const signFor = exitM => G.dms.filter(d => d.side !== "other" && d.m <= exitM).sort((a, b) => b.m - a.m)[0] || null;
const ident = e => link(e.c) ? "ramp" : (e.rf === 1 ? "fwy" : (e.rn || e.sn || "?"));
const orient = (e, from) => from === e.u ? e.pts : e.pts.slice().reverse();
const nm = e => link(e.c) ? "ramp" + (e.sn ? " (" + e.sn + ")" : "") : (e.sn || e.rn) + (e.rn && e.rn !== e.sn ? " [" + e.rn + "]" : "");
function turnAt(a, aFrom, b, bFrom) {     // null if not a turn, else {dir}
  if (!(surf(a.c) || surf(b.c)) || (link(a.c) && link(b.c))) return null;
  const pa = orient(a, aFrom), pb = orient(b, bFrom);
  const h1 = Math.atan2(pa[pa.length - 1][1] - pa[pa.length - 2][1], pa[pa.length - 1][0] - pa[pa.length - 2][0]), h2 = Math.atan2(pb[1][1] - pb[0][1], pb[1][0] - pb[0][0]);
  let ang = h2 - h1; while (ang > Math.PI) ang -= 2 * Math.PI; while (ang < -Math.PI) ang += 2 * Math.PI; const deg = ang * 180 / Math.PI;
  const sameRoute = ident(a) === ident(b), sameStreet = !!a.sn && a.sn === b.sn, straight = Math.abs(deg) < 30;
  if (sameStreet && (sameRoute || straight) && Math.abs(deg) <= 150) return null;   // same street: following it, or a route-number change; turning back on it is a U-turn
  if (sameRoute && straight) return null;                   // same route carrying straight on under a new street name
  return {dir: Math.abs(deg) < 30 ? "continue straight" : Math.abs(deg) > 150 ? "make a U-turn" : deg > 0 ? "turn left" : "turn right"}; }
// How a turn is worded (1.9.20). turnAt reads the two line pieces that touch the junction, and where a road and a ramp part or
// join NCDOT draws both nearly in line, so it says "continue straight" for a ramp that leaves or joins at the side. Here the
// side is read from the other piece of the same road: a ramp leaving a road is compared with where that road goes on, a ramp
// joining a road with where that road comes from, up to 150 ft from the junction. "Bear right" is true of a turn lane and of a
// merge alike; NCDOT's lines do not tell the two apart. With no such road piece (a ramp straight across a junction) or no clear
// side the wording stays "continue straight". Whether it is a turn at all is turnAt's alone, so the search and its counts are not touched.
const SIDE_FT = 150, SIDE_MIN_DEG = 2, SIDE_LINE_DEG = 45;
const edgesAt = n => { const M = G._at || (G._at = G.edges.reduce((m, e) => { [e.u, e.v].forEach(k => (m.get(k) || m.set(k, []).get(k)).push(e)); return m; }, new Map())); return M.get(n) || []; };
const alongFrom = (pts, ft) => { let left = ft; for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy); if (l >= left && l) return [pts[i - 1][0] + dx * left / l, pts[i - 1][1] + dy * left / l]; left -= l; } return pts[pts.length - 1]; };
function moveAt(a, aFrom, b, bFrom) {
  const t = turnAt(a, aFrom, b, bFrom); if (!t || t.dir !== "continue straight" || link(a.c) === link(b.c)) return t;
  const n = bFrom, off = link(b.c), ramp = off ? b : a, road = off ? a : b, away = (e, ft) => { const p = alongFrom(orient(e, n), ft); return Math.atan2(p[1] - n.p[1], p[0] - n.p[0]); };
  const deg = (x, y) => { let d = (x - y) * 180 / Math.PI; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
  // the road's other piece here: it must be open to traffic going on (ramp leaving) or coming in (ramp joining), and in line with the road
  const line = away(road, SIDE_FT) + Math.PI, others = edgesAt(n).filter(e => e !== a && e !== b && e.u !== e.v && !link(e.c) && (!e.one || (off ? e.u === n : e.v === n)))
    .map(e => ({e, d: Math.abs(deg(away(e, SIDE_FT), line))})).filter(x => x.d <= SIDE_LINE_DEG).sort((x, y) => x.d - y.d);
  if (!others.length) return t;
  const o = others[0].e, ft = Math.min(SIDE_FT, ramp.L, o.L), d = deg(away(ramp, ft), away(o, ft)) * (off ? 1 : -1);   // looking along the travel: left is positive
  return Math.abs(d) < SIDE_MIN_DEG ? t : {dir: d > 0 ? "bear left" : "bear right"}; }

