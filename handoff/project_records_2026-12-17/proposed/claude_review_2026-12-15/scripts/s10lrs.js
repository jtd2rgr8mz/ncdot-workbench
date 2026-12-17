const {chromium} = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort());
  await p.goto("file:///mnt/project-files/knowledge/unified/ncdot_detour_workbench.html");
  await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  for (const lrs of [7.509, 7.251, 7.087]) console.log(lrs, JSON.stringify(await p.evaluate(async lrs => { const t = window.__t, s = Object.assign({}, t.SCEN[9], {lrs, lrsSource: "test"}), mi = f => +(f / 5280).toFixed(2);
    const raw = await t.fetchNetwork(s, t.TRIES[0], {secondary: true}, t.STORED); const g = t.graphFromFeatures(raw, "store"); t.useGraph(g, "t"); t.runSearch();
    return {normal: t.QUICK.normal && mi(t.QUICK.normal.ft), courses: t.RESULT.courses.map(c => mi(c.len) + " " + c.legs.map(l => l.nm).join(">").slice(0, 90))}; }, lrs)));
  await b.close(); })();
