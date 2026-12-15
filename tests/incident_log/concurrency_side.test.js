// Location snapshot on a stretch two interstates share (14 Dec 2026, L77) on one page, offline, with NCDOT's gis11 stubbed.
// Usage: node concurrency_side.test.js <page> <austin_export.json>
// Live NCDOT (read 14 Dec): on I-73/I-74 in Randolph the pavement is recorded once, as I-73. The I-73 northbound pieces
// (RouteID inventory 0, Direction NB) carry I-74 as Route2 with Route2Inventory 6 (westbound); the I-73 southbound pieces
// (inventory 4, SB) carry I-74 with Route2Inventory 0 (eastbound). The stub gives both carriageways 120 ft apart and one
// I-74-only eastbound piece 3 miles away, and a cross road that crosses both carriageways. An entry on I-74 East must be
// fixed on the I-73 southbound carriageway (before L77 the page matched Direction "EB" and used only the far piece).
// Checks: 1. fixed where the cross road crosses the route; 2. the point is on the southbound line (y = 715060), not the
// northbound one (y = 714940) nor the far piece; 3. the measure is said to run along I-73; 4. the carriageway is EB;
// 5. the route query asked for Route2Inventory; 6. I-74 West lands on the northbound line; 7. no page errors.
const {chromium}=require('playwright');
async function run(page,fixture,dirWord){
  const data=JSON.parse(require('fs').readFileSync(fixture,'utf8')), inc=data.incidents[0], id=inc.id, errs=[], asks=[];
  Object.assign(inc.base,{prefix:'I-',number:'74',suffix:'',direction:dirWord,exit:'',exitKey:'',crossStreet:'Test Rd',county:'Randolph',icmZone:0});
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}});
  const A=(rid,dir,r2inv,extra)=>Object.assign({RouteID:rid,Direction:dir,TravelDirection:'One-way',LocCntyCode:'076',RouteClass:'1',RouteName:'I-73',StreetName:'',OBJECTID:1,
    Route2Class:'1',Route2Number:'74',Route2Qualifier:'0',Route2Inventory:r2inv},extra||{});
  const line=(a,pts)=>({attributes:a,geometry:{paths:[pts]}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||""), w=body.get("where")||"", h={"access-control-allow-origin":"*"};
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    let j={features:[]};
    if(/GeometryServer\/project/.test(u))j=body.get("outSR")==="4326"?{geometries:[{x:-79.78,y:35.5}]}:{geometries:[{x:1800000,y:715000}]};
    else if(/StateMaintainedRoads/.test(u)&&/query/.test(u)){
      if(/RouteNumber='74'/.test(w)){asks.push(body.get("outFields")||"");j={features:[
        line(A('10000073076','NB','6'),[[1799000,714940,5],[1801000,714940,5.4]]),
        line(A('10400073076','SB','0'),[[1801000,715060,8],[1799000,715060,8.4]]),
        line({RouteID:'10000074076',Direction:'EB',TravelDirection:'One-way',LocCntyCode:'076',RouteClass:'1',RouteName:'I-74',StreetName:'',OBJECTID:2},[[1815000,715060,20],[1817000,715060,20.4]])]};}
      else if(/Test/.test(w))j={features:[line({RouteID:'40001234076',StreetName:'Test Rd',RouteClass:'4',OBJECTID:3},[[1800000,714000,0],[1800000,716000,0.4]])]};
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
  const E=await run(page,fixture,'East'), W=await run(page,fixture,'West');
  const checks=[
    ['fixed where Test Rd crosses the route',/Fixed by: where Test Rd crosses the route/.test(E.text)],
    ['I-74 East is on the I-73 southbound line (y 715060)',/NC State Plane 1800000, 715060 ft/.test(E.text)],
    ['the measure is said to run along I-73',/measured along I-73, which NCDOT records for this shared stretch/.test(E.text)],
    ['the carriageway is EB',/on the EB carriageway/.test(E.text)],
    ['the route query asked for Route2Inventory',E.asks.some(f=>/Route2Inventory/.test(f))],
    ['I-74 West is on the I-73 northbound line (y 714940)',/NC State Plane 1800000, 714940 ft/.test(W.text)&&/on the WB carriageway/.test(W.text)],
    ['no page errors',E.errs.length===0&&W.errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({E:E.text,W:W.text,errs:E.errs.concat(W.errs)}).slice(0,3000));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
