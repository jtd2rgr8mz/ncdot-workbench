// probe: the incident flow of workbench 1.9.16 (no tabs), scenario N; screenshots and panel text
const {chromium} = require("playwright"), path = require("path");
const [page_, outDir, sc] = [process.argv[2], process.argv[3], +(process.argv[4] || 0)];
(async () => { const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1366, height: 768}}), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.RESULT, null, {timeout: 120000});
  if (sc) { await p.evaluate(i => window.__t.loadStored(i), sc); await p.waitForFunction(i => window.__t.G && window.__t.G.scen.id === i + 1 && window.__t.RESULT, sc, {timeout: 120000}); }
  await p.waitForTimeout(2500);
  const tabs = await p.$$eval("#tabs", x => x.length), txt = await p.$eval("#out", e => e.innerText);
  await p.screenshot({path: outDir + "/flow_s" + (sc + 1) + ".png"});
  const sum = await p.evaluate(() => window.__t.summaryText());
  for (const t of ["quick", "router", "data"]) { await p.evaluate(t => window.__t.setTab(t), t); await p.waitForTimeout(400); await p.screenshot({path: outDir + "/tool_" + t + "_s" + (sc + 1) + ".png"}); }
  const dataTxt = await p.$eval("#out", e => e.innerText.slice(0, 1500));
  await p.click("#back"); await p.waitForTimeout(300); const back = await p.evaluate(() => window.__t.TAB);
  console.log("tabs elements:", tabs, "back ->", back); console.log("=== PANEL\n" + txt); console.log("=== COPY\n" + sum); console.log("=== DATA\n" + dataTxt); console.log("errors", errs);
  await b.close(); })();
