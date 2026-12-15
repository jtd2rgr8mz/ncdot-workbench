// Full pull for the embedded routing network (run 15 Dec 2026 in the built-in browser, tab at
// https://gis11.services.ncdot.gov/arcgis/rest/services). This is the script as sent.
// Extent (README "Settled" and "Extent, measured"): road pieces within 6 statute mi of any of the 170 RoadNC
// "Interstates" features, plus the 42 US/NC routes named in ICM detours, whole; every ITS device; every structure.
// Roads use the workbench's fields and generalisation (maxAllowableOffset 15, outSR 2264) plus OBJECTID,
// BeginFeatureID, EndFeatureID, LocCntyCode. Output: gzip parts as base64 with SHA-256, read out in 400,000-char chunks.
window.FULL={log:[],done:false,err:null,n:0,parts:[]};
(async()=>{try{
const H="https://gis11.services.ncdot.gov/arcgis/rest/services/";
const IL=H+"NCDOT_RoadNC/RoadNC_CenterlinesColor/MapServer/0/query",RD=H+"NCDOT_StateMaintainedRoadsQtr/MapServer/0/query",ITS=H+"NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query",BR=H+"NCDOT_Structures/MapServer/0/query";
const post=async(u,p)=>{for(let t=0;t<5;t++){try{const r=await fetch(u,{method:"POST",body:new URLSearchParams(Object.assign({f:"json"},p))});const j=await r.json();if(!j.error){FULL.n++;return j;}if(t==4)throw new Error(JSON.stringify(j.error));}catch(e){if(t==4)throw e;}await new Promise(r=>setTimeout(r,1000*(t+1)));}};
const pool=async(jobs,fn,c=8)=>{let k=0;await Promise.all(Array.from({length:c},async()=>{while(k<jobs.length){const j=jobs[k++];await fn(j);}}));};
FULL.taken=new Date().toISOString();
const il=await post(IL,{where:"1=1",outFields:"RouteName",returnGeometry:true,outSR:2264,maxAllowableOffset:200});
const ids=new Set();
await pool(il.features,async f=>{const a=await post(RD,{where:"1=1",geometry:JSON.stringify({paths:f.geometry.paths,spatialReference:{wkid:2264}}),geometryType:"esriGeometryPolyline",inSR:2264,spatialRel:"esriSpatialRelIntersects",distance:6,units:"esriSRUnit_StatuteMile",returnIdsOnly:true});(a.objectIds||[]).forEach(i=>ids.add(i));});
FULL.log.push("corridor ids "+ids.size);
const names=["US-421","US-70","US-52","US-301","US-74","NC-66","US-29","US-25","US-601","US-13","NC-150","NC-86","NC-191","NC-82","NC-50","NC-72","US-158","NC-273","NC-96","NC-42","NC-67","NC-211","NC-109","US-264","NC-55","US-176","NC-7","NC-242","US-501","NC-87","NC-210","NC-279","NC-65","US-15","NC-147","NC-20","NC-41","NC-146","US-321","US-401","NC-24","US-64"];
const icm=await post(RD,{where:"RouteName IN ("+names.map(n=>"'"+n+"'").join(",")+")",returnIdsOnly:true});(icm.objectIds||[]).forEach(i=>ids.add(i));
FULL.log.push("with ICM routes "+ids.size);
const all=[...ids].sort((a,b)=>a-b); FULL.nIds=all.length;
const ALT=[2,3,4,5,6].map(k=>["Class","Number","Qualifier","Inventory"].map(f=>"Route"+k+f).join(",")).join(",");
const F="OBJECTID,RouteID,RouteName,StreetName,RouteClass,TravelDirection,BeginMp1,EndMp1,"+ALT+",BeginFeatureID,EndFeatureID,LocCntyCode";
const segs=[];const batches=[];for(let i=0;i<all.length;i+=500)batches.push(all.slice(i,i+500));
await pool(batches,async b=>{const j=await post(RD,{objectIds:b.join(","),outFields:F,returnGeometry:true,outSR:2264,maxAllowableOffset:15});if((j.features||[]).length!==b.length)throw new Error("batch short "+j.features.length+"/"+b.length);segs.push(...j.features);});
segs.sort((a,b)=>a.attributes.OBJECTID-b.attributes.OBJECTID); FULL.log.push("segs "+segs.length);
const qAll=async(u,F2)=>{const idr=await post(u,{where:"1=1",returnIdsOnly:true});const oi=idr.objectIds.sort((a,b)=>a-b);const out=[];const bs=[];for(let i=0;i<oi.length;i+=1000)bs.push(oi.slice(i,i+1000));await pool(bs,async b=>{const j=await post(u,{objectIds:b.join(","),outFields:F2,returnGeometry:true,outSR:2264});out.push(...j.features);});out.sort((a,b)=>a.attributes.OBJECTID-b.attributes.OBJECTID);return out;};
const devs=await qAll(ITS,"OBJECTID,Name,LocationDescr,DeviceType"); const bridges=await qAll(BR,"OBJECTID,BRDG_NBR,F_CARRIED,FTR_INTRSC,RTE_ID,SERVICEUNDER");
FULL.log.push("devs "+devs.length+" bridges "+bridges.length);
const enc=async s=>{const gz=await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();let bin="";const u8=new Uint8Array(gz);for(let i=0;i<u8.length;i+=32768)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",gz))).map(b=>b.toString(16).padStart(2,"0")).join("");return {b64:btoa(bin),sha,gz:gz.byteLength,raw:s.length};};
const meta={taken:FULL.taken,source:"gis11 NCDOT_StateMaintainedRoadsQtr/0, NCDOT_ITSDevices/0, NCDOT_Structures/0; outSR 2264; roads maxAllowableOffset 15",extent:"roads within 6 statute mi of any of the 170 RoadNC Interstates features (maxAllowableOffset 200), plus 42 ICM-named US/NC routes whole; all devices; all structures",icmNames:names,counts:{segs:segs.length,devs:devs.length,bridges:bridges.length}};
FULL.parts.push(Object.assign({name:"meta_devs_bridges"},await enc(JSON.stringify({meta,devs,bridges}))));
for(let i=0;i<segs.length;i+=30000){FULL.parts.push(Object.assign({name:"segs_"+(i/30000)},await enc(JSON.stringify(segs.slice(i,i+30000)))));}
FULL.log.push("parts "+FULL.parts.length+" total gz "+FULL.parts.reduce((a,p)=>a+p.gz,0)+" b64 "+FULL.parts.reduce((a,p)=>a+p.b64.length,0));
}catch(e){FULL.err=String(e&&e.message||e)}FULL.done=true;})();
