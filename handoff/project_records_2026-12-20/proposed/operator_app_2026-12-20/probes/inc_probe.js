// probe: incident entry of workbench 1.9.15 against the ten scenarios
const {chromium} = require("playwright"), path = require("path");
const page_ = process.argv[2];
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store", null, {timeout: 120000});
  const r = await p.evaluate(() => { const t = window.__t, out = [];
    const cases = [[1, "I-40", "Eastbound", 289], [2, "I-95", "Northbound", 142], [3, "I-85", "Southbound", 111], [5, "I-26", "Eastbound", 44], [6, "I-77", "Southbound", 18], [7, "I-95", "Southbound", 10], [8, "I-40", "Westbound", 303]];
    for (const [id, route, dir, mm] of cases) { const s = t.SCEN[id - 1], got = t.placeMM(route, dir, mm);
      out.push({id, route, dir, mm, scen: [s.rid, s.lrs], got: got.map(g => [g.rid, g.lrs, g.county, g.how])}); }
    return {routes: t.mmRoutes(), dirs40: t.mmDirs("I-40"), dirs485: t.mmDirs("I-485"), cases: out,
      i85alamance: t.placeMM("I-85", "Northbound", 145).map(g => [g.rid, g.lrs, g.county, g.how]),
      i485: t.placeMM("I-485", "Clockwise", 20).map(g => [g.rid, g.lrs, g.county, g.how]),
      none: t.placeMM("I-74", "Eastbound", 300)}; });
  console.log(JSON.stringify(r, null, 1)); console.log("errors", errs);
  await b.close(); })();
