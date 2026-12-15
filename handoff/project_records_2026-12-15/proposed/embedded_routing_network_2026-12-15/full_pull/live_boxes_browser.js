// Check 1b (run 15 Dec 2026 ~03:58 UTC, built-in browser, tab at gis11): live 3-mile and 6-mile boxes for all ten
// scenarios, sent exactly as the workbench's fetchNetwork sends them (classes 1,2,3,80,81,82 then 4, maxAllowableOffset 15,
// devices, bridges). Box centre P = first vertex of the scenario route's piece holding its LRS measure (any centre
// serves the comparison as long as both sides use the same one). Output gzip+base64 with SHA-256, read out in chunks.
window.LV={log:[],done:false,err:null};
(async()=>{try{
const H="https://gis11.services.ncdot.gov/arcgis/rest/services/",ROADS=H+"NCDOT_StateMaintainedRoadsQtr/MapServer/0/query",ITS=H+"NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query",BR=H+"NCDOT_Structures/MapServer/0/query";
const ALT=[2,3,4,5,6].map(k=>["Class","Number","Qualifier","Inventory"].map(f=>"Route"+k+f).join(",")).join(",");
async function qAll(u,p){let out=[],off=0;for(;;){let j;for(let t=0;t<5;t++){j=await fetch(u+"?"+new URLSearchParams(Object.assign({f:"json",resultOffset:off,resultRecordCount:1000},p))).then(r=>r.json());if(!j.error)break;}if(j.error)throw new Error(JSON.stringify(j.error));out=out.concat(j.features||[]);if(!j.exceededTransferLimit||!(j.features||[]).length)break;off+=j.features.length;}return out;}
const S=[[1,"10000040092",5.95],[2,"10000095064",16.894],[3,"10400085076",1.002],[4,"10000440092",3.882],[5,"10000026045",4.009],[6,"10400077060",12.239],[7,"10400095078",28.269],[8,"10600040092",6.772],[9,"10600540092",23.675],[10,"10000073041",7.509]];
const F="RouteID,RouteName,StreetName,RouteClass,TravelDirection,BeginMp1,EndMp1,"+ALT;
const res={taken:new Date().toISOString(),scen:{}};
for(const [id,rid,lrs] of S){
 const pc=await qAll(ROADS,{where:`RouteID='${rid}' AND BeginMp1<=${lrs} AND EndMp1>=${lrs}`,outFields:"RouteID",returnGeometry:true,outSR:2264});
 const P=pc[0].geometry.paths[0][0].map(Math.round); const r={P,live:{}};
 for(const b of [15840,31680]){const v={geometry:`${P[0]-b},${P[1]-b},${P[0]+b},${P[1]+b}`,geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264};
  const segs=(await qAll(ROADS,Object.assign({where:"RouteClass IN ('1','2','3','80','81','82')",returnGeometry:true,maxAllowableOffset:15,outFields:F},v))).concat(await qAll(ROADS,Object.assign({where:"RouteClass='4'",returnGeometry:true,maxAllowableOffset:15,outFields:F},v)));
  const devs=await qAll(ITS,Object.assign({where:"1=1",outFields:"Name,LocationDescr,DeviceType",returnGeometry:true},v));const bridges=await qAll(BR,Object.assign({where:"1=1",outFields:"BRDG_NBR,F_CARRIED,FTR_INTRSC,RTE_ID,SERVICEUNDER",returnGeometry:true},v));
  r.live[b]={segs,devs,bridges};LV.log.push(id+" "+b+": "+segs.length+"/"+devs.length+"/"+bridges.length);}
 res.scen[id]=r;}
const s=JSON.stringify(res);const gz=await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();let bin="";const u8=new Uint8Array(gz);for(let i=0;i<u8.length;i+=32768)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));
LV.b64=btoa(bin);LV.sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",gz))).map(b=>b.toString(16).padStart(2,"0")).join("");LV.gz=gz.byteLength;
}catch(e){LV.err=String(e&&e.message||e)}LV.done=true;})();
