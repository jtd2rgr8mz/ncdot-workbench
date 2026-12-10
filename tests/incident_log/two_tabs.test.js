// Two open copies of the incident log (4 Dec 2026, Austin's report 9:04 PM ET: he cleared the log and old entries came back).
// Usage: node two_tabs.test.js <page> <austin_export.json>
// Every open copy of the page shares one saved log (localStorage). Before the fix, a copy wrote its own entries back when it
// was closed or reloaded once it had saved anything, even with nothing new to save, and never took in changes made in another tab. Checks:
//  0. (A adds an entry first, so it has saved once.) 1. tab B's Clear All reaches tab A without a reload; 2. A says the log was changed elsewhere;
//  3. reloading A (which closes the old A) leaves the log empty; 4. B reloaded is still empty;
//  5. an entry added in A afterwards is the only entry B sees; 6. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page,fixture]=process.argv.slice(2); const data=require('fs').readFileSync(fixture,'utf8'), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext(); await ctx.route(/^https?:/,r=>r.abort());
  const url='file://'+require('path').resolve(page);
  const A=await ctx.newPage(); A.on('pageerror',e=>errs.push(String(e)));
  await A.goto(url); await A.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),data); await A.reload(); await A.waitForTimeout(300);
  const B=await ctx.newPage(); B.on('pageerror',e=>errs.push(String(e))); await B.goto(url); await B.waitForTimeout(300);
  const n=pg=>pg.evaluate(()=>IncidentLog.state.incidents.length);
  await A.click('#newInc'); await A.waitForTimeout(600);   // A has saved since it opened, as a tab in use has
  const before=[await n(A),await n(B)];
  await B.click('#clearAll'); await B.waitForTimeout(600); await B.click('#clearAll'); await B.waitForTimeout(600);
  const aAfter=await n(A), aText=await A.evaluate(()=>document.body.innerText);
  await A.reload(); await A.waitForTimeout(400); const stored1=await A.evaluate(()=>JSON.parse(localStorage.getItem('tmc-incident-log-v1')).incidents.length);
  await B.reload(); await B.waitForTimeout(400); const bAfter=await n(B);
  await A.click('#newInc'); await A.waitForTimeout(600); const bSees=await n(B);
  await b.close();
  const checks=[
    ["B's Clear All reaches A",before[0]>0&&aAfter===0],
    ['A says the log was changed in another tab',/changed in another tab or window/.test(aText)],
    ['reloading A leaves the log empty',stored1===0],
    ['B reloaded is still empty',bAfter===0],
    ['an entry added in A is the one entry B sees',bSees===1],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({before,aAfter,stored1,bAfter,bSees,errs}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
