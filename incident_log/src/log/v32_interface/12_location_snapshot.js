/* ---- location snapshot: fixed reference points from NCDOT's map services, for one entry ----
   A short text record is kept with the entry. The map image is kept apart, in IndexedDB, so it cannot fill the storage
   the log itself is saved in. Nothing here goes into the Shift Update. */
var SNAP_RUN={}, SNAP_IMG={}, SNAP_COORD={}, IMG_ASKED={}, IMG_UNSAVED={};
/* map pictures are kept in this browser (IndexedDB), apart from the log, so they can never fill the log's storage */
var IMG_DB=null;
function imgStore(mode,fn){
  try{
    if(!IMG_DB)IMG_DB=new Promise(function(ok,no){var q=indexedDB.open("tmc-incident-log-images",1);q.onupgradeneeded=function(){q.result.createObjectStore("img");};q.onsuccess=function(){ok(q.result);};q.onerror=function(){no(q.error);};});
    return IMG_DB.then(function(db){return new Promise(function(ok,no){var t=db.transaction("img",mode),out=fn(t.objectStore("img"));t.oncomplete=function(){ok(out&&out.result);};t.onerror=t.onabort=function(){no(t.error);};});});
  }catch(e){return Promise.reject(e);}
}
function imgKeep(id,s,url){
  delete IMG_UNSAVED[id];
  imgStore("readwrite",function(st){st.put({key:s.key,taken:s.taken,url:url,saved:Date.now()},id);}).catch(function(){IMG_UNSAVED[id]=true;snapShow(id);});
}
function imgFetch(id,s){
  if(SNAP_IMG[id]||IMG_ASKED[id]||s.noMap)return;
  IMG_ASKED[id]=true;
  imgStore("readonly",function(st){return st.get(id);}).then(function(v){if(v&&v.key===s.key&&v.taken===s.taken&&!SNAP_IMG[id]){SNAP_IMG[id]=v.url;snapShow(id);}}).catch(function(){});
}
/* pictures of entries no longer in the log are dropped after a week, so Undo and re-import still find them */
function imgPrune(){
  var have={};S.incidents.forEach(function(i){have[i.id]=true;});
  imgStore("readwrite",function(st){st.openCursor().onsuccess=function(e){var c=e.target.result;if(!c)return;if(!have[c.key]&&Date.now()-c.value.saved>6048e5)c.delete();c.continue();};}).catch(function(){});
}
setTimeout(imgPrune,2000);
function forgetLookups(id){delete SNAP_RUN[id];delete SNAP_IMG[id];delete SNAP_COORD[id];delete IMG_ASKED[id];delete IMG_UNSAVED[id];["countyAll","exitAll","countyCleared","exitCleared","snapOpen"].forEach(function(k){delete ui[k][id];});}
function snapKey(b){return [b.prefix,b.number,b.suffix,b.direction,b.exit,b.county,b.crossStreet].join("|");}
function snapInput(inc){
  var b=inc.base, miss=[];
  if(!/^(I-|US|NC|SR)$/.test(b.prefix||""))miss.push("route type (I-, US, NC or SR)");
  if(!b.number)miss.push("road number");
  if(COUNTY.items.indexOf(b.county)<1)miss.push("county");
  if(!b.exit&&!b.crossStreet&&!SNAP_COORD[inc.id])miss.push("exit or cross street");
  if(miss.length)return {error:"Fill in the "+miss.join(", ")+" first."};
  if(routeQualifier(b.suffix)==null)return {error:"The suffix "+b.suffix+" has no NCDOT route code in this page."};
  var cross=[];
  if(b.exit)lookupExit(inc).forEach(function(m){if(!isBadRow(m.row)&&m.row[4]&&(!m.row[2]||m.row[2]===b.county)&&cross.indexOf(m.row[4])<0)cross.push(m.row[4]);});
  if(b.crossStreet)cross.push(b.crossStreet);
  var d=/^(North|South|East|West)$/.test(b.direction||"")?b.direction.charAt(0):"";
  return {prefix:b.prefix,num:b.number,suffix:b.suffix||"",typed:b.crossStreet||"",dir:d,county:COUNTY.items.indexOf(b.county),exit:b.exit,cross:cross};
}
function neighbourExits(inc){
  var k=routeKey(inc.base), ex=String(inc.base.exit||"").toUpperCase(); if(!k||!ex)return "";
  var rows=((IDX.routes[k])||[]).filter(function(r){return !isBadRow(r);}), i=-1;
  rows.forEach(function(r,n){if(i<0&&r[0].toUpperCase()===ex&&(!r[2]||r[2]===inc.base.county))i=n;});
  if(i<0)return "";
  var back=/^(South|West)/.test(inc.base.direction||""), say=function(r){return r?"Exit "+r[0]+(r[4]||r[3]?" ("+(r[4]||r[3])+")":""):"none listed";};
  var lower=rows[i-1], higher=rows[i+1];
  if(!/^(North|South|East|West)/.test(inc.base.direction||""))return "Listed exits on either side: "+say(lower)+" · "+say(higher);
  return "Previous listed exit: "+say(back?higher:lower)+" · Next: "+say(back?lower:higher);
}
function snapLines(inc,s){
  var ft=function(a,f){return a&&a.length?a.map(f).join("; "):"none found";}, L=[];
  L.push("Reference point: "+s.lat+", "+s.lon+" (NC State Plane "+s.x+", "+s.y+" ft)");
  L.push("Fixed by: "+s.method+". It marks the interchange or crossing, not the verified incident position.");
  if(s.routeNote)L.push("Route: "+s.routeNote);
  if(s.coordNote)L.push("Typed coordinates: "+s.coordNote+".");
  if(s.placed)L.push("Placed on "+s.placed.route+(s.carriageway?" "+s.carriageway:"")+": RouteID "+s.placed.routeId+", NCDOT milepost "+s.placed.milepost.toFixed(3)+(s.measureRoute?" (measured along "+s.measureRoute+", which NCDOT records for this shared stretch)":"")+", "+s.placed.ft+" ft from the typed point"+(s.placed.lat!=null?", at "+s.placed.lat+", "+s.placed.lon:"")+". This is the milepost NCDOT's Identify Route Milepost tool gives at that spot (not the signed mile marker).");
  if(s.notPlaced)L.push("Not placed on "+s.notPlaced.route+": the typed point is "+(s.notPlaced.ft==null?"not near it":s.notPlaced.ft+" ft from it")+" (more than 100 ft), so no road measure is given. The pin is not moved; check the coordinates against the entry's route, exit or cross street.");
  if(s.county)L.push("County at that point: "+s.county+(s.county.toUpperCase()!==String(inc.base.county).toUpperCase()?" — NOTE: the entry says "+inc.base.county:""));
  if(s.lrs!=null&&!s.placed)L.push("NCDOT road measure: "+s.lrs+" mi"+(s.carriageway?" on the "+s.carriageway+" carriageway":"")+(s.measureRoute?", measured along "+s.measureRoute+", which NCDOT records for this shared stretch":"")+" (not the signed mile marker)"+(s.offsetFt>100?"; the point is "+s.offsetFt+" ft from the route":""));
  if(inc.base.exitBy==="page"||inc.base.exitBy==="cross")L.push("Note: the exit was filled in by the page and has not been confirmed.");
  var n=neighbourExits(inc); if(n)L.push(n);
  if(s.structures)L.push("Structures within 2500 ft: "+ft(s.structures,function(a){return a.kind+" "+a.no+" ("+a.ft+" ft)";}));
  if(s.cameras)L.push("Nearest cameras (straight line, within 8000 ft): "+ft(s.cameras,function(a){return a.no+" ("+a.ft+" ft)";}));
  if(s.signs)L.push("Nearest message signs (straight line, either direction): "+ft(s.signs,function(a){return a.no+" ("+a.ft+" ft)";}));
  if(s.trucks)truckLines(s.trucks).forEach(function(l){L.push(l);});
  if(s.missing&&s.missing.length)L.push("Not retrieved: "+s.missing.join(", ")+". Take the snapshot again to retry.");
  L.push("From NCDOT services, taken "+s.taken+". Cameras and signs are not checked for being in service.");
  return L;
}
/* truck restrictions near the point (18 Dec 2026, L106): for setting up a detour or alternate route */
function truckLines(t){
  var L=[], say=function(i){return i.road+": "+i.kind+(i.no?" "+i.no:"")+(i.since?" (effective "+i.since+")":"")+" — "+i.text+" ("+(i.ft<=t.atFt?"at the incident":(i.ft/5280).toFixed(1)+" mi")+")";};
  var total=0,kinds=Object.keys(t.counts||{}).map(function(k){total+=t.counts[k];return t.counts[k]+" "+k+(t.counts[k]>1?(/s$/.test(k)?"":"s"):"");});
  if(!total)L.push("Truck restrictions within "+t.mi+" mi: none found in NCDOT's records"+(t.missing&&t.missing.length?" that answered":"")+" (truck ordinances, light-traffic roads, truck network, posted bridges, pipes and culverts, low clearances).");
  else{L.push("Truck restrictions within "+t.mi+" mi (NCDOT; check before routing trucks on a detour): "+kinds.join(", ")+(total>t.items.length?"; nearest "+t.items.length+":":":"));
    t.items.forEach(function(i){L.push("  "+say(i));});}
  if(t.missing&&t.missing.length)L.push("  Not checked for trucks (NCDOT did not answer): "+t.missing.join(", ")+".");
  L.push("  Turn radii are not in NCDOT's data; clearances are from NCDOT's 2021 routing source. Temporary work zone limits are not read: they are in DriveNC's WZDx feed, which needs a developer key.");
  return L;
}
/* the operator has put the incident on a bridge (Special location) */
function onBridge(inc){return inc.events.some(function(e){var p=e.type==="lanes"&&e.patch||{};return p.special==="Bridge"||(p.special==="Other"&&/bridge|overpass/i.test(p.specialOther||""));});}
function snapHtml(inc){
  var id=inc.id, run=SNAP_RUN[id], s=inc.base.snap;
  if(run&&run.choices&&run.key!==snapKey(inc.base))run=null;
  var stale=s&&s.key!==snapKey(inc.base), h="";
  var btn=function(act,label,extra){return "<input type='button' class='entryButton' value='"+esc(label)+"' data-act='"+act+"' data-r='"+id+"' tabindex='-1'"+(extra||"")+">";};
  if(run&&run.busy)h+="<div>Asking NCDOT… (this can take half a minute)</div>";
  else{
    if(run&&run.error)h+="<div class='"+(run.hint?"hintText":"snapError")+"'>"+esc(run.error)+"</div>";
    if(run&&run.choices)h+="<div>"+esc(run.label)+" meets this route in "+run.choices.length+" places in "+esc(inc.base.county)+" County. Pick the one meant:</div>"+
      run.choices.map(function(c,i){return "<div>"+btn("snapPick","Place "+(i+1)," data-i='"+i+"'")+" road measure "+c.lrs+" mi"+(c.lat?" · "+c.lat+", "+c.lon:"")+(c.camera?" · nearest camera "+esc(c.camera.no)+" ("+c.camera.ft+" ft)":"")+"</div>";}).join("");
    h+="<div>"+btn("snapTake",s?"Take again":"Take snapshot")+" or at typed coordinates: <input type='text' class='coordField' data-r='"+id+"' placeholder='35.75776, -78.60745' value='"+esc(SNAP_COORD[id]||"")+"'> "+btn("snapCoords","Use these")+"</div>";
  }
  if(run&&(run.busy||run.choices))return h;   /* an earlier snapshot is not shown beside one still being taken */
  if(s&&stale)h+="<div class='snapError'>The location in the entry has changed since this snapshot. It no longer applies; take it again.</div>";
  else if(s){
    imgFetch(id,s);
    var name=("snapshot_"+inc.base.prefix+inc.base.number+(inc.base.exit?"_exit"+inc.base.exit:"")+"_"+S.shift.date).replace(/[^\w.-]/g,"");
    h+="<div class='snapText'>"+snapLines(inc,s).map(esc).join("<br>")+"</div><div>"+btn("snapCopy","Copy text")+
      (IMG_UNSAVED[id]?" <span class='snapError'>This browser could not keep the map image; download it before closing the page.</span>":"")+
      (SNAP_IMG[id]&&onBridge(inc)&&!s.bridge?" <span class='hintText'>The entry now puts this on a bridge; take again to label the bridges at the point.</span>":"")+
      (SNAP_IMG[id]?" <a class='snapSave' download='"+esc(name)+".png' href='"+SNAP_IMG[id]+"'>Download map image</a></div><img class='snapMap' alt='Map around the reference point' src='"+SNAP_IMG[id]+"'>":" <span class='hintText'>"+(s.noMap?"NCDOT returned no map image.":"No saved map image for this snapshot; take again to draw it.")+"</span></div>");
  }
  return h;
}
/* an entry that has a snapshot, or is getting one, keeps showing it, small, while the panel is closed */
function snapKept(inc){return !!(inc.base.snap||SNAP_RUN[inc.id]);}
function snapMini(inc){
  var id=inc.id, run=SNAP_RUN[id], s=inc.base.snap, open=" data-act='snapView' data-r='"+id+"'";
  var say=function(t,cls){return "<span class='"+(cls||"snapCaption")+"'>"+esc(t)+"</span>";}, pic="", text="";
  if(run&&run.busy)text=say("Location snapshot: asking NCDOT…");
  else if(run&&run.choices&&run.key===snapKey(inc.base))text=say("Location snapshot: pick which place is meant.","snapError");
  else if(!s)text=say("Location snapshot not taken: "+(run&&run.error?run.error:"open it to try again."),run&&run.hint?"snapCaption":"snapError");
  else if(s.key!==snapKey(inc.base))text=say("Location snapshot: the entry’s location has changed; take it again.","snapError");
  else{
    imgFetch(id,s);
    if(SNAP_IMG[id])pic="<img class='snapThumb' alt='Open the location snapshot' title='Open the location snapshot' src='"+SNAP_IMG[id]+"'"+open+">";
    text=say("Location snapshot · "+s.lat+", "+s.lon+(s.county?" · "+s.county+" County":"")+" · taken "+s.taken+(SNAP_IMG[id]?"":" · no map image kept"));
    if(IMG_UNSAVED[id])text+=say("This browser could not keep the map image; download it before closing the page.","snapError");
  }
  return "<div class='snapMini'>"+pic+"<div class='snapSide'>"+text+"<input type='button' class='entryButton' value='Open'"+open+" tabindex='-1'></div></div>";
}
function snapView(inc){return ui.snapOpen[inc.id]?snapHtml(inc):snapMini(inc);}
function snapShow(id){
  var box=$(".snapBox[data-r='"+id+"']"), inc=S.incidents.filter(function(i){return i.id===id;})[0];
  if(!box||!inc)return;
  var h=snapView(inc);
  if(box.shown!==h){box.shown=h;box.innerHTML=h;}   /* a property, not an attribute: the markup holds the whole image */
}
/* what the map says about the entry: its title, and the pop-up box beside the pin, as the log stands when it is taken.
   The entry number is not drawn: entries are renumbered when one is removed, a shift starts or the page loads, and a kept
   image would then show another entry's number (11 Dec, review of PR #14). The route key carries the route's NCDOT
   qualifier, so a Business route and its mainline are not marked as the same road. */
