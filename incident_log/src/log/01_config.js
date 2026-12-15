/* ======================= CONFIG (same values as the Shift Update Template v32) ======================= */
var USE_TIMS_NUMBER=false, USE_ATMS_NUMBER=true, REQUIRE_TIMS_NUMBER=false, REQUIRE_ATMS_NUMBER=true;
var ERROR_STRING="<span class='error'>*-ERROR-*</span>";
var INTERSTATE_PREFIX="I-", SECONDARY_ROAD_PREFIX="SR";
var ROUTE_PREFIXES=["-(type)-","I-","US","NC","SR"];
var ROUTE_SUFFIXES=["-(no suffix)-","ALT","BUS","BYP","CONN","EXP","TRK","TOLL","E","W"];   /* E, W: US 19E and US 19W (added 4 Dec) */
/* NCDOT's RouteQualifier for each suffix (roads layer domain, read live 4 Dec 2026: 0 Normal, 1 Alternate, 2 Bypass,
   7 Connector, shown "CTR" in RouteName, 8 Truck, 9 Business). NCDOT has no qualifier for EXP or TOLL: a toll road or
   expressway is the numbered route itself (NC 540 TOLL is NC-540 there). 5 East and 6 West are used only for US 19E / 19W. */
var ROUTE_QUALIFIER={"":"0",ALT:"1",BUS:"9",BYP:"2",CONN:"7",EXP:"0",TRK:"8",TOLL:"0",E:"5",W:"6"};
function routeQualifier(suffix){var q=ROUTE_QUALIFIER[suffix||""];return q==null?null:q;}
/* how a suffix is written after the number: "US 70 BUS", but "US 19E" */
function suffixText(s){return !s?"":/^[EW]$/.test(s)?s:" "+s;}
var ROUTE_DIRECTIONS=["-(direction)-","North","South","East","West","in Both Directions","Inner Loop","Outer Loop","Inbound","Outbound"];
var COUNTIES=[
"-(county)-   = Division  8","Alamance     = Division  7","Alexander    = Division 12","Alleghany    = Division 11","Anson        = Division 10","Ashe         = Division 11","Avery        = Division 11","Beaufort     = Division  2","Bertie       = Division  1","Bladen       = Division  6","Brunswick    = Division  3","Buncombe     = Division 13","Burke        = Division 13","Cabarrus     = Division 10","Caldwell     = Division 11","Camden       = Division  1","Carteret     = Division  2","Caswell      = Division  7","Catawba      = Division 12","Chatham      = Division  8","Cherokee     = Division 14","Chowan       = Division  1","Clay         = Division 14","Cleveland    = Division 12","Columbus     = Division  6","Craven       = Division  2","Cumberland   = Division  6","Currituck    = Division  1","Dare         = Division  1","Davidson     = Division  9","Davie        = Division  9","Duplin       = Division  3","Durham       = Division  5","Edgecombe    = Division  4","Forsyth      = Division  9","Franklin     = Division  5","Gaston       = Division 12","Gates        = Division  1","Graham       = Division 14","Granville    = Division  5","Greene       = Division  2","Guilford     = Division  7","Halifax      = Division  4","Harnett      = Division  6","Haywood      = Division 14","Henderson    = Division 14","Hertford     = Division  1","Hoke         = Division  8","Hyde         = Division  1","Iredell      = Division 12","Jackson      = Division 14","Johnston     = Division  4","Jones        = Division  2","Lee          = Division  8","Lenoir       = Division  2","Lincoln      = Division 12","Macon        = Division 14","Madison      = Division 13","Martin       = Division  1","McDowell     = Division 13","Mecklenburg  = Division 10","Mitchell     = Division 13","Montgomery   = Division  8","Moore        = Division  8","Nash         = Division  4","New Hanover  = Division  3","Northampton  = Division  1","Onslow       = Division  3","Orange       = Division  7","Pamlico      = Division  2","Pasquotank   = Division  1","Pender       = Division  3","Perquimans   = Division  1","Person       = Division  5","Pitt         = Division  2","Polk         = Division 14","Randolph     = Division  8","Richmond     = Division  8","Robeson      = Division  6","Rockingham   = Division  7","Rowan        = Division  9","Rutherford   = Division 13","Sampson      = Division  3","Scotland     = Division  8","Stanly       = Division 10","Stokes       = Division  9","Surry        = Division 11","Swain        = Division 14","Transylvania = Division 14","Tyrrell      = Division  1","Union        = Division 10","Vance        = Division  5","Wake         = Division  5","Warren       = Division  5","Washington   = Division  1","Watauga      = Division 11","Wayne        = Division  4","Wilkes       = Division 11","Wilson       = Division  4","Yadkin       = Division 11","Yancey       = Division 13"];
/* Surry and Yadkin: Division 11, as NCDOT's county layer (NCDOT_CountyBdy_Poly, DIV_NBR) has them; the v32 template had
   Division 9 (changed 14 Dec 2026 on Austin's choice, "Follow NCDOT"). tests/county_divisions.test.js checks all 100. */
