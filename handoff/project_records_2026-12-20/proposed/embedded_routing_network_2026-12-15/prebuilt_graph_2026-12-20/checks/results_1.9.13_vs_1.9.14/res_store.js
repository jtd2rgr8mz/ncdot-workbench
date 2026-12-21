// results of a workbench page on the 20 stored runs, as stored_network.test.js computes them (graphFromFeatures(raw, "store"))
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, inp, out_] = process.argv.slice(2); const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(inp)));
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  const out = {};
  for (const [key, pair] of Object.entries(runs)) out[key] = await p.evaluate(async r => { const t = window.__t, s = Object.assign({}, t.SCEN[r.scenId - 1], {lrs: r.lrs, lrsSource: r.lrsSource});
    const raw = await t.fetchNetwork(s, {box: r.box, up: r.up, down: r.down}, {secondary: r.secondary}, t.STORED);
    const g = t.graphFromFeatures(raw, "store"); t.useGraph(g, "test"); t.runSearch(); const R = t.RESULT, Q = t.QUICK, mi = ft => +(ft / 5280).toFixed(2);
    const view = q => q && {mi: mi(q.ft), legs: q.path ? q.path.map(e => e.rn + "/" + (e.sn || "")).filter((x, i, a) => x !== a[i - 1]).join(" > ") : null};
    return {prebuilt: !!g.prebuilt, nodes: g.nodes.length, edges: g.edges.length, bridgeSplits: g.bridgeSplits.map(b => b.nbr + "@" + b.at).sort(), crossings: g.crossings.map(x => x.rid + "@" + x.at + ">" + x.withRid).sort(), cw: g.cw && {up: g.cw.upMi, down: g.cw.downMi, short: g.cw.short},
      courses: R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")]), labels: R.labels, limit: !!R.limit,
      quick: {normal: Q.normal && mi(Q.normal.ft), primary: view(Q.primary), alternate: view(Q.alternate)}}; }, pair.store);
  fs.writeFileSync(out_, JSON.stringify(out, null, 1)); await b.close(); console.log("errors", errs.length); })();