function mapInfo(inc,s,title){
  var b=inc.base, st=fold(inc), lanes="", sl=shownLanes(st);   /* 17 Dec: the highest closure is kept after the lanes reopen */
  if(sl.affecting==="road")lanes="road closed";
  else if(sl.lanesTotal!==""&&sl.lanesClosed!=="")lanes=sl.lanesClosed+" of "+sl.lanesTotal+" lanes closed"+(sl.affecting&&sl.affecting!=="primary"&&AFFECT_LABEL[sl.affecting]?" ("+AFFECT_LABEL[sl.affecting]+")":"");
  else if(sl.affecting==="shoulder")lanes="shoulder";
  if(sl.kept)lanes+=" (highest, "+atTime(sl.at,S.fmt24)+")";
  if(st.clearedAt)lanes=(lanes?lanes+", ":"")+"cleared "+atTime(st.clearedAt,S.fmt24);else if(st.reopenedAt)lanes=(lanes?lanes+", ":"")+"lanes reopened "+atTime(st.reopenedAt,S.fmt24);
  var where=[b.exit?"Exit "+b.exit+(b.crossStreet?" ("+b.crossStreet+")":""):b.crossStreet?"at "+b.crossStreet:"",b.county?b.county+" County":""].filter(Boolean).join(" · ");
  var pop=[routeText(b)||"Incident",where,
    [st.kind?typeLabel(st.kind):"",lanes].filter(Boolean).join(" · "),
    [st.startAt?"Detected "+atTime(st.startAt,S.fmt24):"",b.atms?"ATMS U"+b.atms:""].filter(Boolean).join(" · "),
    "Reference point "+s.lat+", "+s.lon+(s.lrs!=null?" · road measure "+s.lrs+" mi":""),
    "APPROXIMATE: the exit or crossing, not the verified position"].filter(Boolean);
  var dir=/^(North|South|East|West)$/.test(b.direction||"")?b.direction.charAt(0):"";
  return {title:title,subtitle:"Incident log location snapshot taken "+stampTime(stamp())+" on "+stampDate(stamp()),popup:pop,dir:dir,bridge:s.bridge,
    routeKey:({"I-":"I",US:"US",NC:"NC"}[b.prefix]||"")+"|"+String(parseInt(b.number,10))+"|"+(s.routeNote?"0":routeQualifier(b.suffix)||"0")};   /* routeNote: a retired Business route, found on the route itself */
}
function snapTake(inc,point){
  var id=inc.id, input=point?null:snapInput(inc);
  if(input&&input.error){SNAP_RUN[id]={error:input.error,hint:true};snapShow(id);return;}   /* not filled in yet: a hint, not an error */
  var key=snapKey(inc.base), run=SNAP_RUN[id]={busy:true}; snapShow(id);
  var current=function(){var i=S.incidents.filter(function(x){return x.id===id;})[0];return i&&SNAP_RUN[id]===run&&snapKey(i.base)===key?i:null;};
  var title=[routeText(inc.base),inc.base.exit?"Exit "+inc.base.exit:inc.base.crossStreet,inc.base.county+" County"].filter(Boolean).join(" · ");
  (async function(){
    var pt=point;
    if(!pt){
      if(SNAP_COORD[id]&&run){var m=/^\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)\s*$/.exec(SNAP_COORD[id]);
        if(!m||+m[1]<33.7||+m[1]>36.7||+m[2]<-84.4||+m[2]>-75.4)throw new Error("Type coordinates in North Carolina as latitude, longitude, such as 35.75776, -78.60745.");
        input.lat=+m[1];input.lon=+m[2];}
      pt=await NcSnap.locate(input);
    }
    if(pt.choices){if(current()){SNAP_RUN[id]={choices:pt.choices,label:pt.label,key:key};snapShow(id);}return;}
    var d=await NcSnap.describe(pt), s=d.rec, url="";
    var now=current();s.bridge=!!(now&&onBridge(now));
    try{url=await NcSnap.picture(pt,d.marks,mapInfo(now||inc,s,title));}catch(e){s.noMap=true;}
    var i=current(); if(!i){if(SNAP_RUN[id]===run){SNAP_RUN[id]={error:"The location in the entry changed while NCDOT was answering, so the result was not used. Take it again."};snapShow(id);}return;}
    ["structures","cameras","signs"].forEach(function(k){if(s[k])s[k]=s[k].map(function(a){return {no:a.no,kind:a.kind,ft:a.ft};});});
    s.key=key; s.taken=stampTime(stamp())+" on "+stampDate(stamp());
    i.base.snap=s; SNAP_IMG[id]=url; IMG_ASKED[id]=true; if(url)imgKeep(id,s,url); delete SNAP_RUN[id]; save(); snapShow(id);
  })().catch(function(e){
    if(!current())return;
    SNAP_RUN[id]={error:e&&(e.name==="TypeError"||e.name==="AbortError")?"NCDOT could not be reached from this computer. The entry is not affected.":String(e&&e.message||e)};snapShow(id);
  });
}
document.addEventListener("input",function(e){var el=e.target;if(el.classList&&el.classList.contains("coordField"))SNAP_COORD[el.getAttribute("data-r")]=el.value;});
document.addEventListener("click",function(e){
  var t=e.target.closest&&e.target.closest("[data-act^='snap']"); if(!t)return;
  var inc=incOf(t); if(!inc)return;
  var act=t.getAttribute("data-act"), id=inc.id;
  if(act==="snapView"){ui.snapOpen[id]=true;renderRows();return;}
  if(act==="snapshot"){ui.snapOpen[id]=!ui.snapOpen[id];renderRows();if(ui.snapOpen[id]&&(!inc.base.snap||inc.base.snap.key!==snapKey(inc.base))){var r0=SNAP_RUN[id];if(!(r0&&(r0.busy||(r0.choices&&r0.key===snapKey(inc.base))))){delete SNAP_COORD[id];snapTake(inc);}}}
  else if(act==="snapTake"){delete SNAP_COORD[id];snapTake(inc);}
  else if(act==="snapCoords"){if(!SNAP_COORD[id]){SNAP_RUN[id]={error:"Type the coordinates first."};snapShow(id);}else snapTake(inc);}
  else if(act==="snapPick"){var run=SNAP_RUN[id];if(run&&run.choices&&run.key===snapKey(inc.base))snapTake(inc,run.choices[+t.getAttribute("data-i")]);else{delete SNAP_RUN[id];snapShow(id);}}
  else if(act==="snapCopy"&&inc.base.snap){
    var text=snapLines(inc,inc.base.snap).join("\n");
    var done=function(){t.value="Copied";}, old=function(){var a=document.createElement("textarea");a.value=text;document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand("copy");}catch(x){}a.remove();if(ok)done();};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,old);else old();
  }
});

