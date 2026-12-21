// ---------- the course search: every course that passes the rules and that no other course beats on every measure ----------
// The class a course starts and ends on: the interstate's "1", or for another route (1.9.17) "1" where it is a freeway and
// "1s" where it is a surface road (07_graph_source_2.js, anyRoute)
const CWC = () => (G && G.cwC) || "1";
function search(bans) {
  const {src, dst} = G, cnt = {closed: 0, opposite: 0, rampOnly: 0, earlyRejoin: 0, leftAgain: 0, twice: 0, reviewer: 0, cap: 0, beaten: 0};
  const banned = (l, e) => bans.has("e:" + e.i + ":" + l.node.k) || (l.e && bans.has("m:" + l.node.k + "|" + l.e.i + "|" + e.i));
  const step = (l, e, count) => {             // the rules; false if the move is ruled out
    if (e.closed) { if (count) cnt.closed++; return false; }
    if (e.rf === 2) { if (count) cnt.opposite++; return false; }
    if (!allowed(l.c, e.c)) { if (count) cnt.rampOnly++; return false; }
    if (e.rf === 1 && l.exited && e.beg < G.lrs + G.close - 1e-6) { if (count) cnt.earlyRejoin++; return false; }
    if (l.rejoined && e.rf !== 1) { if (count) cnt.leftAgain++; return false; }   // back on past the closure: no second exit
    if (banned(l, e)) { if (count) cnt.reviewer++; return false; }
    return true; };
  // 1. the shortest course, to set the length cap
  const dist = new Map(), K = l => l.node.k + "|" + l.c + "|" + l.exited + "|" + !!l.rejoined + "|" + (l.e ? l.e.i : ""), h0 = Heap(); h0.push(0, {node: src, c: CWC(), exited: false, e: null});
  let shortest = null;
  while (h0.size) { const [d, l] = h0.pop(); const kk = K(l); if (d > (dist.get(kk) ?? Infinity)) continue; dist.set(kk, d);
    if (l.node === dst && l.c === CWC() && l.exited) { shortest = d; break; }
    for (const {e, to} of l.node.out) { if (!step(l, e, false)) continue; const n = {node: to, c: e.c, exited: l.exited || e.rf !== 1, rejoined: l.rejoined || (l.exited && e.rf === 1), e}; const nd = d + e.L, k2 = K(n);
      if (nd < (dist.get(k2) ?? Infinity)) { dist.set(k2, nd); h0.push(nd, n); } } }
  if (shortest == null) return {courses: [], cnt, cap: 0, none: true, labels: 0};
  const cap = shortest * G.capF;
  // 2. all courses that no other course beats on every measure (multi-measure label search)
  // a beats b when it is no worse on every measure; distances are compared exactly (the 0.05 mi equivalence applies only
  // when courses are put in order, below); secondary-route miles is not a measure
  const dom = (a, b) => a.len <= b.len && a.turns <= b.turns && a.unc <= b.unc && a.ns <= b.ns && (a.hs ? 0 : 1) <= (b.hs ? 0 : 1);
  const states = new Map(), out = [], h = [];
  const push = l => { h.push(l); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p].len <= h[i].len) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < h.length && h[a].len < h[m].len) m = a; if (b < h.length && h[b].len < h[m].len) m = b; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; };
  push({len: 0, turns: 0, sec: 0, unc: 0, ns: 0, hs: false, node: src, c: CWC(), rn: "fwy", exited: false, prev: null, e: null, exitM: null});
  let labels = 0, limit = false;
  while (h.length) { const l = pop(); if (++labels > LABEL_LIMIT) { limit = true; break; }
    const sk = l.node.k + "|" + (l.e ? l.e.i : "") + "|" + l.exited + "|" + !!l.rejoined; const set = states.get(sk) || [];
    if (set.some(x => dom(x, l))) { cnt.beaten++; continue; } set.push(l); states.set(sk, set);
    if (l.node === dst && l.c === CWC() && l.exited) { out.push(l); continue; }
    for (const {e, to} of l.node.out) { if (!step(l, e, true)) continue;
      const n = {len: l.len + e.L, turns: l.turns, sec: l.sec + (e.c === "4" ? e.L : 0), unc: l.unc, ns: l.ns, hs: l.hs || surf(e.c), node: to, c: e.c, rn: ident(e), exited: l.exited, rejoined: l.rejoined || (l.exited && e.rf === 1), prev: l, e, exitM: l.exitM};
      if (n.len > cap) { cnt.cap++; continue; }
      { let x = l, again = false; for (; x; x = x.prev) if (x.node === to) { again = true; break; } if (again) { cnt.twice++; continue; } }   // a course passes each junction once
      if (!l.exited && e.rf !== 1) { n.exited = true; n.exitM = l.e ? l.e.end : G.lrs - G.up; n.ns = signFor(n.exitM) ? 0 : 1; }
      if (l.e && turnAt(l.e, l.prev.node, e, l.node)) { n.turns++; if (!camNear(l.node.p)) n.unc++; }
      const there = states.get(to.k + "|" + e.i + "|" + n.exited + "|" + !!n.rejoined); if (there && there.some(x => dom(x, n))) { cnt.beaten++; continue; }
      push(n); } }
  const front = out.filter(a => !out.some(b => b !== a && dom(b, a) && !dom(a, b)));
  // 3. same exit, same main roads, same re-entry = one course
  const groups = new Map(); front.forEach(l => { const c = describe(l); const g = groups.get(c.sig); if (g) g.push(c); else groups.set(c.sig, [c]); });
  // Within one course the best variant shows. Courses are then ranked in this order: (1) a message sign upstream of
  // the exit; (2) added distance, courses within 0.05 mi of each other counting as equal, applied as groups from the
  // shortest (a pairwise 0.05 mi test is not transitive); (3) fewer turns; (4) fewer turns without a camera; then distance.
  const best = (a, b) => (a.ns - b.ns) || (a.turns - b.turns) || (a.unc - b.unc) || (a.len - b.len);
  const reps = [...groups.values()].map(g => { g.sort(best); return Object.assign(g[0], {variants: g.length}); });
  const courses = []; for (const sig of [0, 1]) { const pool = reps.filter(c => c.ns === sig).sort((a, b) => a.len - b.len);
    while (pool.length) { const lim = pool[0].len + 264 + 1e-6, grp = pool.filter(c => c.len <= lim); pool.splice(0, grp.length); grp.sort((a, b) => (a.turns - b.turns) || (a.unc - b.unc) || (a.len - b.len)); courses.push(...grp); } }
  return {courses, cnt, cap, shortest, labels, limit, frontSize: front.length};
}
// A course's legs, actions, and the questions the loaded network can't settle (12b_answer_questions.js then looks them up)
const pieceKey = e => /^\d{11}$/.test(e.rid || "") && e.mp0 != null && e.mp1 != null ? e.rid + ":" + (+e.mp0).toFixed(4) + "-" + (+e.mp1).toFixed(4) : "?" + e.i;
function describe(l) {
  const steps = []; for (let x = l; x && x.e; x = x.prev) steps.unshift({e: x.e, from: x.prev.node, to: x.node});
  const i0 = steps.findIndex(s => s.e.rf !== 1); let i1 = steps.length - 1; while (steps[i1].e.rf === 1) i1--;
  const mid = steps.slice(i0, i1 + 1);
  const legs = []; mid.forEach(s => { const n = nm(s.e), g = legs[legs.length - 1]; if (g && g.nm === n) { g.L += s.e.L; g.steps.push(s); } else legs.push({nm: n, L: s.e.L, c: s.e.c, steps: [s]}); });
  // signature: main roads (0.25 mi or more, not ramps), consecutive repeats merged
  const roads = []; let cur = null; mid.forEach(s => { if (link(s.e.c)) return; const r = s.e.rn || s.e.sn; if (cur && cur.r === r) { cur.L += s.e.L; cur.names.add(s.e.sn); } else { cur = {r, L: s.e.L, names: new Set([s.e.sn])}; roads.push(cur); } });
  const mainR = roads.filter(r => r.L >= 1320), main = mainR.map(r => r.r).filter((r, i, a) => i === 0 || a[i - 1] !== r);
  const mainNames = mainR.map(r => [...r.names].filter(Boolean).join(" / ") || r.r).filter((r, i, a) => i === 0 || a[i - 1] !== r);
  const sig = steps[i0].from.k + "|" + main.join(">") + "|" + steps[i1].to.k;
  const qs = [], acts = [];
  // turn questions: the same turns the search counted
  for (let i = 1; i < steps.length; i++) { const a = steps[i - 1], b = steps[i], t = turnAt(a.e, a.from, b.e, b.from); if (!t) continue;
    const node = a.to, cam = camNear(node.p), from = link(a.e.c) ? "the ramp" + (a.e.sn ? " (" + a.e.sn + ")" : "") : (a.e.sn || a.e.rn), to = link(b.e.c) ? "the ramp" + (b.e.sn ? " (" + b.e.sn + ")" : "") : (b.e.sn || b.e.rn);
    qs.push({id: "m:" + node.k + "|" + a.e.i + "|" + b.e.i, dq: true, p: node.p, cam, key: "m:|" + pieceKey(a.e) + "|" + pieceKey(b.e), ctx: {a: a.e, aFrom: a.from, b: b.e, bFrom: b.from, node, dir: t.dir},
      text: `Can traffic on ${from} ${t.dir} onto ${to} here?`, why: link(a.e.c) || link(b.e.c) ? "Ramp terminal: whether this movement is allowed is not in the data." : "The data shows the two roads meeting; it does not say whether they cross at grade or whether this movement is allowed."}); }
  // ramps between the exit ramp and the re-entry ramp: one question per ramp, direction assumed from how NCDOT drew it
  const chains = []; mid.forEach((s, i) => { if (!link(s.e.c)) return; const last = chains[chains.length - 1]; if (last && last.end === i - 1) { last.steps.push(s); last.end = i; } else chains.push({start: i, end: i, steps: [s]}); });
  chains.forEach(ch => { if (ch.steps.some(s => G.cwNodes.has(s.from) || G.cwNodes.has(s.to))) return;   // the exit and re-entry ramps run off and onto the carriageway
    const prev = mid[ch.start - 1], next = mid[ch.end + 1], names = [...new Set(ch.steps.map(s => s.e.sn).filter(Boolean))], mp = ch.steps[Math.floor(ch.steps.length / 2)].e.pts;
    const p = mp[Math.floor(mp.length / 2)];
    qs.push({id: "e:" + ch.steps[0].e.i + ":" + ch.steps[0].from.k, dq: true, p, cam: camNear(p), key: "e:|" + pieceKey(ch.steps[0].e), ctx: {steps: ch.steps},
      text: `Does the ramp ${names.length ? "(" + names.join(" / ") + ") " : ""}carry traffic from ${prev ? (prev.e.sn || prev.e.rn) : "?"} toward ${next ? (next.e.sn || next.e.rn) : "?"}?`, why: "Ramp direction is taken from how NCDOT drew the segments; on ramps that hasn't been checked."}); });
  const dms = signFor(l.exitM);
  if (dms) acts.push(`Warn approaching traffic on ${dms.name} (${dms.descr || "no description"})${dms.side === "unclear" ? ": which carriageway it faces is unclear" : ""}.`);
  else qs.push({id: "c:sign|" + l.exitM, dq: false, ctx: {exitM: l.exitM}, text: "No message sign was found upstream of the exit on the affected carriageway. Is there another way to warn approaching traffic?", why: "Inventory only; portable signs and live status aren't in it."});
  const secRoads = [...new Set(mid.filter(s => s.e.c === "4").map(s => s.e.sn || s.e.rn))];
  qs.push({id: "c:truck|" + sig, dq: false, ctx: {pieces: mid.map(s => s.e), secRoads}, text: `Is this course suitable for trucks? Secondary roads used: ${secRoads.join(", ") || "none"}.`, why: "Posted restrictions, truck ordinances and low clearances (NCDOT's 2021 routing source) are looked up; turn radii are not in NCDOT's data and temporary work zone limits are not read. A no means trucks need another course; it doesn't remove this one."});
  // No signal-retiming question since 1.9.8: signal plans and timing are out of the project's scope (Austin, 4 Dec 2026, L35).
  return {sig, len: l.len, turns: l.turns, sec: l.sec, unc: l.unc, ns: l.ns, legs, steps, qs, acts, exitM: l.exitM, dms, main, mainNames, exitName: legs[0].nm, reName: legs[legs.length - 1].nm};
}

