// Cross street and exit fill each other (17 Dec 2026, Austin: "why are the Exits still not autopopulating. I thought we
// fleshed out all the exits"). Before, choosing Exit 295 on I-40 left the cross street empty (the Shift Update then warned
// "Cross street is empty"), the exit list showed the city ("Raleigh") instead of the road ("Gorman Street"), and a typed
// cross street never found its exit.
// Usage: node exit_cross.test.js <page>
// Checks: 1. the exit list names the road each exit serves; 2. choosing an exit fills the cross street, and the Shift Update
// reads "Exit 295 (Gorman Street)"; 3. choosing another exit replaces a cross street the page filled; 4. a cross street the
// operator typed is kept when the exit changes; 5. clearing the exit clears a cross street the page filled; 6. a typed cross
// street ("gorman st") fills the only exit that serves it, marked as filled by the page; 7. a route number ("NC 54") does
// too; 8. a cross street that two exits serve ("US 70": exits 298 and 306) fills nothing; 9. changing a typed cross street
// replaces the exit found from it; 10. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1100}}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const W=ms=>p.waitForTimeout(ms||300);
  const today=new Date().toISOString().slice(0,10);
  const base={prefix:'I-',number:'40',suffix:'',direction:'East',conc:[],routeName:'',exit:'',exitKey:'',crossStreet:'',county:'Wake',atms:'',tims:'',icmZone:0};
  const fx=JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'x',n:1,base,events:[
    {id:'d',type:'detected',at:today+'T07:50',logged:today+'T12:50:00.000Z',patch:{source:'CCTV',kind:'crash'},text:''},
    {id:'l',type:'lanes',at:today+'T07:51',logged:today+'T12:51:00.000Z',patch:{lanesClosed:'1',lanesTotal:'3',affecting:'primary'},text:''}]}]});
  const load=async d=>{await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),d); await p.reload(); await W(400);};
  const typeIn=async(sel,v)=>{await p.click(sel); await p.keyboard.press('Control+A'); await p.keyboard.type(v); await p.keyboard.press('Tab'); await W();};
  const pick=async v=>{await p.selectOption("select[data-f='exit'][data-r='x']",v); await W();};
  const st=()=>p.evaluate(()=>{const i=IncidentLog.state.incidents[0],t=document.querySelector("table[data-row='x']");
    return {exit:i.base.exit,by:i.base.exitBy||'',cross:i.base.crossStreet,crossField:t.querySelector("[data-f='crossStreet']").value,
      filled:(t.querySelector('.filledNote')||{}).textContent||''};});
  await p.goto('file://'+require('path').resolve(page)); await load(fx);
  const label=await p.evaluate(()=>{const o=[...document.querySelectorAll("select[data-f='exit'][data-r='x'] option")].filter(o=>/^I-40\|295\|/.test(o.value))[0];return o?o.textContent:'';});
  await pick('I-40|295|Wake'); const s2=await st();
  const shift=await p.evaluate(()=>IncidentLog.composeIncident(IncidentLog.state.incidents[0]).html);
  await pick('I-40|297|Wake'); const s3=await st();
  await typeIn("input[data-f='crossStreet'][data-r='x']","Gorman St bridge"); await pick('I-40|295|Wake'); const s4=await st();
  await load(fx); await pick('I-40|295|Wake'); await pick(''); const s5=await st();
  await load(fx); await typeIn("input[data-f='crossStreet'][data-r='x']","gorman st"); const s6=await st();
  await load(fx); await typeIn("input[data-f='crossStreet'][data-r='x']","NC 54"); const s7=await st();
  await load(fx); await typeIn("input[data-f='crossStreet'][data-r='x']","US 70"); const s8=await st();
  await load(fx); await typeIn("input[data-f='crossStreet'][data-r='x']","gorman"); await typeIn("input[data-f='crossStreet'][data-r='x']","Lake Wheeler"); const s9=await st();
  await b.close();
  const checks=[
    ['the exit list names the road the exit serves',/Exit 295 · MM 295\.0 · Gorman Street \(Wake\)/.test(label),label],
    ['choosing Exit 295 fills the cross street; the Shift Update reads "Exit 295 (Gorman Street)"',s2.cross==='Gorman Street'&&s2.crossField==='Gorman Street'&&/Exit 295 \(Gorman Street\)/.test(shift)&&!/Cross street is empty/.test(shift),JSON.stringify(s2)],
    ['another exit replaces a cross street the page filled',s3.exit==='297'&&s3.cross==='Lake Wheeler Road',JSON.stringify(s3)],
    ['a typed cross street is kept when the exit changes',s4.exit==='295'&&s4.cross==='Gorman St bridge',JSON.stringify(s4)],
    ['clearing the exit clears a cross street the page filled',s5.exit===''&&s5.cross==='',JSON.stringify(s5)],
    ['a typed cross street fills the only exit that serves it, marked as filled by the page',s6.exit==='295'&&s6.by==='cross'&&s6.cross==='gorman st'&&/Exit 295 was filled in by the page/.test(s6.filled),JSON.stringify(s6)],
    ['a route number as the cross street fills its exit (NC 54 -> 290)',s7.exit==='290'&&s7.by==='cross',JSON.stringify(s7)],
    ['a cross street two exits serve fills nothing (US 70: 298, 306)',s8.exit==='',JSON.stringify(s8)],
    ['changing a typed cross street replaces the exit found from it',s9.exit==='297'&&s9.by==='cross',JSON.stringify(s9)],
    ['no page errors',!errs.length,errs.join(' | ')]];
  let bad=0; checks.forEach((c,i)=>{if(!c[1])bad++;console.log((c[1]?'PASS':'FAIL')+' '+(i+1)+'. '+c[0]+(c[1]?'':'  -> '+c[2]));});
  console.log(bad?bad+' of '+checks.length+' failed':'all '+checks.length+' passed'); process.exit(bad?1:0);
})();
