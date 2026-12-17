// Re-derive the ten scenarios' results on the page's own scenario positions, from the network stored in the page,
// network blocked: 3-mile area, then 6-mile when nothing is found (as the page's loader does).
const {chromium} = require("playwright"), fs = require("fs");
const [page_, out_] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + page_);
  await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  const out = {version: await p.evaluate(() => VERSION), scen: []};
  for (let i = 0; i < 10; i++) out.scen.push(await p.evaluate(async i => { const t = window.__t, s = Object.assign({}, t.SCEN[i], {lrsSource: "measured"}), mi = ft => +(ft / 5280).toFixed(2); let r = null;
    for (let k = 0; k < t.TRIES.length; k++) { const raw = await t.fetchNetwork(s, t.TRIES[k], {secondary: true}, t.STORED); const g = t.graphFromFeatures(raw, "store"); t.useGraph(g, "re"); t.runSearch();
      const R = t.RESULT, Q = t.QUICK; r = {id: s.id, lrs: s.lrs, area: t.TRIES[k].box / 5280, county: g.county || null, cw: g.cw && {up: g.cw.upMi, down: g.cw.downMi},
        courses: R.courses.map(c => ({mi: mi(c.len), added: Q.normal ? +(mi(c.len) - mi(Q.normal.ft)).toFixed(2) : null, turns: c.turns, dq: c.qs.filter(q => q.dq).length, legs: c.legs.map(l => l.nm).join(" > ")})), normal: Q.normal && mi(Q.normal.ft)};
      if (Q.primary) break; }
    return r; }, i));
  out.errs = errs; fs.writeFileSync(out_, JSON.stringify(out, null, 1)); await b.close();
  for (const r of out.scen) console.log(out.version, "#" + r.id, "LRS", r.lrs, "area", r.area, "mi |", r.courses.length, "courses | lead", r.courses[0] ? r.courses[0].mi + " mi (+" + r.courses[0].added + ") " + r.courses[0].legs.slice(0, 110) : "-");
  console.log("page errors", errs.length);
})();
