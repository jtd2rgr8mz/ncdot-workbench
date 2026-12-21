// probe 2: the seven sign-placed scenarios entered as incidents (placeMM) give the same courses, quick routes and window as 1.9.14
const {chromium} = require("playwright"), fs = require("fs"), zlib = require("zlib"), path = require("path");
const [page_, inp, ref_] = process.argv.slice(2); const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(inp))), ref = JSON.parse(fs.readFileSync(ref_));
const CASES = {1: ["I-40", "Eastbound", 289], 2: ["I-95", "Northbound", 142], 3: ["I-85", "Southbound", 111], 5: ["I-26", "Eastbound", 44], 6: ["I-77", "Southbound", 18], 7: ["I-95", "Southbound", 10], 8: ["I-40", "Westbound", 303]};
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  let same = 0, n = 0;
  for (const [key, pair] of Object.entries(runs)) { const id = +key.split("_")[0]; if (!CASES[id]) continue; n++;
    const out = await p.evaluate(async ([r, c]) => { const t = window.__t, pl = t.placeMM(c[0], c[1], c[2])[0], s = Object.assign({}, t.SCEN[r.scenId - 1], {rid: pl.rid, lrs: pl.lrs, lrsSource: "probe"});
      const raw = await t.fetchNetwork(s, {box: r.box, up: r.up, down: r.down}, {secondary: r.secondary}, t.STORED);
      const g = t.graphFromFeatures(raw, "store"); t.useGraph(g, "test"); t.runSearch(); const R = t.RESULT, Q = t.QUICK, mi = ft => +(ft / 5280).toFixed(2);
      const view = q => q && {mi: mi(q.ft), legs: q.path ? q.path.map(e => e.rn + "/" + (e.sn || "")).filter((x, i, a) => x !== a[i - 1]).join(" > ") : null};
      return {lrs: pl.lrs, cw: g.cw && {up: g.cw.upMi, down: g.cw.downMi, short: g.cw.short}, limit: !!R.limit,
        courses: R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")]),
        quick: {normal: Q.normal && mi(Q.normal.ft), primary: view(Q.primary), alternate: view(Q.alternate)}}; }, [pair.store, CASES[id]]);
    const R = ref[key], eq = ["courses", "quick", "cw", "limit"].every(f => JSON.stringify(out[f]) === JSON.stringify(R[f])); same += eq;
    console.log(key, "lrs", pair.store.lrs, "->", out.lrs, eq ? "same" : "DIFFER", eq ? "" : JSON.stringify({got: out.courses.map(c => c[0]), was: R.courses.map(c => c[0]), q: [out.quick.primary && out.quick.primary.mi, R.quick.primary && R.quick.primary.mi]})); }
  console.log("same", same, "of", n, "errors", errs.length, errs.slice(0, 3)); await b.close(); })();
