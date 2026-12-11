// Incident log clean-up of 10 Dec 2026 (Austin: numbering restarts at 1, entries may stay unfilled without errors, the map
// snapshot drawn as a transportation map). Usage: node cleanup.test.js <page> [<map png out>]
// Offline: NCDOT is answered by ncdot_stub.js from responses recorded 6 Nov; relief and basemap hosts are refused.
// Checks:
//  1. first opening shows #1 in the new line; 2. after three entries and removing #1, the entries are #1 #2 and the new line #3;
//  3. Clear All, then a new entry is #1; 4. New shift keeps the open entries numbered from 1;
//  5. a blank entry raises nothing: no "Needs attention", no red field, left out of the Shift Update and both chronologies;
//  6. its Mini-Update says it is blank; 7. a half-filled entry (I-40 only) shows no missing-field errors after focus leaves it,
//     nor after a reload, and the Shift Update shows ___ in its gaps;
//  8. a wrong value (ATMS 123) is pointed out at once; 9. Compose then marks the missing fields and says entries contain errors;
// 10. a snapshot on I-40 East exit 293 draws a map image (1200 wide, title, legend) and says relief was not available;
// 11. the map carries the entry's pop-up details, without the entry number (11 Dec, review of PR #14: entries are renumbered,
//     a kept image is not), checked through the words of the drawing; 12. no page errors.
const {chromium}=require('playwright'), path=require('path'), fs=require('fs'), stub=require('./ncdot_stub.js');
(async()=>{
  const [page,pngOut]=process.argv.slice(2), errs=[], url='file://'+path.resolve(page);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await stub.install(ctx);
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const today=await p.evaluate(()=>0).then(()=>new Date(Date.now()-5*3600e3).toISOString().slice(0,10));
  await p.goto(url); await p.evaluate(()=>localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const nums=()=>p.$$eval('.entryNumber',e=>e.map(x=>x.textContent.trim()).join(' '));
  const R="table[data-row]:not([data-row='__new'])";
  const r1=await nums();
  for(let i=0;i<3;i++){await p.click('#newInc');await p.waitForTimeout(120);}
  await p.click(R+' .numRemove'); await p.waitForTimeout(250);
  const r2=await nums();
  await p.click('#clearAll'); await p.waitForTimeout(500); await p.click('#clearAll'); await p.waitForTimeout(300);
  await p.click('#newInc'); await p.waitForTimeout(200); const r3=await nums();
  // New shift: three entries, the first cleared; after New shift the two open ones are #1 #2
  await p.evaluate(()=>{const S=IncidentLog.state;S.incidents=[];for(let i=0;i<3;i++){const x=IncidentLog.makeIncident();x.base.prefix='I-';x.base.number=String(40+i);S.incidents.push(x);}
    IncidentLog.addEventTo(S.incidents[0],'cleared',S.incidents[0].events[0].at,{},'');IncidentLog.setState(S);});
  await p.click('#newShift'); await p.waitForTimeout(200);
  const ok=await p.$("#bar input[type=button], #bar button"); if(ok){const bs=await p.$$('#bar input[type=button], #bar button');for(const x of bs){const v=await x.evaluate(e=>e.value||e.textContent);if(/Start new shift/.test(v)){await x.click();break;}}}
  await p.waitForTimeout(300); const r4=await nums(), r4n=await p.evaluate(()=>IncidentLog.state.incidents.map(i=>i.base.number).join(','));
  // blank entry
  await p.evaluate(()=>{localStorage.clear();}); await p.reload(); await p.waitForTimeout(300);
  await p.click('#newInc'); await p.waitForTimeout(150); await p.mouse.click(5,5); await p.waitForTimeout(200); await p.reload(); await p.waitForTimeout(300);
  const quiet=async()=>p.evaluate(R=>({need:[...document.querySelectorAll('.needNote')].map(x=>x.textContent).filter(Boolean),
    red:[...document.querySelectorAll(R+' [data-f]')].filter(x=>x.style.backgroundColor==='rgb(255, 183, 183)').map(x=>x.getAttribute('data-f'))}),R);
  const q5=await quiet(); const outs={};
  for(const k of ['update','chronoAll','since']){await p.click(`[data-out='${k}']`);await p.waitForTimeout(100);outs[k]=await p.innerText('#outputArea');}
  await p.click(R+" [data-act='showMini']"); await p.waitForTimeout(150); const mini=await p.innerText('#outputArea');
  // half-filled entry
  await p.selectOption(R+" [data-f='prefix']",'I-'); await p.fill(R+" [data-f='number']",'40'); await p.keyboard.press('Tab'); await p.mouse.click(5,5); await p.waitForTimeout(300);
  await p.click("[data-out='update']"); await p.waitForTimeout(100);
  const q7a=await quiet(), out7=await p.innerText('#outputArea'); await p.reload(); await p.waitForTimeout(300); const q7b=await quiet();
  await p.fill(R+" [data-f='atms']",'123'); await p.keyboard.press('Tab'); await p.mouse.click(5,5); await p.waitForTimeout(300); const q8=await quiet();
  await p.click('#composeButton'); await p.waitForTimeout(300); const q9=await quiet(), bar9=await p.innerText('#bar');
  // map snapshot
  await p.evaluate(t=>{const S=IncidentLog.state;const x=S.incidents[0];Object.assign(x.base,{prefix:'I-',number:'40',direction:'East',exit:'293',county:'Wake',atms:'12345678901'});
    x.events[0].at=t+'T14:35';x.events[0].patch={source:'Camera',kind:'crash'};IncidentLog.addEventTo(x,'lanes',t+'T14:35',{affecting:'primary',lanesClosed:'2',lanesTotal:'4'},'');IncidentLog.setState(S);},today);
  await p.waitForTimeout(200);
  await p.click(R+" [data-act='snapshot']");
  await p.waitForFunction(()=>{const x=document.querySelector('.snapBox');return x&&(x.querySelector('img.snapMap')||/no map image|snapError/.test(x.innerHTML))&&!/Asking NCDOT/.test(x.innerText);},null,{timeout:60000}).catch(()=>{});
  const map=await p.evaluate(async()=>{const im=document.querySelector('img.snapMap');if(!im)return null;await im.decode().catch(()=>{});return {w:im.naturalWidth,h:im.naturalHeight,src:im.src};});
  if(map&&pngOut)fs.writeFileSync(pngOut,Buffer.from(map.src.split(',')[1],'base64'));
  // the drawing's words: draw again into a recorder to read the text it writes
  const words=await p.evaluate(()=>{const said=[],f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t){said.push(String(t));return f.apply(this,arguments);};
    return window.__snapWords=said;}).then(async()=>{await p.click(".snapBox [data-act='snapTake']");
      await p.waitForFunction(()=>{const x=document.querySelector('.snapBox');return x&&x.querySelector('img.snapMap')&&!/Asking NCDOT/.test(x.innerText);},null,{timeout:60000}).catch(()=>{});
      return p.evaluate(()=>window.__snapWords||[]);});
  await b.close();
  const all=words.join(' | ');
  const checks=[
    ['first opening: the new line is #1',r1==='#1'],
    ['three entries, #1 removed: #1 #2 and the new line #3',r2==='#1 #2 #3'],
    ['Clear All, then a new entry: #1',r3==='#1 #2'],
    ['New shift: the two open entries are #1 #2',r4==='#1 #2 #3'&&r4n==='41,42'],
    ['blank entry: nothing marked',q5.need.length===0&&q5.red.length===0],
    ['blank entry: left out of the Shift Update and both chronologies',/No incidents have been entered/.test(outs.update)&&/No incidents have been entered/.test(outs.chronoAll)&&/Nothing new/.test(outs.since)],
    ['blank entry: Mini-Update says it is blank',/is blank/.test(mini)],
    ['half-filled entry: no missing-field errors after leaving it or reloading; gaps shown as ___',q7a.need.length===0&&q7a.red.length===0&&q7b.need.length===0&&q7b.red.length===0&&/I-40 \(direction\) ___/.test(out7)&&!/ERROR/.test(out7)],
    ['a wrong ATMS number is pointed out at once, and only that',q8.red.join()==='atms'&&/ATMS number must be 11 digits/.test(q8.need.join())&&!/required/.test(q8.need.join())],
    ['Compose marks the missing fields',q9.red.indexOf('county')>=0&&/County is required/.test(q9.need.join())&&/contain errors/.test(bar9)],
    ['the snapshot draws a 1200-wide map',!!map&&map.w===1200&&map.h>800],
    ['the map has its title, pop-up, shields, legend and sources',/I-40 East · Exit 293 · Wake County/.test(all)&&/(^| \| )I-40 East( \| |$)/.test(all)&&!/#\d/.test(all)&&/2 of 4 lanes closed/.test(all)&&/APPROXIMATE/.test(all)&&words.indexOf('40')>=0&&/Interstate/.test(all)&&/Shaded relief: not available/.test(all.replace(/ \| /g,' '))],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({r1,r2,r3,r4,r4n,q5,outs,mini,q7a,q7b,out7,q8,q9,bar9,map:map&&{w:map.w,h:map.h},words:words.slice(0,60),errs:errs.slice(0,3)}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k));
  process.exit(k===checks.length?0:1);
})();
