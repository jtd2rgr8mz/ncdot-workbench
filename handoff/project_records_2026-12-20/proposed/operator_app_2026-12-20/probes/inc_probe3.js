// probe 3: each sign-placed scenario loaded from the list, and the same place entered in the "New incident" form
// (route, direction, mile marker typed, Find, Load incident): same carriageway window, courses, quick routes, sign plan
const {chromium} = require("playwright"), path = require("path");
const page_ = process.argv[2];
const CASES = {1: ["I-40", "Eastbound", 289], 2: ["I-95", "Northbound", 142], 3: ["I-85", "Southbound", 111], 5: ["I-26", "Eastbound", 44], 6: ["I-77", "Southbound", 18], 7: ["I-95", "Southbound", 10], 8: ["I-40", "Westbound", 303]};
(async () => { const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1366, height: 768}}), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_));
  const ready = () => p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 180000});
  await ready();
  const snap = () => p.evaluate(() => { const t = window.__t, G = t.G, R = t.RESULT, Q = t.QUICK, mi = ft => +(ft / 5280).toFixed(2);
    const view = q => q && {mi: mi(q.ft), legs: q.path ? q.path.map(e => e.rn + "/" + (e.sn || "")).filter((x, i, a) => x !== a[i - 1]).join(" > ") : null};
    return {scen: {id: G.scen.id, t: G.scen.t, rid: G.scen.rid, lrs: G.scen.lrs, custom: !!G.scen.custom, from: G.scen.from}, box: G.raw && G.raw.box, nodes: G.nodes.length,
      cw: G.cw && {up: G.cw.upMi, down: G.cw.downMi, short: G.cw.short}, courses: R.courses.map(c => [mi(c.len), c.turns, c.unc, c.ns ? "nosign" : "sign", c.legs.map(l => l.nm + " " + mi(l.L)).join(" > ")]),
      quick: {normal: Q.normal && mi(Q.normal.ft), primary: view(Q.primary), alternate: view(Q.alternate)},
      signs: (t.planSigns ? JSON.stringify((G.wide && G.wide.dms || []).length) : null)}; });
  let same = 0;
  for (const [id, c] of Object.entries(CASES)) {
    await p.evaluate(i => { window.__t.G.wideState = null; document.getElementById("sc").value = i; document.getElementById("sc").dispatchEvent(new Event("change")); }, id - 1);
    await p.waitForFunction(i => window.__t.G && window.__t.G.scen.id === i && window.__t.G.wideState === "done", +id, {timeout: 180000}); const a = await snap();
    await p.click("#inc summary"); await p.selectOption("#incroute", c[0]); await p.selectOption("#incdir", c[1]); await p.fill("#incmm", String(c[2])); await p.fill("#incwhat", "probe " + id);
    await p.click("#incfind"); const found = await p.textContent("#incres"); await p.click("#incgo");
    await p.waitForFunction(i => window.__t.G && window.__t.G.scen.custom && window.__t.G.scen.what === "probe " + i && window.__t.G.wideState === "done", +id, {timeout: 180000}); const b2 = await snap();
    const eq = ["cw", "courses", "quick", "box", "signs"].every(f => JSON.stringify(a[f]) === JSON.stringify(b2[f])); same += eq;
    console.log(id, eq ? "same" : "DIFFER", "| scenario LRS", a.scen.lrs, "box", a.box, "| entered", b2.scen.t, "LRS", b2.scen.lrs, "box", b2.box, "|", found.replace(/\s+/g, " ").slice(0, 160));
    if (!eq) console.log("   ", JSON.stringify({a: [a.cw, a.courses.map(x => x[0]), a.quick.primary && a.quick.primary.mi], b: [b2.cw, b2.courses.map(x => x[0]), b2.quick.primary && b2.quick.primary.mi]})); }
  // kept between visits
  await p.reload(); await ready(); const kept = await p.evaluate(() => window.__t.SCEN.filter(s => s.custom).map(s => s.t));
  await p.screenshot({path: "inc_form.png"});
  console.log("same", same, "of", Object.keys(CASES).length, "| kept after reload:", kept.length, kept[0], "| errors", errs.length, errs.slice(0, 3)); await b.close(); })();
