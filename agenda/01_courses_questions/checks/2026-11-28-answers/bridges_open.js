const {chromium} = require('playwright'), path = require('path'), fs = require('fs');
const [page_, netdir] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  const out = [];
  for (let i = 1; i <= 10; i++) {
    const raw = fs.readFileSync(path.join(netdir, `s${String(i).padStart(2, '0')}.json`), 'utf8');
    out.push(...await p.evaluate(raw => { const t = window.__t, r = JSON.parse(raw); t.answers.clear(); AUTO.clear(); t.useGraph(t.graphFromFeatures(r, "file"), "file"); t.runSearch();
      const seen = new Map(); t.RESULT.courses.forEach(c => c.qs.filter(q => q.dq && q.ev && !q.ev.ok).forEach(q => seen.set(q.id, q)));
      return [...seen.values()].map(q => { const ev = q.ev, P = ev.node.p;
        const near = G.bridgeSplits.map(x => Object.assign({ft: Math.round(Math.hypot(x.at[0] - P[0], x.at[1] - P[1]))}, x)).filter(x => x.ft < 300)
          .map(x => ({bridge: x.nbr, ft: x.ft, carried: x.carried, with: x.with, over: x.over, rampsBelow: x.rampsBelow, also: x.also}));
        return {s: r.scenId, q: q.text.slice(0, 70), leaving: [ev.A.rn, ev.A.sn], joining: ev.B ? [ev.B.rn, ev.B.sn] : null, near}; }); }, raw));
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
