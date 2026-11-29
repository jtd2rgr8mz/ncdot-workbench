const {chromium} = require('playwright'), path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  console.log(JSON.stringify(await p.evaluate(() => roadRuns().map(r => [r.id, r.rn, r.sn, r.edges.length, r.ft, r.shape]))));
  await b.close(); })();
