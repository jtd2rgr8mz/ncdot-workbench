// Typing into the new line of an empty log (4 Dec 2026, Austin's report 9:04 PM ET: "I cleared the incident log in
// browser, and it filled 5 entries with the same content").
// Usage: node new_line_lanes.test.js <page>
// Before the fix, a lane count entered in the new line (typed, or with its + / - buttons) threw an error: the entry was made
// but never shown or saved, the line kept its value, and every further click made another hidden entry, so five clicks
// later the log showed five entries with the same start and nothing else. Checks:
//  1. five clicks on "+" of Lanes closed, at the same place on screen, make one entry; 2. that entry has 5 lanes closed;
//  3. it is saved (a reload shows the same one entry); 4. typing a count in the new line makes one entry with that count;
//  5. typing "40" in the new line's road number, with Show "Cleared" on, makes one entry with road 40, shown, not hidden by
//     the filter (before: each keystroke made two entries, because re-drawing the rows sent the removed field a change
//     event, and the caret jumped to the front, so "40" became "04"); 6. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const empty=JSON.stringify({v:1,shift:{date:new Date().toISOString().slice(0,10),crossesMidnight:false},fmt24:true,autoIcm:true,nextN:1,publishedAt:null,incidents:[]});
  await p.goto('file://'+require('path').resolve(page)); await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),empty); await p.reload(); await p.waitForTimeout(300);
  const box=await p.$("button[data-step='1'][data-for='lanesClosed'][data-r='__new']").then(h=>h.boundingBox());
  for(let i=0;i<5;i++){await p.mouse.click(box.x+box.width/2,box.y+box.height/2); await p.waitForTimeout(250);}
  await p.waitForTimeout(300);
  const lanes=()=>p.evaluate(()=>IncidentLog.state.incidents.map(i=>IncidentLog.fold(i).lanesClosed));
  const afterClicks=await lanes();
  await p.reload(); await p.waitForTimeout(400); const afterReload=await lanes();
  await p.click("input[data-f='lanesTotal'][data-r='__new']"); await p.keyboard.type('3'); await p.keyboard.press('Tab'); await p.waitForTimeout(400);
  const afterTyping=await lanes();
  await p.click("[data-filter='cleared']"); await p.waitForTimeout(200);
  await p.click("input[data-f='number'][data-r='__new']"); await p.keyboard.type('40'); await p.keyboard.press('Tab'); await p.waitForTimeout(400);
  const filt=await p.evaluate(()=>{const s=IncidentLog.state.incidents, last=s[s.length-1];return {n:s.length,shown:!!document.querySelector("table[data-row='"+last.id+"']"),num:last.base.number};});
  await b.close();
  const checks=[
    ['five clicks make one entry',afterClicks.length===1],
    ['that entry has 5 lanes closed',String(afterClicks[0])==='5'],
    ['it is saved (a reload shows the same one entry)',afterReload.length===1&&String(afterReload[0])==='5'],
    ['a count typed in the new line makes one more entry',afterTyping.length===2],
    ['typing "40" in the new line makes one entry with road 40, shown with Show "Cleared" on',filt.n===3&&filt.shown&&filt.num==='40'],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({afterClicks,afterReload,afterTyping,filt,errs:errs.slice(0,2)}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
