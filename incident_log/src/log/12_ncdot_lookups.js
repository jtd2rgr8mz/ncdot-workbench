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
/* q: NCDOT's RouteQualifier ("0" the route itself, "9" its Business route, ...); a Business or other qualified route is a
   road of its own, so the route and its qualified routes are never mixed (before 4 Dec any qualifier matched) */
function onRoute(cls,num,q){
  var f=["Route"]; if(cls!=="4")f=f.concat(["Route2","Route3","Route4","Route5","Route6"]); q=q||"0";   /* Route5-6 since 19 Dec (L113); read live 19 Dec they hold ramps only */
  return f.map(function(p){return "("+p+"Class='"+cls+"' AND "+p+"Number='"+num+"' AND "+p+"Qualifier='"+q+"')";}).join(" OR ");
}
var QUAL_WORDS={BUS:"9",BUSINESS:"9",ALT:"1",ALTERNATE:"1",BYP:"2",BYPASS:"2",CONN:"7",CONNECTOR:"7",CTR:"7",TRK:"8",TRUCK:"8"};
function qualLabel(q){for(var k in ROUTE_QUALIFIER)if(k&&ROUTE_QUALIFIER[k]===q&&q!=="0")return suffixText(k);return "";}
/* why NCDOT has no such route where operators and camera names still use it (read 4 Dec 2026) */
var RETIRED={"2|70|9|092":"NCDOT changed US 70 Business between I-40 and I-42 to US 70 on 10 Feb 2025; camera names there still say US70BUS"};
/* the signed exits NCDOT's exit table lists on a route, as exit-list rows [exit, "", county code, destinations, road – destinations, "", ""]
   (18 Dec 2026). The table has a row per carriageway (RouteID inventory digit) and per county; one row per exit and county
   is kept. An exit with no number (651 of the table's 2,544 rows, read 18 Dec) cannot be chosen by number and is left out.
   ExitName is the sign text ("Tryon Road", "NC-55, Apex, Holly Springs, Fuquay-Varina", "New Hill, Jordan Lake"): its
   leading parts that name a road (a route number, or a name ending in a street word) are the road the exit serves; the
   rest are destinations. A part beginning "To" is a destination. */
