// Lane counts kept after the lanes reopen or the incident clears (17 Dec 2026, Austin: "It shouldn't clear the amount of
// lanes in the output log when the event is cleared. The initial, last, any others must be kept in log and not be downed
// to 0"), and the parts taken from, and left out of, the copy he sent the same morning (05a421fa).
// Usage: node kept_lanes.test.js <page> <austin_screenshot_2026-12-17_cleared_lanes.json>
// The fixture is his screenshot's entry #1 (I-40 East, Exit 295): left shoulder and Inner Left closed 07:53, left shoulder
// only 07:56, all open 07:56, cleared 07:56. Before, the line read "0 of 3" and the map pop-up "0 of 3 lanes closed". Checks:
//  1. the line keeps the highest closure, 1 of 3, and says so on the field (before the incident clears it shows the state
//  now, since a count typed there is the next state: full_trial.js step 4 reopens with 0 and closes again with 1); 2. the Shift Update keeps 1 of 3 and every later
//  state in "Updates:"; 3. the lane view keeps each earlier state (07:53, 07:56); 4. a lane total typed in the line after
//  clearing does not close lanes again (the other field shows the kept count, the state now is what changes);
//  5. a count above 0 typed after reopening is a new closure; 6. a lanes entry with no note that changes nothing records nothing;
//  7. "Cleared" again on a cleared entry asks for no reopened time and moves the one cleared time;
//  left out of 05a421fa: 8. a count filled in hours later is logged at its own time, not moved to the start;
//  9. a reopened time typed in the line does not move a lanes entry's own time; 10. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page,fixture]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1100}}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const W=ms=>p.waitForTimeout(ms||300);
  const today=new Date().toISOString().slice(0,10);
  /* the page's clock is held at noon of that day (19 Dec 2026): a value typed in the line is logged at the time it is typed,
     and run between 00:00 and about 08:00 UTC (7 PM to 3 AM ET) that time fell before the fixture's 07:5x entries, so three
     checks failed on any build, this one or an earlier one */
  await p.clock.setFixedTime(new Date(today+'T12:00:00'));
  const fx=require('fs').readFileSync(fixture,'utf8').replace(/2026-12-17/g,today);
  const load=async d=>{await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),d); await p.reload(); await W(400);};
  const typeIn=async(sel,v)=>{await p.click(sel); await p.keyboard.press('Control+A'); await p.keyboard.type(v); await p.keyboard.press('Tab'); await W();};
  const line=()=>p.evaluate(()=>{const t=document.querySelector("table[data-row='a1']"),f=k=>t.querySelector("[data-f='"+k+"']");
    return {closed:f('lanesClosed').value,total:f('lanesTotal').value,title:f('lanesClosed').title,hist:[...t.querySelectorAll('.lvhist .lvt')].map(e=>e.textContent.trim())};});
  await p.goto('file://'+require('path').resolve(page)); await load(fx);
  const l1=await line();
  const shift=await p.evaluate(()=>IncidentLog.composeIncident(IncidentLog.state.incidents[0]).html);
  await typeIn("input[data-f='lanesTotal'][data-r='a1']","4");
  const t4=await p.evaluate(()=>{const s=IncidentLog.fold(IncidentLog.state.incidents[0]);return {lc:s.lanesClosed,lt:s.lanesTotal,status:s.status};});
  await load(fx);
  await typeIn("input[data-f='lanesClosed'][data-r='a1']","2");
  const re=await p.evaluate(()=>{const s=IncidentLog.fold(IncidentLog.state.incidents[0]);return {lc:s.lanesClosed,status:s.status};});
  await load(fx);
  await p.click("[data-act='openLanes'][data-r='a1']"); await W(); await p.fill("#evform [name=time]","0800"); await p.click("[data-act='saveEv']"); await W();
  const same=await p.evaluate(()=>({n:IncidentLog.state.incidents[0].events.length,msg:(document.querySelector('#evMsg')||{}).textContent||''}));
  await p.click("[data-act='cancelEv']",{timeout:2000}).catch(()=>{}); await W();
  await p.click("[data-new='cleared']"); await W();
  const asks=await p.evaluate(()=>!!document.querySelector("#evform [name=reopenTime]"));
  await p.fill("#evform [name=time]","0810"); await p.click("[data-act='saveEv']"); await W();
  const cl=await p.evaluate(()=>IncidentLog.state.incidents[0].events.filter(e=>e.type==='cleared').map(e=>e.at.slice(11)));
  // left out of 05a421fa
  const base={prefix:'I-',number:'40',suffix:'',direction:'East',conc:[],routeName:'',exit:'',exitKey:'',crossStreet:'',county:'Wake',atms:'',tims:'',icmZone:0};
  const lay={ls:true,rs:true,names:['Inner Left','Center','Inner Right']};
  await load(JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'x',n:1,base,events:[
    {id:'d',type:'detected',at:today+'T06:00',logged:today+'T11:00:00.000Z',patch:{source:'CCTV',kind:'crash'},text:''},
    {id:'l',type:'lanes',at:today+'T06:00',logged:today+'T11:00:10.000Z',patch:{lanesClosed:'',lanesTotal:'3',affecting:'primary'},text:'',src:'row'}]}]}));
  const late=await p.evaluate(()=>{const inc=IncidentLog.state.incidents[0];IncidentLog.rowEvent(inc,'lanes',{lanesClosed:'1',lanesTotal:'3',affecting:'primary'});
    return inc.events.filter(e=>e.type==='lanes').map(e=>e.at.slice(11)+'|'+e.patch.lanesClosed);});
  await load(JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'x',n:1,base,events:[
    {id:'d',type:'detected',at:today+'T07:50',logged:today+'T12:50:00.000Z',patch:{source:'CCTV',kind:'crash'},text:''},
    {id:'l1',type:'lanes',at:today+'T07:51',logged:today+'T12:51:00.000Z',patch:{affecting:'primary',lanesClosed:'1',lanesTotal:'3',layout:lay,blocked:['L0'],special:'',specialOther:''},text:''},
    {id:'l2',type:'lanes',at:today+'T07:58',logged:today+'T12:58:00.000Z',patch:{affecting:'primary',lanesClosed:'0',lanesTotal:'3',layout:lay,blocked:[],special:'',specialOther:''},text:'checked on camera'}]}]}));
  await typeIn("input[data-f='reopened'][data-r='x']","0755");
  const mv=await p.evaluate(()=>{const e=IncidentLog.state.incidents[0].events;return {l2:e.filter(x=>x.id==='l2')[0].at.slice(11),re:e.filter(x=>x.type==='reopened').map(x=>x.at.slice(11))};});
  await b.close();
  const checks=[
    ['the line keeps the highest closure, 1 of 3, and says why',l1.closed==='1'&&l1.total==='3'&&/Highest closure, 1 of 3 lanes closed at 07:53/.test(l1.title)],
    ['the Shift Update keeps 1 of 3 and each later state',/, 1 of 3 Lanes Closed,/.test(shift)&&/Updates: 7:53 AM 1 of 3 Lanes Closed \(Inner Left\), Left Shoulder Closed; 7:56 AM All Lanes Open/.test(shift)],
    ['the lane view keeps the earlier states (07:53, 07:56)',['07:53','07:56'].every(t=>l1.hist.indexOf(t)>=0)],
    ['a total typed after clearing does not close lanes again',t4.lc==='0'&&t4.lt==='4'&&t4.status==='cleared'],
    ['a count above 0 typed after reopening is a new closure',re.lc==='2'&&re.status==='active'],
    ['a lanes entry that changes nothing records nothing, and says so',same.n===7&&/Nothing changed/.test(same.msg)],
    ['Cleared again asks for no reopened time and moves the one cleared time',!asks&&cl.join()==='08:10'],
    ['a count filled in hours later stays at its own time',late.length===2&&late[0]==='06:00|'&&late[1].split('|')[1]==='1'&&late[1].split('|')[0]!=='06:00'],
    ["a reopened time typed in the line leaves the lanes entry's time alone",mv.l2==='07:58'&&mv.re.join()==='07:55'],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({l1,shift,t4,re,same,asks,cl,late,mv,errs:errs.slice(0,3)}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
