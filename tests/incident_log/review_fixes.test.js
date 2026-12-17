// The eight findings of the code review of pull request #14 (11 Dec 2026), each checked on the built page, offline.
// Usage: node review_fixes.test.js <page>
// NCDOT's gis11 is answered by small stand-ins written here (or by ncdot_stub.js); every other outside request is refused.
// Checks, by finding:
//  1. another tab's save does not drop this tab's work: an open form and a change not yet written are kept, the page warns
//     that the log changed in another tab, writes nothing until the operator picks "Save over it" or "Reload", and each
//     choice does what it says;
//  2. the snapshot map draws no entry number (entries are renumbered, the image is not);
//  3. a cross road written "US 19W" is searched as US 19W (RouteQualifier 6), not as plain US 19;
//  4. the inset map highlights a Business route, not the mainline route with the same number;
//  5. the Start button resets a new Lanes form to the start's layout and special location, not only its blocked lanes;
//  6. after Undo, Import, or taking another tab's copy, entries are quiet again until the next Compose;
//  7. the fallback from a qualified route to the route itself is only for retired Business routes: US 19W, or a US 70 BUS
//     that is not retired in that county, gives "NCDOT shows no ... in that county";
//  8. every path that .gitattributes keeps byte for byte (-text) is named in CONTRIBUTING.md;
//  and no page errors.
const {chromium}=require('playwright'), path=require('path'), fs=require('fs'), stub=require('./ncdot_stub.js');
const KEY='tmc-incident-log-v1', ROOT=path.join(__dirname,'..','..');
const [pageFile]=process.argv.slice(2), url='file://'+path.resolve(pageFile), errs=[], checks=[], info={};
const check=(name,ok,detail)=>{checks.push([name,!!ok]);if(!ok)info[name]=detail;};
let seq=0; const id=()=>'t'+(++seq)+'x';
function entry(base,events){
  const b=Object.assign({prefix:'',number:'',suffix:'',direction:'',conc:[],routeName:'',exit:'',exitKey:'',crossStreet:'',county:'',atms:'',tims:'',icmZone:0},base);
  return {id:id(),n:0,base:b,events:events.map(e=>Object.assign({id:id(),logged:'2026-12-10T13:00:00.000Z',patch:{},text:''},e))};
}
const state=incs=>({v:1,shift:{date:'2026-12-10',crossesMidnight:false},fmt24:true,autoIcm:true,nextN:incs.length+1,publishedAt:null,incidents:incs});
const detected=at=>({type:'detected',at,patch:{source:'Camera',kind:'crash'}});
async function open(ctx,st){
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  if(st)await p.addInitScript(([k,d])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,d);sessionStorage.setItem('seeded','1');}},[KEY,JSON.stringify(st)]);
  await p.goto(url); await p.waitForTimeout(300); return p;
}
const R="table[data-row]:not([data-row='__new'])";
const quiet=p=>p.evaluate(R=>({need:[...document.querySelectorAll('.needNote')].map(x=>x.textContent).filter(Boolean),
  red:[...document.querySelectorAll(R+' [data-f]')].filter(x=>x.style.backgroundColor==='rgb(255, 183, 183)').map(x=>x.getAttribute('data-f'))}),R);
const barText=p=>p.evaluate(()=>document.getElementById('bar').innerText);
const barButtons=p=>p.$$eval('#bar button',b=>b.map(x=>x.textContent));
async function clickBar(p,label){for(const x of await p.$$('#bar button'))if((await x.textContent())===label){await x.click();return true;}return false;}
const stored=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
// a gis11 stand-in: roads(where) gives the features for a roads query; everything else is empty
async function ncdot(ctx,roads,wheres){
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||''), w=body.get('where')||'', h={'access-control-allow-origin':'*'};
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    let j={features:[]};
    if(/GeometryServer\/project/.test(u))j=body.get('outSR')==='4326'?{geometries:[{x:-78.55,y:35.6877}]}:{geometries:[{x:2130000,y:715000}]};
    else if(/StateMaintainedRoads/.test(u)&&/query/.test(u)){if(wheres)wheres.push(w);j={features:roads(w)};}
    return r.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify(j)});
  });
}
const line=(rid,pts,a)=>({attributes:Object.assign({RouteID:rid,Direction:'WB',LocCntyCode:'092',RouteClass:'2',RouteNumber:'',RouteQualifier:'0',StreetName:'',OBJECTID:1},a||{}),geometry:{paths:[pts]}});
async function snapshot(p,incId){
  await p.click(`[data-act='snapshot'][data-r='${incId}']`); await p.waitForTimeout(200);
  await p.waitForFunction(i=>{const x=document.querySelector(`.snapBox[data-r='${i}']`);return x&&x.innerText&&!/Asking NCDOT/.test(x.innerText);},incId,{timeout:60000}).catch(()=>{});
  await p.waitForTimeout(300);
  return p.evaluate(i=>(document.querySelector(`.snapBox[data-r='${i}']`)||{}).innerText||'',incId);
}

