const {chromium} = require('playwright'), path = require('path'), fs = require('fs');
const [page_, netdir] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  const rows = [];
  for (let i = 1; i <= 10; i++) {
    const raw = fs.readFileSync(path.join(netdir, `s${String(i).padStart(2, '0')}.json`), 'utf8');
    rows.push(await p.evaluate(raw => { const t = window.__t, r = JSON.parse(raw); t.answers.clear(); AUTO.clear(); t.useGraph(t.graphFromFeatures(r, "file"), "file"); t.runSearch();
      const seen = new Map(); t.RESULT.courses.forEach(c => c.qs.filter(q => q.dq).forEach(q => seen.set(q.id, q)));
      const qs = [...seen.values()], open = qs.filter(q => !AUTO.has(q.id));
      return {s: r.scenId, courses: t.RESULT.courses.length, deciding: qs.length, kinds: qs.reduce((a, q) => (a[q.id.slice(0, 2)] = (a[q.id.slice(0, 2)] || 0) + 1, a), {}),
        answered: qs.length - open.length, confirmedTop: t.RESULT.courses[0] ? t.RESULT.courses[0].qs.filter(q => q.dq).every(q => t.answers.has(q.id)) : null,
        open: open.map(q => ({q: q.text.slice(0, 90), failed: q.ev ? q.ev.checks.filter(c => !c.ok).map(c => c.text) : ["no evidence computed"]}))}; }, raw));
  }
  console.log(JSON.stringify({rows, errs}));
  await b.close();
})();
