// Exits of US and NC routes (18 Dec 2026, Austin: "Exits are still not populating for like US-1 N or S"; ledger L107).
// The stored exit list holds interstates only, so US 1 had no exit list at all. The page now reads a US or NC route's
// signed exits from NCDOT's exit table (NCDOT_HighwayExitsER on ArcGIS Online) and keeps them in the browser.
// Usage: node us_route_exits.test.js <page>
// The exit table rows served here are the US 1 rows of Wake County as NCDOT's table returned them on 18 Dec 2026 (read in
// a browser: RouteID, ExitNumber, ExitName; a row per carriageway, inventory digit 0 and 4), plus exit 79 in Chatham
// County (same read). The US 13 answer (no rows) is a made-up case of a route without exits.
// Checks: 1. before NCDOT answers the exit is typed, after it the list is offered; the request names the route by RouteID;
//  2. the list names the road each exit serves and runs in travel order (southbound: highest number first); 3. an exit
//  recorded on both carriageways is listed once, an exit with no number is left out, and with no county chosen every
//  county's exits are listed (12, Chatham's exit 79 among them); 4. choosing an exit fills the
//  cross street and the Shift Update reads "Exit 99 (Cary Parkway)"; 5. a typed cross street ("walnut") fills its exit;
//  6. sign text with no road in it ("New Hill, Jordan Lake") is shown as destinations and fills no cross street;
//  7. choosing a county with one listed exit does not fill that exit (a US route runs where it has no exits) and the
//  county list is not narrowed to the counties that have exits; 8. after a reload with NCDOT unreachable the list is still
//  offered (kept in the browser), with no new request; 9. a route NCDOT lists no exits for keeps the typed exit and is
//  asked for once; 10. when NCDOT fails the exit is typed and nothing breaks; 11. I-40 still uses the stored list and
//  NCDOT's exit table is not asked for it; 12. no page errors.
const {chromium}=require('playwright');
const row=(id,no,name)=>({attributes:{OBJECTID:0,RouteID:id,ExitNumber:no,ExitName:name}});
const W0="20000001092", W4="20400001092";
const US1=[row(W0,"1A","I-40 E, US-64 E, Benson, Rocky Mount"),row(W0,"89","New Hill, Jordan Lake"),row(W4,"89","New Hill, Jordan Lake"),row(W0,"93",null),row(W4,"93",null),
  row(W0,"95","NC-55, Apex, Holly Springs, Fuquay-Varina"),row(W4,"95","NC-55, Apex, Holly Springs, Fuquay-Varina"),row(W0,"96","Ten Ten Road"),row(W4,"96","Ten Ten Road"),
  row(W0,"98A","Tryon Road"),row(W0,"98B","US-64 W, Pittsboro, Asheboro"),row(W4,"98B","US-64 W, Pittsboro, Asheboro"),row(W4,"98A","Tryon Road"),
  row(W0,"99","Cary Parkway"),row(W4,"99","Cary Parkway"),row(W0,"101","Walnut Street, Buck Jones Road"),row(W0,"124","NC-98, Bunn, Durham"),row(W4,"124","NC-98, Bunn, Durham"),
  row(W0,"125","NC-98 Business, Wake Forest, Downtown"),row(W0,null,"I-540 E, To US-401, To US-64, Louisburg"),row(W0,null,"US-549 W, To US-70, To I-40 W, Durham"),
  row(W4,"125","NC-98 Business, Wake Forest, Downtown"),row(W4,null,"US-549 W, To US-70, To I-40 W, Durham"),row("20000001019","79","Pittsboro, Moncure")];
