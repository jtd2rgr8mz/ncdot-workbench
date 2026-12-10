// Shift-level buttons (5 Dec 2026, supervisor-readiness review after Austin's "Would I present this as a finished product to
// the supervisors?"). Usage: node shift_flows.test.js <page> <log with a stale shift date> <another log>
// Runs in Eastern time. Checks Export (equals the log, file named by shift date), New shift (cleared entries removed, shift
// date set to today: before 5 Dec it kept the old date although the stale-date notice says "use New shift"), Clear All
// (empty, date today), Undo after each and after Remove (log and shift date control restored), Import replace and merge
// (unique numbers, a second merge adds nothing, every entry shown), a non-log file refused, reload keeps the log, no errors.
const {chromium}=require('playwright'); const fs=require('fs'), path=require('path');
(async()=>{
  const [page,fixture,other]=process.argv.slice(2); const data=fs.readFileSync(fixture,'utf8');
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000},timezoneId:'America/New_York',acceptDownloads:true}); await ctx.route(/^https?:/,r=>r.abort());
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('dialog',d=>{errs.push('dialog '+d.message());d.dismiss();});
  await p.goto('file://'+path.resolve(page)); await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),data); await p.reload(); await p.waitForTimeout(400);
  const S=()=>p.evaluate(()=>JSON.parse(JSON.stringify(IncidentLog.state)));
  const synced=()=>p.evaluate(()=>{const a=JSON.parse(localStorage.getItem('tmc-incident-log-v1'));return JSON.stringify(a)===JSON.stringify(IncidentLog.state)||'differs';});
  const ctl=()=>p.evaluate(()=>document.getElementById('shiftDate').value);
  const today=await p.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');});
  const barBtn=async t=>{await p.click(`#bar button:text-is("${t}")`); await p.waitForTimeout(300);};
  const res=[]; const ok=(n,c,x)=>res.push([n,!!c,x]);
  const s0=await S(); const date0=s0.shift.date;
  // Export
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#exp')]); const exp=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  ok('export equals the log',JSON.stringify(exp)===JSON.stringify(s0)); ok('export file name has the shift date',dl.suggestedFilename()==='tmc_incident_log_'+date0+'.json',dl.suggestedFilename());
  // New shift + Undo
  const cleared0=await p.evaluate(()=>IncidentLog.state.incidents.filter(i=>IncidentLog.fold(i).status==='cleared').length);
  await p.click('#newShift'); await p.waitForTimeout(200); await barBtn('Start new shift');
  let s=await S();
  ok('new shift removes cleared entries',s.incidents.length===s0.incidents.length-cleared0,[s0.incidents.length,cleared0,s.incidents.length]);
  ok('new shift sets the date to today (ET)',s.shift.date===today&&await ctl()===today,[date0,s.shift.date,today]);
  ok('saved after new shift',await synced()===true);
  await barBtn('Undo'); s=await S(); ok('undo restores the log and its date',JSON.stringify(s)===JSON.stringify(s0)&&await ctl()===date0);
  ok('saved after undo',await synced()===true);
  // Clear All + Undo
  await p.click('#clearAll'); await p.waitForTimeout(600); await p.click('#clearAll'); await p.waitForTimeout(300); s=await S();
  ok('clear all empties the log, date today',s.incidents.length===0&&s.nextN===1&&s.shift.date===today);
  await barBtn('Undo'); s=await S(); ok('undo after clear all restores it',JSON.stringify(s)===JSON.stringify(s0)&&await ctl()===date0);
  // Remove one + Undo
  const id1=s0.incidents[0].id; await p.click(`[data-act='delInc'][data-r='${id1}']`); await p.waitForTimeout(300); s=await S();
  ok('remove takes one entry',s.incidents.length===s0.incidents.length-1);
  await barBtn('Undo'); s=await S(); ok('undo remove',JSON.stringify(s)===JSON.stringify(s0)&&!!await p.$(`table[data-row='${id1}']`));
  // Import replace with another log
  const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#impR')]); await fc.setFiles(other); await p.waitForTimeout(300); await barBtn('Replace');
  s=await S(); const o=JSON.parse(fs.readFileSync(other,'utf8'));
  ok('import replace loads the other log',JSON.stringify(s)===JSON.stringify(o)&&await ctl()===o.shift.date&&await synced()===true,[s.incidents.length,o.incidents.length,await ctl(),o.shift.date,await synced(),await p.evaluate(()=>document.getElementById('bar').innerText)]);
  // Import merge of the first export: all added, renumbered after
  const expPath=path.join(path.dirname(await dl.path()),'exp.json'); fs.writeFileSync(expPath,JSON.stringify(exp));
  const [fc2]=await Promise.all([p.waitForEvent('filechooser'),p.click('#impM')]); await fc2.setFiles(expPath); await p.waitForTimeout(400);
  s=await S(); const ns=s.incidents.map(i=>i.n);
  ok('merge adds the other entries',s.incidents.length===o.incidents.length+exp.incidents.length,[s.incidents.length]);
  ok('merged entry numbers are unique',new Set(ns).size===ns.length,ns.join(','));
  ok('next number after the highest',s.nextN>Math.max(...ns),[s.nextN,Math.max(...ns)]);
  const [fc3]=await Promise.all([p.waitForEvent('filechooser'),p.click('#impM')]); await fc3.setFiles(expPath); await p.waitForTimeout(400);
  ok('merging the same file again adds nothing',(await S()).incidents.length===s.incidents.length);
  const shown=await p.evaluate(()=>IncidentLog.state.incidents.filter(x=>!document.querySelector("table[data-row='"+x.id+"']")).length);
  ok('all entries shown',shown===0,shown);
  // a bad file
  const badPath=path.join(path.dirname(expPath),'bad.json'); fs.writeFileSync(badPath,'{"hello":1}');
  const [fc4]=await Promise.all([p.waitForEvent('filechooser'),p.click('#impR')]); await fc4.setFiles(badPath); await p.waitForTimeout(300);
  ok('a non-log file is refused with a message',/Import failed/.test(await p.evaluate(()=>document.getElementById('bar').innerText)));
  await p.reload(); await p.waitForTimeout(400); ok('reload keeps the merged log',(await S()).incidents.length===s.incidents.length);
  ok('no page errors',errs.length===0,errs.slice(0,2));
  await b.close();
  let k=0; res.forEach(([n,c,x])=>{console.log((c?'ok   ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(c)k++;});
  console.log(k===res.length?'ALL PASS '+k:'FAILED '+(res.length-k)); process.exit(k===res.length?0:1);
})();
