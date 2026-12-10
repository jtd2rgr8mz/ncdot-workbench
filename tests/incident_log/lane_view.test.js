// Lane / shoulder view checks (4 Dec 2026, L46-L48) on one page, offline.
// Usage: node lane_view.test.js <page> <fixture.json> [<screenshot.png>]
// Loads the fixture as the page's saved data (the page's own localStorage key) and checks:
//  1. no "Vehicle crash: lanes are required" (the false error fixed in L47),
//  2. the earlier lane states show as history rows (15:56, 16:13, 16:55, 17:16),
//  3. the current view says the incident is cleared, 4. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page,fixture,shot]=process.argv.slice(2);
  const data=require('fs').readFileSync(fixture,'utf8');
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1500,height:1000}});
  const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/^https?:/,r=>r.abort());
  await p.addInitScript(d=>{try{localStorage.setItem('tmc-incident-log-v1',d);}catch(e){}},data);
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{const t=document.querySelector("table[data-row='t1']");if(!t)return null;
    return {need:(t.querySelector('.needNote')||{}).textContent||'',times:[...t.querySelectorAll('.lvhist .lvt')].map(e=>e.textContent.trim()),
      now:(t.querySelector('.lvc')||{}).textContent||''};});
  if(shot&&r)await p.locator("table[data-row='t1']").screenshot({path:shot});
  await b.close();
  const checks=[
    ['entry loaded from the saved data',!!r],
    ['no false "lanes are required"',!!r&&!/lanes are required/.test(r.need)],
    ['earlier lane states shown (15:56, 16:13, 16:55, 17:16)',!!r&&['15:56','16:13','16:55','17:16'].every(t=>r.times.indexOf(t)>=0)],
    ['current view says cleared at 17:30',!!r&&/Incident cleared at 17:30/.test(r.now)],
    ['no page errors',errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(!r||errs.length)console.log(JSON.stringify({r,errs}));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
