// type a location in words, pick result k, load, and read the detour: argv[2] page, argv[3] JSON [[words, k], ...], argv[4] shot prefix
const {chromium} = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1366, height: 768}}), p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await ctx.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 180000});
  let n = 0;
  for (const [w, k] of JSON.parse(process.argv[3])) { n++;
    await p.evaluate(() => { document.getElementById("inc").open = true; }); await p.fill("#incwords", w); await p.click("#incwfind");
    try { await p.waitForFunction(() => !document.getElementById("incgo").disabled, null, {timeout: 30000}); } catch (e) { console.log("> " + w + ": " + await p.evaluate(() => document.getElementById("incres").innerText)); continue; }
    await p.evaluate(k => { const r = document.querySelectorAll('input[name="incpick"]')[k]; if (r) r.checked = true; }, k);
    const prevId = await p.evaluate(() => window.__t.G ? window.__t.G.scen.id : 0);
    await p.click("#incgo"); try { await p.waitForFunction(id => window.__t.G && window.__t.G.scen.id !== id && window.__t.RESULT && window.__t.RESULT.courses, prevId, {timeout: 150000}); } catch (e) { console.log("> " + w + ": no result; status: " + await p.evaluate(() => (document.getElementById("status") || {}).innerText)); continue; }
    await p.waitForTimeout(3000);
    const s = await p.evaluate(() => { const t = window.__t, G = t.G, R = t.RESULT; return {title: G.scen.t, rid: G.scen.rid, lrs: G.scen.lrs, against: G.scen.against, label: G.routeLabel, cwC: G.cwC, contacts: G.cw && G.cw.contacts, cwUp: G.cw && G.cw.upMi, cwDown: G.cw && G.cw.downMi, rids: G.cw && G.cw.rids, short: G.cw && G.cw.short,
      courses: R.courses.length, first: R.courses[0] ? {exit: R.courses[0].exitName, re: R.courses[0].reName, main: R.courses[0].mainNames, len: Math.round(R.courses[0].len)} : null, none: R.none, wide: G.wideState, dms: (G.wide || G).dms.filter(d => d.side === "affected").length,
      panel: document.getElementById("out").innerText.slice(0, 1400)}; });
    await p.screenshot({path: (process.argv[4] || "any") + "_" + n + ".png"});
    console.log("> " + w + "\n" + JSON.stringify(s, null, 1)); }
  console.log("errors", errs); await b.close(); })();
