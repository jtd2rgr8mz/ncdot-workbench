/* ---- NCDOT lookups: counties a route is in, and an incident snapshot with fixed reference points ---- */
var NcSnap=(function(){
var BASE="https://gis11.services.ncdot.gov/arcgis/rest/services/";
var ROADS="NCDOT_StateMaintainedRoadsQtr/MapServer/", CLS={"I-":"1","US":"2","NC":"3","SR":"4"};
async function call(path,params){
  for(var i=1;;i++){
    var ctl=new AbortController(),timer=setTimeout(function(){ctl.abort();},20000),body=new URLSearchParams(Object.assign({f:"json"},params));
    try{var r=await fetch(BASE+path,{method:"POST",body:body,signal:ctl.signal}),j=await r.json();}finally{clearTimeout(timer);}
    if(!j.error)return j;
    if(i>=5)throw new Error(j.error.message||"NCDOT error");
  }
}
async function query(path,params){
  var out=[];
  for(var off=0;;off+=1000){var j=await call(path+"/query",Object.assign({orderByFields:"OBJECTID",resultOffset:off},params));out=out.concat(j.features);if(!j.exceededTransferLimit||!j.features.length)return out;}
}
function roads(where,fields,geom){return query(ROADS+"0",{where:where,outFields:fields+",OBJECTID",returnGeometry:!!geom,returnM:!!geom,outSR:"2264"});}
function onRoute(cls,num){
  var f=["Route"]; if(cls!=="4")f=f.concat(["Route2","Route3","Route4"]);
  return f.map(function(p){return "("+p+"Class='"+cls+"' AND "+p+"Number='"+num+"')";}).join(" OR ");
}
async function counties(prefix,num){
  var j=await call(ROADS+"0/query",{where:onRoute(CLS[prefix],parseInt(num,10)),outFields:"LocCntyCode",returnGeometry:false,returnDistinctValues:true});
  return j.features.map(function(f){return parseInt(f.attributes.LocCntyCode,10);}).filter(Boolean);
}
function paths(fs){var out=[];fs.forEach(function(f){f.geometry.paths.forEach(function(p){out.push({p:p,a:f.attributes});});});return out;}
function nearest(pt,lines){
  var best={d:1e18};
  lines.forEach(function(l){for(var i=1;i<l.p.length;i++){var a=l.p[i-1],b=l.p[i],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy;if(!L)continue;
    var t=Math.max(0,Math.min(1,((pt.x-a[0])*dx+(pt.y-a[1])*dy)/L)),x=a[0]+t*dx,y=a[1]+t*dy,d=Math.hypot(pt.x-x,pt.y-y);
    if(d<best.d)best={d:d,x:x,y:y,m:a[2]+t*(b[2]-a[2]),a:l.a};}});
  return best;
}
function crossings(A,B){
  var out=[];
  A.forEach(function(l){for(var i=1;i<l.p.length;i++){var a=l.p[i-1],b=l.p[i],r=[b[0]-a[0],b[1]-a[1]];
    B.forEach(function(k){for(var j=1;j<k.p.length;j++){var c=k.p[j-1],d=k.p[j],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(!den)continue;
      var t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;
      if(t>=0&&t<=1&&u>=0&&u<=1)out.push({x:a[0]+t*r[0],y:a[1]+t*r[1],name:k.a.StreetName});}});}});
  return out;
}
/* first in the direction of travel */
function firstAlong(pts,dir){var key=dir==="N"||dir==="S"?"y":"x",sign=dir==="S"||dir==="W"?-1:1;return pts.slice().sort(function(p,q){return sign*(p[key]-q[key]);})[0];}
function clusters(pts){var out=[];pts.forEach(function(p){var c=out.filter(function(g){return g.some(function(q){return Math.hypot(p.x-q.x,p.y-q.y)<1500;});})[0];if(c)c.push(p);else out.push([p]);});return out;}
var WORDS={Road:"Rd",Street:"St",Avenue:"Ave",Boulevard:"Blvd",Drive:"Dr",Highway:"Hwy",Parkway:"Pkwy",Lane:"Ln",Court:"Ct",Place:"Pl"};
/* the roads named in an exit-list line (or typed by the operator), as NCDOT queries */
function crossNames(text,skip){
  var out=[],m,re=/\b(I|US|NC|SR)\s*-?\s*(\d+)/g;
  while((m=re.exec(text||""))){
    var label=(m[1]==="I"?"I-":m[1]+" ")+m[2],cls=CLS[m[1]==="I"?"I-":m[1]];
    if(/^\s*(Bus|Alt|Byp)/i.test(text.slice(re.lastIndex)))continue;   /* a business or alternate route is a different road from the numbered one */
    if(label!==skip&&!out.some(function(o){return o.label===label;}))out.push({label:label,where:onRoute(cls,parseInt(m[2],10))});
  }
  String(text||"").split(/\s[–—]\s|\s-\s/)[0].split(/[\/(),;]/).forEach(function(part){
    var name=part.trim().replace(/^To\s+/i,"").replace(/\b(Road|Street|Avenue|Boulevard|Drive|Highway|Parkway|Lane|Court|Place)\b/g,function(w){return WORDS[w];});
    if(name.length<4||/\b(I|US|NC|SR)\s*-?\s*\d/.test(name)||!/\b(Rd|St|Ave|Blvd|Dr|Hwy|Pkwy|Ln|Ct|Pl|Way)$/.test(name))return;
    var safe=name.replace(/[.*+?^|[\]\\]/g,"\\$&");
    out.push({label:name,where:"StreetName LIKE '%"+name.replace(/'/g,"''")+"%'",match:new RegExp("^([NSEW]{1,2} )?"+safe+"( [NSEW]{1,2})?$","i")});
  });
  return out;
}
/* o: {prefix,num,dir:"N|E|S|W|",county:code 1-100,exit,cross:[text,...],lat,lon}
   returns a point, or {choices:[points]} when a cross road meets the route in several places */
async function locate(o){
  var cc=("00"+o.county).slice(-3), cls=CLS[o.prefix];
  var all=paths(await roads("("+onRoute(cls,parseInt(o.num,10))+") AND LocCntyCode='"+cc+"'","RouteID,Direction,LocCntyCode,RouteClass",true));
  var same=all.filter(function(l){return o.dir&&l.a.Direction===o.dir+"B";}), main=same.length?same:all;
  function point(p,method){return {x:p.x,y:p.y,method:method,main:main,all:all,county:cc};}
  if(o.lat!=null){
    var g=await call("Utilities/Geometry/GeometryServer/project",{inSR:4326,outSR:2264,geometries:JSON.stringify({geometryType:"esriGeometryPoint",geometries:[{x:o.lon,y:o.lat}]})});
    return point(g.geometries[0],"coordinates typed by the operator");
  }
  if(!all.length)throw new Error("NCDOT shows no "+o.prefix+(o.prefix==="I-"?"":" ")+o.num+" in that county.");
  var ex=String(o.exit||"").toUpperCase().replace(/[^0-9A-Z]/g,"");
  if(ex){
    var rs=await roads("RouteClass IN ('80','82') AND LocCntyCode='"+cc+"' AND StreetName LIKE '%Exit%'","StreetName",true);
    var re=new RegExp("Exit\\s*#?\\s*"+ex+(/\d$/.test(ex)?"[A-D]?":"")+"\\b","i"), hits=[];
    paths(rs).forEach(function(l){if(!re.test(l.a.StreetName))return;[l.p[0],l.p[l.p.length-1]].forEach(function(v){var n=nearest({x:v[0],y:v[1]},main);if(n.d<5)hits.push({x:n.x,y:n.y,name:l.a.StreetName});});});
    if(hits.length){var first=firstAlong(hits,o.dir);return point(first,"first point where a ramp NCDOT names “"+first.name+"” meets the carriageway");}
  }
  var self=(o.prefix==="I-"?"I-":o.prefix+" ")+parseInt(o.num,10), names=[], several=null;
  (o.cross||[]).forEach(function(t){names=names.concat(crossNames(t,self));});
  for(var i=0;i<names.length;i++){
    var fs=await roads("("+names[i].where+") AND LocCntyCode='"+cc+"'","StreetName,RouteID",true);
    fs=fs.filter(function(f){return !all.some(function(l){return l.a.RouteID===f.attributes.RouteID;});});   /* a road that shares the route's own pavement does not cross it */
    if(names[i].match)fs=fs.filter(function(f){return names[i].match.test(f.attributes.StreetName||"");});
    var found=crossings(main,paths(fs));
    if(!found.length)continue;
    var groups=clusters(found), pts=groups.map(function(g){return firstAlong(g,o.dir);});
    if(pts.length===1)return point(pts[0],"where "+names[i].label+" crosses the route");
    if(!several)several={label:names[i].label,pts:pts};
  }
  if(several){
    if(several.pts.length>6)throw new Error(several.label+" meets this route in "+several.pts.length+" places in the county, so none was offered.");
    var out={label:several.label,choices:several.pts.map(function(p){var at=nearest(p,main);var c=point(p,"where "+several.label+" crosses the route (one of "+several.pts.length+" places, chosen by the operator)");c.lrs=Math.round(at.m*100)/100;return c;}).sort(function(a,b){return a.lrs-b.lrs;})};
    for(var c of out.choices){   /* a camera name tells the places apart; without one the choice still shows measure and coordinates */
      try{
        var cams=(await nearby("NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0",c,8000,"Name,DeviceType")).filter(function(f){return f.geometry&&/Encoder|CCTV|Camera/i.test(f.attributes.DeviceType);})
          .map(function(f){return {no:f.attributes.Name,ft:Math.round(Math.hypot(f.geometry.x-c.x,f.geometry.y-c.y))};}).sort(function(a,b){return a.ft-b.ft;});
        c.camera=cams[0]||null;
        var g2=await call("Utilities/Geometry/GeometryServer/project",{inSR:2264,outSR:4326,geometries:JSON.stringify({geometryType:"esriGeometryPoint",geometries:[{x:c.x,y:c.y}]})});
        c.lat=Math.round(g2.geometries[0].y*1e5)/1e5; c.lon=Math.round(g2.geometries[0].x*1e5)/1e5;
      }catch(e){}
    }
    return out;
  }
  throw new Error("NCDOT data gave no fixed point for this exit or cross street.");
}
async function nearby(path,pt,r,fields){
  return query(path,{where:"1=1",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:fields,returnGeometry:true,orderByFields:""});
}
async function describe(pt){
  var rec={x:Math.round(pt.x*10)/10,y:Math.round(pt.y*10)/10,method:pt.method,missing:[]};
  async function part(name,fn){try{await fn();}catch(e){rec.missing.push(name);}}
  var geo=await call("Utilities/Geometry/GeometryServer/project",{inSR:2264,outSR:4326,geometries:JSON.stringify({geometryType:"esriGeometryPoint",geometries:[{x:pt.x,y:pt.y}]})});
  rec.lon=Math.round(geo.geometries[0].x*1e6)/1e6; rec.lat=Math.round(geo.geometries[0].y*1e6)/1e6;
  var on=nearest(pt,pt.main.length?pt.main:pt.all);
  if(on.a){rec.offsetFt=Math.round(on.d);rec.lrs=Math.round(on.m*100)/100;rec.carriageway=on.a.Direction;}
  await part("county",async function(){var j=await call("NCDOT_CountyBdy_Poly/MapServer/0/query",{geometry:pt.x+","+pt.y,geometryType:"esriGeometryPoint",inSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"CountyName",returnGeometry:false});rec.county=j.features.map(function(f){return f.attributes.CountyName;}).join(" / ");});
  var marks=[];
  await part("structures",async function(){
    var list=[];
    for(var layer of [0,6])(await nearby("NCDOT_Structures/MapServer/"+layer,pt,2500,"BSIP_BRDG_NBR")).forEach(function(f){var d=Math.hypot(f.geometry.x-pt.x,f.geometry.y-pt.y);if(d<=2500)list.push({no:f.attributes.BSIP_BRDG_NBR,kind:layer?"sign structure":"bridge",ft:Math.round(d),x:f.geometry.x,y:f.geometry.y});});
    list=list.sort(function(a,b){return a.ft-b.ft;}).filter(function(s,i,a){return a.findIndex(function(t){return t.no===s.no&&t.kind===s.kind;})===i;});
    rec.structures=list.slice(0,6);
    marks=marks.concat(list);
  });
  await part("cameras and message signs",async function(){
    var j=await nearby("NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0",pt,8000,"Name,LocationDescr,DeviceType");
    var list=j.filter(function(f){return f.geometry;}).map(function(f){var a=f.attributes;return {no:a.Name,type:a.DeviceType,where:a.LocationDescr,ft:Math.round(Math.hypot(f.geometry.x-pt.x,f.geometry.y-pt.y)),x:f.geometry.x,y:f.geometry.y};}).sort(function(a,b){return a.ft-b.ft;});
    rec.cameras=list.filter(function(d){return /Encoder|CCTV|Camera/i.test(d.type);}).slice(0,4);
    rec.signs=list.filter(function(d){return /DMS/i.test(d.type);}).slice(0,3);
    marks=marks.concat(rec.cameras,rec.signs);
  });
  return {rec:rec,marks:marks};
}
/* ---- the map picture: framed to the place, with only the labels needed to find it ---- */
var VIEW={W:1200,H:800,minHalf:700,maxHalf:1600,rampReach:1200,bridgeReach:1600,deviceReach:2300,onBridge:250};
function isCamera(m){return /Encoder|CCTV|Camera/i.test(m.type||"");}
function isSign(m){return /DMS/i.test(m.type||"");}
/* one reference of each kind; every bridge at the point only when the entry puts the incident on a bridge */
function references(marks,onBridge){
  var by=function(f){return marks.filter(f).sort(function(a,b){return a.ft-b.ft;});};
  var bridges=by(function(m){return m.kind==="bridge";}), out=[];
  var at=onBridge?bridges.filter(function(m){return m.ft<=VIEW.onBridge;}).slice(0,3):[];
  out=out.concat(at.length?at:bridges.slice(0,1));
  if(!bridges.length)out=out.concat(by(function(m){return m.kind==="sign structure";}).slice(0,1));
  return out.concat(by(isCamera).slice(0,1),by(isSign).slice(0,1));
}
function midpoint(p){
  var L=[0];for(var i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  var h=L[L.length-1]/2;for(var j=1;j<p.length;j++)if(L[j]>=h){var t=L[j]>L[j-1]?(h-L[j-1])/(L[j]-L[j-1]):0;return {x:p[j-1][0]+t*(p[j][0]-p[j-1][0]),y:p[j-1][1]+t*(p[j][1]-p[j-1][1])};}
  return {x:p[0][0],y:p[0][1]};
}
/* the view: wide enough for the point, the ramps around it and the near references, and no wider.
   It is centred on what it holds, with the point kept well inside. */
async function frame(pt,refs){
  var must=[{x:pt.x,y:pt.y}];
  try{
    var r=VIEW.rampReach, rs=await query(ROADS+"0",{where:"RouteClass IN ('80','82')",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"RouteID,OBJECTID",returnGeometry:true});
    paths(rs).forEach(function(l){var m=midpoint(l.p);if(Math.hypot(m.x-pt.x,m.y-pt.y)<=r)must.push(m);});
  }catch(e){must.push({x:pt.x,y:pt.y+1000},{x:pt.x,y:pt.y-1000});}   /* ramps unknown: a view that holds an ordinary interchange */
  refs.forEach(function(m){if(!isSign(m)&&m.ft<=(isCamera(m)?VIEW.deviceReach:VIEW.bridgeReach))must.push(m);});
  var xs=must.map(function(m){return m.x;}),ys=must.map(function(m){return m.y;}),k=VIEW.W/VIEW.H;
  var x0=Math.min.apply(null,xs),x1=Math.max.apply(null,xs),y0=Math.min.apply(null,ys),y1=Math.max.apply(null,ys);
  var half=Math.min(VIEW.maxHalf,Math.max(VIEW.minHalf,Math.ceil(Math.max((y1-y0)/2,(x1-x0)/2/k)*1.18/50)*50));
  var keep=function(c,p,h){return Math.max(p-h*0.75,Math.min(p+h*0.75,c));};
  return {half:half,x:keep((x0+x1)/2,pt.x,half*k),y:keep((y0+y1)/2,pt.y,half)};
}
/* where nothing else can be labelled, the nearest named road that is not this route */
async function nearestRoad(pt,box,ids){
  try{
    var fs=await query(ROADS+"0",{where:"RouteClass NOT IN ('80','82')",geometry:[box.x0,box.y0,box.x1,box.y1].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"RouteID,StreetName,OBJECTID",returnGeometry:true});
    var lines=paths(fs).filter(function(l){return l.a.StreetName&&ids.indexOf(l.a.RouteID)<0;}).map(function(l){return {p:l.p.map(function(v){return [v[0],v[1],0];}),a:l.a};});
    var at=nearest(pt,lines); if(!at.a)return null;
    /* mark it a little way along from the point, clear of the junction (stepped, since NCDOT lines can have few vertices) */
    var best=null;
    lines.filter(function(l){return l.a.StreetName===at.a.StreetName;}).forEach(function(line){for(var i=1;i<line.p.length;i++){var u=line.p[i-1],v=line.p[i],n=Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/50)||1;
      for(var j=0;j<=n;j++){var x=u[0]+(v[0]-u[0])*j/n,y=u[1]+(v[1]-u[1])*j/n,off=Math.abs(Math.hypot(x-pt.x,y-pt.y)-450);
        if(x>box.x0+80&&x<box.x1-80&&y>box.y0+80&&y<box.y1-80&&(!best||off<best.off))best={x:x,y:y,off:off};}}});
    return {road:true,no:at.a.StreetName,x:best?best.x:at.x,y:best?best.y:at.y};
  }catch(e){return null;}
}
function wrap(c,text,width){
  var out=[],line="";text.split(" ").forEach(function(w){var t=line?line+" "+w:w;if(line&&c.measureText(t).width>width){out.push(line);line=w;}else line=t;});
  if(line)out.push(line);return out;
}
async function picture(pt,marks,title,opts){
  var W=VIEW.W,H=VIEW.H,refs=references(marks,opts&&opts.bridge),view=await frame(pt,refs),half=view.half,halfW=half*W/H,box={x0:view.x-halfW,y0:view.y-half,x1:view.x+halfW,y1:view.y+half};
  var ids=pt.main.map(function(l){return l.a.RouteID;}).filter(function(v,i,a){return v&&a.indexOf(v)===i;});
  function layer(id,where,color,width){var l={id:id,source:{type:"mapLayer",mapLayerId:0},drawingInfo:{renderer:{type:"simple",symbol:{type:"esriSLS",style:"esriSLSSolid",color:color,width:width}}}};if(where)l.definitionExpression=where;return l;}
  var dyn=[layer(101,null,[115,115,115,255],1.8)];
  if(ids.length)dyn.unshift(layer(102,"RouteID IN ("+ids.map(function(i){return "'"+i+"'";}).join(",")+")",[200,30,30,255],4.5));
  var blob=null;
  for(var t=0;t<3;t++){
    var r=await fetch(BASE+ROADS+"export",{method:"POST",body:new URLSearchParams({f:"image",format:"png32",transparent:false,bbox:[box.x0,box.y0,box.x1,box.y1].join(","),bboxSR:2264,imageSR:2264,size:W+","+H,dpi:96,dynamicLayers:JSON.stringify(dyn)})});
    var b=await r.blob();if(r.ok&&/image/.test(b.type)&&(!blob||b.size>blob.size))blob=b;if(blob&&t)break;   /* keep the larger of two: a faulty reply draws a near-empty map */
  }
  if(!blob)throw new Error("NCDOT returned no map image.");
  var img=await createImageBitmap(blob),cv=document.createElement("canvas"),c=cv.getContext("2d");
  var inside=function(m){return m.x>box.x0+halfW*0.03&&m.x<box.x1-halfW*0.03&&m.y>box.y0+half*0.04&&m.y<box.y1-half*0.04;};
  var shown=refs.filter(inside);
  if(!shown.length){var rd=await nearestRoad(pt,box,ids);if(rd&&inside(rd))shown=[rd];}
  var kindName=function(m){return m.road?"Road:":m.kind?m.kind.charAt(0).toUpperCase()+m.kind.slice(1):isCamera(m)?"Camera":"Message sign";};
  var away=refs.filter(function(m){return !inside(m)&&isCamera(m);}).map(function(m){return "Nearest "+kindName(m).toLowerCase()+", outside this view: "+m.no+" ("+m.ft+" ft).";});
  var SANS="Arial, Helvetica, sans-serif", size=28;
  c.font="bold "+size+"px "+SANS;while(size>18&&c.measureText(title).width>W-24){size--;c.font="bold "+size+"px "+SANS;}
  var titleSize=size;c.font="19px "+SANS;
  var notes=wrap(c,"Yellow dot: reference point, not the verified incident position. Red: this route. Grey: other state roads. North up, "+Math.round(halfW*2)+" ft across.",W-24);
  away.forEach(function(a){notes=notes.concat(wrap(c,a,W-24));});
  var top=titleSize+24+notes.length*25;
  cv.width=W;cv.height=H+top;c.fillStyle="#fff";c.fillRect(0,0,W,H+top);c.drawImage(img,0,top,W,H);
  c.strokeStyle="#555";c.lineWidth=2;c.strokeRect(1,top,W-2,H-1);
  c.fillStyle="#000";c.font="bold "+titleSize+"px "+SANS;c.fillText(title,12,titleSize+6);
  c.font="19px "+SANS;notes.forEach(function(n,i){c.fillText(n,12,titleSize+36+i*25);});
  var px=function(p){return [(p.x-box.x0)/(box.x1-box.x0)*W,top+(box.y1-p.y)/(box.y1-box.y0)*H];};
  var q=px(pt), used=[[q[0]-15,q[1]-15,q[0]+15,q[1]+15]];
  shown.forEach(function(m){var a=px(m);used.push([a[0]-8,a[1]-8,a[0]+8,a[1]+8]);});
  shown.forEach(function(m){var a=px(m);c.fillStyle=m.road?"#737373":isCamera(m)?"#145ac8":isSign(m)?"#e07000":"#000";c.fillRect(a[0]-7,a[1]-7,14,14);c.lineWidth=2;c.strokeStyle="#fff";c.strokeRect(a[0]-8,a[1]-8,16,16);});
  c.beginPath();c.arc(q[0],q[1],13,0,7);c.fillStyle="#fc0";c.fill();c.lineWidth=3;c.strokeStyle="#000";c.stroke();
  c.font="bold 20px "+SANS;
  shown.forEach(function(m){
    var a=px(m),text=kindName(m)+" "+m.no,w=c.measureText(text).width+12,h=28,spot=null;
    for(var gap=14;!spot&&gap<=170;gap+=26){
      [[a[0]+gap,a[1]-h/2],[a[0]-gap-w,a[1]-h/2],[a[0]-w/2,a[1]-gap-h],[a[0]-w/2,a[1]+gap],[a[0]+gap,a[1]-gap-h],[a[0]+gap,a[1]+gap],[a[0]-gap-w,a[1]-gap-h],[a[0]-gap-w,a[1]+gap]].some(function(s){
        var x=s[0],y=s[1];
        if(x<4||x+w>W-4||y<top+4||y+h>top+H-4||used.some(function(u){return x<u[2]&&x+w>u[0]&&y<u[3]&&y+h>u[1];}))return false;
        spot=[x,y,gap];return true;});
    }
    if(!spot)spot=[Math.max(4,Math.min(a[0]+14,W-w-4)),Math.max(top+4,Math.min(a[1]+14,top+H-h-4)),40];
    var x=spot[0],y=spot[1];used.push([x,y,x+w,y+h]);
    if(spot[2]>14){c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(Math.max(x,Math.min(a[0],x+w)),Math.max(y,Math.min(a[1],y+h)));c.lineWidth=2;c.strokeStyle="#000";c.stroke();}
    c.fillStyle="#fff";c.fillRect(x,y,w,h);c.lineWidth=1.5;c.strokeStyle="#000";c.strokeRect(x,y,w,h);c.fillStyle="#000";c.fillText(text,x+6,y+21);
  });
  return cv.toDataURL("image/png");
}
return {counties:counties,locate:locate,describe:describe,picture:picture,crossNames:crossNames,references:references,frame:frame};
})();