(async()=>{
  const [page]=process.argv.slice(2), errs=[], asked=[]; let mode="hold", release=null;
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1100}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), w=new URLSearchParams(r.request().postData()||"").get("where")||"";
    if(!/NCDOT_HighwayExitsER/.test(u))return r.abort();
    asked.push(w);
    if(mode==="down")return r.abort();
    if(mode==="error")return r.fulfill({status:200,headers:{"access-control-allow-origin":"*"},contentType:"application/json",body:JSON.stringify({error:{code:400,message:"test: not answering"}})});
    if(mode==="hold")await new Promise(ok=>{release=ok;});
    const feats=/'20_00001___'/.test(w)?US1:[];
    return r.fulfill({status:200,headers:{"access-control-allow-origin":"*"},contentType:"application/json",body:JSON.stringify({features:feats})});
  });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const W=ms=>p.waitForTimeout(ms||300);
  const today=new Date().toISOString().slice(0,10);
  const fx=(prefix,number,direction,county)=>JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'x',n:1,
    base:{prefix,number,suffix:'',direction,conc:[],routeName:'',exit:'',exitKey:'',crossStreet:'',county:county||'',atms:'',tims:'',icmZone:0},events:[
    {id:'d',type:'detected',at:today+'T07:50',logged:today+'T12:50:00.000Z',patch:{source:'CCTV',kind:'crash'},text:''},
    {id:'l',type:'lanes',at:today+'T07:51',logged:today+'T12:51:00.000Z',patch:{lanesClosed:'1',lanesTotal:'2',affecting:'primary'},text:''}]}]});
  const load=async d=>{await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),d); await p.reload(); await W(500);};
  const forget=()=>p.evaluate(()=>localStorage.removeItem('tmcNcdotExits'));
  const typeIn=async(sel,v)=>{await p.click(sel); await p.keyboard.press('Control+A'); await p.keyboard.type(v); await p.keyboard.press('Tab'); await W();};
  const pick=async v=>{await p.selectOption("select[data-f='exit'][data-r='x']",v); await W();};
  const cell=()=>p.evaluate(()=>{const t=document.querySelector("table[data-row='x']"), s=t.querySelector("select[data-f='exit']");
    return {typed:!!t.querySelector(".exitCell input[type=text]"),list:s?[...s.options].filter(o=>/\|/.test(o.value)).map(o=>({v:o.value,t:o.textContent,title:o.title})):null,
      counties:t.querySelector("[data-f='county']").options.length};});
  const st=()=>p.evaluate(()=>{const i=IncidentLog.state.incidents[0],t=document.querySelector("table[data-row='x']");
    return {exit:i.base.exit,by:i.base.exitBy||'',cross:i.base.crossStreet,county:i.base.county,filled:(t.querySelector('.filledNote')||{}).textContent||''};});
  await p.goto('file://'+require('path').resolve(page)); await forget();
  // 1-3: US 1 South, Wake
  mode="hold"; await load(fx('US','1','South','Wake')); const before=await cell(); const where=asked[0]||'';
  mode="ok"; if(release)release(); await W(600); const after=await cell();
  const L=after.list||[], vals=L.map(o=>o.v), text=v=>(L.filter(o=>o.v===v)[0]||{}).t||'';
  // 4
  await pick('US-1|99|Wake'); const s4=await st(); const shift=await p.evaluate(()=>IncidentLog.composeIncident(IncidentLog.state.incidents[0]).html);
  // 5
  await load(fx('US','1','South','Wake')); await typeIn("input[data-f='crossStreet'][data-r='x']","walnut"); const s5=await st();
  // 6
  await load(fx('US','1','South','Wake')); await pick('US-1|89|Wake'); const s6=await st();
  // 7: Chatham has one listed exit (79)
  await load(fx('US','1','North','')); const c7=await cell(); await p.selectOption("[data-f='county'][data-r='x']",{label:'Chatham'}).catch(async()=>{
    const v=await p.evaluate(()=>{const s=document.querySelector("[data-f='county'][data-r='x']");const o=[...s.options].filter(o=>/Chatham/.test(o.textContent))[0];return o?o.value:null;});
    if(v!==null)await p.selectOption("[data-f='county'][data-r='x']",v);}); await W(); const s7=await st();
  // 8: offline reload
  const n8=asked.length; mode="down"; await load(fx('US','1','North','Wake')); const c8=await cell(); const asked8=asked.length-n8;
  // 9: a route with no exits listed
  mode="ok"; const n9=asked.length; await load(fx('US','13','North','')); await W(400); const c9=await cell(); await load(fx('US','13','North','')); await W(400); const asked9=asked.length-n9;
  // 10: NCDOT failing
  await forget(); mode="error"; await load(fx('US','1','South','Wake')); await W(400); const c10=await cell();
  // 11: I-40
  await forget(); mode="ok"; const n11=asked.length; await load(fx('I-','40','East','Wake')); await W(400); const c11=await cell(); const asked11=asked.length-n11;
  await b.close();
  const order=vals.filter(v=>/\|Wake$/.test(v)).map(v=>v.split('|')[1]);
  const checks=[
    ['before NCDOT answers the exit is typed; after, the list is offered; the request names the route by RouteID',before.typed&&!before.list&&L.length>0&&where==="RouteID LIKE '20_00001___'",JSON.stringify({before,n:L.length,where})],
    ['the list names the road each exit serves, in travel order (southbound: 125 first, 1A last)',/^Exit 98A · Tryon Road \(Wake\)/.test(text('US-1|98A|Wake'))&&/^Exit 95 · NC 55 \(Wake\)/.test(text('US-1|95|Wake'))&&order[0]==='125'&&order[order.length-1]==='1A',JSON.stringify({a:text('US-1|98A|Wake'),b:text('US-1|95|Wake'),order})],
    ['an exit on both carriageways is listed once; an exit with no number is left out',order.join(',')==='125,124,101,99,98B,98A,96,95,93,89,1A'&&L.length===11&&c7.list.length===12&&c7.list[0].v==='US-1|1A|Wake'&&c7.list[1].v==='US-1|79|Chatham',JSON.stringify({vals,all:c7.list.map(o=>o.v)})],
    ['choosing an exit fills the cross street; the Shift Update reads "Exit 99 (Cary Parkway)"',s4.exit==='99'&&s4.cross==='Cary Parkway'&&/US-?\s?1 South.*near Exit 99 \(Cary Parkway\)/.test(shift.replace(/<[^>]+>/g,'')),JSON.stringify(s4)+' '+shift.replace(/<[^>]+>/g,'').slice(0,200)],
    ['a typed cross street ("walnut") fills its exit, marked as filled by the page',s5.exit==='101'&&s5.by==='cross'&&/Exit 101 was filled in by the page/.test(s5.filled),JSON.stringify(s5)],
    ['sign text with no road in it is shown as destinations and fills no cross street',/^Exit 89 · New Hill, Jordan Lake \(Wake\)/.test(text('US-1|89|Wake'))&&s6.exit==='89'&&s6.cross==='',JSON.stringify({t:text('US-1|89|Wake'),s6})],
    ['a county with one listed exit does not get that exit filled in; the county list is not narrowed to counties with exits',s7.county==='Chatham'&&s7.exit===''&&c7.counties>50,JSON.stringify({s7,counties:c7.counties})],
    ['after a reload with NCDOT unreachable the list is still offered, with no new request',!!c8.list&&c8.list.length===11&&asked8===0,JSON.stringify({n:c8.list&&c8.list.length,asked8})],
    ['a route NCDOT lists no exits for keeps the typed exit and is asked for once',c9.typed&&!c9.list&&asked9===1,JSON.stringify({c9,asked9})],
    ['when NCDOT fails the exit is typed',c10.typed&&!c10.list,JSON.stringify(c10)],
    ['I-40 still uses the stored exit list and NCDOT\'s exit table is not asked for it',!!c11.list&&c11.list.some(o=>o.v==='I-40|295|Wake')&&asked11===0,JSON.stringify({n:c11.list&&c11.list.length,asked11})],
    ['no page errors',!errs.length,errs.join(' | ')]];
  let bad=0; checks.forEach((c,i)=>{if(!c[1])bad++;console.log((c[1]?'PASS':'FAIL')+' '+(i+1)+'. '+c[0]+(c[1]?'':'  -> '+c[2]));});
  console.log(bad?bad+' of '+checks.length+' failed':'all '+checks.length+' passed'); process.exit(bad?1:0);
})();
