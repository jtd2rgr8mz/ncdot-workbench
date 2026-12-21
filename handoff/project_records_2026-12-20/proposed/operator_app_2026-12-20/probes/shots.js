const {chromium} = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1366, height: 768}, deviceScaleFactor: 2}), p = await ctx.newPage(); await ctx.route(/^https?:/, r => r.abort());
  const D = process.argv[3]; await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000}); await p.waitForTimeout(2500);
  await p.screenshot({path: D + "/flow_scenario1_1366x768.png"});
  await p.click("#tools summary"); await p.waitForTimeout(200); await p.screenshot({path: D + "/tools_menu_1366x768.png"}); await p.click("#tools summary");
  await p.evaluate(() => window.__t.setTab("data")); await p.waitForTimeout(300); await p.screenshot({path: D + "/network_details_1366x768.png"}); await p.click("#back");
  await p.click("#inc summary"); await p.fill("#incwords", "I-440 EB near Wade Ave"); await p.click("#incwfind"); await p.waitForFunction(() => !document.getElementById("incgo").disabled); await p.fill("#incwhat", "Fatal crash"); await p.fill("#inclanes", "All lanes closed");
  await p.screenshot({path: D + "/new_incident_in_words_1366x768.png"}); await p.click("#incgo"); await p.waitForFunction(() => window.__t.G.scen.custom && window.__t.RESULT); await p.waitForTimeout(2000);
  await p.screenshot({path: D + "/flow_typed_incident_1366x768.png"}); await b.close(); })();