var DETECTION_SOURCES=["-(source)-","CCTV","Radio Traffic","CAD Feed","maps","Media","IMAP","SHP","LEO","Citizen","DOT","Contractor"];
var CONCURRENT_ROUTES=["Dual Route","3rd Route","4th Route","5th Route"];
var ICM_ZONES=[
"-(not in an ICM zone)-",
"I-6064 I-95 Work Zone Activity (MM 10-22) - ICM        = Division  6",
"I-5987A/B I-95 Work Zone Activity (MM 22-46) - ICM     = Division  6",
"I-5986B I-95 Work Zone Activity (MM 52-87) - ICM       = Division  6",
"I-40 Monitoring Zone (MM 298-319) - ICM                = Division  5",
"I-3306 — I-40 Work Zone Activity (MM 259-270) - ICM    = Division  7",
"I-85 Monitoring Zone Activity (MM 10-32) - ICM         = Division 10",
"I-4700/4400 - I-26 Work Zone Activity (MM 31-54) - ICM = Division 13",
"I-26 ICM Zone at Brevard Rd (MM 1-1) - ICM            = Division 13"];   /* added 4 Dec: the ICM backend's DMI26E1-31 / DMI26W31-1 (Exit 1B, NC 191, to Exit 31, I-40); exit 31 is in the line above, and MM 1-31 would also catch exits 2-26 north of Asheville; appended last so saved zone numbers keep their meaning */
var ICM_LOCATION_DIVIDER="MM", ICM_ROUTE_DIVIDER="-", ICM_MILE_MARKER_DIVIDER="-";
var SECTION_HEADINGS=["EASTERN (DIVISION 1/2/3/4/6)","TRIANGLE (DIVISION 5)","TRIAD (DIVISION 7/9)","METRO (DIVISION 10/12)","MOUNTAINS (DIVISION 13/14)","Catch-All (DIVISION 8/11)"];
var AFFECT=[["primary","Primary Lanes"],["ramp","Ramp Lanes"],["shoulder","Shoulder Closed"],["exit","Exit Closed"],["road","Road Closed"]];
var AFFECT_LABEL={}; AFFECT.forEach(function(a){AFFECT_LABEL[a[0]]=a[1];});
var COND=[["imap","IMAP Responded"],["overturned","Overturned Commercial Vehicle"],["fatality","Fatality"],["hazmat","Hazardous Material"],["dot","DOT Responded"]];
/* ---- crash capture (added) ---- */
var INCIDENT_TYPES=[["crash","Vehicle crash"],["dismissed_report","Dismissed report"]];   /* more types to be added later */
var LANE_NAMES=["Outer Left","Left","Inner Left","Center Left","Center","Center Right","Inner Right","Outer Right"];
var LANE_PRESETS={1:[4],2:[3,5],3:[2,4,6],4:[2,3,5,6],5:[0,2,4,6,7],6:[0,2,3,5,6,7],7:[0,1,2,4,5,6,7],8:[0,1,2,3,4,5,6,7]};
var SPECIAL_LOCATIONS=["Gore area","On-ramp","Exit ramp","Ramp merge / terminal","Median / crossover","Bridge","Work zone","Other"];
var WEATHER=["Clear","Rain","Heavy rain","Fog","Snow","Ice / freezing rain","High wind","Smoke"];
var ROAD_COND=["Dry","Wet","Standing water","Snow / slush","Icy","Debris on road"];
var ICM_PARTS=[];   /* Integrated Corridor Management parts: options to be supplied; free text until then */
function presetNames(n){return (LANE_PRESETS[n]||LANE_PRESETS[2]).map(function(i){return LANE_NAMES[i];});}
function defaultLayout(n){n=Math.max(1,Math.min(8,parseInt(n,10)||2));return {ls:true,rs:true,names:presetNames(n)};}
function laneKeys(lay){var k=[];if(lay.ls)k.push("LS");lay.names.forEach(function(x,i){k.push("L"+i);});if(lay.rs)k.push("RS");return k;}
function laneName(lay,k){return k==="LS"?"Left Shoulder":k==="RS"?"Right Shoulder":lay.names[+k.slice(1)];}
function cleanBlocked(lay,bl){var ok=laneKeys(lay);return (bl||[]).filter(function(k){return ok.indexOf(k)>=0;});}
function deriveLanes(lay,bl,sp){
  var n=lay.names.length,tc=0,sh=false;
  cleanBlocked(lay,bl).forEach(function(k){if(k==="LS"||k==="RS")sh=true;else tc++;});
  var aff=tc>0?(tc===n?"road":"primary"):(sh?"shoulder":(/ramp/i.test(sp||"")?"ramp":"primary"));
  return {closed:tc,total:n,affecting:aff,shoulder:sh};
}
/* "Shoulder Closed" with travel lanes closed is a lane closure (4 Dec, Austin: moving an entry from the shoulder to a
   lane "shouldn't block it from the shift update since the update includes a lane") */