(async()=>{
  const b=await chromium.launch();

  // ---- 1. another tab's save while this tab has an open form, then while it has a change not yet written ----
  {
    const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await ctx.route(/^https?:/,r=>r.abort());
    const e=entry({prefix:'I-',number:'40',direction:'East',county:'Wake',exit:'293'},[detected('2026-12-10T08:00')]);
    const A=await open(ctx,state([e])), B=await open(ctx);
    await A.click(`[data-act='toggleChrono'][data-r='${e.id}']`); await A.waitForTimeout(150);
    await A.click("[data-new='note']"); await A.waitForTimeout(150); await A.fill("#evform [name=text]",'half-typed note');
    await B.click('#newInc'); await B.waitForTimeout(700);            // B saves a log with two entries
    const formKept=await A.evaluate(()=>{const t=document.querySelector('#evform [name=text]');return t?t.value:null;});
    const aCount=await A.evaluate(()=>IncidentLog.state.incidents.length), bar1=await barText(A), btn1=await barButtons(A);
    await A.waitForTimeout(400); const store1=(await stored(A)).incidents.length;
    check('1a. an open form is kept when another tab saves',formKept==='half-typed note'&&aCount===1,{formKept,aCount});
    check('1b. the page warns that the log changed in another tab and offers Save over it / Reload',/changed in another tab/.test(bar1)&&btn1.includes('Save over it')&&btn1.includes('Reload'),{bar1,btn1});
    check('1c. nothing is written over the other tab’s log until the operator chooses',store1===2,{store1});
    await clickBar(A,'Reload'); await A.waitForTimeout(300);
    const after=await A.evaluate(()=>({n:IncidentLog.state.incidents.length,form:!!document.querySelector('#evform [name=text]')}));
    check('1d. Reload takes the other tab’s version',after.n===2&&!after.form,after);
    // a change typed in A that is not written yet (the 150 ms save delay) when the other tab's write arrives
    const r1=await A.evaluate(([k,R])=>{
      const el=document.querySelector(R+" [data-f='crossStreet']"); el.value='Hammond'; el.dispatchEvent(new Event('input',{bubbles:true}));
      const other=JSON.parse(localStorage.getItem(k)); other.incidents.forEach(i=>{i.base.atms='99999999999';}); localStorage.setItem(k,JSON.stringify(other));
      window.dispatchEvent(new StorageEvent('storage',{key:k}));
      return IncidentLog.state.incidents.map(i=>i.base.crossStreet).join(',');},[KEY,R]);
    await A.waitForTimeout(400);
    const s2=await stored(A), bar2=await barText(A);
    check('1e. a change not yet written is kept, and not written over the other tab’s log',/Hammond/.test(r1)&&!JSON.stringify(s2).includes('Hammond')&&/changed in another tab/.test(bar2),{r1,bar2});
    await clickBar(A,'Save over it'); await A.waitForTimeout(400);
    const s3=await stored(A);
    check('1f. Save over it writes this tab’s log, with the kept change',JSON.stringify(s3).includes('Hammond')&&!JSON.stringify(s3).includes('99999999999'),{s3:JSON.stringify(s3).slice(0,300)});
    await ctx.close();
  }

  // ---- 2. no entry number in the drawn snapshot (entry #2, Cary data recorded 6 Nov) ----
  {
    const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await stub.install(ctx);
    const e1=entry({prefix:'I-',number:'40',direction:'West'},[detected('2026-12-10T07:00')]);
    const e2=entry({prefix:'I-',number:'40',direction:'East',exit:'293',county:'Wake',atms:'12345678901'},[detected('2026-12-10T14:35'),{type:'lanes',at:'2026-12-10T14:35',patch:{affecting:'primary',lanesClosed:'2',lanesTotal:'4'}}]);
    const p=await open(ctx,state([e1,e2]));
    await p.evaluate(()=>{const said=[],f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t){said.push(String(t));return f.apply(this,arguments);};window.__words=said;});
    const text=await snapshot(p,e2.id); const words=await p.evaluate(()=>window.__words||[]), all=words.join(' | ');
    check('2. the snapshot map draws no entry number',words.length>20&&/I-40 East/.test(all)&&!/#\d/.test(all)&&!/Incident log entry/.test(all),{text:text.slice(0,200),words:words.slice(0,30)});
    await ctx.close();
  }

  // ---- 3. "US 19W" as the cross road ----
  {
    const ctx=await b.newContext({viewport:{width:1500,height:1000}}), wheres=[];
    await ncdot(ctx,w=>{
      if(/RouteNumber='70'/.test(w)&&/RouteQualifier='0'/.test(w))return [line('20000070092',[[2129000,715000,10],[2131000,715000,10.4]],{RouteNumber:'70'})];
      if(/RouteNumber='19'/.test(w)&&/RouteQualifier='6'/.test(w))return [line('20000019092W',[[2130000,714000,0],[2130000,716000,0.4]],{RouteNumber:'19',RouteQualifier:'6',StreetName:'US 19W'})];
      return [];},wheres);
    const e=entry({prefix:'US',number:'70',direction:'West',county:'Wake',crossStreet:'US 19W'},[detected('2026-12-10T08:00')]);
    const p=await open(ctx,state([e])); const text=await snapshot(p,e.id);
    const q19=wheres.filter(w=>/Number='19'/.test(w));
    check('3. a cross road "US 19W" is searched as US 19W (RouteQualifier 6) and found',q19.length>0&&q19.every(w=>/Qualifier='6'/.test(w)&&!/Qualifier='0'/.test(w))&&/where US 19W crosses the route/.test(text),{q19,text:text.slice(0,300)});
    await ctx.close();
  }

  // ---- 4 and 7b. US 70 BUS in Johnston County, where NCDOT has a Business route, beside mainline US 70 ----
  {
    const ctx=await b.newContext({viewport:{width:1500,height:1000}});
    const bus=line('20600070051',[[2129000,715000,10],[2131000,715000,10.4]],{RouteNumber:'70',RouteQualifier:'9',LocCntyCode:'051'});
    const mainline=line('20000070051',[[2129000,705000,3],[2131000,705000,3.4]],{RouteNumber:'70',RouteQualifier:'0',LocCntyCode:'051'});
    await ncdot(ctx,w=>{
      if(/RouteNumber='70'/.test(w)&&/RouteQualifier='9'/.test(w))return [bus];
      if(/RouteNumber='70'/.test(w))return [mainline];
      if(/Raynor/.test(w))return [line('40002555051',[[2130000,714000,0],[2130000,716000,0.4]],{RouteClass:'4',StreetName:'Raynor Rd',LocCntyCode:'051'})];
      if(/RouteClass IN \('1','2','3'\)/.test(w)||w==='1=1')return [bus,mainline];
      return [];});
    const e=entry({prefix:'US',number:'70',suffix:'BUS',direction:'West',county:'Johnston',crossStreet:'Raynor'},[detected('2026-12-10T08:00')]);
    const p=await open(ctx,state([e]));
    await p.evaluate(()=>{const P=CanvasRenderingContext2D.prototype,bp=P.beginPath,mt=P.moveTo,sk=P.stroke;window.__halo=[];
      P.beginPath=function(){this.__m=0;return bp.apply(this,arguments);};P.moveTo=function(){this.__m=(this.__m||0)+1;return mt.apply(this,arguments);};
      P.stroke=function(){if(/^rgba\(255, 196, 0, 0\.7\d*\)$/.test(this.strokeStyle))window.__halo.push(this.__m||0);return sk.apply(this,arguments);};});
    const text=await snapshot(p,e.id), halo=await p.evaluate(()=>window.__halo);
    check('4. the inset map highlights the Business route only, not mainline US 70',/Fixed by: where Raynor/.test(text)&&halo.length===1&&halo[0]===1,{halo,text:text.slice(0,300)});
    await ctx.close();
  }

  // ---- 7. the fallback to the route itself only for retired Business routes ----
  for(const [label,sfx,num] of [['US 19W','W','19'],['US 70 BUS','BUS','70']]){
    const ctx=await b.newContext({viewport:{width:1500,height:1000}});
    await ncdot(ctx,w=>{
      if(new RegExp(`RouteNumber='${num}'`).test(w)&&/RouteQualifier='0'/.test(w))return [line('200000'+num+'051',[[2129000,715000,10],[2131000,715000,10.4]],{RouteNumber:num,LocCntyCode:'051'})];
      if(/Raynor/.test(w))return [line('40002555051',[[2130000,714000,0],[2130000,716000,0.4]],{RouteClass:'4',StreetName:'Raynor Rd',LocCntyCode:'051'})];
      return [];});
    const e=entry({prefix:'US',number:num,suffix:sfx,direction:'West',county:'Johnston',crossStreet:'Raynor'},[detected('2026-12-10T08:00')]);
    const p=await open(ctx,state([e])); const text=await snapshot(p,e.id);
    check(`7. ${label} where NCDOT has none in the county: "NCDOT shows no ${label} in that county", not a point on US ${num}`,
      new RegExp(`NCDOT shows no ${label} in that county`).test(text)&&!/Fixed by/.test(text),{text:text.slice(0,300)});
    await ctx.close();
  }

  // ---- 5. the Start button: layout and special location at the start ----
  {
    const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await ctx.route(/^https?:/,r=>r.abort());
    const e=entry({prefix:'I-',number:'40',direction:'East',county:'Wake',exit:'293'},[detected('2026-12-10T08:00'),
      {type:'lanes',at:'2026-12-10T08:00',patch:{affecting:'primary',lanesClosed:'1',lanesTotal:'2',layout:{ls:true,rs:true,names:['Center Left','Center Right']},blocked:['L1'],special:'',specialOther:''}},
      {type:'lanes',at:'2026-12-10T09:00',patch:{affecting:'primary',lanesClosed:'1',lanesTotal:'3',layout:{ls:true,rs:true,names:['Inner Left','Center','Inner Right']},blocked:['L0'],special:'Bridge',specialOther:''}}]);
    const p=await open(ctx,state([e]));
    await p.click(`[data-act='toggleChrono'][data-r='${e.id}']`); await p.waitForTimeout(150);
    await p.click("[data-new='lanes']"); await p.waitForTimeout(150); await p.click("[data-act='startTime']"); await p.waitForTimeout(150);
    const form=await p.evaluate(()=>({n:document.querySelector("#evform select[data-lc='n']").value,special:document.querySelector("#evform select[data-lc='special']").value,
      blocked:[...document.querySelectorAll('#lanediag .bk')].map(x=>x.getAttribute('data-lane')+':'+x.querySelector('.nm').textContent)}));
    await p.click("[data-act='saveEv']"); await p.waitForTimeout(300);
    // Since the project's L98 and L99 (17 Dec, D43) a lanes entry saved at a time that already holds one saying the same thing is
    // not added again (one record per moment), so the saved state is read from the lanes entry at the start time, and the
    // number of lanes entries must not grow.
    const saved=await p.evaluate(()=>{const evs=IncidentLog.state.incidents[0].events.filter(x=>x.type==='lanes'),ev=evs.filter(x=>x.at==='2026-12-10T08:00').slice(-1)[0];return {count:evs.length,names:ev.patch.layout.names,blocked:ev.patch.blocked,special:ev.patch.special};});
    check('5. Start resets the Lanes form to the start’s 2-lane layout, its blocked lane and no special location',
      form.n==='2'&&form.special===''&&form.blocked.join()==='L1:Center Right'&&saved.count===2&&saved.names.length===2&&saved.blocked.join()==='L1'&&saved.special==='',{form,saved});
    await ctx.close();
  }

  // ---- 6. entries quiet again after Undo, Import and another tab's copy ----
  {
    const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await ctx.route(/^https?:/,r=>r.abort());
    const half=()=>entry({prefix:'I-',number:'40'},[detected('2026-12-10T08:00')]);
    const st=state([half(),half()]);
    const p=await open(ctx,st);
    const compose=async()=>{await p.click('#composeButton');await p.waitForTimeout(300);return (await quiet(p)).red.length>0;};
    const marked1=await compose();
    await p.click(`${R} .numRemove`); await p.waitForTimeout(300); await clickBar(p,'Undo'); await p.waitForTimeout(400);
    const afterUndo=await quiet(p);
    const marked2=await compose();
    await p.setInputFiles('#file',{name:'log.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(st))}); await p.waitForTimeout(300);
    await clickBar(p,'Replace'); await p.waitForTimeout(400);
    const afterImport=await quiet(p);
    const marked3=await compose(); await p.waitForTimeout(400);
    await p.evaluate(([k,d])=>{localStorage.setItem(k,d);window.dispatchEvent(new StorageEvent('storage',{key:k}));},[KEY,JSON.stringify(st)]); await p.waitForTimeout(400);
    const afterTab=await quiet(p);
    const none=q=>q.red.length===0&&q.need.length===0;
    check('6a. quiet again after Undo',marked1&&none(afterUndo),{marked1,afterUndo});
    check('6b. quiet again after Import',marked2&&none(afterImport),{marked2,afterImport});
    check('6c. quiet again after taking another tab’s copy',marked3&&none(afterTab),{marked3,afterTab});
    await ctx.close();
  }
  await b.close();

  // ---- 8. CONTRIBUTING.md names every path .gitattributes keeps byte for byte ----
  const attrs=fs.readFileSync(path.join(ROOT,'.gitattributes'),'utf8').split('\n').filter(l=>/^\S+\s+-text\b/.test(l)).map(l=>l.split(/\s+/)[0].replace(/\/\*\*$/,''));
  const contrib=fs.readFileSync(path.join(ROOT,'CONTRIBUTING.md'),'utf8');
  check('8. CONTRIBUTING.md names every path kept byte for byte (-text): '+attrs.join(', '),attrs.length>0&&attrs.every(a=>contrib.includes(a)),{attrs});

  check('no page errors',errs.length===0,errs.slice(0,3));
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify(info));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
