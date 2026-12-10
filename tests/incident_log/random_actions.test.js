// Random clicks and typing on the incident log (4 Dec 2026, after Austin's 5 identical entries: "I fear there are other easy
// to miss code hiccups"). Usage: node random_actions.test.js <page> <log.json> <seed> <steps>
// A fixed seed gives the same actions each run. After every action: no page error; at most one entry made; every entry shown
// when Show All is on; the saved log equals the page's log (ignoring key order); every 40 actions a reload keeps the log; no
// "undefined", "NaN" or "[object" in the output text. Export, Import, Copy and the NCDOT lookups are not clicked.
const {chromium}=require('playwright');
(async()=>{
  const [page,fixture,seedArg,stepsArg]=process.argv.slice(2);
  let seed=+seedArg||1; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;}; const pick=a=>a[Math.floor(rnd()*a.length)];
  const data=require('fs').readFileSync(fixture,'utf8');
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,300))); p.on('dialog',d=>{errs.push('dialog '+d.message());d.dismiss();});
  await p.goto('file://'+require('path').resolve(page)); await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),data); await p.reload(); await p.waitForTimeout(300);
  const texts={number:['40','440','70','1','95','x'],start:['1530','930a','2400','99','7:05 PM','abc'],reopened:['1600','1545',''],cleared:['1700','',' 5'],crossStreet:['Raynor','Gorman St',''],routeName:['Beltline',''],exit:['293','301','1B',''],lanesClosed:['1','2','0','5',''],lanesTotal:['3','2','4',''],queue:['2','0.5',''],atms:['123',''],sign:['DMS 1',''],signReason:['x',''],queried:['1','']};
  const SEL="input[type=button]:not([disabled]),button,select:not([disabled]),input[type=text]:not([disabled]),input[type=number]:not([disabled]),input[type=checkbox]:not([disabled])";
  const log=[]; const problems=[];
  let lastN=await p.evaluate(()=>IncidentLog.state.incidents.length);
  for(let i=0;i<(+stepsArg||150);i++){
    const cands=await p.$$eval(SEL,els=>els.map((e,k)=>{const r=e.getBoundingClientRect();return {k,tag:e.tagName,type:e.type,id:e.id,val:e.value||e.textContent,f:e.getAttribute('data-f'),act:e.getAttribute('data-act'),vis:r.width>0&&r.height>0};}).filter(x=>x.vis&&!/^(exp|impR|impM|file|copyOut)$/.test(x.id)&&x.act!=='snapshot'&&x.act!=='snapTake'));
    if(!cands.length)break; const c=pick(cands); const h=(await p.$$(SEL))[c.k];
    let what=c.tag+':'+(c.id||c.f||c.act||c.val);
    try{
      if(c.tag==='SELECT'){const opts=await h.$$eval('option',o=>o.map(x=>x.value)); const v=pick(opts); await h.selectOption(v); what+='='+v;}
      else if(c.type==='text'||c.type==='number'){const pool=texts[(c.f||'').replace(/^c\d+\./,'')]||['a','12','']; const v=pick(pool); await h.fill(''); await h.type(v); if(rnd()<0.7)await p.keyboard.press('Tab'); what+='='+v;}
      else {await h.click({timeout:1000}); if(rnd()<0.15){await h.click({timeout:1000}).catch(()=>{});what+=' x2';}}
    }catch(e){what+=' (fail '+String(e).slice(0,60)+')';}
    await p.waitForTimeout(220); log.push(what);
    const chk=await p.evaluate(()=>{const s=JSON.stringify(IncidentLog.state), st=localStorage.getItem('tmc-incident-log-v1');
      let out='';try{out=document.getElementById('outputArea').innerText;}catch(e){}
      const m=out.match(/.{0,40}(undefined|NaN|\[object)/);
      let diff=[];if(s!==st){const a=JSON.parse(st),y=IncidentLog.state;(function walk(x,z,path){if(typeof x!=='object'||x===null||typeof z!=='object'||z===null){if(JSON.stringify(x)!==JSON.stringify(z))diff.push(path+' stored '+String(JSON.stringify(x)).slice(0,80)+' page '+String(JSON.stringify(z)).slice(0,80));return;}new Set([...Object.keys(x),...Object.keys(z)]).forEach(k=>walk(x[k],z[k],path+'.'+k));})(a,y,'');}
      return {same:s===st,bad:m?m[0]:'',diff:diff.slice(0,4).join(' ; ')};});
    const nowN=await p.evaluate(()=>IncidentLog.state.incidents.length); if(nowN>lastN+1)problems.push(i+' '+(nowN-lastN)+' entries made by one action: '+what); lastN=nowN;
    const hidden=await p.evaluate(()=>IncidentLog.state.incidents.filter(x=>!document.querySelector("table[data-row='"+x.id+"']")).length); const filt=await p.evaluate(()=>[...document.querySelectorAll('[data-filter]')].find(x=>x.getAttribute('aria-pressed')==='true').getAttribute('data-filter')); if(filt==='all'&&hidden)problems.push(i+' '+hidden+' entries not shown with Show All after '+what);
    if(!chk.same&&chk.diff)problems.push(i+' saved log differs from the page after '+what+' :: '+chk.diff);
    if(chk.bad)problems.push(i+' output text has "'+chk.bad+'" after '+what);
    if(errs.length){problems.push(i+' page error after '+what+': '+errs.join(' | '));errs.length=0;}
    if(i%40===39){lastN=-1;const before=await p.evaluate(()=>JSON.stringify(IncidentLog.state)); await p.reload(); await p.waitForTimeout(300); const after=await p.evaluate(()=>JSON.stringify(IncidentLog.state)); if(before!==after){const A=JSON.parse(before),B=JSON.parse(after),d=[];(function walk(x,z,path){if(typeof x!=='object'||x===null||typeof z!=='object'||z===null){if(JSON.stringify(x)!==JSON.stringify(z))d.push(path+' before '+String(JSON.stringify(x)).slice(0,80)+' after '+String(JSON.stringify(z)).slice(0,80));return;}new Set([...Object.keys(x),...Object.keys(z)]).forEach(k=>walk(x[k],z[k],path+'.'+k));})(A,B,'');if(d.length)problems.push(i+' reload changed the state: '+d.slice(0,4).join(' ; '));} lastN=await p.evaluate(()=>IncidentLog.state.incidents.length);}
  }
  await b.close();
  const P=[...new Set(problems)]; P.slice(0,20).forEach(x=>console.log('FAIL '+x.slice(0,400)));
  console.log(P.length?'FAILED '+P.length+' (seed '+seedArg+', '+log.length+' actions)':'ALL PASS ('+log.length+' random actions, seed '+seedArg+')');
  process.exit(P.length?1:0);
})();
