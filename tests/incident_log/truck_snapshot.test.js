// Location snapshot lists the truck restrictions NCDOT records within 3 mi (18 Dec 2026, ledger L106), on one page,
// offline. Usage: node truck_snapshot.test.js <page> <austin_export.json>
// The roads are those of bus_snapshot.test.js (US 70 at Raynor, point 2130000, 715000); the test puts the fixture's first
// entry there (US 70 West at Raynor, Wake), so any saved log will do as the fixture. The truck records
// are SYNTHETIC: invented numbers in the field shapes NCDOT's services return (NCTN ordinances on ArcGIS Online, RoadData
// 9 and 13, NCDOT_Structures 0, 1, 2, 4, 7; shapes read live 18 Dec). The live lookup itself was run in a browser on
// 18 Dec at Hendersonville (US 64, ordinance 1079826 at the point), Cary and Garner (light-traffic roads).
// Checks, run 1 (every source answers): 1. the summary line counts each kind; 2. the ordinance on the entry's road is
//  "at the incident" with its number, date and first sentence; 3. a light-traffic road recorded in two pieces is listed
//  once; 4. a lane-only ordinance is named a lane restriction; 5. a closed pipe says "closed (posted 0 tons)"; 6. a record
//  farther than 3 mi (inside the query box's corner) is left out; 7. the entry keeps the nearest 5; 8. turn radii are
//  said to be missing from NCDOT's data and clearances to come from its 2021 routing source (20 Dec 2026, L115; the earlier
//  "turn radii and vertical clearances are not in NCDOT's data" was wrong). Run 4 (only a low clearance near the point):
//  8b. it is listed with the road beneath, the structure, its height and the 2021 source. Run 2 (ArcGIS Online unreachable): 9. the other sources are
//  still listed and the ordinances are named as not checked. Run 3 (every truck source fails): 10. "truck restrictions"
//  is under "Not retrieved" and no truck line is shown. 11. No page errors in any run.
const {chromium}=require('playwright');
const C={x:2130000,y:715000};
const line=(a,pts)=>({attributes:a,geometry:{paths:[pts]}}), pt=(a,dx,dy)=>({attributes:a,geometry:{x:C.x+dx,y:C.y+dy}});
const NCTN=[
  line({ORDINANCE:9000001,ROUTE:20000070,GIS_Rte_Cd:20000070092,HO_MP_BGN:9,HO_MP_END:11,Effective_:"01-JAN-20",DESCRIPTIO:"No trucks with a gross vehicle weight in excess of 20,000 pounds between A Street and B Street.  Trucks must follow the designated truck route."},[[C.x-1000,C.y],[C.x+1000,C.y]]),
  line({ORDINANCE:9000002,ROUTE:10000040,GIS_Rte_Cd:10000040092,HO_MP_BGN:1,HO_MP_END:2,Effective_:"02-FEB-21",DESCRIPTIO:"Trucks prohibited from using the left lane between C Road and D Road."},[[C.x-500,C.y+3000],[C.x+500,C.y+3000]]),
  line({ORDINANCE:9000003,ROUTE:40002999,GIS_Rte_Cd:40002999092,HO_MP_BGN:0,HO_MP_END:1,Effective_:"03-MAR-22",DESCRIPTIO:"No through trucks on Far Road."},[[C.x+15000,C.y+15000],[C.x+15500,C.y+15500]])];
const L9=[line({RouteID:"40002555092",FromMeasure:0,ToMeasure:0.2,PostedRoute:"77-001"},[[C.x-2000,C.y-2000],[C.x-2000,C.y-2500]]),
  line({RouteID:"40002555092",FromMeasure:0.2,ToMeasure:0.4,PostedRoute:"77-001"},[[C.x-2100,C.y-2500],[C.x-2100,C.y-3000]])];
