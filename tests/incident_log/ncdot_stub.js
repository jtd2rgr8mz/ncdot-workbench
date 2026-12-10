// Offline stand-in for NCDOT's gis11 services (10 Dec 2026), answering from NCDOT responses recorded 6 Nov in Raleigh/Cary
// (tests/inputs/roads_cary_2026-11-06.json, devices_cary_2026-11-06.json). It evaluates the simple where clauses the page sends,
// filters by envelope, pages by 1000, and projects NC State Plane feet <-> WGS84 itself. Relief and basemap hosts are refused
// unless a picture is given.
const fs=require('fs'),path=require('path');
const FX=path.join(__dirname,'..','fixtures','incident_log');
const roads=JSON.parse(fs.readFileSync(path.join(FX,'roads_cary_2026-11-06.json'),'utf8')).features;
const devices=JSON.parse(fs.readFileSync(path.join(FX,'devices_cary_2026-11-06.json'),'utf8')).features;
// EPSG:2264 (NAD83 / North Carolina, US survey feet), Lambert conformal conic, Snyder's formulas on GRS80
const a=6378137,f=1/298.257222101,e=Math.sqrt(2*f-f*f),FT=1200/3937,d2r=Math.PI/180;
const p1=(34+20/60)*d2r,p2=(36+10/60)*d2r,p0=33.75*d2r,l0=-79*d2r,FE=609601.22;
const m=p=>Math.cos(p)/Math.sqrt(1-e*e*Math.sin(p)**2), t=p=>Math.tan(Math.PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2);
const n=(Math.log(m(p1))-Math.log(m(p2)))/(Math.log(t(p1))-Math.log(t(p2))),F=m(p1)/(n*Math.pow(t(p1),n)),r0=a*F*Math.pow(t(p0),n);
function fwd(lon,lat){const r=a*F*Math.pow(t(lat*d2r),n),th=n*(lon*d2r-l0);return [(FE+r*Math.sin(th))/FT,(r0-r*Math.cos(th))/FT];}
function inv(x,y){x=x*FT-FE;y=r0-y*FT;const r=Math.sign(n)*Math.hypot(x,y),tt=Math.pow(r/(a*F),1/n),th=Math.atan2(x,y);let p=Math.PI/2-2*Math.atan(tt);
  for(let i=0;i<8;i++)p=Math.PI/2-2*Math.atan(tt*Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2));return [(th/n+l0)/d2r,p/d2r];}
function sqlToFn(w){
  if(!w||w==='1=1')return ()=>true;
  let js=w.replace(/(\w+)\s+NOT\s+IN\s*\(([^)]*)\)/g,(m0,f,l)=>`!([${l}].includes(A.${f}))`).replace(/(\w+)\s+IN\s*\(([^)]*)\)/g,(m0,f,l)=>`[${l}].includes(A.${f})`)
    .replace(/(\w+)\s+LIKE\s+'((?:[^']|'')*)'/g,(m0,f,pat)=>{const re='^'+pat.replace(/''/g,"'").replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*').replace(/_/g,'.')+'$';return `new RegExp(${JSON.stringify(re)},'i').test(A.${f}||'')`;})
    .replace(/(\w+)\s*=\s*('(?:[^']|'')*')/g,(m0,f,v)=>`(String(A.${f})===${v})`).replace(/\bAND\b/g,'&&').replace(/\bOR\b/g,'||');
  try{return new Function('A','return '+js);}catch(x){console.error('bad where',w,js);return ()=>false;}
}
function env(g){if(!g)return null;const v=g.split(',').map(Number);return v.length===4?v:[v[0],v[1],v[0],v[1]];}
function hit(feat,b){if(!b)return true;if(feat.geometry.x!=null)return feat.geometry.x>=b[0]&&feat.geometry.x<=b[2]&&feat.geometry.y>=b[1]&&feat.geometry.y<=b[3];
  return feat.geometry.paths.some(p=>{let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;p.forEach(v=>{x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);y0=Math.min(y0,v[1]);y1=Math.max(y1,v[1]);});return x0<=b[2]&&x1>=b[0]&&y0<=b[3]&&y1>=b[1];});}
const log=[];
async function install(ctx,opts){
  opts=opts||{};
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), body=new URLSearchParams(r.request().postData()||new URL(u).search.slice(1)), h={'access-control-allow-origin':'*'};
    const reply=j=>r.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify(j)});
    if(/nationalmap|arcgisonline/.test(u)){log.push('relief '+u.slice(0,60));if(opts.relief){const img=opts.relief(u);if(img)return r.fulfill({status:200,headers:h,contentType:'image/png',body:img});
      return r.fulfill({status:500,headers:h,contentType:'text/html',body:'<html><title>Error: bytes</title></html>'});}return r.abort();}
    if(/HighwayExitsER/.test(u))return reply({features:[]});
    if(!/gis11\.services\.ncdot\.gov/.test(u))return r.abort();
    if(/GeometryServer\/project/.test(u)){const g=JSON.parse(body.get('geometries')).geometries;
      return reply({geometries:g.map(p=>{const q=body.get('outSR')==='4326'?inv(p.x,p.y):fwd(p.x,p.y);return {x:q[0],y:q[1]};})});}
    const off=+body.get('resultOffset')||0, b=env(body.get('geometry')), where=sqlToFn(body.get('where')||'1=1');
    let src=[];
    if(/StateMaintainedRoads.*\/query/.test(u))src=roads; else if(/ITSDevices.*\/query/.test(u))src=devices;
    else {log.push('empty '+u.replace(/^.*services\//,''));return reply({features:[]});}
    log.push(u.replace(/^.*services\//,'')+' '+(body.get('where')||''));
    const all=src.filter(f=>hit(f,b)&&where(f.attributes)), page=all.slice(off,off+1000);
    if(body.get('returnDistinctValues')==='true'){const s=[...new Set(all.map(f=>f.attributes.LocCntyCode))];return reply({features:s.map(v=>({attributes:{LocCntyCode:v}}))});}
    return reply({features:page,exceededTransferLimit:off+1000<all.length});
  });
}
module.exports={install,log,fwd,inv};
