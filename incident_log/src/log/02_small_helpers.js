/* ======================= small helpers ======================= */
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function pad(n){return (n<10?"0":"")+n;}
function uid(){return Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);}
function digits(s){return String(s==null?"":s).replace(/[^0-9]/g,"");}
function coordList(list){var items=[],ids=[];list.forEach(function(x,i){var p=x.split("=");items[i]=p[0].trim();ids[i]=p.length>1?digits(p[1]):"0";});return {items:items,ids:ids};}
var COUNTY=coordList(COUNTIES), ICMZ=coordList(ICM_ZONES);
function divisionOf(county){var i=COUNTY.items.indexOf(county);return i<0?COUNTY.ids[0]:COUNTY.ids[i];}   // blank county -> Division 8 (as in the template)

/* ICM zone location parsing (same method as the template's IcmLocation) */
var ICM_LOC=[];
ICMZ.items.forEach(function(item,i){
  if(i===0){ICM_LOC[i]=null;return;}
  try{
    var sp=item.split(ICM_LOCATION_DIVIDER), rd=sp[0].split(ICM_ROUTE_DIVIDER); rd=digits(rd[rd.length-1]);
    var mm=sp[1].split(ICM_MILE_MARKER_DIVIDER);
    ICM_LOC[i]={route:parseInt(rd,10),start:parseInt(digits(mm[0]),10),end:parseInt(digits(mm[1]),10)};
  }catch(e){ICM_LOC[i]=null;}
});
function icmMatch(loc,route,exit){var r=parseInt(route,10), m=parseInt(digits(exit),10);return !!loc&&r===loc.route&&m>=loc.start&&m<=loc.end;}

/* section headings -> division numbers (parsed, not substring-matched) */
var SECTION_DIVS=SECTION_HEADINGS.map(function(h){var m=/DIVISION\s*([0-9\/ ]+)/i.exec(h);return m?m[1].split("/").map(function(x){return x.trim();}):[];});
function sectionFor(div){for(var i=0;i<SECTION_DIVS.length;i++){if(SECTION_DIVS[i].indexOf(String(div))>=0)return i;}return SECTION_HEADINGS.length-1;}

