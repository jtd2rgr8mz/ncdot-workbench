// Run the workbench on the saved scenario 1 network (bridge splits, router from NC-54 to I-40 WB over RMP-1108,
// courses) and on ten stored live network files (s01..s10.json). Outside requests blocked.
// Usage: node ten_networks.js <netdir> <page> [<page> ...]  -> JSON on stdout
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const [netdir,...pages]=process.argv.slice(2);const b=await chromium.launch(),out={};
for(const v of pages){const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route(/^https?:/,r=>r.abort());await p.goto('file://'+path.resolve(v));await p.waitForFunction(()=>window.__t&&window.__t.RESULT,null,{timeout:60000});
 const o={};
 o.embedded=await p.evaluate(async()=>{const t=window.__t,mi=ft=>+(ft/5280).toFixed(2);const g=await t.graphFromEmbedded();t.useGraph(g,"embedded");t.runSearch();
  const R=t.RESULT,Q=t.QUICK;const r=g.edges.find(e=>e.rn==='RMP-1108');
  const a=g.edges.find(e=>e.rn==='NC-54'&&e.v===r.u),to=g.edges.find(e=>e.rn==='I-40'&&e.sn==='I 40 WB'&&(e.u===r.v));
  const mid=e=>e.pts.length>2?e.pts[Math.floor(e.pts.length/2)]:[(e.pts[0][0]+e.pts[1][0])/2,(e.pts[0][1]+e.pts[1][1])/2];
  let router=null;if(a&&to){t.ROUTE.via=[];t.ROUTE.avoid=false;t.ROUTE.a=t.nearestEdge(mid(a));t.ROUTE.b=t.nearestEdge(mid(to));t.routeAB();router={ft:Math.round(t.ROUTE.res.ft),legs:t.ROUTE.res.legs.map(l=>l.nm)}}
  return {splits:g.bridgeSplits.map(s=>[s.nbr,s.with.join("|"),s.over.join("|"),(s.rampsBelow||[]).join("|"),s.also.join("|"),s.at.join(",")]),
   rampToI40WB:router, quick:[Q.normal&&mi(Q.normal.ft),Q.primary&&mi(Q.primary.ft),Q.alternate&&mi(Q.alternate.ft)],labels:R.labels,
   courses:R.courses.map(c=>[mi(c.len),c.turns,c.unc,c.ns?"nosign":"sign",c.legs.map(l=>l.nm+" "+mi(l.L)).join(" > ")])}});
 for(let i=1;i<=10;i++){const raw=fs.readFileSync(path.join(netdir,`s${String(i).padStart(2,'0')}.json`),'utf8');
  o['s'+i]=await p.evaluate(raw=>{const t=window.__t,mi=ft=>+(ft/5280).toFixed(2),r=JSON.parse(raw);const G=t.graphFromFeatures(r,"file");t.useGraph(G,"file");t.runSearch();const R=t.RESULT,Q=t.QUICK,pl=t.plan?t.plan():null;
   return {bridges:G.bridgeSplits.length,rampsBelow:G.bridgeSplits.filter(s=>s.rampsBelow&&s.rampsBelow.length).map(s=>[s.nbr,s.with.join("|"),s.over.join("|"),s.rampsBelow.join("|"),s.at.join(",")]),
    quick:[Q.normal&&mi(Q.normal.ft),Q.primary&&mi(Q.primary.ft),Q.alternate&&mi(Q.alternate.ft)],labels:R.labels,none:!!R.none,
    courses:R.courses.map(c=>[mi(c.len),c.turns,c.unc,c.ns?"nosign":"sign",c.legs.map(l=>l.nm+" "+mi(l.L)).join(" > ")]),
    verify:pl&&pl.cams&&pl.cams.verify?pl.cams.verify.c.name+" "+pl.cams.verify.ft:null}},raw);}
 o.errs=errs;out[path.basename(v)]=o;await p.close();}
console.log(JSON.stringify(out));await b.close();})();
