// Location snapshot on a Business route (4 Dec 2026, L51) on one page, offline, with NCDOT's gis11 stubbed.
// Usage: node bus_snapshot.test.js <page> <austin_export.json>
// Austin's entry is US 70 BUS West at Raynor, Wake County. NCDOT's roads layer (read live 4 Dec) has no US 70 BUS in
// Wake (camera names there still say BUS), so the page must ask for RouteQualifier 9 first, then US 70 itself, and say so.
// The stub answers: qualifier 9 -> nothing; qualifier 0 -> one US 70 line; "Raynor" -> one road crossing it. Checks:
//  1. no "Snapshots are not offered for BUS routes" message; 2. the route query asked for RouteQualifier='9';
//  3. then for US 70 itself (RouteQualifier='0'); 4. the snapshot is fixed where Raynor crosses the route;
//  5. it says NCDOT has no US 70 BUS in the county, and why (renumbered 10 Feb 2025);
//  6. US 19E is written "US 19E" (L52); 7. no page errors.
const {chromium}=require('playwright');
(async()=>{
  const [page,fixture]=process.argv.slice(2);
  const data=require('fs').readFileSync(fixture,'utf8'), id=JSON.parse(data).incidents[0].id, wheres=[], errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}});
  const line=(id,pts,extra)=>({attributes:Object.assign({RouteID:id,Direction:"WB",LocCntyCode:"092",RouteClass:"2",StreetName:"",OBJECTID:1},extra||{}),geometry:{paths:[pts]}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||""), w=body.get("where")||"", h={"access-control-allow-origin":"*"};
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    let j={features:[]};
    if(/GeometryServer\/project/.test(u)){const g=JSON.parse(body.get("geometries")).geometries[0];j=body.get("outSR")==="4326"?{geometries:[{x:-78.55,y:35.6877}]}:{geometries:[{x:2130000,y:715000}]};}
    else if(/StateMaintainedRoads/.test(u)&&/query/.test(u)){
      wheres.push(w);
      if(/RouteQualifier='0'/.test(w)&&/RouteNumber='70'/.test(w))j={features:[line("20600070092",[[2129000,715000,10],[2131000,715000,10.4]])]};
      else if(/Raynor/.test(w))j={features:[line("40002555092",[[2130000,714000,0],[2130000,716000,0.4]],{StreetName:"Raynor Rd"})]};
    }
    return r.fulfill({status:200,headers:h,contentType:"application/json",body:JSON.stringify(j)});
  });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(d=>{if(!sessionStorage.getItem('x')){localStorage.setItem('tmc-incident-log-v1',d);sessionStorage.setItem('x','1');}},data);
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(300);
  await p.click(`[data-act='snapshot'][data-r='${id}']`); await p.waitForTimeout(200);
  const take=await p.$(`[data-act='snapTake'][data-r='${id}']`); if(take)await take.click();
  await p.waitForFunction(id=>{const x=document.querySelector(`.snapBox[data-r='${id}']`);return x&&!/Asking NCDOT/.test(x.innerText);},id,{timeout:20000}).catch(()=>{});
  const e19=await p.evaluate(()=>{const inc=JSON.parse(JSON.stringify(IncidentLog.state.incidents[0]));
    Object.assign(inc.base,{prefix:'US',number:'19',suffix:'E',direction:'North'});
    const t=JSON.stringify(IncidentLog.composeIncident(inc)); return /US 19 E\b/.test(t)?'spaced':/US 19E North/.test(t)?'US 19E North':t.slice(0,300);});
  const text=await p.evaluate(id=>(document.querySelector(`.snapBox[data-r='${id}']`)||{}).innerText||"",id);
  await b.close();
  const routeQ=wheres.filter(w=>/RouteNumber='70'/.test(w));
  const checks=[
    ['no "not offered for BUS routes" message',!/not offered for/.test(text)],
    ["asked NCDOT for US 70 BUS (RouteQualifier='9')",routeQ.some(w=>/RouteQualifier='9'/.test(w))],
    ["then for US 70 itself (RouteQualifier='0')",routeQ.some(w=>/RouteQualifier='0'/.test(w))],
    ['fixed where Raynor crosses the route',/Fixed by: where Raynor crosses the route/.test(text)],
    ['says NCDOT has no US 70 BUS in the county, and why',/Route: NCDOT's roads layer has no US 70 BUS in this county \(NCDOT changed US 70 Business between I-40 and I-42 to US 70 on 10 Feb 2025[^)]*\), so the point was found on US 70\./.test(text)],
    ['US 19E written "US 19E North"',e19==='US 19E North'],
    ['no page errors',errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({text,routeQ,e19,errs}));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
