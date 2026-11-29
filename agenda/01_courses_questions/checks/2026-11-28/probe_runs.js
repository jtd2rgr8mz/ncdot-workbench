const {chromium} = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(process.argv[2]));
  await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  const out = await p.evaluate(() => {
    const t = window.__t, G = t.G, runs = roadRuns(), R = t.RESULT;
    const shapes = {}; runs.forEach(r => shapes[r.shape] = (shapes[r.shape] || 0) + 1);
    const runsAt = k => runs.filter(r => r.edges.some(e => e.u.k === k || e.v.k === k)).map(r => {
      const ends = new Map(); r.edges.forEach(e => [e.u, e.v].forEach(n => ends.set(n.k, (ends.get(n.k) || 0) + 1)));
      return `${r.id} ${r.rn}|${r.sn} (${r.shape}, ${ends.get(k) === 1 ? "ends here" : "passes through"})`; });
    const qs = R.courses.map((c, i) => ({course: i + 1, miles: +(c.len / 5280).toFixed(2), qs: c.qs.map(q => {
      const o = {id: q.id.slice(0, 2), decides: q.dq, text: q.text};
      if (q.id.startsWith('m:')) { const [k, ea, eb] = q.id.slice(2).split('|'), A = G.edges.find(x => x.i === +ea), B = G.edges.find(x => x.i === +eb), ra = G.runOf.get(A), rb = G.runOf.get(B);
        const where = (r, k) => { const d = new Map(); r.edges.forEach(e => [e.u, e.v].forEach(n => d.set(String(n.k), (d.get(String(n.k)) || 0) + 1))); return d.get(k) === 1 ? "ends here" : "passes through"; };
        o.from = ra && `${ra.id} ${ra.rn}|${ra.sn} (${ra.shape}, ${where(ra, k)})`; o.to = rb && `${rb.id} ${rb.rn}|${rb.sn} (${rb.shape}, ${where(rb, k)})`;
        o.allRunsAtJunction = runs.filter(r => r.edges.some(e => String(e.u.k) === k || String(e.v.k) === k)).length; }
      if (q.id.startsWith('e:')) { const ei = +q.id.split(':')[1], e = G.edges.find(x => x.i === ei), r = G.runOf.get(e);
        o.rampRun = r ? `${r.id} ${r.rn}|${r.sn} (${r.shape})` : null; o.nameSaysTo = !!(r && / To /.test(r.sn)); }
      return o; })}));
    return {edges: G.edges.length, runs: runs.length, shapes, firstRun: runs[0] && [runs[0].id, runs[0].rn, runs[0].sn, runs[0].edges.length, runs[0].ft], qs};
  });
  await p.click('button[data-tab="data"]').catch(() => {});
  const panel = await p.evaluate(() => !!document.getElementById('runSel'));
  console.log(JSON.stringify({...out, dataTabHasRunPicker: panel, errs}, null, 1));
  await b.close();
})();
