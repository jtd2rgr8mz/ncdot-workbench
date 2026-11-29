const {chromium} = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2, timezoneId: 'America/New_York'});
  const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  await p.setInputFiles('#file', process.argv[3]);   // the page's own "open network file"
  await p.waitForFunction(() => /^File/.test(document.getElementById('status').textContent), null, {timeout: 60000});
  await p.click('#find'); await p.waitForFunction(() => window.__t.RESULT, null, {timeout: 60000}); await p.waitForTimeout(400);
  const ci = await p.evaluate(() => window.__t.RESULT.courses.findIndex(c => c.qs.some(q => q.dq && !AUTO.has(q.id))));
  await p.locator(`.course[data-i="${ci}"]`).click(); await p.waitForTimeout(400);
  const q = p.locator('.q', {hasText: 'I-485 Ra'}).first(); await q.locator('.evb').click(); await p.waitForTimeout(700);
  await q.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({path: 'evidence/app_open_s06.png'});
  console.log(JSON.stringify({course: ci + 1, status: await p.evaluate(() => document.getElementById('status').textContent), errs}));
  await b.close();
})();
