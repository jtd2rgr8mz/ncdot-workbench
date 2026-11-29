// Paste into the browser console of the workbench page (needs network access to NCDOT), then press Enter.
// For each scenario it loads the live network, then answers No to every deciding question in turn (breadth-first,
// the same way the workbench's own search builds rounds) and records every deciding question that appears,
// with the roads/ramp names and the bridges within 300 ft from the page's own bridge layer.
// It does NOT answer anything: the "answer" field is left null. Downloads questions_all_scenarios.json.
(async (SCENARIOS = [2,3,4,5,6,7,8,9,10], loader = null, MAX_MS = 120000, MAX_STATES = 30000) => {
  const t = window.__t, out = [], report = [];
  const load = loader || (async id => { document.getElementById('sc').value = String(id - 1); await t.loadLive(); });
  for (const id of SCENARIOS) {
    try { await load(id); } catch (e) { report.push({s: id, error: String(e)}); continue; }
    const G = t.G; if (!G || !G.edges || G.scen.id !== id) { report.push({s: id, error: 'network did not load'}); continue; }
    const byI = new Map(G.edges.map(e => [e.i, e])), byK = new Map(G.nodes.map(n => [String(n.k), n]));
    const ref = e => [e.rn || '', e.sn || ''];
    const near = n => (G.bridgeSplits || []).map(b => ({b, ft: Math.round(Math.hypot(b.at[0] - n.p[0], b.at[1] - n.p[1]))})).filter(x => x.ft <= 300)
      .map(x => ({bridge: String(x.b.nbr), ft: x.ft, carried: x.b.carried, with: x.b.with, over: x.b.over, rampsBelow: x.b.rampsBelow, also: x.b.also}));
    const run = S => { t.answers.clear(); S.forEach(i => t.answers.set(i, 'no')); t.runSearch(); return t.RESULT; };
    const Q = new Map(), seen = new Set(['']), t0 = Date.now(); let frontier = [new Set()], states = 0, cut = false;
    while (frontier.length && !cut) { const next = [];
      for (const S of frontier) { const R = run(S); states++;
        const ids = new Set(); (R.courses || []).forEach(c => c.qs.filter(q => q.dq).forEach(q => { ids.add(q.id); if (!Q.has(q.id)) Q.set(q.id, {text: q.text, first: S.size}); }));
        for (const q of ids) { if (S.has(q)) continue; const N = new Set(S); N.add(q); const k = [...N].sort().join(' ; '); if (!seen.has(k)) { seen.add(k); next.push(N); } }
        if (Date.now() - t0 > MAX_MS || states >= MAX_STATES) { cut = true; break; } }
      frontier = next; await new Promise(r => setTimeout(r, 0)); }
    t.answers.clear(); t.runSearch();
    for (const [qid, info] of Q) { let leaving, joining, node;
      if (qid.startsWith('m:')) { const [nk, a, b] = qid.slice(2).split('|'); node = byK.get(nk); leaving = ref(byI.get(+a)); joining = ref(byI.get(+b)); }
      else { const [, ei, nk] = qid.split(':'); node = byK.get(nk); leaving = ref(byI.get(+ei)); joining = null; }
      out.push({s: id, id: qid, kind: qid[0] === 'm' ? 'turn' : 'ramp-direction', q: info.text, leaving, joining, near: near(node), answer: null, appears_after_prior_Nos: info.first}); }
    report.push({s: id, questions: Q.size, states, timeboxed: cut});
  }
  console.table(report);
  const blob = new Blob([JSON.stringify({report, questions: out}, null, 1)], {type: 'application/json'}), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'questions_all_scenarios.json'; document.body.appendChild(a); a.click(); a.remove();
  return {report, count: out.length};
})();
