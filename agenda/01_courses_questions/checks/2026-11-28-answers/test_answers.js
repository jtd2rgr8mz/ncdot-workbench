const {chromium} = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2, timezoneId: 'America/New_York'});
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(process.argv[2]));
  await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  await p.waitForTimeout(500);
  const state = () => p.evaluate(() => { const t = window.__t; return {version: VERSION, courses: t.RESULT.courses.map(c => +(c.len / 5280).toFixed(2)),
    auto: [...AUTO.keys()], answers: [...t.answers], open: t.RESULT.courses.map(c => c.qs.filter(q => q.dq && !t.answers.has(q.id)).length),
    confirmedChip: [...document.querySelectorAll('.course.lead .chip')].map(x => x.textContent).pop()}; });
  const s0 = await state();
  await p.screenshot({path: 'evidence/app_answered_course1.png'});
  // show the evidence for question 4 (the ramp named Chapel Hill Rd To I 40 Ramp EB)
  await p.locator('.q', {hasText: 'Chapel Hill Rd To I 40 Ramp EB'}).first().locator('.evb').click(); await p.waitForTimeout(700);
  const label = await p.evaluate(() => capLabel());
  await p.screenshot({path: 'evidence/app_evidence_q4.png'});
  // a reviewer overrides question 1 with No: it must stop being "from road data", and the courses must change
  await p.locator('.q', {hasText: 'continue straight onto N Harrison Ave'}).first().locator('button[data-a="no"]').click(); await p.waitForTimeout(500);
  const s1 = await state();
  const json = await p.evaluate(() => JSON.stringify(window.__t.resultJSON ? window.__t.resultJSON() : null));
  await p.locator('#reset').click().catch(() => {}); await p.waitForTimeout(500);
  const s2 = await state();
  const text = await p.evaluate(() => window.__t.summaryText ? window.__t.summaryText() : '');
  console.log(JSON.stringify({s0, label, afterReviewerNo: s1, afterClear: s2,
    jsonQ: json && JSON.parse(json).courses ? JSON.parse(json).courses[0].questions.slice(0, 2).map(q => ({answer: q.answer, answeredBy: q.answeredBy, evidence: q.evidence})) : json && json.slice(0, 200),
    textLines: text.split('\n').filter(l => /answered from road data|deciding/.test(l)).slice(0, 4), errs}, null, 1));
  await b.close();
})();