var STREET_WORD=/\b(Road|Rd|Street|St|Avenue|Ave|Boulevard|Blvd|Parkway|Pkwy|Drive|Dr|Highway|Hwy|Lane|Ln|Way|Freeway|Fwy|Expressway|Expy|Pike|Trail|Circle|Court|Extension|Ext|Bypass|Loop|Connector|Beltline)\.?$/i;
function signParts(name){
  var parts=String(name||"").split(/\s*,\s*/).filter(Boolean), roads=[];
  while(parts.length&&!/^To\b/i.test(parts[0])&&(/^(I|US|NC|SR)-\d/.test(parts[0])||STREET_WORD.test(parts[0])))roads.push(parts.shift().replace(/^(US|NC|SR)-(?=\d)/,"$1 "));
  return {roads:roads,rest:parts.map(function(p){return p.replace(/\b(US|NC|SR)-(?=\d)/g,"$1 ");})};
}
function exitOrder(a,b){var x=parseInt(a[0],10),y=parseInt(b[0],10);return x-y||(a[0]<b[0]?-1:a[0]>b[0]?1:0)||a[2]-b[2];}
async function exits(prefix,num,suffix){
  var q=routeQualifier(suffix), n=parseInt(num,10); if(!CLS[prefix]||!n||q==null)return [];
  var where="RouteID LIKE '"+CLS[prefix]+q+"_"+("0000"+n).slice(-5)+"___'", feats=[];
  for(var off=0;;off+=1000){
    var ctl=new AbortController(),timer=setTimeout(function(){ctl.abort();},20000),j;
    try{j=await (await fetch(EXITS,{method:"POST",body:new URLSearchParams({f:"json",where:where,outFields:"OBJECTID,RouteID,ExitNumber,ExitName",returnGeometry:"false",orderByFields:"OBJECTID",resultOffset:String(off),resultRecordCount:"1000"}),signal:ctl.signal})).json();}finally{clearTimeout(timer);}
    if(j.error)throw new Error(j.error.message||"NCDOT exit table error");
    feats=feats.concat(j.features||[]); if(!j.exceededTransferLimit||!(j.features||[]).length)break;
  }
  var seen={},rows=[];
  feats.forEach(function(f){
    var a=f.attributes, ex=String(a.ExitNumber||"").trim().toUpperCase(), cc=parseInt(String(a.RouteID||"").slice(8),10);
    if(!/^\d/.test(ex)||!cc)return;
    var k=ex+"|"+cc, s=signParts(a.ExitName), row=seen[k];
    if(!row){row=seen[k]=[ex,"",cc,"","","",""];rows.push(row);}
    if(!row[3]&&!row[4]){if(s.roads.length)row[4]=s.roads.join(" / ")+(s.rest.length?" \u2013 "+s.rest.join(", "):"");else row[3]=s.rest.join(", ");}
  });
  return rows.sort(exitOrder);
}
async function counties(prefix,num,suffix){
  var j=await call(ROADS+"0/query",{where:onRoute(CLS[prefix],parseInt(num,10),routeQualifier(suffix)),outFields:"LocCntyCode",returnGeometry:false,returnDistinctValues:true});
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
/* a road that ends at the route (a T junction, or a road stopping at a bridge or ramp) does not cross it: its ends within
   r ft of either carriageway (all), placed on the carriageway of travel (A) (4 Dec; the old test found only crossings) */
function touches(A,B,r,all){
  var out=[];
  B.forEach(function(k){[k.p[0],k.p[k.p.length-1]].forEach(function(v){if(nearest({x:v[0],y:v[1]},all).d>r)return;var n=nearest({x:v[0],y:v[1]},A);out.push({x:n.x,y:n.y,name:k.a.StreetName});});});
  return out;
}
/* first in the direction of travel */
function firstAlong(pts,dir){var key=dir==="N"||dir==="S"?"y":"x",sign=dir==="S"||dir==="W"?-1:1;return pts.slice().sort(function(p,q){return sign*(p[key]-q[key]);})[0];}
function clusters(pts){var out=[];pts.forEach(function(p){var c=out.filter(function(g){return g.some(function(q){return Math.hypot(p.x-q.x,p.y-q.y)<1500;});})[0];if(c)c.push(p);else out.push([p]);});return out;}
var WORDS={Road:"Rd",Street:"St",Avenue:"Ave",Boulevard:"Blvd",Drive:"Dr",Highway:"Hwy",Parkway:"Pkwy",Lane:"Ln",Court:"Ct",Place:"Pl"};
/* the roads named in an exit-list line (or typed by the operator), as NCDOT queries */
function crossNames(text,skip,bare){
  /* "US 19E" / "US 19W": a letter written on the number is NCDOT's qualifier 5 or 6, as ROUTE_QUALIFIER has it (11 Dec, review of PR #14) */
  var out=[],m,re=/\b(I|US|NC|SR)\s*-?\s*(\d+)(?:([EW])\b|\s*-?\s*(Business|Bus|Alternate|Alt|Bypass|Byp|Connector|Conn|Ctr|Truck|Trk)\b)?/gi;
  while((m=re.exec(text||""))){
    var pre=m[1].toUpperCase(), q=m[3]?ROUTE_QUALIFIER[m[3].toUpperCase()]:m[4]?QUAL_WORDS[m[4].toUpperCase()]:"0";   /* a business or alternate route is a road of its own, found by its qualifier */
    var label=(pre==="I"?"I-":pre+" ")+m[2]+qualLabel(q),cls=CLS[pre==="I"?"I-":pre];
    if(label!==skip&&!out.some(function(o){return o.label===label;}))out.push({label:label,where:onRoute(cls,parseInt(m[2],10),q)});
  }
  String(text||"").split(/\s[–—]\s|\s-\s/)[0].split(/[\/(),;]/).forEach(function(part){
    var name=part.trim().replace(/^To\s+/i,"").replace(/\b(Road|Street|Avenue|Boulevard|Drive|Highway|Parkway|Lane|Court|Place)\b/g,function(w){return WORDS[w];});
    if(name.length<(bare?3:4)||/\b(I|US|NC|SR)\s*-?\s*\d/.test(name))return;
    var typed=/\b(Rd|St|Ave|Blvd|Dr|Hwy|Pkwy|Ln|Ct|Pl|Way)$/.test(name);
    /* a bare name the operator typed ("Raynor") is that name with any street type ("Raynor Rd"), 4 Dec; in an
       exit-list line a bare name is usually a town, so it is not used */
    if(!typed&&!(bare&&/^[A-Za-z][A-Za-z' ]+$/.test(name)))return;
    var safe=name.replace(/[.*+?^|[\]\\]/g,"\\$&");
    out.push({label:name,where:"StreetName LIKE '%"+name.replace(/'/g,"''")+(typed?"%'":" %'"),
      match:new RegExp("^([NSEW]{1,2} )?"+safe+(typed?"":" (Rd|St|Ave|Blvd|Dr|Hwy|Pkwy|Ln|Ct|Pl|Way|Loop|Cir|Trl|Ext)")+"( [NSEW]{1,2})?$","i")});
  });
  return out;
}
/* Which carriageway of the operator's route a road piece is (14 Dec 2026, ledger L77). On a stretch shared by several
   routes NCDOT records the pavement once, under one route (lowest class, then number), and the others in Route2-Route6
   with their own inventory digit. The sides do not line up across routes: on I-73/I-74 in Randolph the I-73 northbound
   pieces carry I-74 with Route2Inventory 6 (westbound), and NCDOT's Direction field follows the recorded route (run 14 Dec;
   on I-40 in Guilford it even reads NB on the westbound side). So the side is read from the inventory digit of the slot
   that holds the operator's route: 0 or 8 = north/east side, 4, 6 or 9 = south/west side; a two-way piece carries both.
   Direction is used only when no slot names the route. */
var SIDE_FIELDS="RouteID,Direction,TravelDirection,LocCntyCode,RouteClass,RouteName,Route2Class,Route2Number,Route2Qualifier,Route2Inventory,Route3Class,Route3Number,Route3Qualifier,Route3Inventory,Route4Class,Route4Number,Route4Qualifier,Route4Inventory,Route5Class,Route5Number,Route5Qualifier,Route5Inventory,Route6Class,Route6Number,Route6Qualifier,Route6Inventory";
var CLASS_LABEL={"1":"I-","2":"US ","3":"NC ","4":"SR "};
function routeSide(a,cls,num,q){
  var r=String(a.RouteID||""); a._inv=null; a._shared="";
  if(/^\d{11}$/.test(r)&&r[0]===cls&&r[1]===q&&parseInt(r.slice(3,8),10)===num){a._inv=r[2];return;}
  for(var k=2;k<=6;k++){var p="Route"+k;
    if(String(a[p+"Class"])===cls&&parseInt(a[p+"Number"],10)===num&&String(a[p+"Qualifier"]==null?"0":a[p+"Qualifier"])===q&&a[p+"Inventory"]!=null){
      a._inv=String(a[p+"Inventory"]);
      if(/^\d{11}$/.test(r))a._shared=(CLASS_LABEL[r[0]]||"")+parseInt(r.slice(3,8),10)+(r[1]!=="0"?qualLabel(r[1]):"");
      return;}
  }
}
function onSide(a,dir){
  if(a.TravelDirection&&a.TravelDirection!=="One-way")return true;
  if(a._inv==null)return a.Direction===dir+"B";
  return (dir==="N"||dir==="E")?"08".indexOf(a._inv)>=0:"469".indexOf(a._inv)>=0;
}
/* o: {prefix,num,suffix,dir:"N|E|S|W|",county:code 1-100,exit,cross:[text,...],lat,lon}
   returns a point, or {choices:[points]} when a cross road meets the route in several places */
/* An interstate NCDOT codes, in part, under a US or NC route of the same number (19 Dec 2026, ledger L113; found by the
   skill's live runs and read live 19 Dec: in Forsyth I-74 has 66 pieces of its own, 10000074034/10600074034, and 13 more
   miles coded NC 74, 30000074034/30600074034, LRS 0-12.96, with no I-74 in any Route2-6 slot). Those pieces are not the
   interstate's in the roads layer, so a cross street or typed point on them found nothing. They are used only when the
   interstate's own pieces give no answer, and the entry then says so: the same number can also be a road of its own
   (NC 540 beyond I-540 in Wake), so they are never mixed in first. */
async function locate(o){
  var first,err=null;
  try{first=await locateOn(o,false);}catch(e){err=e;}
  if(CLS[o.prefix]!=="1"){if(err)throw err;return first;}
  if(!err&&!(first.typed&&nearest(first,first.main.length?first.main:first.all).d>ON_ROUTE_FT))return first;
  var second;
  try{second=await locateOn(o,true);}catch(e){second=null;}
  if(second&&second.numbered&&(!second.typed||nearest(second,second.main.length?second.main:second.all).d<=ON_ROUTE_FT))return second;
  if(err)throw err;
  return first;
}
async function locateOn(o,numbered){
  var cc=("00"+o.county).slice(-3), cls=CLS[o.prefix], q=routeQualifier(o.suffix), qq=q, num=parseInt(o.num,10);
  var self=(o.prefix==="I-"?"I-":o.prefix+" ")+num+qualLabel(q);
  var all=paths(await roads("("+onRoute(cls,num,q)+") AND LocCntyCode='"+cc+"'",SIDE_FIELDS,true)), note="";
  /* operators and camera names can say BUS where NCDOT's roads layer has the route itself (US 70 in Garner, 4 Dec). Only a
     retired Business route listed in RETIRED is looked for on the route itself; any other qualifier (US 19E, US 19W, a
     Business route NCDOT still has elsewhere) is a different road, so it gets "NCDOT shows no ..." (11 Dec, review of PR #14) */
  if(!all.length&&q!=="0"&&RETIRED[[cls,num,q,cc].join("|")]){
    all=paths(await roads("("+onRoute(cls,num,"0")+") AND LocCntyCode='"+cc+"'",SIDE_FIELDS,true)); qq="0";
    if(all.length){var plain=self.replace(/ ?[A-Z]+$/,""),why=RETIRED[[cls,num,q,cc].join("|")];
      note="NCDOT's roads layer has no "+self+" in this county"+(why?" ("+why+")":"")+", so the point was found on "+plain+".";self=plain;}
  }
  all.forEach(function(l){routeSide(l.a,cls,num,qq);});
  if(numbered){
    var n5=("0000"+num).slice(-5), extra=paths(await roads("(RouteID LIKE '2"+qq+"_"+n5+"___' OR RouteID LIKE '3"+qq+"_"+n5+"___') AND LocCntyCode='"+cc+"'",SIDE_FIELDS,true));
    if(!extra.length)throw new Error("no same-number pieces");
    var ids=[]; extra.forEach(function(l){var r=String(l.a.RouteID||"");l.a._inv=r[2];l.a._shared=ridName(r);if(ids.indexOf(r)<0)ids.push(r);});
    all=all.concat(extra);
    note=(note?note+" ":"")+"Found on NCDOT pieces coded "+ridName(ids[0])+" ("+ids.join(", ")+"): NCDOT codes part of "+self+" in this county under that number, and "+self+"'s own pieces gave no answer here. Check that the road is "+self+".";
  }
  var same=all.filter(function(l){return o.dir&&onSide(l.a,o.dir);}), main=same.length?same:all;
  function point(p,method){return {x:p.x,y:p.y,method:method,main:main,all:all,county:cc,routeNote:note,dir:same.length?o.dir:"",numbered:!!numbered};}
  if(o.lat!=null){
    var g=await call("Utilities/Geometry/GeometryServer/project",{inSR:4326,outSR:2264,geometries:JSON.stringify({geometryType:"esriGeometryPoint",geometries:[{x:o.lon,y:o.lat}]})});
    var tp=point(g.geometries[0],"coordinates typed by the operator"); tp.typed=true; tp.self=self; return tp;
  }
  if(!all.length)throw new Error("NCDOT shows no "+self+" in that county.");
  var ex=String(o.exit||"").toUpperCase().replace(/[^0-9A-Z]/g,"");
  if(ex){
    var rs=await roads("RouteClass IN ('80','82') AND LocCntyCode='"+cc+"' AND StreetName LIKE '%Exit%'","StreetName",true);
    var re=new RegExp("Exit\\s*#?\\s*"+ex+(/\d$/.test(ex)?"[A-D]?":"")+"\\b","i"), hits=[];
    paths(rs).forEach(function(l){if(!re.test(l.a.StreetName))return;[l.p[0],l.p[l.p.length-1]].forEach(function(v){var n=nearest({x:v[0],y:v[1]},main);if(n.d<5)hits.push({x:n.x,y:n.y,name:l.a.StreetName});});});
    if(hits.length){var first=firstAlong(hits,o.dir);return point(first,"first point where a ramp NCDOT names “"+first.name+"” meets the carriageway");}
    var hx=await highwayExit(main,ex); if(!hx&&main!==all)hx=await highwayExit(all,ex);
    if(hx){var on=nearest(hx,main);return point({x:on.x,y:on.y},"NCDOT's exit table (Q3 2022) puts exit "+hx.no+(hx.name?" ("+hx.name+")":"")+" here");}
  }
  var names=[], several=null;
  (o.cross||[]).forEach(function(t){names=names.concat(crossNames(t,self,t===o.typed));});
  for(var i=0;i<names.length;i++){
    var fs=await roads("("+names[i].where+") AND LocCntyCode='"+cc+"'","StreetName,RouteID",true);
    fs=fs.filter(function(f){return !all.some(function(l){return l.a.RouteID===f.attributes.RouteID;});});   /* a road that shares the route's own pavement does not cross it */
    if(names[i].match)fs=fs.filter(function(f){return names[i].match.test(f.attributes.StreetName||"");});
    var found=crossings(main,paths(fs)), meets=false;
    if(!found.length&&main!==all)found=crossings(all,paths(fs)).map(function(c){var n=nearest(c,main);return {x:n.x,y:n.y,name:c.name};});   /* crosses only the other carriageway: placed on this one */
    if(!found.length){meets=true;found=touches(main,paths(fs),60,all);}
    if(!found.length)continue;
    var groups=clusters(found), pts=groups.map(function(g){return firstAlong(g,o.dir);});
    if(pts.length===1)return point(pts[0],"where "+names[i].label+(meets?" meets":" crosses")+" the route");
    if(!several)several={label:names[i].label,pts:pts,verb:meets?" meets":" crosses"};
  }
  if(several){
    if(several.pts.length>6)throw new Error(several.label+" meets this route in "+several.pts.length+" places in the county, so none was offered.");
    var out={label:several.label,choices:several.pts.map(function(p){var at=nearest(p,main);var c=point(p,"where "+several.label+several.verb+" the route (one of "+several.pts.length+" places, chosen by the operator)");c.lrs=Math.round(at.m*100)/100;return c;}).sort(function(a,b){return a.lrs-b.lrs;})};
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
/* NCDOT's HighwayExit table, published on ArcGIS Online (Q3 2022 data, read 4 Dec 2026): exit points keyed by RouteID,
   with exits on Business routes too. Used when no ramp named for the exit meets the route; a point more than 300 ft
   from the route is not used. */
var EXITS="https://services.arcgis.com/NuWFvHYDMVmmxMeM/ArcGIS/rest/services/NCDOT_HighwayExitsER/FeatureServer/0/query";
async function highwayExit(lines,ex){
  var ids=lines.map(function(l){return l.a.RouteID;}).filter(function(v,i,a){return v&&a.indexOf(v)===i;}); if(!ids.length)return null;
  var where="RouteID IN ("+ids.map(function(i){return "'"+i+"'";}).join(",")+") AND (ExitNumber='"+ex+"'"+(/\d$/.test(ex)?" OR ExitNumber LIKE '"+ex+"_'":"")+")";
  try{
    var ctl=new AbortController(),timer=setTimeout(function(){ctl.abort();},20000);
    try{var j=await (await fetch(EXITS,{method:"POST",body:new URLSearchParams({f:"json",where:where,outFields:"RouteID,ExitNumber,ExitName",outSR:"2264",returnGeometry:"true"}),signal:ctl.signal})).json();}finally{clearTimeout(timer);}
    var best=null;
    (j.features||[]).forEach(function(f){if(!f.geometry)return;var d=nearest({x:f.geometry.x,y:f.geometry.y},lines).d;if(d<=300&&(!best||d<best.d))best={x:f.geometry.x,y:f.geometry.y,d:d,no:f.attributes.ExitNumber,name:f.attributes.ExitName};});
    return best;
  }catch(e){return null;}
}
/* Typed coordinates are checked against the entry's own route and carriageway (15 Dec 2026, ledger L92). A run of NCDOT's
   Identify Route Milepost tool on 27 live DriveNC pins found pins on the other carriageway (I-77 SB pin 26 ft from NB,
   92 ft from SB), pins miles off the road named (I-85 pin 3 mi away, on US-29), and a pin nearer an exit ramp than the
   mainline. The log measures along the entry's route, so a ramp does not capture the point; but a pin on the other
   carriageway or off the route is said, and the road the pin is actually on is named (NCDOT's tool finds nothing beyond
   about 100 ft, and answers for whatever route is nearest). */
async function coordCheck(pt,on){
  var notes=[], other=pt.main!==pt.all?pt.all.filter(function(l){return pt.main.indexOf(l)<0;}):[];
  if(other.length&&on.a){var o=nearest(pt,other);
    if(o.d<on.d)notes.push("they lie nearer the other carriageway ("+Math.round(o.d)+" ft) than the entry's "+pt.dir+"B carriageway ("+Math.round(on.d)+" ft): check the direction or the coordinates");}
  if(!on.a||on.d>100){
    var near=paths(await nearby(ROADS+"0",pt,300,"RouteID,RouteName,StreetName")).map(function(l){var n=nearest(pt,[l]);return {d:n.d,a:l.a};})
      .filter(function(n){return n.d<=300;}).sort(function(a,b){return a.d-b.d;})[0];
    notes.push("they are "+(on.a?Math.round(on.d)+" ft from "+pt.self:"not near "+pt.self)+"; "+(near?"the nearest NCDOT road is "+near.a.RouteName+(near.a.StreetName?" ("+String(near.a.StreetName).trim()+")":"")+", "+Math.round(near.d)+" ft away":"no NCDOT road lies within 300 ft")+": check the coordinates");
  }
  return notes.join("; ");
}
async function nearby(path,pt,r,fields){
  return query(path,{where:"1=1",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:fields,returnGeometry:true,orderByFields:""});
}
/* Typed coordinates are placed on the entry's named road (16 Dec 2026, ledger L96; ways-of-working rule 15): the point is
   projected onto the entry's carriageway of the route's NCDOT road pieces, and within 100 ft that spot is the placement,
   with the piece's RouteID and the measure there. That measure is what NCDOT's Identify Route Milepost tool answers at the
   spot: the roads layer gave the same measure as the Return Route tool on 42 of 42 carriageway spots of 25 live DriveNC
   events (run 16 Dec), and Return Route agreed with Identify on all of them (15 Dec), so no tool job is needed. Beyond
   100 ft the point is not on the route: it is not placed and no measure is given; the pin itself is never moved. */
var ON_ROUTE_FT=100;
/* The carriageway named when the entry gives no direction (19 Dec 2026, L113; the skill's live run 8 printed I-440 WB as NB):
   on shared pavement the piece's Direction field is the recorded route's (I-87's NB on the I-440 westbound side), so the
   side comes from the slot's inventory digit, named with the letter the route's own pieces on that side carry. */
function sideWord(all,a){
  if(a._inv==null||!a._shared)return a.Direction;
  var inv="08".indexOf(a._inv)>=0, n={};
  (all||[]).forEach(function(l){var b=l.a;if(b._shared||b._inv==null||("08".indexOf(b._inv)>=0)!==inv||!/^[NSEW]B$/.test(b.Direction||""))return;n[b.Direction]=(n[b.Direction]||0)+1;});
  var best=Object.keys(n).sort(function(x,y){return n[y]-n[x];})[0];
  return best||(inv?"inventory-side":"opposite-side");
}
async function describe(pt){
  var rec={x:Math.round(pt.x*10)/10,y:Math.round(pt.y*10)/10,method:pt.method,missing:[]};
  if(pt.routeNote)rec.routeNote=pt.routeNote;
  async function part(name,fn){try{await fn();}catch(e){rec.missing.push(name);}}
  var on=nearest(pt,pt.main.length?pt.main:pt.all), place=pt.typed&&on.a&&on.d<=ON_ROUTE_FT;
  var gs=[{x:pt.x,y:pt.y}].concat(place?[{x:on.x,y:on.y}]:[]);
  var geo=await call("Utilities/Geometry/GeometryServer/project",{inSR:2264,outSR:4326,geometries:JSON.stringify({geometryType:"esriGeometryPoint",geometries:gs})});
  rec.lon=Math.round(geo.geometries[0].x*1e6)/1e6; rec.lat=Math.round(geo.geometries[0].y*1e6)/1e6;
  if(on.a){rec.offsetFt=Math.round(on.d);if(on.a.RouteID)rec.routeId=String(on.a.RouteID);rec.lrs=Math.round(on.m*100)/100;rec.carriageway=pt.dir?pt.dir+"B":sideWord(pt.all,on.a);if(on.a._shared)rec.measureRoute=on.a._shared;}
  if(place){var g1=geo.geometries[1]||{};
    rec.placed={route:pt.self,routeId:String(on.a.RouteID||""),milepost:Math.round(on.m*1000)/1000,ft:Math.round(on.d),x:Math.round(on.x*10)/10,y:Math.round(on.y*10)/10,
      lat:g1.y==null?null:Math.round(g1.y*1e6)/1e6,lon:g1.x==null?null:Math.round(g1.x*1e6)/1e6};}
  else if(pt.typed){rec.notPlaced={route:pt.self,ft:on.a?Math.round(on.d):null};delete rec.lrs;delete rec.routeId;}
  if(pt.typed)await part("check of the typed coordinates",async function(){rec.coordNote=await coordCheck(pt,on);});
  await part("county",async function(){var j=await call("NCDOT_CountyBdy_Poly/MapServer/0/query",{geometry:pt.x+","+pt.y,geometryType:"esriGeometryPoint",inSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"CountyName",returnGeometry:false});rec.county=j.features.map(function(f){return f.attributes.CountyName;}).join(" / ");});
  var marks=[];
  await part("structures",async function(){
    var list=[];
    for(var layer of [0,6])(await nearby("NCDOT_Structures/MapServer/"+layer,pt,2500,"BSIP_BRDG_NBR")).forEach(function(f){var d=Math.hypot(f.geometry.x-pt.x,f.geometry.y-pt.y);if(d<=2500)list.push({no:f.attributes.BSIP_BRDG_NBR,kind:layer?"sign structure":"bridge",ft:Math.round(d),x:f.geometry.x,y:f.geometry.y});});
    list=list.sort(function(a,b){return a.ft-b.ft;}).filter(function(s,i,a){return a.findIndex(function(t){return t.no===s.no&&t.kind===s.kind;})===i;});
    rec.structures=list.slice(0,6);
    marks=marks.concat(list);
  });
  await part("truck restrictions",async function(){rec.trucks=await trucksNear(pt);});
  await part("cameras and message signs",async function(){
    var j=await nearby("NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0",pt,8000,"Name,LocationDescr,DeviceType");
    var list=j.filter(function(f){return f.geometry;}).map(function(f){var a=f.attributes;return {no:a.Name,type:a.DeviceType,where:a.LocationDescr,ft:Math.round(Math.hypot(f.geometry.x-pt.x,f.geometry.y-pt.y)),x:f.geometry.x,y:f.geometry.y};}).sort(function(a,b){return a.ft-b.ft;});
    rec.cameras=list.filter(function(d){return /Encoder|CCTV|Camera/i.test(d.type);}).slice(0,4);
    rec.signs=list.filter(function(d){return /DMS/i.test(d.type);}).slice(0,3);
    marks=marks.concat(rec.cameras,rec.signs);
  });
  return {rec:rec,marks:marks};
}
/* ---- truck restrictions near the incident (18 Dec 2026, ledger L106; ways-of-working rules 18 and 19) ----
   For the operator who sets up a detour or alternate route: NCDOT's records of where trucks may not go, read live within
   TRUCK_MI of the reference point. This is the log's own lookup (the workbench and the skill keep their own; none needs
   another). Sources, read 18 Dec 2026: NCDOT's truck restriction ordinances (ArcGIS Online "NCTN Truck Restricted Routes":
   weight limits, trailer length limits, no through trucks; one restricted to certain lanes is named as such);
   light-traffic roads (gis11 RoadData 9 Posted Routes: axle weights over 13,000 lb prohibited, G.S. 20-118(b)(4));
   RoadData 13 truck network codes 2, 3, 4 (prohibited; 3 at certain times; none occur statewide on 17 Dec, read);
   bridges, pipes, culverts, tunnels and other structures posted under 40 tons for a tractor-trailer or closed
   (NCDOT_Structures 0, 1, 2, 4, 7). TRUCK_MI = 3 mi, the first detour search window (diversion method, SOP ch. 6-7).
   A record within TRUCK_AT_FT of the point is "at the incident". Turn radii are in no NCDOT layer.
   Low clearances (20 Dec 2026, ledger L115): a bridge, railroad or other structure over a road with less than 13 ft 6 in
   under it (G.S. 20-116(c)), from NCDOT's statewide routing source of 2 Mar 2021 (gis11 NCDOTApp_PIMSPub/
   NCDOT_PIMSNetworkSourceUploaded layer 3, MIN_VERT_UND_CLR, with the road beneath in UNDERRTE_I; rows over water, with no
   road beneath, are left out). It is the only clearance NCDOT's servers hold (every service's fields read 20 Dec). */
var TRUCK_MI=3, TRUCK_AT_FT=300, TRUCK_LIST=5, POST_TTST=40;
var NCTN="https://services.arcgis.com/NuWFvHYDMVmmxMeM/ArcGIS/rest/services/NCTN_Truck_Restricted_Routes_View/FeatureServer/0/query";
var STRUCT_KINDS=[[0,"bridge"],[1,"pipe"],[2,"culvert"],[4,"tunnel"],[7,"structure"]];
var LOW_CLR="NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3", LEGAL_FT=13.5, LOW_CLR_DATE="2 Mar 2021";
function feetInches(v){var f=Math.floor(v),i=Math.round((v-f)*12);return i===12?(f+1)+" ft":f+" ft "+i+" in";}
var TRUCK_NET={2:"Parkway, trucks prohibited",3:"trucks prohibited during specific periods",4:"trucks prohibited"};
async function nctnNear(pt,r){
  var out=[];
  for(var off=0;;off+=1000){
    var ctl=new AbortController(),timer=setTimeout(function(){ctl.abort();},20000),j;
    var body=new URLSearchParams({f:"json",where:"1=1",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:"2264",outSR:"2264",
      spatialRel:"esriSpatialRelIntersects",outFields:"ORDINANCE,ROUTE,GIS_Rte_Cd,HO_MP_BGN,HO_MP_END,Effective_,DESCRIPTIO",returnGeometry:"true",resultOffset:String(off),resultRecordCount:"1000",orderByFields:"FID"});   /* the view's object id is FID (read 18 Dec) */
    try{j=await (await fetch(NCTN,{method:"POST",body:body,signal:ctl.signal})).json();}finally{clearTimeout(timer);}
    if(j.error)throw new Error(j.error.message||"NCTN error");
    out=out.concat(j.features||[]); if(!j.exceededTransferLimit||!(j.features||[]).length)return out;
  }
}
/* NCDOT RouteID: class, qualifier, inventory, five-digit number, then (in an 11-digit RouteID) the county */
function ridName(rid){rid=String(rid||"");if(rid.length<8)return rid;var c={"1":"I-","2":"US ","3":"NC ","4":"SR ","5":"SR "}[rid[0]]||"Route ";
  return c+(+rid.slice(3,8))+qualLabel(rid[1]);}
function lineFt(pt,f){var d=nearest(pt,paths([f])).d;return d<1e17?Math.round(d):null;}
function firstSentence(t){t=String(t||"").replace(/\s+/g," ").trim();var m=/^(.*?[.)])\s/.exec(t+" ");var s=m?m[1]:t;return s.length>200?s.slice(0,197)+"…":s;}
async function trucksNear(pt){
  var r=TRUCK_MI*5280, out={mi:TRUCK_MI,items:[],missing:[]};
  async function src(name,fn){try{await fn();}catch(e){out.missing.push(name);}}
  await src("NCDOT truck restriction ordinances",async function(){
    var seen={};(await nctnNear(pt,r)).forEach(function(f){var a=f.attributes,d=f.geometry&&f.geometry.paths?lineFt(pt,f):null;if(d==null||d>r)return;
      var k="o"+a.ORDINANCE+":"+a.GIS_Rte_Cd+":"+a.HO_MP_BGN;if(seen[k])return;seen[k]=1;
      var lane=/\blanes?\b/i.test(a.DESCRIPTIO||"");
      out.items.push({kind:lane?"lane restriction":"ordinance",road:ridName(a.ROUTE||a.GIS_Rte_Cd),ft:d,no:String(a.ORDINANCE),since:a.Effective_||"",text:firstSentence(a.DESCRIPTIO)});});
  });
  await src("light-traffic roads",async function(){
    (await nearby("NCDOT_RoadNC/RoadNC_RoadData/MapServer/9",pt,r,"RouteID,FromMeasure,ToMeasure,PostedRoute")).forEach(function(f){var a=f.attributes,d=f.geometry&&f.geometry.paths?lineFt(pt,f):null;if(d==null||d>r)return;
      out.items.push({kind:"light-traffic road",road:ridName(a.RouteID),ft:d,no:String(a.PostedRoute||""),text:"axle weights over 13,000 lb prohibited (G.S. 20-118(b)(4))"});});
  });
  await src("truck network",async function(){
    (await query("NCDOT_RoadNC/RoadNC_RoadData/MapServer/13",{where:"TruckRoute IN (2,3,4)",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"RouteID,TruckRoute",returnGeometry:true})).forEach(function(f){
      var a=f.attributes,d=f.geometry&&f.geometry.paths?lineFt(pt,f):null;if(d==null||d>r)return;
      out.items.push({kind:"truck network",road:ridName(a.RouteID),ft:d,no:"",text:TRUCK_NET[a.TruckRoute]||"truck network code "+a.TruckRoute});});
  });
  for(var s of STRUCT_KINDS)await src("posted "+s[1]+"s",async function(){var kind=s[1];
    (await query("NCDOT_Structures/MapServer/"+s[0],{where:"POSTED_TTST<"+POST_TTST+" OR POSTED_SV=0",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"BRDG_NBR,POSTED_SV,POSTED_TTST,F_CARRIED,FTR_INTRSC",returnGeometry:true})).forEach(function(f){
      var a=f.attributes;if(!f.geometry||f.geometry.x==null)return;var d=Math.round(Math.hypot(f.geometry.x-pt.x,f.geometry.y-pt.y));if(d>r)return;
      var closed=+a.POSTED_SV===0||+a.POSTED_TTST===0;
      out.items.push({kind:"posted "+kind,road:String(a.F_CARRIED||"").replace(/^(SR|NC|US|I)-?\s*(\d)/,"$1 $2"),ft:d,no:String(a.BRDG_NBR||""),
        text:(a.FTR_INTRSC?"over "+a.FTR_INTRSC+", ":"")+(closed?"closed (posted 0 tons)":"posted "+a.POSTED_SV+" tons for a single vehicle, "+a.POSTED_TTST+" tons for a tractor-trailer")});});
  });
  await src("low clearances",async function(){
    (await query(LOW_CLR,{where:"MIN_VERT_UND_CLR>0 AND MIN_VERT_UND_CLR<"+LEGAL_FT+" AND UNDERRTE_I<>'NA'",geometry:[pt.x-r,pt.y-r,pt.x+r,pt.y+r].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"BRDG_NBR,F_CARRIED,UNDERRTE_I,MIN_VERT_UND_CLR",returnGeometry:true})).forEach(function(f){
      var a=f.attributes;if(!f.geometry||f.geometry.x==null)return;var d=Math.round(Math.hypot(f.geometry.x-pt.x,f.geometry.y-pt.y));if(d>r)return;
      out.items.push({kind:"low clearance",road:ridName(a.UNDERRTE_I),ft:d,no:String(a.BRDG_NBR||""),
        text:"under "+String(a.F_CARRIED||"a structure").trim()+", "+feetInches(+a.MIN_VERT_UND_CLR)+" (below 13 ft 6 in; NCDOT routing source of "+LOW_CLR_DATE+")"});});
  });
  if(out.missing.length===STRUCT_KINDS.length+4)throw new Error("none reached");
  out.items.sort(function(a,b){return a.ft-b.ft;});
  var once={};out.items=out.items.filter(function(i){var k=i.kind+"|"+i.road+"|"+i.no;if(once[k])return false;once[k]=1;return true;});   /* one road's pieces under one ordinance: the nearest */
  out.counts={};out.items.forEach(function(i){out.counts[i.kind]=(out.counts[i.kind]||0)+1;});
  out.items=out.items.filter(function(i,n){return n<TRUCK_LIST||i.ft<=TRUCK_AT_FT;});   /* what the entry keeps: the nearest, and all at the incident */
  out.atFt=TRUCK_AT_FT;
  return out;
}
/* ---- the map picture: framed to the place, with only the labels needed to find it ---- */
var VIEW={W:1200,H:800,minHalf:2000,maxHalf:3200,rampReach:1200,bridgeReach:1600,deviceReach:2300,onBridge:250};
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
/* the relief under the map: USGS 3DEP shaded relief (1 m lidar in most of NC), else Esri's World Hillshade; both public
   ArcGIS services, asked for this view in NC State Plane so it lines up with NCDOT's roads. None: the map is drawn without it.
   USGS can take about 15 s for a view it has not drawn before (read live 10 Dec), so it is given 25 s. */
var RELIEF=[
  {name:"USGS 3DEP elevation (The National Map), shaded relief",wait:25000,url:"https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage",
    params:function(b,w,h){return {bbox:b,bboxSR:2264,imageSR:2264,size:w+","+h,format:"jpgpng",renderingRule:JSON.stringify({rasterFunction:"Hillshade Gray"}),f:"image"};}},
  {name:"Esri World Hillshade",fine:9,url:"https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer/export",
    params:function(b,w,h){return {bbox:b,bboxSR:2264,imageSR:2264,size:w+","+h,format:"png",transparent:"false",f:"image"};}}
];
/* under the relief, the streets NCDOT does not maintain (city and private streets), water and parks, in quiet greys:
   Esri's World Light Gray Base, a public ArcGIS basemap; its own small grey street names stay faint under NCDOT's */
var STREETS=[
  {name:"Esri World Light Gray Base (local streets, water)",fine:9,url:"https://services.arcgisonline.com/arcgis/rest/services/Canvas/World_Light_Gray_Base/MapServer/export",
    params:function(b,w,h){return {bbox:b,bboxSR:2264,imageSR:2264,size:w+","+h,format:"png",transparent:"false",f:"image"};}}
];
/* Esri's exports in State Plane refuse detail finer than about 8 ft a pixel (HTTP 500 "Error: bytes", read live 10 Dec at
   any image size), and this map is 5 to 8 ft a pixel, so a source with "fine" is asked for at that many ft a pixel and
   scaled up to the map's size: a little soft, which suits a quiet base */
async function raster(list,bx,w,h){
  for(var i=0;i<list.length;i++){
    var src=list[i],ctl=new AbortController(),timer=setTimeout(function(){ctl.abort();},src.wait||15000);
    try{
      var res=Math.max((bx.x1-bx.x0)/w,(bx.y1-bx.y0)/h),k=src.fine&&res<src.fine?res/src.fine:1,rw=Math.max(1,Math.round(w*k)),rh=Math.max(1,Math.round(h*k));
      var r=await fetch(src.url+"?"+new URLSearchParams(src.params([bx.x0,bx.y0,bx.x1,bx.y1].join(","),rw,rh)),{signal:ctl.signal}),b=await r.blob();
      if(!(r.ok&&/image/.test(b.type)&&b.size>1000))continue;
      var im=await createImageBitmap(b);
      if(k===1)return {img:im,name:src.name};
      var cv=document.createElement("canvas"),c=cv.getContext("2d");cv.width=w;cv.height=h;c.imageSmoothingQuality="high";c.drawImage(im,0,0,w,h);
      return {img:cv,name:src.name};
    }catch(e){}finally{clearTimeout(timer);}
  }
  return null;
}
function relief(bx,w,h){return raster(RELIEF,bx,w,h);}
function within(bx,where,fields,off){
  return query(ROADS+"0",{where:where,geometry:[bx.x0,bx.y0,bx.x1,bx.y1].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:fields,returnGeometry:true,maxAllowableOffset:off});
}
async function countyRings(bx,off){
  var j=await call("NCDOT_CountyBdy_Poly/MapServer/0/query",{where:"1=1",geometry:[bx.x0,bx.y0,bx.x1,bx.y1].join(","),geometryType:"esriGeometryEnvelope",inSR:2264,outSR:2264,spatialRel:"esriSpatialRelIntersects",outFields:"CountyName",returnGeometry:true,maxAllowableOffset:off});
  return (j.features||[]).filter(function(f){return f.geometry&&f.geometry.rings;}).map(function(f){return {name:f.attributes.CountyName,rings:f.geometry.rings};});
}
/* the direction of travel on the carriageway at the point, as a unit vector (map x east, y north) */
function travelAt(pt,lines,dir){
  if(!/^[NSEW]$/.test(dir||""))return null;
  var best=null;
  lines.forEach(function(l){for(var i=1;i<l.p.length;i++){var a=l.p[i-1],b=l.p[i],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(!L)continue;
    var t=Math.max(0,Math.min(1,((pt.x-a[0])*dx+(pt.y-a[1])*dy)/(L*L))),d=Math.hypot(pt.x-a[0]-t*dx,pt.y-a[1]-t*dy);if(!best||d<best.d)best={d:d,dx:dx/L,dy:dy/L};}});
  if(!best)return null;
  var want={N:[0,1],S:[0,-1],E:[1,0],W:[-1,0]}[dir];
  if(best.dx*want[0]+best.dy*want[1]<0){best.dx=-best.dx;best.dy=-best.dy;}
  return {dx:best.dx,dy:best.dy};
}
var FIELDS="RouteID,RouteClass,RouteNumber,RouteQualifier,Route2Class,Route2Number,Route2Qualifier,Route3Class,Route3Number,Route3Qualifier,RouteName,StreetName";
/* pt: the located point; marks: devices and structures near it; info: {title,subtitle,popup:[lines],dir,bridge,routeKey} */
async function picture(pt,marks,info){
  info=info||{};
  var W=VIEW.W,H=VIEW.H,refs=references(marks,info.bridge),view=await frame(pt,refs),half=view.half,halfW=half*W/H,box={x0:view.x-halfW,y0:view.y-half,x1:view.x+halfW,y1:view.y+half};
  var uniq=function(ls){return ls.map(function(l){return l.a.RouteID;}).filter(function(v,i,a){return v&&a.indexOf(v)===i;});};
  var IW=250,IH=188,ihW=21120,ihH=ihW*IH/IW, ibox={x0:pt.x-ihW,y0:pt.y-ihH,x1:pt.x+ihW,y1:pt.y+ihH};   /* inset: 8 miles across */
  var pad=Math.max(halfW,half)*0.08, qbox={x0:box.x0-pad,y0:box.y0-pad,x1:box.x1+pad,y1:box.y1+pad}, off=Math.round((box.x1-box.x0)/W*10)/10;
  var miss=[], soft=function(name,p){return p.catch(function(){miss.push(name);return null;});};
  var got=await Promise.all([
    soft("roads",within(qbox,"1=1",FIELDS,off)),
    soft("county lines",countyRings(ibox,40)),
    soft("inset roads",within(ibox,"RouteClass IN ('1','2','3')",FIELDS,60)),
    relief(box,W,H),
    relief(ibox,IW*2,IH*2),
    raster(STREETS,box,W,H)
  ]);
  var roadsF=got[0]?paths(got[0]):pt.all.concat([]);   /* without the roads, at least the route itself */
  if(!got[0]&&!pt.all.length)throw new Error("NCDOT returned no roads for the map.");
  var counties=got[1]||[];
  var places=counties.map(function(f){var xs=[],ys=[];f.rings.forEach(function(r){r.forEach(function(v){if(v[0]>ibox.x0&&v[0]<ibox.x1&&v[1]>ibox.y0&&v[1]<ibox.y1){xs.push(v[0]);ys.push(v[1]);}});});
    var inside=f.rings.some(function(r){return insideRing(pt,r);});
    if(inside)return null; if(!xs.length)return null;
    return {name:cap1(f.name),x:xs.reduce(function(a,b){return a+b;})/xs.length,y:ys.reduce(function(a,b){return a+b;})/ys.length};}).filter(Boolean);
  var here=counties.filter(function(f){return f.rings.some(function(r){return insideRing(pt,r);});})[0];
  var shown=refs.filter(function(m){return m.x>box.x0&&m.x<box.x1&&m.y>box.y0&&m.y<box.y1;});
  var away=refs.filter(function(m){return shown.indexOf(m)<0&&/Encoder|CCTV|Camera/i.test(m.type||"");}).map(function(m){return "Nearest camera, outside this view: "+m.no+" ("+m.ft+" ft)";});
  var sources=["Roads, county lines, cameras, message signs and bridges: NCDOT ArcGIS services"+(miss.length?" ("+miss.join(", ")+" not retrieved)":""),
    "Shaded relief: "+(got[3]?got[3].name:"not available from this computer"),"Local streets and water: "+(got[5]?got[5].name:"not available from this computer"),
    "The pin is the reference point NCDOT data gives for the exit or crossing (APPROXIMATE), not the verified incident position. Cameras and signs are not checked for being in service"].concat(away);
  var cv=SnapMap.draw({W:W,H:H,box:box,pt:pt,routeIds:uniq(pt.all),routeKey:info.routeKey,roads:roadsF,counties:counties,relief:got[3]&&got[3].img,base:got[5]&&got[5].img,
    marks:marks,refs:shown,travel:travelAt(pt,pt.main.length?pt.main:pt.all,info.dir),popup:info.popup,title:info.title||"Location snapshot",
    subtitle:(info.subtitle?info.subtitle+" · ":"")+"North up · about "+((box.x1-box.x0)/5280).toFixed(1)+" mi across",sources:sources,
    inset:{box:ibox,roads:got[2]?paths(got[2]):[],counties:counties,relief:got[4]&&got[4].img,places:places,caption:(here?cap1(here.name)+" County · ":"")+"about 8 mi across; red box: the map"}});
  return cv.toDataURL("image/png");
}
function cap1(t){return String(t||"").toLowerCase().replace(/(^|[\s-])\w/g,function(m){return m.toUpperCase();});}
function insideRing(p,r){var inside=false;for(var i=0,j=r.length-1;i<r.length;j=i++){var a=r[i],b=r[j];if(((a[1]>p.y)!==(b[1]>p.y))&&(p.x<(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1])+a[0]))inside=!inside;}return inside;}
return {counties:counties,exits:exits,signParts:signParts,locate:locate,describe:describe,picture:picture,crossNames:crossNames,references:references,frame:frame,trucks:trucksNear};
})();
