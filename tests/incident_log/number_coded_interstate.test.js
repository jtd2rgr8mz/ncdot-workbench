// Incident log, 19 Dec 2026 (ledger L113): faults the skill's ten live runs found, checked in the log. Offline, NCDOT stubbed.
// A. An interstate NCDOT codes in part under an NC route of the same number (read live 19 Dec: in Forsyth I-74 has pieces of
//    its own, 10000074034/10600074034, and 13 more miles coded NC 74, 30000074034/30600074034, no I-74 in any Route2-6 slot).
//    The stub gives I-74's own pieces 3 mi away and NC 74 pieces that Test Rd crosses: the entry must be fixed on the NC 74
//    eastbound piece, say so, and name the measure route; before L113 it gave "no fixed point".
// B. The same number as a road of its own is never mixed in first: when I-74's own pieces are crossed, the NC-coded query is
//    not even asked.
// C. Shared pavement with no direction in the entry: the carriageway named is not the recorded route's Direction field
//    (skill live run 8 printed I-440 WB as NB). Stub as concurrency_side (I-74 on I-73 pieces, Route2Inventory 0 on I-73 SB).
// D. The route query reads Route5 and Route6 too. E. no page errors.
// Usage: node number_coded_interstate.test.js <incident log page> <export fixture>
const {chromium}=require('playwright');
const line=(a,pts)=>({attributes:a,geometry:{paths:[pts]}});
const P=(rid,dir,cc,extra)=>Object.assign({RouteID:rid,Direction:dir,TravelDirection:'One-way',LocCntyCode:cc,RouteClass:rid[0],RouteName:'',StreetName:'',OBJECTID:1},extra||{});
async function run(page,fixture,o){
  const data=JSON.parse(require('fs').readFileSync(fixture,'utf8')), inc=data.incidents[0], id=inc.id, errs=[], asks=[];
  Object.assign(inc.base,{prefix:'I-',number:'74',suffix:'',direction:o.dir,exit:'',exitKey:'',crossStreet:'Test Rd',county:o.county,icmZone:0});
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||""), w=body.get("where")||"", h={"access-control-allow-origin":"*"};
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    let j={features:[]};
    if(/GeometryServer\/project/.test(u))j=body.get("outSR")==="4326"?{geometries:[{x:-80.2,y:36.1}]}:{geometries:[{x:1800000,y:715000}]};
    else if(/StateMaintainedRoads/.test(u)&&/query/.test(u)){
      asks.push({w,f:body.get("outFields")||""});
      if(/RouteNumber='74'/.test(w))j={features:o.own()};
      else if(/RouteID LIKE '3/.test(w))j={features:o.numbered()};
      else if(/Test/.test(w))j={features:[line({RouteID:'40001234'+o.cc,StreetName:'Test Rd',RouteClass:'4',OBJECTID:3},[[1800000,714000,0],[1800000,716000,0.4]])]};
    }
    return r.fulfill({status:200,headers:h,contentType:"application/json",body:JSON.stringify(j)});
  });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(d=>{if(!sessionStorage.getItem('x')){localStorage.setItem('tmc-incident-log-v1',d);sessionStorage.setItem('x','1');}},JSON.stringify(data));
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(300);
  await p.click(`[data-act='snapshot'][data-r='${id}']`); await p.waitForTimeout(200);
  const take=await p.$(`[data-act='snapTake'][data-r='${id}']`); if(take)await take.click();
  await p.waitForFunction(id=>{const x=document.querySelector(`.snapBox[data-r='${id}']`);return x&&!/Asking NCDOT/.test(x.innerText);},id,{timeout:20000}).catch(()=>{});
  const text=await p.evaluate(id=>(document.querySelector(`.snapBox[data-r='${id}']`)||{}).innerText||"",id);
  await b.close();
  return {text,errs,asks};
}
(async()=>{
  const [page,fixture]=process.argv.slice(2);
  const farOwn=()=>[line(P('10000074034','EB','034'),[[1815000,715060,20],[1817000,715060,20.4]]),line(P('10600074034','WB','034'),[[1817000,714940,30],[1815000,714940,30.4]])];
  const nc74=()=>[line(P('30000074034','EB','034'),[[1799000,715060,5],[1801000,715060,5.4]]),line(P('30600074034','WB','034'),[[1801000,714940,8],[1799000,714940,8.4]])];
  const nearOwn=()=>[line(P('10000074034','EB','034'),[[1799000,715060,20],[1801000,715060,20.4]]),line(P('10600074034','WB','034'),[[1801000,714940,30],[1799000,714940,30.4]])];
  const R2=inv=>({Route2Class:'1',Route2Number:'74',Route2Qualifier:'0',Route2Inventory:inv,RouteName:'I-73'});
  const shared=()=>[line(P('10000073076','NB','076',R2('6')),[[1799000,714940,5],[1801000,714940,5.4]]),line(P('10400073076','SB','076',R2('0')),[[1801000,715060,8],[1799000,715060,8.4]]),
    line(P('10000074076','EB','076',{RouteName:'I-74'}),[[1815000,715060,20],[1817000,715060,20.4]])];
  const A=await run(page,fixture,{dir:'East',county:'Forsyth',cc:'034',own:farOwn,numbered:nc74});
  const B=await run(page,fixture,{dir:'East',county:'Forsyth',cc:'034',own:nearOwn,numbered:nc74});
  const C=await run(page,fixture,{dir:'',county:'Randolph',cc:'076',own:shared,numbered:()=>[]});
  const checks=[
    ['A: fixed where Test Rd crosses I-74 on its NC 74-coded pieces',/Fixed by: where Test Rd crosses the route/.test(A.text)&&/NC State Plane 1800000, 715060 ft/.test(A.text)],
    ['A: the entry says the pieces are coded NC 74 and names their RouteIDs',/Found on NCDOT pieces coded NC 74 \(30000074034, 30600074034\)/.test(A.text)],
    ['A: the measure is said to run along NC 74',/measured along NC 74/.test(A.text)],
    ['A: the NC-coded query asked for qualifier 0 of number 74 in Forsyth only',A.asks.some(x=>/RouteID LIKE '30_00074___'/.test(x.w)&&/LocCntyCode='034'/.test(x.w))],
    ['B: I-74\'s own pieces answer, the NC-coded query is not asked',/NC State Plane 1800000, 715060 ft/.test(B.text)&&!B.asks.some(x=>/RouteID LIKE '3/.test(x.w))&&!/coded NC 74/.test(B.text)],
    ['C: no direction on shared pavement: the carriageway is not I-73\'s Direction',/carriageway/.test(C.text)&&!/on the (NB|SB) carriageway/.test(C.text)&&/on the (EB|opposite-side) carriageway/.test(C.text)],
    ['D: the route query reads Route5 and Route6 slots',A.asks.some(x=>/Route5Inventory/.test(x.f)&&/Route6Inventory/.test(x.f))&&A.asks.some(x=>/Route6Class='1'/.test(x.w))],
    ['E: no page errors',A.errs.length+B.errs.length+C.errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({A:A.text,B:B.text,C:C.text,errs:A.errs.concat(B.errs,C.errs)}).slice(0,4000));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