function laneAffecting(o){
  if(o.affecting!=="shoulder"||!(parseInt(o.lanesClosed,10)>0))return o.affecting;
  return o.layout&&o.layout.names?deriveLanes(o.layout,o.blocked,o.special).affecting:"primary";
}
function blockedText(lay,bl,sp,other){
  var names=laneKeys(lay).filter(function(k){return cleanBlocked(lay,bl).indexOf(k)>=0;}).map(function(k){return laneName(lay,k);});
  var s=names.length?names.join(", "):"none marked";
  if(sp)s+="; at "+(sp==="Other"&&other?other:sp);
  return s;
}
/* ---- direction rules (SOP 14.3.8; numbering rule from the 2026-11-05 work) ---- */
var DETECTION_HELP={"CCTV":"Seen on camera (scanning cameras, or watching the end of a queue)","Radio Traffic":"Overheard radio between responder agencies, not directed at operators","CAD Feed":"Found in the SHP or local law enforcement CAD feed","maps":"Congestion seen on a traffic map such as HERE or Google (SOP code 4, HERE)","Media":"Reported by, or found in, news media (TV, radio, online)","IMAP":"Reported directly by an IMAP driver or supervisor","SHP":"Reported directly to an operator by a member of SHP","LEO":"Reported directly by a law enforcement officer or local dispatcher","Citizen":"Reported by a member of the public, even if SHP or another agency put them in touch","DOT":"Reported by a DOT employee or representative, including another state's DOT","Contractor":"Reported by contract personnel on DOT road work"};
function dirInfo(r){
  var n=parseInt(r.number,10);
  if(r.prefix!==INTERSTATE_PREFIX||!n)return {narrowed:false,innerOuter:false,axis:null};
  if(n===485||n===277)return {narrowed:false,innerOuter:true,axis:null};
  if(r.suffix||n>=100)return {narrowed:false,innerOuter:false,axis:null};
  return {narrowed:true,innerOuter:false,axis:(n%2===0||n===26)?"EW":"NS"};
}
function allowedDirections(r){
  var i=dirInfo(r), out=["-(direction)-"];
  if(i.narrowed){out=out.concat(i.axis==="EW"?["East","West"]:["North","South"]);out.push("in Both Directions");return out;}
  out=out.concat(["North","South","East","West","in Both Directions"]);
  return out.concat(i.innerOuter?["Inner Loop","Outer Loop"]:["Inbound","Outbound"]);
}
function dirSelectHtml(tag,r){
  var opts=allowedDirections(r), cur=r.direction||"", sig=opts.join("|");
  var h="<select data-b='"+tag+"direction' data-f='"+tag+"direction' data-sig='"+esc(sig)+"'>";
  opts.forEach(function(o,i){var v=i===0?"":o;h+="<option value='"+esc(v)+"'"+(v===cur?" selected":"")+">"+esc(o)+"</option>";});
  if(cur&&opts.indexOf(cur)<0)h+="<option value='"+esc(cur)+"' selected>"+esc(cur)+" (not for this route)</option>";
  return h+"</select>";
}
function syncDirections(inc){
  [inc.base].concat(inc.base.conc).forEach(function(r,i){
    var tag=i===0?"":"c"+(i-1)+".", sel=$("#ident [data-b='"+tag+"direction']"); if(!sel)return;
    if(sel.getAttribute("data-sig")===allowedDirections(r).join("|"))return;
    var had=document.activeElement===sel, tmp=document.createElement("span"); tmp.innerHTML=dirSelectHtml(tag,r);
    var ns=tmp.firstChild; sel.parentNode.replaceChild(ns,sel); if(had)ns.focus();
  });
}
var STORE_KEY="tmc-incident-log-v1", OLD_KEY="ncx-incident-log-v1";
/* in-page notices: no dependence on the browser's confirm()/alert(), which some environments suppress */
var barTimer=null;
function bar(msg,btns,ask,ms){
  var b=document.getElementById("bar"); clearTimeout(barTimer); b.className="on"+(ask?" ask":""); b.innerHTML="";
  var s=document.createElement("span"); s.textContent=msg; b.appendChild(s);
  (btns||[]).concat([["Dismiss",null]]).forEach(function(x){var k=document.createElement("button");k.type="button";k.className="btn sm";k.textContent=x[0];
    k.addEventListener("click",function(){b.className="";b.innerHTML="";if(x[1])x[1]();});b.appendChild(k);});
  if(ms)barTimer=setTimeout(function(){b.className="";b.innerHTML="";},ms);
}
function askConfirm(msg,okLabel,fn){bar(msg,[[okLabel,fn]],true);}
/* Undo, like Import and taking another tab's copy, makes every entry quiet again until the next Compose (CHECKED, 04_when_errors_show) */
function undoable(msg,snap){bar(msg,[["Undo",function(){S=JSON.parse(snap);CHECKED={};ui.sel=null;ui.form=null;ui.ld=null;ui.outInc=null;ui.outDirty=false;if(typeof initControls==="function")initControls();save();renderList();renderDetail();renderOutput();}]],false,15000);}


