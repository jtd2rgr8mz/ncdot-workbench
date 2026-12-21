// end to end: type a location in words, find, load, and read the flow; reload keeps the incident and opens it first
const {chromium} = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1366, height: 768}}), p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await ctx.route(/^https?:/, r => r.abort());
  const url = "file://" + path.resolve(process.argv[2]); await p.goto(url); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000});
  await p.click("#inc summary"); await p.fill("#incwords", "I-440 EB near Wade Ave"); await p.waitForTimeout(200); await p.screenshot({path: "form_words.png"});
  await p.click("#incwfind"); await p.waitForFunction(() => !document.getElementById("incgo").disabled, null, {timeout: 30000});
  await p.fill("#incwhat", "Fatal crash"); await p.fill("#inclanes", "All lanes closed"); await p.screenshot({path: "form_words_found.png"});
  await p.click("#incgo"); await p.waitForFunction(() => window.__t.G && window.__t.G.scen.custom && window.__t.RESULT, null, {timeout: 120000}); await p.waitForTimeout(2000);
  const s = await p.evaluate(() => { const t = window.__t; return {title: t.G.scen.t, rid: t.G.scen.rid, lrs: t.G.scen.lrs, courses: t.RESULT.courses.length, sel: document.getElementById("sc").selectedOptions[0].parentNode.label, panel: document.getElementById("out").innerText.slice(0, 900)}; });
  await p.screenshot({path: "flow_words_incident.png"});
  await p.reload(); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.RESULT, null, {timeout: 120000});
  const after = await p.evaluate(() => ({title: window.__t.G.scen.t, groups: [...document.querySelectorAll("#sc optgroup")].map(g => g.label + ": " + g.children.length)}));
  console.log(JSON.stringify({s, after}, null, 1)); console.log("errors", errs); await b.close(); })();
