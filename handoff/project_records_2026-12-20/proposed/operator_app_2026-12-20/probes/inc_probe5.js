// probe 5: new places (not scenarios) load and search; a saved network file of one carries the incident into a fresh browser
const {chromium} = require("playwright"), path = require("path"), fs = require("fs");
const PL = [["I-85", "Northbound", 60], ["I-40", "Westbound", 100], ["I-95", "Southbound", 50], ["I-77", "Northbound", 40], ["I-26", "Westbound", 20], ["I-485", "Counterclockwise", 30], ["I-74", "Eastbound", 300]];
(async () => { const b = await chromium.launch(); let ctx = await b.newContext(), p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  const go = async () => { await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 180000}); };
  await go(); let saved = null;
  for (const [r, d, mm] of PL) { await p.evaluate(() => { document.getElementById("inc").open = true; }); await p.selectOption("#incroute", r); await p.selectOption("#incdir", d); await p.fill("#incmm", String(mm)); await p.fill("#incwhat", "test " + r + " " + mm);
    await p.click("#incfind"); const res = (await p.textContent("#incres")).replace(/\s+/g, " "); const can = !(await p.isDisabled("#incgo"));
    if (!can) { console.log(r, d, mm, "| not placed:", res.slice(0, 150)); continue; }
    await p.click("#incgo"); await p.waitForFunction(w => window.__t.G && window.__t.G.scen.what === w && window.__t.G.wideState === "done", "test " + r + " " + mm, {timeout: 180000});
    const o = await p.evaluate(() => { const t = window.__t, G = t.G; return {t: G.scen.t, box: G.raw.box, courses: t.RESULT.courses.length, lead: t.RESULT.courses[0] && +(t.RESULT.courses[0].len / 5280).toFixed(2), quick: t.QUICK.primary && +(t.QUICK.primary.ft / 5280).toFixed(2), signs: (G.wide && G.wide.dms || []).length, raw: G.raw}; });
    console.log(o.t, "| box", o.box, "| courses", o.courses, "lead", o.lead, "mi | shortest", o.quick, "mi | message signs in sign area", o.signs, "|", res.slice(0, 110));
    if (!saved) saved = o.raw; }
  fs.writeFileSync("inc_net.json", JSON.stringify(saved)); await ctx.close();
  ctx = await b.newContext(); p = await ctx.newPage(); p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort()); await go();
  await p.setInputFiles("#file", "inc_net.json"); await p.waitForFunction(() => window.__t.G && window.__t.G.source === "file", null, {timeout: 120000});
  console.log("file in a fresh browser:", await p.evaluate(() => [window.__t.G.scen.t, window.__t.G.scen.custom, window.__t.RESULT && window.__t.RESULT.courses.length, window.__t.SCEN.length]));
  console.log("errors", errs.length, errs.slice(0, 3)); await b.close(); })();
