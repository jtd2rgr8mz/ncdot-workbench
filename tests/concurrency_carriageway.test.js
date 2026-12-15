// Workbench 1.9.4 (14 Dec 2026, L77): the affected carriageway follows its route across a stretch NCDOT records under
// another interstate. Offline: a synthetic network for scenario 10 (I-73 NB, RouteID 10000073041) whose middle mile is
// recorded as another interstate (RouteID 10000040041) carrying I-73 in Route2 with Route2Inventory 0 (same side), beside
// the opposite carriageway (10600040041, Route2Inventory 4). Checks: 1. 1.9.4 follows the carriageway through the shared
// mile to the I-73 pieces beyond it; 2. the opposite carriageway of the shared mile is marked as the opposite side (rf 2);
// 3. the same network without Route2 fields stops at the shared mile (as every saved file before 1.9.4 does);
// 4. no page errors. Usage: node concurrency_carriageway.test.js <workbench page>
const {chromium}=require('playwright');
(async()=>{
  const [page]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(), p=await b.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/^https?:/,r=>r.abort());
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(500);
  const out=await p.evaluate(()=>{
    const F=(rid,x0,x1,y,m0,m1,alt)=>({attributes:Object.assign({RouteID:rid,RouteName:'',StreetName:'',RouteClass:'1',TravelDirection:'One-way',BeginMp1:m0,EndMp1:m1},alt||{}),geometry:{paths:[[[x0,y],[x1,y]]]}});
    const mk=withAlt=>{const A=inv=>withAlt?{Route2Class:'1',Route2Number:'73',Route2Qualifier:'0',Route2Inventory:inv}:{};
      const nb=[F('10000073041',0,5280,0,6,7),F('10000073041',5280,10560,0,7,8),F('10000040041',10560,15840,0,20,21,A('0')),F('10000073041',15840,21120,0,9,10),F('10000073041',21120,26400,0,10,11)];
      const sb=[F('10600040041',15840,10560,120,30,31,A('4'))];
      return {kind:'ncdot-detour-workbench-network',v:1,taken:'2026-12-14T00:00:00Z',scenId:10,rid:'10000073041',lrs:6.5,lrsSource:'test',box:6000,up:1,down:3,secondary:false,main:nb.slice(0,2),segs:nb.concat(sb),devs:[],bridges:[]};};
    const run=raw=>{try{const g=graphFromFeatures(raw,'test');return {rids:g.cw?g.cw.rids:null,opp:g.edges.filter(e=>e.rf===2).map(e=>e.rid),down:g.cw&&g.cw.downMi};}catch(e){return {err:String(e)};}};
    return {v:typeof VERSION!=='undefined'?VERSION:null,withAlt:run(mk(true)),without:run(mk(false))};
  });
  await b.close();
  const checks=[
    ['follows the carriageway through the shared mile',JSON.stringify(out.withAlt.rids)===JSON.stringify(['10000073041','10000040041','10000073041'])],
    ['the shared mile\'s other carriageway is the opposite side',(out.withAlt.opp||[]).includes('10600040041')],
    ['without Route2 fields it stops before the shared mile (files before 1.9.4)',JSON.stringify(out.without.rids)===JSON.stringify(['10000073041'])],
    ['no page errors',errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({out,errs}).slice(0,2000));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
