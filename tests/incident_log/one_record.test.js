// One moment, one record (16 Dec 2026, Austin: "the incident log's logic creates duplicate logged events like the initial
// lane closure and diagram, lane reopened, cleared, etc.").
// Usage: node one_record.test.js <page> <austin_test_2026-12-04_lane_moves.json>
// Before the fix the page kept two entries for one thing: the lane counts typed in the line and the diagram drawn for that
// closure at the start time; a reopened time typed in the line and the chronology's "Lanes reopened" button; a cleared time
// typed in the line and the "Cleared" button. The chronology then read "lanes reopened; lanes reopened". Checks:
//  1. through the page's own controls (line, diagram at Start, buttons), each of the three is logged once;
//  2. the kept lane entry has the diagram's detail (Inner Left, Center); 3. the account names each milestone once;
//  4. "Cleared" logged again at another time moves the one cleared time (no second entry) and says so;
//  5. two different lane states typed at the same minute stay two entries (27 Nov: each change is its own entry);
//  6. a saved log holding such pairs is joined when the page opens, notes kept, and Undo gives the saved log back;
//  7. Austin's 4 Dec lane test log has no pairs, so it opens unchanged; 8. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page,austin]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1100}}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const today=new Date().toISOString().slice(0,10);
  /* the page's clock is held at noon of that day (20 Dec 2026, the fix kept_lanes.test.js had on 19 Dec): run between 00:00 and
     about 08:00 UTC, "now" fell before the fixture's 08:00 entries and "two different lane states at one minute" failed on any build */
  await p.clock.setFixedTime(new Date(today+'T12:00:00'));
  const empty=JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:1,publishedAt:null,incidents:[]});
  const W=ms=>p.waitForTimeout(ms||250);
  const load=async d=>{await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),d); await p.reload(); await W(400);};
  const typeIn=async(sel,v)=>{await p.click(sel); await p.keyboard.press('Control+A'); await p.keyboard.type(v); await p.keyboard.press('Tab'); await W(300);};
  await p.goto('file://'+require('path').resolve(page)); await load(empty);
  await typeIn("input[data-f='start'][data-r='__new']","0800");
  const id=await p.evaluate(()=>IncidentLog.state.incidents[0].id);
  await typeIn(`input[data-f='lanesClosed'][data-r='${id}']`,"2");
  await typeIn(`input[data-f='lanesTotal'][data-r='${id}']`,"3");
  await p.click(`[data-act='openLanes'][data-r='${id}']`); await W();
  await p.click("[data-act='startTime']"); await W(100);
  await p.click("[data-lane='L0']"); await W(100); await p.click("[data-lane='L1']"); await W(100);
  await p.click("[data-act='saveEv']"); await W(400);
  await typeIn(`input[data-f='reopened'][data-r='${id}']`,"0900");
  await p.click("[data-new='reopened']"); await W(); await p.fill("#evform [name=time]","0900"); await p.click("[data-act='saveEv']"); await W(400);
  await typeIn(`input[data-f='cleared'][data-r='${id}']`,"0930");
  await p.click("[data-new='cleared']"); await W(); await p.fill("#evform [name=time]","0930"); await p.fill("#evform [name=text]","tow cleared"); await p.click("[data-act='saveEv']"); await W(400);
  const ui1=await p.evaluate(()=>{const inc=IncidentLog.state.incidents[0];const c=t=>inc.events.filter(e=>e.type===t);
    return {lanes:c('lanes').map(e=>e.patch), reopened:c('reopened').length, cleared:c('cleared').map(e=>e.at.slice(11)+'|'+e.text), text:IncidentLog.narrativeText(inc).text};});
  await p.click("[data-new='cleared']"); await W(); await p.fill("#evform [name=time]","0945"); await p.click("[data-act='saveEv']"); await W(400);
  const ui2=await p.evaluate(()=>({cleared:IncidentLog.state.incidents[0].events.filter(e=>e.type==='cleared').map(e=>e.at.slice(11)),bar:document.getElementById('bar').textContent}));
  // two different lane states typed at the same minute
  const two=await p.evaluate(()=>{const inc=IncidentLog.state.incidents[0];const n0=inc.events.filter(e=>e.type==='lanes').length;
    IncidentLog.rowEvent(inc,'lanes',{lanesClosed:'1',lanesTotal:'3',affecting:'primary'}); IncidentLog.rowEvent(inc,'lanes',{lanesClosed:'2',lanesTotal:'3',affecting:'primary'});
    if(IncidentLog.mergeDuplicates)IncidentLog.mergeDuplicates(inc); return inc.events.filter(e=>e.type==='lanes').length-n0;});
  // a saved log holding pairs
  const lay={ls:true,rs:true,names:['Inner Left','Center','Inner Right']};
  const saved={v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'d1',n:1,base:{prefix:'I-',number:'40',suffix:'',direction:'EB',conc:[],routeName:'',exit:'',exitKey:'',crossStreet:'',county:'Wake',atms:'',tims:'',icmZone:0},events:[
    {id:'e1',type:'detected',at:today+'T08:00',logged:today+'T13:00:00.000Z',patch:{source:'CCTV',kind:'crash'},text:''},
    {id:'e2',type:'lanes',at:today+'T08:00',logged:today+'T13:00:10.000Z',patch:{lanesClosed:'2',lanesTotal:'3',affecting:'primary'},text:'',src:'row'},
    {id:'e3',type:'lanes',at:today+'T08:00',logged:today+'T13:01:00.000Z',patch:{affecting:'primary',lanesClosed:'2',lanesTotal:'3',layout:lay,blocked:['L0','L1'],special:'',specialOther:''},text:'initial'},
    {id:'e4',type:'reopened',at:today+'T09:00',logged:today+'T14:00:00.000Z',patch:{},text:'',src:'row'},
    {id:'e5',type:'reopened',at:today+'T09:00',logged:today+'T14:00:30.000Z',patch:{},text:'wrecker gone'},
    {id:'e6',type:'cleared',at:today+'T09:30',logged:today+'T14:30:00.000Z',patch:{},text:'',src:'row'},
    {id:'e7',type:'cleared',at:today+'T09:30',logged:today+'T14:30:30.000Z',patch:{},text:''}]}]};
  await load(JSON.stringify(saved));
  const ld=await p.evaluate(()=>{const inc=IncidentLog.state.incidents[0];return {ids:inc.events.map(e=>e.id),lanes:inc.events.filter(e=>e.type==='lanes').map(e=>({src:e.src,text:e.text,layout:!!e.patch.layout})),
    reopenText:inc.events.filter(e=>e.type==='reopened').map(e=>e.text),bar:document.getElementById('bar').textContent,stored:JSON.parse(localStorage.getItem('tmc-incident-log-v1')).incidents[0].events.length};});
  await p.click("#bar button:text('Undo')"); await W(400);
  const undone=await p.evaluate(()=>IncidentLog.state.incidents[0].events.map(e=>e.id).join(','));
  const fx=require('fs').readFileSync(austin,'utf8');
  await load(fx);
  const ax=await p.evaluate(()=>({n:IncidentLog.state.incidents.reduce((a,i)=>a+i.events.length,0),bar:document.getElementById('bar').textContent}));
  const fxN=JSON.parse(fx).incidents.reduce((a,i)=>a+i.events.length,0);
  await b.close();
  const once=(t,w)=>t.split(w).length-1;
  const checks=[
    ['line counts + diagram at Start, reopened twice, cleared twice: one lane entry, one reopened, one cleared',ui1.lanes.length===1&&ui1.reopened===1&&ui1.cleared.length===1],
    ['the kept lane entry has the diagram (Inner Left, Center)',!!ui1.lanes[0]&&!!ui1.lanes[0].layout&&ui1.lanes[0].blocked.join()==='L0,L1'],
    ['the account names each milestone once, the note kept',once(ui1.text,'lanes reopened')===1&&once(ui1.text,'the incident cleared')===1&&once(ui1.text,'2 of 3 lanes closed')===1&&/tow cleared/i.test(ui1.text)],
    ['Cleared logged again at 09:45 moves the one cleared time and says so',ui2.cleared.join()==='09:45'&&/already logged at 09:30/.test(ui2.bar)],
    ['two different lane states at one minute stay two entries',two===2],
    ['a saved log with pairs is joined on opening: 7 entries become 4, notes kept, saved',ld.ids.join()==='e1,e2,e4,e6'&&ld.lanes[0].layout&&ld.lanes[0].src==='row'&&ld.lanes[0].text==='initial'&&ld.reopenText[0]==='wrecker gone'&&/3 duplicate chronology entries were joined/.test(ld.bar)&&ld.stored===4],
    ['Undo gives the saved log back',undone==='e1,e2,e3,e4,e5,e6,e7'],
    ["Austin's 4 Dec lane test log opens unchanged",ax.n===fxN&&!/duplicate/.test(ax.bar)],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({ui1,ui2,two,ld,undone,ax,fxN,errs:errs.slice(0,3)}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
