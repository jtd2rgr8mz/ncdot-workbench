// Location snapshot at typed coordinates, checked against the entry's route and carriageway (15 Dec 2026, ledger L92),
// on one page, offline, with NCDOT's gis11 stubbed.
// Usage: node typed_coordinates.test.js <page> <austin_export.json>
// Why: a run of NCDOT's Identify Route Milepost tool on 27 live DriveNC pins (proposed/identify_route_milepost_events_
// 2026-12-15/) found a southbound I-77 pin 26 ft from the northbound carriageway and 92 ft from the southbound one, and an
// "I-85" pin 3 mi from I-85, on US-29. The stub gives I-77 NB at x = 1800000 and SB at x = 1800120 (both running north),
// and US-29 at x = 1803010. The GeometryServer stub returns the typed point as entered in State Plane, so each case
// types a different latitude and the stub maps it to x.
// Checks: 1. a pin on the other carriageway is said, with both distances; 2. the measure is still on the entry's SB
// carriageway; 3. a pin 3,000 ft off names the road it is on (US-29, 10 ft); 4. a pin on the entry's carriageway gives
// no note; 5. no page errors. L96 (16 Dec 2026, rule 15): 6. the pin on the other carriageway is placed on the entry's SB
// carriageway (RouteID 10400077099, milepost 1.900, 94 ft); 7. the pin 2,880 ft off is not placed and gets no measure;
// 8. the pin 2 ft from SB is placed there; 9. the placed spot is converted to latitude and longitude too.
const {chromium}=require('playwright');
const X={'35.1':1800026,'35.2':1803000,'35.3':1800118};
async function run(page,fixture,lat){
  const data=JSON.parse(require('fs').readFileSync(fixture,'utf8')), inc=data.incidents[0], id=inc.id, errs=[];
  Object.assign(inc.base,{prefix:'I-',number:'77',suffix:'',direction:'South',exit:'',exitKey:'',crossStreet:'',county:'Yadkin',icmZone:0});
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}});
  const A=(rid,dir)=>({RouteID:rid,Direction:dir,TravelDirection:'One-way',LocCntyCode:'099',RouteClass:'1',RouteName:'I-77',StreetName:'I 77',OBJECTID:1});
  const line=(a,pts)=>({attributes:a,geometry:{paths:[pts]}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||""), w=body.get("where")||"", h={"access-control-allow-origin":"*"};
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    let j={features:[]};
    if(/GeometryServer\/project/.test(u)){
      if(body.get("outSR")==="4326")j={geometries:JSON.parse(body.get("geometries")).geometries.map((g,i)=>({x:-80.8+i*0.001,y:36.2}))};
      else{const g=JSON.parse(body.get("geometries")).geometries[0];j={geometries:[{x:X[String(g.y)]||1800026,y:900000}]};}
    }
    else if(/StateMaintainedRoads/.test(u)&&/query/.test(u)){
      if(/RouteNumber='77'/.test(w))j={features:[
        line(A('10000077099','NB'),[[1800000,890000,10],[1800000,910000,13.8]]),
        line(A('10400077099','SB'),[[1800120,910000,0],[1800120,890000,3.8]])]};
      else if(w==="1=1")j={features:[line({RouteID:'20400029029',RouteName:'US-29',StreetName:'US 29 S',OBJECTID:5},[[1803010,899000],[1803010,901000]])].filter(()=>+(body.get("geometry")||"0").split(",")[0]>1802000)};
    }
    return r.fulfill({status:200,headers:h,contentType:"application/json",body:JSON.stringify(j)});
  });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(d=>{if(!sessionStorage.getItem('x')){localStorage.setItem('tmc-incident-log-v1',d);sessionStorage.setItem('x','1');}},JSON.stringify(data));
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(300);
  await p.click(`[data-act='snapshot'][data-r='${id}']`); await p.waitForTimeout(1500);
  await p.fill(`.coordField[data-r='${id}']`,lat+', -80.8');
  await p.click(`[data-act='snapCoords'][data-r='${id}']`);
  await p.waitForFunction(id=>{const x=document.querySelector(`.snapBox[data-r='${id}']`);return x&&/Reference point/.test(x.innerText)&&!/asking NCDOT/i.test(x.innerText);},id,{timeout:20000}).catch(()=>{});
  const text=await p.evaluate(id=>(document.querySelector(`.snapBox[data-r='${id}']`)||{}).innerText||"",id);
  await b.close();
  return {text,errs};
}
(async()=>{
  const [page,fixture]=process.argv.slice(2);
  const O=await run(page,fixture,'35.1'), F=await run(page,fixture,'35.2'), S=await run(page,fixture,'35.3');
  const checks=[
    ['a pin on the other carriageway is said (26 ft vs 94 ft)',/Typed coordinates: they lie nearer the other carriageway \(26 ft\) than the entry's SB carriageway \(94 ft\)/.test(O.text)],
    ['the pin on the other carriageway is placed on the entry\'s SB carriageway',/Placed on I-77 SB: RouteID 10400077099, NCDOT milepost 1\.900, 94 ft from the typed point, at 36\.2, -80\.799\./.test(O.text)],
    ['a pin 3,000 ft off names the road it is on',/they are 2880 ft from I-77; the nearest NCDOT road is US-29 \(US 29 S\), 10 ft away/.test(F.text)],
    ['a pin 2,880 ft off is not placed and gets no measure',/Not placed on I-77: the typed point is 2880 ft from it \(more than 100 ft\), so no road measure is given/.test(F.text)&&!/NCDOT road measure|Placed on/.test(F.text)],
    ['a pin on the entry\'s carriageway gives no note',/Reference point/.test(S.text)&&!/Typed coordinates:/.test(S.text)],
    ['a pin 2 ft from SB is placed there',/Placed on I-77 SB: RouteID 10400077099, NCDOT milepost 1\.900, 2 ft from the typed point/.test(S.text)],
    ['no page errors',O.errs.length+F.errs.length+S.errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({O:O.text,F:F.text,S:S.text,errs:O.errs.concat(F.errs,S.errs)}).slice(0,4000));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
