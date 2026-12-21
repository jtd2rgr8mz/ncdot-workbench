// Lanes reopened keeps a closed shoulder, Cleared resolves everything, and the line's counts and the diagram drawn a
// minute later for the same closure are one entry (19 Dec 2026, Austin: "Even when I hit lane reopen it still keeps the
// lane greyed out in the diagram. If any shoulders are selected they should be kept. Clear is what resolves the incident
// entirely, including any shoulder events. Lastly, the redundant first entry of road lane selection still persists").
// Usage: node reopen_clear.test.js <page>
// The fixture is his screenshot's entry #1 (US 1 South near Exit 98A, Wake): detected 08:24 from the CAD feed, 1 of 3
// lanes typed in the line at 08:24, the diagram (left shoulder and Inner Left) drawn at 08:25. Checks:
//  1. the diagram drawn at 08:25 fills in the 08:24 counts entry (one lanes entry, at 08:24, with the diagram) and says so;
//  2. a saved log holding both is joined when it opens; 3. a diagram showing a different count stays a second entry;
//  4. after "Lanes reopened" the lane view shows the lanes open and the left shoulder still blocked;
//  5. the lanes form opened after the reopening starts with the lanes open and the shoulder still marked;
//  6. after "Cleared" the lane view and the lanes form show nothing blocked; 7. the Shift Update says the shoulder was
//  closed after clearing (not "Closed"); 8. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1100}}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const W=ms=>p.waitForTimeout(ms||300);
  const today=new Date().toISOString().slice(0,10);
  await p.clock.setFixedTime(new Date(today+'T08:25:30'));
  const base={prefix:'US',number:'1',suffix:'',direction:'South',conc:[],routeName:'',exit:'98A',exitKey:'',crossStreet:'Tryon Road',county:'Wake',atms:'',tims:'',icmZone:0};
  const lay={ls:true,rs:true,names:['Inner Left','Center','Inner Right']};
  const ev0=[{id:'d',type:'detected',at:today+'T08:24',logged:today+'T13:24:00.000Z',patch:{source:'CAD Feed',kind:'crash'},text:''},
    {id:'l0',type:'lanes',at:today+'T08:24',logged:today+'T13:24:10.000Z',patch:{lanesClosed:'1',lanesTotal:'3',affecting:'primary'},text:'',src:'row'},
    {id:'q',type:'queue',at:today+'T08:25',logged:today+'T13:25:00.000Z',patch:{queue:'0'},text:''}];
  const log=evs=>JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'x',n:1,base,events:evs}]});
  const load=async d=>{await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),d); await p.reload(); await W(400);
    await p.click("[data-act='openLanes'][data-r='x']"); await W(); await p.click("[data-act='cancelEv']"); await W();};   /* opens the chronology */
  const lanes=()=>p.evaluate(()=>IncidentLog.state.incidents[0].events.filter(e=>e.type==='lanes').map(e=>e.at.slice(11)+'|'+(e.patch.layout?'diagram:'+e.patch.blocked.join('+'):'counts:'+e.patch.lanesClosed)));
  const view=()=>p.evaluate(()=>{const t=document.querySelector("table[data-row='x']");
    return {now:[...t.querySelectorAll('.lv .lvl')].map(c=>c.textContent.trim()+'='+(c.classList.contains('closed')?'X':'o')),hist:[...t.querySelectorAll('.lvhist .lvt')].map(e=>e.textContent.trim()),cap:(t.querySelector('.lvc')||{}).textContent||''};});
  const form=async()=>{await p.click("[data-act='openLanes'][data-r='x']"); await W();
    const r=await p.evaluate(()=>[...document.querySelectorAll('#lanediag button.ln')].map(x=>x.getAttribute('data-lane')+'='+(x.classList.contains('bk')?'X':'o')).join(' '));
    await p.click("[data-act='cancelEv']").catch(()=>{}); await W(); return r;};
  const mark=async keys=>{for(const k of keys){await p.click("#lanediag [data-lane='"+k+"']"); await W(100);}};
  await p.goto('file://'+require('path').resolve(page));
  // 1. counts in the line at 08:24, the diagram drawn at 08:25
  await load(log(ev0));
  await p.click("[data-new='lanes']"); await W(); await p.fill("#evform [name=time]","0825"); await mark(['LS','L0']);
  await p.click("[data-act='saveEv']"); await W();
  const j1=await lanes(), bar1=await p.evaluate(()=>(document.body.innerText.match(/The diagram fills in[^\n]*/)||[''])[0]), v1=await view();
  // 2. a saved log holding both entries
  await load(log(ev0.concat([{id:'l1',type:'lanes',at:today+'T08:25',logged:today+'T13:25:10.000Z',patch:{affecting:'primary',lanesClosed:'1',lanesTotal:'3',layout:lay,blocked:['LS','L0'],special:'',specialOther:''},text:''}])));
  const j2=await lanes();
  // 3. a different count stays apart
  await load(log(ev0.concat([{id:'l1',type:'lanes',at:today+'T08:25',logged:today+'T13:25:10.000Z',patch:{affecting:'primary',lanesClosed:'2',lanesTotal:'3',layout:lay,blocked:['L0','L1'],special:'',specialOther:''},text:''}])));
  const j3=await lanes();
  // 4-5. reopened at 08:26
  await load(log(ev0.concat([{id:'l1',type:'lanes',at:today+'T08:25',logged:today+'T13:25:10.000Z',patch:{affecting:'primary',lanesClosed:'1',lanesTotal:'3',layout:lay,blocked:['LS','L0'],special:'',specialOther:''},text:''}])));
  await p.click("[data-new='reopened']"); await W(); await p.fill("#evform [name=time]","0826"); await p.click("[data-act='saveEv']"); await W();
  const v4=await view(), f5=await form();
  // 6-7. cleared at 08:28
  await p.click("[data-new='cleared']"); await W(); await p.fill("#evform [name=time]","0828"); await p.click("[data-act='saveEv']"); await W();
  const v6=await view(), f6=await p.evaluate(()=>{const inc=IncidentLog.state.incidents[0];return IncidentLog.fold(inc).blocked.join('+');});
  await p.click("[data-new='lanes']"); await W();
  const f6b=await p.evaluate(()=>[...document.querySelectorAll('#lanediag button.ln')].filter(x=>x.classList.contains('bk')).length);
  await p.click("[data-act='cancelEv']").catch(()=>{}); await W();
  const sh=await p.evaluate(()=>IncidentLog.extraItems?IncidentLog.extraItems(IncidentLog.state.incidents[0]).map(x=>x.text).join(' | '):[...document.querySelectorAll("table[data-row='x'] .extraItem")].map(e=>e.textContent.trim()).join(' | '));
  await b.close();
  const checks=[
    ['the diagram drawn at 08:25 fills in the 08:24 counts entry, and says so',j1.join()==='08:24|diagram:LS+L0'&&/fills in the lanes entry of 08:24/.test(bar1)&&v1.hist.length===0],
    ['a saved log holding both is joined when it opens',j2.join()==='08:24|diagram:LS+L0'],
    ['a diagram with a different count stays a second entry',j3.length===2],
    ['after reopening: lanes open, left shoulder still blocked',v4.now.join()==='Left ShoulderBLOCKED=X,▲Inner Leftopen=o,▲Centeropen=o,▲Inner Rightopen=o,Right Shoulderopen=o'],
    ['the lanes form after reopening: lanes open, shoulder still marked',f5==='LS=X L0=o L1=o L2=o RS=o'],
    ['after clearing: nothing blocked in the view or the lanes form',v6.now.every(c=>/=o$/.test(c))&&f6===''&&f6b===0],
    ['the Shift Update details say the shoulder was closed',/Left Shoulder was Closed/.test(sh)],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({j1,bar1,v1,j2,j3,v4,f5,v6,f6,f6b,sh,errs:errs.slice(0,3)}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
