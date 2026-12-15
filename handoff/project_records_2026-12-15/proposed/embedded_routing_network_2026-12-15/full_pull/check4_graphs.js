// Check 4, part 2 (run 15 Dec 2026): the workbench in force (1.9.4), headless with the network blocked, builds the graph
// and runs the course search and quick routes on the live input and on the store input of each of the 20 runs in
// check4_inputs.json.gz, and compares the results. Usage: node check4_graphs.js <workbench page> <out.json>
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, out_] = process.argv.slice(2);
const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, "check4_inputs.json.gz"))));
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e)));
  await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_));
  await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  const out = {version: await p.evaluate(() => VERSION), runs: {}};
  for (const [key, pair] of Object.entries(runs)) {
    out.runs[key] = {};
    for (const side of ["live", "store"]) {
      out.runs[key][side] = await p.evaluate(raw => { const t = window.__t, mi = ft => +(ft / 5280).toFixed(2);
        try { const g = t.graphFromFeatures(raw, "file"); t.useGraph(g, "check4"); t.runSearch(); const R = t.RESULT, Q = t.QUICK;
          const view = q => q && {mi: mi(q.ft), legs: q.path ? q.path.map(s => s.rn + "/" + (s.sn || "")).filter((x, i, a) => x !== a[i - 1]).join(" > ") : null};
          return {nodes: g.nodes.length, edges: g.edges.length, bridgeSplits: g.bridgeSplits.length, crossings: g.crossings.length, cw: g.cw && {up: g.cw.upMi, down: g.cw.downMi, short: g.cw.short},
            courses: R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")]),
            labels: R.labels, limit: !!R.limit, quick: {normal: Q.normal && mi(Q.normal.ft), primary: view(Q.primary), alternate: view(Q.alternate)}};
        } catch (e) { return {error: String(e)}; } }, pair[side]);
    }
  }
  out.errs = errs; fs.writeFileSync(out_, JSON.stringify(out, null, 1)); await b.close();
  let same = 0;
  for (const [k, r] of Object.entries(out.runs)) { const s = JSON.stringify(r.live) === JSON.stringify(r.store); same += s;
    const L = r.live, S = r.store, f = o => o.error ? "ERROR " + o.error : `${o.courses.length} courses, first ${o.courses[0] ? o.courses[0][0] : "-"} mi; quick ${o.quick.normal}/${o.quick.primary && o.quick.primary.mi}/${o.quick.alternate && o.quick.alternate.mi}`;
    console.log(k, s ? "SAME" : "DIFF", "| live:", f(L), s ? "" : "| store: " + f(S)); }
  console.log("version", out.version, "| identical", same, "of", Object.keys(out.runs).length, "| page errors", errs.length);
})();
