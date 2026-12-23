// Workbench 1.9.10 (19 Dec 2026, L113): a message sign named for an interstate that shares the pavement it stands beside is
// a sign for the affected carriageway, not an inventory error (the skill's live run 4 flagged such signs). Offline: the
// synthetic scenario-10 network of concurrency_carriageway.test.js (I-73 NB, its middle mile recorded as 10000040041
// carrying I-73 in Route2), with three signs beside the carriageway: one named I-73, one named I-40 on the shared mile
// (the recorded route), one named I-95 (a different interstate: still set aside, as the NCDIV04 I-95 signs in Raleigh).
// Checks: 1. the I-73 sign counts; 2. the I-40 sign on the shared mile counts; 3. the I-95 sign is set aside;
// 4. the page says 1.9.10 or later (1.9.11 keeps this, 20 Dec); 5. no page errors. Usage: node shared_sign_names.test.js <workbench page>
const {chromium}=require('playwright');
(async()=>{
  const [page]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(), p=await b.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.route(/^https?:/,r=>r.abort());
  await p.goto('file://'+require('path').resolve(page)); await p.waitForTimeout(500);
  const out=await p.evaluate(()=>{
    const F=(rid,x0,x1,y,m0,m1,alt)=>({attributes:Object.assign({RouteID:rid,RouteName:'',StreetName:'',RouteClass:'1',TravelDirection:'One-way',BeginMp1:m0,EndMp1:m1},alt||{}),geometry:{paths:[[[x0,y],[x1,y]]]}});
    const A=inv=>({Route2Class:'1',Route2Number:'73',Route2Qualifier:'0',Route2Inventory:inv});
    const nb=[F('10000073041',0,5280,0,6,7),F('10000073041',5280,10560,0,7,8),F('10000040041',10560,15840,0,20,21,A('0')),F('10000073041',15840,21120,0,9,10),F('10000073041',21120,26400,0,10,11)];
    const sb=[F('10600040041',15840,10560,120,30,31,A('4'))];
    const D=(name,descr,x,y)=>({attributes:{Name:name,LocationDescr:descr,DeviceType:'DMS'},geometry:{x,y}});
    const raw={kind:'ncdot-detour-workbench-network',v:1,taken:'2026-12-19T00:00:00Z',scenId:10,rid:'10000073041',lrs:6.5,lrsSource:'test',box:6000,up:1,down:3,secondary:false,
      main:nb.slice(0,2),segs:nb.concat(sb),devs:[D('DMS07-I73-1N','I-73 NB @ mm 1',2000,-40),D('DMS07-I40-2E','I-40 EB @ mm 20.5',13000,-40),D('NCDIV04-DMS-I-95 NB MM 1','I-95 NB MM 1',23000,-40)],bridges:[]};
    const g=graphFromFeatures(raw,'test');
    return {v:VERSION,dms:g.dms.map(d=>({n:d.name,wrong:d.wrongRoute,side:d.side}))};
  });
  await b.close();
  const by=n=>out.dms.find(d=>d.n.startsWith(n))||{};
  const checks=[
    ['the I-73 sign counts',by('DMS07-I73').wrong===false&&by('DMS07-I73').side==='affected'],
    ['the I-40 sign on the shared mile counts',by('DMS07-I40').wrong===false&&by('DMS07-I40').side==='affected'],
    ['the I-95 sign is set aside',by('NCDIV04').wrong===true&&by('NCDIV04').side==='other'],
    ['the page says 1.9.10 or later',/^1\.9\.([1-9][0-9])$/.test(out.v)],
    ['no page errors',errs.length===0]];
  let n=0; checks.forEach(([name,ok])=>{console.log((ok?'ok   ':'FAIL ')+name);if(ok)n++;});
  if(n!==checks.length)console.log(JSON.stringify({out,errs}).slice(0,2000));
  console.log(n===checks.length?'ALL PASS '+n:'FAILED '+(checks.length-n));
  process.exit(n===checks.length?0:1);
})();
