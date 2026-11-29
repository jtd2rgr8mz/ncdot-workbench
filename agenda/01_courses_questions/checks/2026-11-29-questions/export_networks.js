// Paste into the browser console (needs network access to NCDOT), then press Enter. Same frame rule as export_questions.js.
// Exports each scenario's network so the one-way direction check can be run on every question: nodes [key, x, y] and
// edges {i, u, v, L, c, rn, sn, one, rf} (u and v are node keys; one = 1 when drawn one-way from u to v). Downloads networks_all_scenarios.json.
(async (SCENARIOS = [2,3,4,5,6,7,8,9,10], loader = null) => {
  const findWin = () => { if (window.__t) return window; for (const f of document.querySelectorAll('iframe')) { try { if (f.contentWindow && f.contentWindow.__t) return f.contentWindow; } catch (e) {} } return null; };
  const W = findWin(); if (!W) { console.error('Workbench not found: window.__t is not in this context or any same-origin frame. Switch the console context to the workbench frame and paste again.'); return null; }
  const t = W.__t, nets = [], report = [];
  const load = loader || (async id => { W.document.getElementById('sc').value = String(id - 1); await t.loadLive(); });
  for (const id of SCENARIOS) {
    try { await load(id); } catch (e) { report.push({s: id, error: String(e)}); continue; }
    const G = t.G; if (!G || !G.edges || G.scen.id !== id) { report.push({s: id, error: 'network did not load'}); continue; }
    nets.push({s: id, nodes: G.nodes.map(n => [String(n.k), n.p[0], n.p[1]]),
      edges: G.edges.map(e => ({i: e.i, u: String(e.u.k), v: String(e.v.k), L: e.L, c: e.c, rn: e.rn || '', sn: e.sn || '', one: e.one ? 1 : 0, rf: e.rf}))});
    report.push({s: id, nodes: G.nodes.length, edges: G.edges.length});
  }
  console.table(report);
  const blob = new W.Blob([JSON.stringify({report, networks: nets})], {type: 'application/json'}), a = W.document.createElement('a');
  a.href = W.URL.createObjectURL(blob); a.download = 'networks_all_scenarios.json'; W.document.body.appendChild(a); a.click(); a.remove();
  return report;
})();