const S={0:[pt({BRDG_NBR:"900100",POSTED_SV:20,POSTED_TTST:30,F_CARRIED:"SR2600",FTR_INTRSC:"TEST CREEK"},4000,0)],
  1:[pt({BRDG_NBR:"900200",POSTED_SV:0,POSTED_TTST:0,F_CARRIED:"SR2601",FTR_INTRSC:"TEST BRANCH"},0,-6000)],
  2:[pt({BRDG_NBR:"900300",POSTED_SV:25,POSTED_TTST:35,F_CARRIED:"SR2602",FTR_INTRSC:""},-8000,0)],
  4:[pt({BRDG_NBR:"900400",POSTED_SV:30,POSTED_TTST:38,F_CARRIED:"US70",FTR_INTRSC:"TEST RIDGE"},0,9000)],
  7:[pt({BRDG_NBR:"900700",POSTED_SV:15,POSTED_TTST:20,F_CARRIED:"SR2603",FTR_INTRSC:"TEST SWAMP"},10000,0)]};
async function run(fixture,mode){
  const D=JSON.parse(require('fs').readFileSync(fixture,'utf8')), id=D.incidents[0].id, errs=[], asked=[];
  Object.assign(D.incidents[0].base,{prefix:'US',number:'70',suffix:'',direction:'West',conc:[],exit:'',exitKey:'',crossStreet:'Raynor',county:'Wake',snap:null});
  const data=JSON.stringify(D);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}});
  const road=(id,pts,extra)=>({attributes:Object.assign({RouteID:id,Direction:"WB",LocCntyCode:"092",RouteClass:"2",StreetName:"",OBJECTID:1},extra||{}),geometry:{paths:[pts]}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||""), w=body.get("where")||"", h={"access-control-allow-origin":"*"};
    const reply=j=>r.fulfill({status:200,headers:h,contentType:"application/json",body:JSON.stringify(j)});
    if(/NCTN_Truck_Restricted_Routes/.test(u)){asked.push("nctn "+body.get("orderByFields"));return mode==="all"?reply({features:NCTN}):mode==="low"?reply({features:[]}):r.abort();}
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    if(/NCDOT_PIMSNetworkSourceUploaded\/MapServer\/3\//.test(u)){asked.push("lowclr "+w);   /* 20 Dec (L115): low clearances, SYNTHETIC row in the field shapes read live 20 Dec */
      if(mode==="none")return reply({error:{code:400,message:"test: not answering"}});
      if(!/MIN_VERT_UND_CLR<13\.5/.test(w)||!/UNDERRTE_I<>'NA'/.test(w))return reply({features:[]});
      return reply({features:mode==="low"?[pt({BRDG_NBR:"900800",F_CARRIED:"SOUTHERN RR",UNDERRTE_I:"40002555092",MIN_VERT_UND_CLR:12.25},0,-1000)]:[pt({BRDG_NBR:"900900",F_CARRIED:"TEST RR",UNDERRTE_I:"40002999092",MIN_VERT_UND_CLR:11.5},12000,0)]});}
    let m;
    if(/RoadData\/MapServer\/(9|13)\//.test(u)||(m=/NCDOT_Structures\/MapServer\/(\d+)\//.exec(u))&&/POSTED_TTST/.test(w)){
      asked.push(u.replace(/^.*services\//,"")+" "+w);
      if(mode==="none")return reply({error:{code:400,message:"test: not answering"}});
      if(mode==="low")return reply({features:[]});
      if(/MapServer\/9\//.test(u))return reply({features:L9});
      if(/MapServer\/13\//.test(u))return reply({features:[]});
      return reply({features:S[m[1]]||[]});
    }
    let j={features:[]};
    if(/GeometryServer\/project/.test(u))j=body.get("outSR")==="4326"?{geometries:[{x:-78.55,y:35.6877}]}:{geometries:[{x:C.x,y:C.y}]};
    else if(/StateMaintainedRoads/.test(u)&&/query/.test(u)){
      if(/RouteQualifier='0'/.test(w)&&/RouteNumber='70'/.test(w))j={features:[road("20600070092",[[C.x-1000,C.y,10],[C.x+1000,C.y,10.4]])]};
      else if(/Raynor/.test(w))j={features:[road("40002555092",[[C.x,C.y-1000,0],[C.x,C.y+1000,0.4]],{StreetName:"Raynor Rd"})]};
    }
    return reply(j);
  });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(d=>{if(!sessionStorage.getItem('x')){localStorage.setItem('tmc-incident-log-v1',d);sessionStorage.setItem('x','1');}},data);
  await p.goto('file://'+require('path').resolve(process.argv[2])); await p.waitForTimeout(300);
  await p.click(`[data-act='snapshot'][data-r='${id}']`); await p.waitForTimeout(200);
  const take=await p.$(`[data-act='snapTake'][data-r='${id}']`); if(take)await take.click();
  await p.waitForFunction(id=>{const x=document.querySelector(`.snapBox[data-r='${id}']`);return x&&/From NCDOT services, taken/.test(x.innerText);},id,{timeout:30000}).catch(()=>{});
  const text=await p.evaluate(id=>(document.querySelector(`.snapBox[data-r='${id}']`)||{}).innerText||"",id);
  const kept=await p.evaluate(()=>{const s=IncidentLog.state.incidents[0].base.snap;return s&&s.trucks?s.trucks.items.length:null;});
  await b.close();
  return {text,kept,errs,asked};
}
(async()=>{
  const fixture=process.argv[3];
  const A=await run(fixture,"all"), B=await run(fixture,"nctnDown"), N=await run(fixture,"none"), W=await run(fixture,"low");
  const t=A.text;
  const checks=[
    ['1. summary line counts each kind',/Truck restrictions within 3 mi \(NCDOT; check before routing trucks on a detour\): 1 ordinance, 1 light-traffic road, 1 lane restriction, 1 posted bridge, 1 posted pipe, 1 posted culvert, 1 posted tunnel, 1 posted structure, 1 low clearance; nearest 5:/.test(t)],
    ['2. ordinance on the entry\'s road at the incident',/US 70: ordinance 9000001 \(effective 01-JAN-20\) — No trucks with a gross vehicle weight in excess of 20,000 pounds between A Street and B Street\. \(at the incident\)/.test(t)],
    ['3. light-traffic road in two pieces listed once',(t.match(/SR 2555: light-traffic road 77-001/g)||[]).length===1&&/SR 2555: light-traffic road 77-001 — axle weights over 13,000 lb prohibited \(G\.S\. 20-118\(b\)\(4\)\) \(0\.5 mi\)/.test(t)],
    ['4. lane-only ordinance named a lane restriction',/I-40: lane restriction 9000002 \(effective 02-FEB-21\) — Trucks prohibited from using the left lane between C Road and D Road\. \(0\.6 mi\)/.test(t)],
    ['5. closed pipe said closed',/SR 2601: posted pipe 900200 — over TEST BRANCH, closed \(posted 0 tons\) \(1\.1 mi\)/.test(t)],
    ['6. record beyond 3 mi left out',!/9000003|Far Road/.test(t)],
    ['7. the entry keeps the nearest 5',A.kept===5],
    ['8. turn radii said to be missing, clearances from the 2021 source (20 Dec, L115)',/Turn radii are not in NCDOT's data; clearances are from NCDOT's 2021 routing source\./.test(t)&&!/vertical clearances are not/.test(t)],
    ['8c. temporary work zone limits said not read (DriveNC WZDx feed, 20 Dec, L116)',/Temporary work zone limits are not read: they are in DriveNC's WZDx feed, which needs a developer key\./.test(t)],
    ['8b. a low clearance near the point is listed with the road beneath, its height and the 2021 source (20 Dec, L115)',/SR 2555: low clearance 900800 — under SOUTHERN RR, 12 ft 3 in \(below 13 ft 6 in; NCDOT routing source of 2 Mar 2021\) \(0\.2 mi\)/.test(W.text)],
    ['9. ArcGIS Online down: others listed, ordinances not checked',/Not checked for trucks \(NCDOT did not answer\): NCDOT truck restriction ordinances\./.test(B.text)&&/SR 2555: light-traffic road 77-001/.test(B.text)&&!/ordinance 9000001/.test(B.text)],
    ['10. every truck source down: under "Not retrieved", no truck line',/Not retrieved: [^\n]*truck restrictions/.test(N.text)&&!/Truck restrictions within/.test(N.text)],
    ['11. no page errors',A.errs.length+B.errs.length+N.errs.length+W.errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({A,B:B.text,N:N.text,W:W.text},null,1));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
