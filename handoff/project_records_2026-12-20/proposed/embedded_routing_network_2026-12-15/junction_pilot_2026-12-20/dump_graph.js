// Junction pilot (20 Dec 2026): the workbench page, headless with the network blocked, builds its graph from a stored
// input (check4_inputs.json.gz key) and writes every node with the RouteIDs of the edges that meet there.
// Usage: node dump_graph.js <workbench page> <check4_inputs.json.gz> <key> <out.json>
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, inp, key, out_] = process.argv.slice(2);
const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(inp)))[key].store;
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000});
  const o = await p.evaluate(raw => { const g = window.__t.graphFromFeatures(raw, "file"); const m = new Map();
    g.edges.forEach(e => [e.u, e.v].forEach(n => { if (!m.has(n)) m.set(n, new Set()); m.get(n).add(e.rid); }));
    return {version: VERSION, E: g.edges.map(e => [e.u.k, e.v.k, e.rid, Math.round(e.L), e.one ? 1 : 0]), nodes: g.nodes.map(n => ({k: n.k, p: n.p.map(Math.round), tag: n.tag || "", rids: [...(m.get(n) || [])]})), edges: g.edges.length, crossings: g.crossings, bridgeSplits: g.bridgeSplits.length}; }, raw);
  o.errs = errs; fs.writeFileSync(out_, JSON.stringify(o)); await b.close(); console.log(o.version, "nodes", o.nodes.length, "edges", o.edges, "crossings", o.crossings.length, "errs", errs.length); })();
