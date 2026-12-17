const {chromium} = require("playwright"), fs = require("fs");
const [page_, out_] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + page_);
  await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  const out = [];
  for (let i = 0; i < 10; i++) out.push(await p.evaluate(async i => { const t = window.__t, s = Object.assign({}, t.SCEN[i], {lrsSource: "measured"}); const res = [];
    for (let k = 0; k < t.TRIES.length; k++) { const raw = await t.fetchNetwork(s, t.TRIES[k], {secondary: true}, t.STORED); const g = t.graphFromFeatures(raw, "store");
      res.push({area: t.TRIES[k].box / 5280, x: g.crossings.filter(c => c.oc !== "1")}); }
    return {id: s.id, res}; }, i));
  fs.writeFileSync(out_, JSON.stringify(out)); await b.close();
})();
