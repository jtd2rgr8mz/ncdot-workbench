// "Shoulder Closed" moved to a lane (4 Dec 2026, L50) on one page, offline.
// Usage: node shoulder_to_lane.test.js <page> <austin_export.json>
// Austin's export has an entry saved as "Shoulder Closed" with Inner Left blocked. Checks:
//  1. as saved, the Shift Update gives "1 of 3 Lanes Closed" and no *-ERROR-*, and its 6:35 PM update names the lane;
//  2. the same entry saved as shoulders only, then edited in the chronology to block Inner Left:
//     "Report as" follows the diagram to Primary Lanes, and the Shift Update gives the lane; 3. no page errors.
const {chromium}=require('playwright');
async function open(b,page,data,errs){
  const p=await b.newPage({viewport:{width:1500,height:1000}}); p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/^https?:/,r=>r.abort());
  await p.addInitScript(d=>{if(!sessionStorage.getItem('x')){localStorage.setItem('tmc-incident-log-v1',d);sessionStorage.setItem('x','1');}},data);
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(300); return p;
}
const su=async p=>{await p.click("[data-out='update']"); await p.waitForTimeout(100); return p.evaluate(()=>document.querySelector('#outputArea').innerText);};
(async()=>{
  const [page,fixture]=process.argv.slice(2);
  const d=JSON.parse(require('fs').readFileSync(fixture,'utf8')), inc=d.incidents[0], errs=[];
  const b=await chromium.launch();
  const a=await su(await open(b,page,JSON.stringify(d),errs));
  // the same entry as a shoulders-only entry, without the 18:16 one
  inc.events=inc.events.filter(e=>!(e.type==='lanes'&&e.at==='2026-12-04T18:16'));
  const ev=inc.events.find(e=>e.type==='lanes'&&e.at==='2026-12-04T18:35');
  Object.assign(ev.patch,{affecting:'shoulder',lanesClosed:'0',blocked:['RS','LS']});
  const p=await open(b,page,JSON.stringify(d),errs);
  await p.click(`[data-act='toggleChrono'][data-r='${inc.id}']`); await p.click(`[data-edit='${ev.id}']`); await p.waitForTimeout(100);
  const before=await p.$eval('#evform [name=affecting]',e=>e.value);
  await p.click("#lanediag [data-lane='L0']"); await p.waitForTimeout(100);
  const after=await p.$eval('#evform [name=affecting]',e=>e.value);
  await p.click("[data-act='saveEv']"); await p.waitForTimeout(200);
  const e2=await su(p);
  await b.close();
  const checks=[
    ['as saved: 1 of 3 Lanes Closed, no error',/, 1 of 3 Lanes Closed,/.test(a)&&!/ERROR/.test(a)],
    ['as saved: 6:35 PM update names Inner Left',/6:35 PM 1 of 3 Lanes Closed \(Inner Left\)/.test(a)],
    ['edit: Report as was Shoulder Closed, follows the diagram to Primary Lanes',before==='shoulder'&&after==='primary'],
    ['edit: Shift Update gives the lane, no error',/, 1 of 3 Lanes Closed,/.test(e2)&&!/ERROR/.test(e2)],
    ['no page errors',errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({a,before,after,e2,errs}));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
