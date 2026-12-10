// The map's Esri layers at the scale Esri serves (10 Dec 2026). Usage: node basemap_scale.test.js <page>
// Read live 10 Dec: Esri's World Light Gray Base and World Hillshade exports in NC State Plane (bboxSR/imageSR 2264) answer
// HTTP 500 "Error: bytes" when asked for detail finer than about 8 ft a pixel, at any image size; the snapshot map is 5 to 8 ft
// a pixel. Offline: NCDOT is answered by ncdot_stub.js; USGS is refused; Esri is answered as it was live (500 when finer than
// 8 ft a pixel, else an image). Checks: 1. every Esri request asks for 8 ft a pixel or coarser; 2. the map names Esri for
// the shaded relief and the local streets (so both arrived); 3. the map is 1200 wide; 4. no page errors.
const {chromium}=require('playwright'), path=require('path'), zlib=require('zlib'), stub=require('./ncdot_stub.js');
function png(w,h){const crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}
  c=0xffffffff;for(const x of b)c=t[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
  const chunk=(ty,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(ty),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c]);};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;
  let seed=7;const raw=Buffer.alloc((w*3+1)*h);for(let i=0;i<raw.length;i++){seed=(seed*1103515245+12345)>>>0;raw[i]=i%(w*3+1)===0?0:200+(seed>>>24)%40;}
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
(async()=>{
  const page=process.argv[2], errs=[], asked=[], url='file://'+path.resolve(page);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1000}});
  await stub.install(ctx,{relief:u=>{if(/nationalmap/.test(u))return null;const q=new URL(u).searchParams,bb=q.get('bbox').split(',').map(Number),sz=q.get('size').split(',').map(Number);
    const res=Math.max((bb[2]-bb[0])/sz[0],(bb[3]-bb[1])/sz[1]);asked.push(Math.round(res*100)/100);return res<8?null:png(64,64);}});
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(url); await p.evaluate(()=>localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const today=new Date(Date.now()-5*3600e3).toISOString().slice(0,10), R="table[data-row]:not([data-row='__new'])";
  await p.evaluate(t=>{const S=IncidentLog.state;S.incidents=[];const x=IncidentLog.makeIncident();Object.assign(x.base,{prefix:'I-',number:'40',direction:'East',exit:'293',county:'Wake'});
    x.events[0].at=t+'T14:35';S.incidents.push(x);IncidentLog.setState(S);},today);
  await p.waitForTimeout(200);
  await p.evaluate(()=>{const said=[],f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t){said.push(String(t));return f.apply(this,arguments);};window.__said=said;});
  await p.click(R+" [data-act='snapshot']");
  await p.waitForFunction(()=>{const x=document.querySelector('.snapBox');return x&&(x.querySelector('img.snapMap')||/no map image|snapError/.test(x.innerHTML))&&!/Asking NCDOT/.test(x.innerText);},null,{timeout:90000}).catch(()=>{});
  const map=await p.evaluate(async()=>{const im=document.querySelector('img.snapMap');if(!im)return null;await im.decode().catch(()=>{});return {w:im.naturalWidth,h:im.naturalHeight};});
  const all=(await p.evaluate(()=>window.__said||[])).join(' ').replace(/\s+/g,' ');
  await b.close();
  const checks=[
    ['every Esri request is 8 ft a pixel or coarser ('+asked.length+' asked, finest '+Math.min.apply(null,asked)+')',asked.length>=3&&asked.every(r=>r>=8)],
    ['the map names Esri for the shaded relief and the local streets',/Shaded relief: Esri World Hillshade/.test(all)&&/Local streets and water: Esri World Light Gray Base/.test(all)],
    ['the map is 1200 wide',!!map&&map.w===1200],
    ['no page errors',errs.length===0]];
  let k=0; checks.forEach(([n,ok])=>{console.log((ok?'ok   ':'FAIL ')+n);if(ok)k++;});
  if(k!==checks.length)console.log(JSON.stringify({asked,map,all:all.slice(-600),errs:errs.slice(0,3)}));
  console.log(k===checks.length?'ALL PASS '+k:'FAILED '+(checks.length-k)); process.exit(k===checks.length?0:1);
})();
