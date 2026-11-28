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

