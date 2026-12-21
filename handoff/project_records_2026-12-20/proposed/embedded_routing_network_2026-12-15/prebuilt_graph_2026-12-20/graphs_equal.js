// 1.9.13 check (20 Dec 2026): the full graph (every junction with its position and tag, every edge's two junctions,
// ramp crossings, bridge splits, county joins) and the search results for all 20 stored runs of check 4, written out so
// two workbench versions can be compared byte for byte. Usage: node graphs_equal.js <page> <check4_inputs.json.gz> <out.json>
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, inp, out_] = process.argv.slice(2);
const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(inp)));
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000});
  const out = {};
  for (const [key, pair] of Object.entries(runs)) for (const side of ["live", "store"]) {
    out[key + "/" + side] = await p.evaluate(raw => { const t = window.__t; try { const g = t.graphFromFeatures(raw, "file"); t.useGraph(g, "eq"); t.runSearch(); const R = t.RESULT, Q = t.QUICK;
      return {nodes: g.nodes.map(n => [n.k, n.p, n.tag || ""]), edges: g.edges.map(e => [e.u.k, e.v.k, e.rid, e.L, e.rf]), crossings: g.crossings, bridgeSplits: g.bridgeSplits, countyJoins: g.countyJoins,
        src: g.src.k, dst: g.dst.k, courses: R.courses.map(c => [c.len, c.turns, c.unc, c.legs.map(l => l.nm + " " + l.L).join(">")]), quick: [Q.normal && Q.normal.ft, Q.primary && Q.primary.ft, Q.alternate && Q.alternate.ft]};
    } catch (e) { return {error: String(e)}; } }, pair[side]); }
  const ver = await p.evaluate(() => VERSION); fs.writeFileSync(out_, JSON.stringify(out)); await b.close(); console.log(ver, Object.keys(out).length, "runs; page errors", errs.length); })();
