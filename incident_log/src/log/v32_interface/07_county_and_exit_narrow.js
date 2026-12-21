/* ---- county and exit narrow each other ----
   b.countyBy says where a county came from: "" chosen by the operator, "exit" taken from the chosen exit, "page" the only
   one for the route. b.exitBy "page": the only listed exit in the county the operator chose. A value the page derived is
   dropped when what it came from changes; a value the operator chose is never overwritten. */
var LIVE_KEY="tmcNcdotCounties", LIVE={}, livePending={}, liveFailed={};
try{LIVE=JSON.parse(localStorage.getItem(LIVE_KEY))||{};}catch(e){LIVE={};}
/* the key names NCDOT's qualifier, so a Business route has counties of its own (4 Dec; keys before then had none and
   counted a route's Business segments as the route's) */
function liveKeyOf(r){var q=routeQualifier(r.suffix);return /^(I-|US|NC)$/.test(r.prefix||"")&&r.number&&q!=null?r.prefix+"|"+parseInt(r.number,10)+"|"+q:null;}
function uniq(a){return a.filter(function(v,i){return v&&a.indexOf(v)===i;}).sort();}
function wantCounties(r){
  var k=liveKeyOf(r);
  if(!k||LIVE[k]||livePending[k]||(liveFailed[k]&&Date.now()-liveFailed[k]<60000))return;
  livePending[k]=true;
  NcSnap.counties(r.prefix,r.number,r.suffix).then(function(codes){
    delete livePending[k]; if(!codes.length){liveFailed[k]=Date.now();return;}
    LIVE[k]=codes; try{localStorage.setItem(LIVE_KEY,JSON.stringify(LIVE));}catch(e){}
    var changed=false; S.incidents.forEach(function(i){if(liveKeyOf(i.base)===k&&autofill(i))changed=true;});
    touch(false); return changed;
  }).catch(function(){delete livePending[k];liveFailed[k]=Date.now();});
}
/* ---- exits of US and NC routes, from NCDOT's exit table (18 Dec 2026) ----
   Asked once per route, kept in this browser (also "no exits listed", so a route without exits is not asked again) and
   asked again after 30 days. Until NCDOT answers, and where it lists no exit, the exit is typed, as before. */
var EXITS_KEY="tmcNcdotExits", EXITS_DAYS=30, EXITS_GOT={}, exitsPending={}, exitsFailed={};
try{EXITS_GOT=JSON.parse(localStorage.getItem(EXITS_KEY))||{};}catch(e){EXITS_GOT={};}
function useExits(k,rows){
  rows=(rows||[]).map(function(x){var y=x.slice();y[2]=COUNTY.items[y[2]]||"";return y;});
  if(rows.length){IDX.routes[k]=rows;IDX.live[k]=true;}else if(IDX.live[k]){delete IDX.routes[k];delete IDX.live[k];}
}
Object.keys(EXITS_GOT).forEach(function(k){var g=EXITS_GOT[k];if(g&&Array.isArray(g.rows)&&!(IDX.routes[k]&&!IDX.live[k]))useExits(k,g.rows);});
function wantExits(r){
  var k=liveExitKey(r), g=k&&EXITS_GOT[k];
  if(!k||(IDX.routes[k]&&!IDX.live[k])||exitsPending[k]||(exitsFailed[k]&&Date.now()-exitsFailed[k]<60000))return;
  if(g&&Date.now()-g.at<EXITS_DAYS*864e5)return;
  exitsPending[k]=true;
  NcSnap.exits(r.prefix,r.number,r.suffix).then(function(rows){
    delete exitsPending[k];
    EXITS_GOT[k]={at:Date.now(),rows:rows}; try{localStorage.setItem(EXITS_KEY,JSON.stringify(EXITS_GOT));}catch(e){}
    useExits(k,rows);
    S.incidents.forEach(function(i){if(keysFor(i).indexOf(k)>=0){ui.rowSig[i.id]="";autofill(i);wordsAfterExits(i);}});
    touch(false);
  }).catch(function(){delete exitsPending[k];exitsFailed[k]=Date.now();});
}
function routeCounties(r){
  var k=routeKey(r), lk=liveKeyOf(r), rows=(k&&!IDX.live[k]&&IDX.routes[k])||[];
  var listed=rows.filter(function(x){return !isBadRow(x);}).map(function(x){return x[2];}).filter(function(c){return COUNTY.items.indexOf(c)>0;});
  var live=((lk&&LIVE[lk])||[]).map(function(n){return COUNTY.items[n];});
  var all=uniq(listed.concat(live));
  /* the exit list alone is only trusted as complete where every row names a county */
  var complete=!!live.length||(rows.length>0&&rows.every(function(x){return isBadRow(x)||COUNTY.items.indexOf(x[2])>0;}));
  return all.length&&(live.length||complete)?all:null;
}
function exitCounties(inc){
  var b=inc.base; if(!b.exit)return null;
  var key=b.exitKey; b.exitKey=""; var rows=lookupExit(inc); b.exitKey=key;
  rows=rows.filter(function(m){return !isBadRow(m.row);});
  if(!rows.length||rows.some(function(m){return COUNTY.items.indexOf(m.row[2])<1;}))return null;
  return uniq(rows.map(function(m){return m.row[2];}));
}
function countyChoices(inc){
  if(!inc)return null;
  var e=inc.base.exitBy==="page"?null:exitCounties(inc);   /* a value the page filled in does not narrow what it came from */
  if(e)return {set:e,why:"Exit "+inc.base.exit+" is in",from:"exit"};
  var r=routeCounties(inc.base); if(r)return {set:r,why:routeText({prefix:inc.base.prefix,number:inc.base.number,suffix:inc.base.suffix})+" runs in",from:"page"};
  return null;
}
function narrowedExits(inc){   /* the county the operator chose, applied to the exit list */
  var b=inc.base; return b.county&&!b.countyBy&&!ui.exitAll[inc.id]?b.county:"";
}
/* ---- cross street and exit fill each other (17 Dec 2026, Austin: "why are the Exits still not autopopulating") ----
   The exit list names the road each exit serves (row[4], e.g. "Gorman Street", "NC 54 – Cary"). The part before " – "
   (the destinations) is the cross street. b.crossBy "exit": the cross street was taken from the chosen exit and follows it;
   b.exitBy "cross": the only listed exit on the route whose road matches the typed cross street. A value the operator typed
   or chose is never overwritten. */
function exitCross(row){return String(row&&row[4]||"").split(/\s+[\u2013\u2014]\s+|\s+-\s+/)[0].replace(/^To\s+/i,"").trim();}
var ROAD_WORDS={street:"st",st:"st",road:"rd",rd:"rd",avenue:"ave",ave:"ave",boulevard:"blvd",blvd:"blvd",parkway:"pkwy",pkwy:"pkwy",drive:"dr",dr:"dr",
  highway:"hwy",hwy:"hwy",lane:"ln",ln:"ln",expressway:"expy",expy:"expy",freeway:"fwy",fwy:"fwy",north:"n",n:"n",south:"s",s:"s",east:"e",e:"e",west:"w",w:"w",
  interstate:"i",saint:"st",mount:"mt",mt:"mt"};
function roadWords(t){
  return String(t||"").toLowerCase().replace(/\b(i|us|nc|sr)[\s\-]+(\d)/g,"$1$2").replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(Boolean).map(function(w){return ROAD_WORDS[w]||w;});
}
/* every word typed is found, in order, among the words of one of the names the exit serves ("Gorman" and "gorman st" match
   "Gorman Street"; "NC 54" matches "NC 54" and not "NC 540": a word with a number is never shortened); at least one typed word must be a name, not only "st" or "n" */
function crossMatches(typed,row){
  var tw=roadWords(typed); if(!tw.length||!tw.some(function(w){return w.length>=3||/\d/.test(w);}))return false;
  return exitCross(row).split(/\s*\/\s*|,\s*|\(|\)/).concat([exitCross(row)]).some(function(name){
    var nw=roadWords(name), i=0; if(!nw.length)return false;
    for(var k=0;k<nw.length&&i<tw.length;k++){if(nw[k]===tw[i]||(i===tw.length-1&&tw[i].length>=3&&!/\d/.test(tw[i])&&nw[k].indexOf(tw[i])===0))i++;}
    return i===tw.length;
  });
}
function chosenExitRow(inc){   /* the exit list row of the chosen exit, when one row fits */
  var rows=lookupExit(inc).filter(function(m){return !isBadRow(m.row)&&(!inc.base.county||!m.row[2]||m.row[2]===inc.base.county);});
  var names=uniq(rows.map(function(m){return exitCross(m.row);}));
  return names.length===1?rows[0]:null;
}
function autofill(inc,typed){   /* typed: called for a value the operator just entered (the cross street is used only then) */
  var b=inc.base, changed=false, ch;
  if(typed&&!b.exit&&b.crossStreet&&!b.crossBy&&!ui.exitCleared[inc.id]&&routePairs(inc).length){   /* typed cross street -> exit */
    var hits=[];
    buildExitGroups(inc).groups.forEach(function(g){g.items.forEach(function(it){
      if(it.hidden)return; if(b.county&&it.county&&it.county!==b.county)return;
      var row=(IDX.routes[it.route]||[]).filter(function(r){return r[0]===it.exit&&r[2]===it.county;})[0];
      if(row&&crossMatches(b.crossStreet,row))hits.push(it);
    });});
    if(uniq(hits.map(function(i){return i.route+"|"+i.exit;})).length===1){var h=hits[0];
      b.exit=h.exit;b.exitKey=h.route+"|"+h.county;b.exitBy="cross";changed=true;
      if(!b.county&&COUNTY.items.indexOf(h.county)>0){b.county=h.county;b.countyBy="exit";}}
  }
  ch=countyChoices(inc);
  if(!b.county&&ch&&ch.set.length===1&&!ui.countyCleared[inc.id]){b.county=ch.set[0];b.countyBy=ch.from;changed=true;}
  var county=b.county&&!b.countyBy?b.county:"";
  if(county&&!b.exit&&!ui.exitCleared[inc.id]&&routePairs(inc).length){
    var items=[],unknown=false;
    buildExitGroups(inc).groups.forEach(function(g){g.items.forEach(function(it){if(it.hidden)return;if(!it.county||IDX.live[it.route])unknown=true;else if(it.county===county)items.push(it);});});
    if(!unknown&&uniq(items.map(function(i){return i.route+"|"+i.exit;})).length===1){var it=items[0];b.exit=it.exit;b.exitKey=it.route+"|"+it.county;b.exitBy="page";changed=true;if(typed)fillCross(inc);}
  }
  return changed;
}
/* chosen exit -> cross street. Called only when an exit is chosen or filled in now, never on opening a log, so a saved
   entry is not changed by itself (full_trial.js: the in-force page's Shift Update for the real entries stays the same). */
function fillCross(inc){
  var b=inc.base; if(b.crossStreet&&b.crossBy!=="exit")return false;
  var m=b.exit?chosenExitRow(inc):null, name=m?exitCross(m.row):"";
  if(name===(b.crossBy==="exit"?b.crossStreet:""))return false;
  b.crossStreet=name; b.crossBy=name?"exit":""; return true;
}
function filledNotes(inc){
  var b=inc.base, out=[];
  if(b.exitBy==="page"&&b.exit)out.push("Exit "+b.exit+" was filled in by the page: it is the only listed exit on this route in "+b.county+" County");
  if(b.exitBy==="cross"&&b.exit)out.push("Exit "+b.exit+" was filled in by the page: it is the only listed exit on this route"+(b.county?" in "+b.county+" County":"")+" for the cross street “"+b.crossStreet+"”");
  if(b.countyBy==="page"&&b.county)out.push(b.county+" County was filled in by the page: it is the only county for this route");
  return out.concat(wordsNotes(inc));   /* 20 Dec: what the location-in-words box read and filled */
}
function countyMismatch(inc){
  var b=inc.base, e=exitCounties(inc);
  return e&&b.county&&e.indexOf(b.county)<0?"Exit "+b.exit+" is listed in "+e.join(" and ")+" County, not "+b.county:"";
}
function countySigRow(inc){var ch=countyChoices(inc);return (ch?ch.why+ch.set.join(","):"all")+"|"+(inc&&ui.countyAll[inc.id]?1:0)+"|"+(inc?inc.base.county:"");}
function exitCellHtml(inc){
  var id=inc?inc.id:"__new", b=inc?inc.base:newBase(), pairs=inc?routePairs(inc):[];
  var txt="<input type='text' class='exitField' maxlength='5' placeholder='optional'"+fld(id,"exit")+" value='"+esc(b.exit)+"'>";
  if(!pairs.length||ui.exitFree[id])return txt+(pairs.length?" <input type='button' class='entryButton' value='list' data-act='exitList' data-r='"+id+"' tabindex='-1'>":"");
  /* 17 Dec: the list names each exit's road, longer than the city it named before; it keeps its earlier width (the full name is in each option's title) */
  var g=buildExitGroups(inc), found=false, h="<select data-exit='1' style='max-width:340px'"+fld(id,"exit")+"><option value=''>-(exit)-</option>";
  var only=narrowedExits(inc), left=0;
  if(only&&!g.groups.some(function(gr){return gr.items.some(function(it){return it.county===only;});}))only="";   /* no listed exit there: show them all */
  g.groups.forEach(function(gr){
    var o="";
    gr.items.forEach(function(it){
      if(it.hidden&&!ui.showHidden&&!it.isCur)return;
      if(only&&it.county&&it.county!==only&&!it.isCur){left++;return;}
      var sel=it.isCur&&!found; if(sel)found=true;
      o+="<option value='"+esc(it.val)+"'"+(it.full&&it.full!==it.loc?" title='"+esc(it.full)+"'":"")+(sel?" selected":"")+">"+esc("Exit "+it.exit+(it.mile?" · MM "+it.mile:"")+" · "+clipWords(it.loc,32)+(it.county?" ("+it.county+")":"")+(it.hidden?" ["+it.hidden+"]":""))+"</option>";
    });
    if(o)h+="<optgroup label='"+esc(gr.label)+"'>"+o+"</optgroup>";
  });
  if(b.exit&&!found)h+="<option value='__keep' selected>"+esc(b.exit)+" (not in list)</option>";
  if(left)h+="<option value='__allExits'>Other counties’ exits… ("+left+")</option>";
  h+="<option value='__other'>Other exit… (type it)</option></select>";
  if(g.hidden||ui.showHidden)h+=" <label class='hintText'><input type='checkbox' data-act='toggleHidden' "+(ui.showHidden?"checked":"")+"> show "+g.hidden+" hidden</label>";
  if(b.exit)h+=exitNotesHtml(inc);   /* the chosen exit's notes: movements apart from context (14 Dec) */
  return h;
}
function exitSigRow(inc){return inc?[exitSig(inc),narrowedExits(inc),inc.base.exit,inc.base.exitKey].join("|"):"new";}
function countyHtml(inc){
  var id=inc?inc.id:"__new", cur=inc?inc.base.county:"", ch=countyChoices(inc);
  if(!ch)return "<select"+fld(id,"county")+">"+optList(COUNTY.items,cur)+"</select>";
  var o=function(c){return "<option value='"+esc(c)+"'"+(c===cur?" selected":"")+">"+esc(c)+"</option>";};
  var h="<select"+fld(id,"county")+"><option value=''>"+esc(COUNTY.items[0])+"</option><optgroup label='"+esc(ch.why)+"'>"+ch.set.map(o).join("")+"</optgroup>";
  var rest=COUNTY.items.slice(1).filter(function(c){return ch.set.indexOf(c)<0;});
  if(ui.countyAll[id])h+="<optgroup label='Other counties'>"+rest.map(o).join("")+"</optgroup>";
  else{
    if(cur&&ch.set.indexOf(cur)<0)h+=o(cur);
    h+="<option value='__all'>All counties…</option>";
  }
  return h+"</select>";
}
function icmHtml(inc){
  var id=inc?inc.id:"__new", st=inc?fold(inc):null, ic=st?st.icm:{}, z=inc?zoneIndex(inc):0;
  var h="<div> &nbsp;<select"+fld(id,"icmZone")+(S.autoIcm?" disabled title='Selected automatically from the route and exit'":"")+">"+ICMZ.items.map(function(x,i){return "<option value='"+i+"'"+(i===z?" selected":"")+">"+esc(x)+"</option>";}).join("")+"</select>&nbsp; </div> ";
  h+="<div class='icmQ'"+(z?"":" style='display:none'")+"> <input type='checkbox'"+fld(id,"queried")+(ic.queried?" checked":"")+" id='q_"+id+"'> <label for='q_"+id+"'>ICM Database Queried</label> </div> &nbsp;";
  function resp(key,label){
    return "<div> <div> &nbsp;<label>"+label+"</label> <input type='text' placeholder='N/A - Follow SOP'"+fld(id,key)+" value='"+esc(ic[key]||"")+"'>&nbsp; </div> <div> <input type='checkbox'"+fld(id,key+"Deact")+(ic[key+"Deact"]?" checked":"")+" id='"+key+"d_"+id+"'> <label for='"+key+"d_"+id+"' class='bold'>Deactivated?&nbsp;</label> </div> "+
      "<div class='icmR'"+(ic[key+"Deact"]?"":" style='display:none'")+"> &nbsp;<label>Deactivated per:</label> <input type='text' placeholder='optional'"+fld(id,key+"Reason")+" value='"+esc(ic[key+"Reason"]||"")+"'> </div> </div>";
  }
  h+="<div class='icmA'"+(z&&ic.queried?"":" style='display:none'")+"> "+resp("sign","Sign Scenario: ")+"&nbsp; </div>";
  return h;
}
function condHtml(inc){
  var id=inc?inc.id:"__new", st=inc?fold(inc):null, order=["imap","overturned","fatality","hazmat","dot"];
  return "<div> &nbsp;Special Conditions:&nbsp; "+order.map(function(k){var c=COND.filter(function(x){return x[0]===k;})[0],on=st&&(st.cond[k]||(k==="imap"&&/IMAP/i.test(st.source)));
    return "<div> <input type='checkbox'"+fld(id,"cond_"+k)+(on?" checked":"")+" id='c"+k+"_"+id+"'> <label for='c"+k+"_"+id+"'>"+esc(c[1])+"</label>&nbsp; </div>";}).join(" ")+"</div>";
}
function rowHtml(inc){
  var id=inc?inc.id:"__new", b=inc?inc.base:newBase(), st=inc?fold(inc):null, ds=inc?startEvent(inc):null, N=" </div> <div> &nbsp;";
  var sl0=st?shownLanes(st):null, lane=function(k){return sl0?sl0[k]:"";};
  var main="<div> &nbsp;"+stepper(id,"start","<input type='text' class='timeField' maxlength='8' placeholder='00:00'"+fld(id,"start")+" value='"+(ds?atTime(ds.at,S.fmt24):"")+"'>","start time")+" ,"+N+
    routeHtml(id,b,"")+N+
    "( <input type='text' class='nameField' placeholder='common name'"+fld(id,"routeName")+" value='"+esc(b.routeName)+"'> )"+N+
    "near Exit &nbsp;<span class='exitCell'>"+exitCellHtml(inc)+"</span>"+N+
    "( <input type='text' class='nameField' placeholder='cross street'"+fld(id,"crossStreet")+" value='"+esc(b.crossStreet)+"'"+(b.crossBy==="exit"?" title='From the exit list for Exit "+esc(b.exit)+"'":"")+"> )"+N+
    "- &nbsp;<span class='countyCell'>"+countyHtml(inc)+"</span> ,"+N+
    ""+stepper(id,"lanesClosed","<input type='number' class='digitField' min='0' max='9' step='1' placeholder='0'"+fld(id,"lanesClosed")+" value='"+esc(lane("lanesClosed"))+"'>","lanes closed")+" of &nbsp;"+
    ""+stepper(id,"lanesTotal","<input type='number' class='digitField' min='0' max='9' step='1' placeholder='0'"+fld(id,"lanesTotal")+" value='"+esc(lane("lanesTotal"))+"'>","total lanes")+"&nbsp; Lane(s) Closed,"+N+
    "Detected via &nbsp;<select"+fld(id,"source")+">"+optList(DETECTION_SOURCES,st?st.source:"",DETECTION_HELP)+"</select> ,"+N+
    "Lane(s) Reopened at &nbsp;"+stepper(id,"reopened","<input type='text' class='timeField' maxlength='8' placeholder='00:00'"+fld(id,"reopened")+" value='"+(st&&st.reopenedAt?atTime(st.reopenedAt,S.fmt24):"")+"'>","reopened time")+" ,"+N+
    "Incident Cleared at &nbsp;"+stepper(id,"cleared","<input type='text' class='timeField' maxlength='8' placeholder='00:00'"+fld(id,"cleared")+" value='"+(st&&st.clearedAt?atTime(st.clearedAt,S.fmt24):"")+"'>","cleared time")+" ,"+N+
    "Queue of &nbsp;"+stepper(id,"queue","<input type='number' class='decimalField' min='0' max='100' step='0.25' placeholder='0.00'"+fld(id,"queue")+" value='"+esc(st?st.queue:"")+"'>","queue")+"&nbsp; mile(s)<span class='maxQ' data-r='"+id+"'></span>"+
    (USE_TIMS_NUMBER?","+N+"TIMS &nbsp;<input type='number' class='timsField' placeholder='123456'"+fld(id,"tims")+" value='"+esc(b.tims)+"'> ":"")+
    (USE_ATMS_NUMBER?","+N+"ATMS &nbsp;U <input type='number' class='atmsField' placeholder='12345678910'"+fld(id,"atms")+" value='"+esc(b.atms)+"'> ":"")+
    "<b>.</b> </div>";
  var rows=[];
  if(inc)rows.push("<tr class='laneRow' style='display:none'> <td colspan='2'> <div class='laneView'></div> </td> </tr>");   /* lane / shoulder view, shown once both counts are filled (14_lane_view.js) */
  b.conc.forEach(function(c,i){
    rows.push("<tr data-conc='"+i+"'> <td class='concurrentRoute'> <div> "+CONCURRENT_ROUTES[i]+":&nbsp; </div> </td> <td> <div> &nbsp;"+routeHtml(id,c,"c"+i+".")+
      (USE_TIMS_NUMBER?" ,"+N+"TIMS &nbsp;<input type='number' class='timsField' placeholder='123456'"+fld(id,"c"+i+".tims")+" value='"+esc(c.tims)+"'>":"")+
      "&nbsp;"+N+"<input type='button' class='removeButton' value='&minus; Remove' data-act='rmConc' data-r='"+id+"' data-i='"+i+"' tabindex='-1'> </div> </td> </tr>");
  });
  var full=b.conc.length>=CONCURRENT_ROUTES.length, open=inc&&ui.sel===id, n=inc?inc.events.length:0;
  rows.push("<tr> <td colspan='2'> <div> &nbsp;<input type='button' class='entryButton' value='"+(full?"MAX ROUTES":"+ Add "+CONCURRENT_ROUTES[b.conc.length])+"' data-act='addConc' data-r='"+id+"' tabindex='-1'"+(full||!inc?" disabled":"")+">&nbsp; </div> | <div> &nbsp;"+
    "<input type='button' class='entryButton' value='&boxbox; Duplicate Entry' data-act='dupInc' data-r='"+id+"' tabindex='-1'"+(inc?"":" disabled")+">"+N+
    "<input type='button' class='entryButton' value='&times; Clear Entry' data-act='clearInc' data-r='"+id+"' tabindex='-1'"+(inc?"":" disabled")+">"+N+
    "<input type='button' class='removeButton' value='&minus; Remove Entry' data-act='delInc' data-r='"+id+"' tabindex='-1'"+(inc?"":" disabled")+"> </div> | <div> &nbsp;"+
    "<input type='button' class='entryButton' value='"+(open?"&#9650; Hide chronology":"&#9660; Chronology ("+n+")")+"' data-act='toggleChrono' data-r='"+id+"' tabindex='-1'"+(inc?"":" disabled")+">"+N+
    "<input type='button' class='entryButton' value='Mini-Update' data-act='showMini' data-r='"+id+"' tabindex='-1'"+(inc?"":" disabled")+">"+N+
    "<input type='button' class='entryButton' value='"+(inc&&ui.snapOpen[id]?"&#9650; Hide snapshot":"&#9660; Location snapshot")+"' data-act='snapshot' data-r='"+id+"' tabindex='-1'"+(inc?"":" disabled")+"> </div> </td> </tr>");
  if(inc&&(ui.snapOpen[id]||snapKept(inc)))rows.push("<tr> <td colspan='2'> <div class='snapBox' data-r='"+id+"'>"+snapView(inc)+"</div> </td> </tr>");
  rows.push("<tr> <td colspan='2'> <div> &nbsp;Affecting &nbsp;<select"+fld(id,"affecting")+">"+AFFECT.map(function(a){return "<option value='"+a[0]+"'"+(st&&st.affecting===a[0]?" selected":"")+">"+a[1]+"</option>";}).join("")+"</select>&nbsp; </div> "+icmHtml(inc)+condHtml(inc)+" </td> </tr>");
  rows.push("<tr> <td colspan='2'> <div> &nbsp;Type &nbsp;<select"+fld(id,"kind")+"><option value=''>-(type)-</option>"+INCIDENT_TYPES.map(function(x){return "<option value='"+x[0]+"'"+(st&&st.kind===x[0]?" selected":"")+">"+esc(x[1])+"</option>";}).join("")+"</select>&nbsp; </div> <div> &nbsp;"+
    "<input type='button' class='entryButton' value='Lanes / shoulders diagram'"+fld(id,"diagram")+" data-act='openLanes' tabindex='-1'"+(inc?"":" disabled")+">&nbsp; </div> <div class='dismissNote bold' data-r='"+id+"'></div> </td> </tr>");
  rows.push("<tr class='extraRow' style='display:none'> <td colspan='2'> <div class='extraBox'></div> <div class='peakNote'></div> </td> </tr>");
  rows.push("<tr class='needRow' style='display:none'> <td colspan='2'> <div class='needNote' aria-live='polite'></div> <div class='filledNote'></div> </td> </tr>");
  if(open)rows.push("<tr> <td colspan='2'> <div class='chronoBox'>"+chronoBoxHtml(inc)+"</div> </td> </tr>");
  return "<table class='entryTable' data-row='"+id+"'> <tr> <td rowspan='"+(rows.length+1)+"'> <div class='entryNumber' data-num='"+id+"'> #"+(inc?inc.n:S.nextN)+" </div> "+(inc?"<input type='button' class='removeButton numRemove' value='&times; Remove' title='Remove this entry only (Undo is offered)' data-act='delInc' data-r='"+id+"' tabindex='-1'> ":"")+"</td> <td colspan='2'> "+main+" </td> </tr> "+rows.join(" ")+" </table> <hr>";
}
function chronoBoxHtml(inc){
  var evs=sortedEvents(inc), firstDate=evs.length?evs[0].at.slice(0,10):"";
  var h="<table class='chronoList'>"+(evs.map(function(ev,k){var same=k>0&&evs[k-1].at===ev.at;
    return "<tr><td class='tm'>"+(same?"":atTime(ev.at,S.fmt24)+(ev.at.slice(0,10)!==firstDate?" <small>"+ev.at.slice(0,10)+"</small>":""))+"</td><td class='ty'>"+TYPE_LABEL[ev.type]+"</td><td>"+esc(describeEvent(ev))+
      " <span class='hintText'>logged "+stampTime(ev.logged)+"</span></td><td><input type='button' class='entryButton' value='Edit' data-edit='"+ev.id+"' tabindex='-1'> <input type='button' class='removeButton' value='Delete' data-del='"+ev.id+"' tabindex='-1'></td></tr>";}).join("")||"<tr><td class='hintText'>No entries.</td></tr>")+"</table>";
  h+="<div> &nbsp;Log an update at another time: "+(startEvent(inc)?[]:[["detected","Detected"]]).concat([["lanes","Lanes / shoulders"],["queue","Queue"],["reopened","Lanes reopened"],["cleared","Cleared"],["cond","Conditions"],["icm","ICM"],["note","Note"]])
    .map(function(t){return "<input type='button' class='entryButton' value='"+t[1]+"' data-new='"+t[0]+"' tabindex='-1'>";}).join(" ")+" </div><div id='evform'></div>";
  return h;
}


/* Exit list labels: shorten a long location at a word boundary and mark it with "…", so no label ends mid-word
   ("Clyde, Waynes"). A word that runs past the limit is finished when that adds at most 14 characters, so a place name
   is kept whole ("Fuquay-Varina"). The full text stays in the option's title. */
function clipWords(t,n){t=String(t==null?"":t);if(t.length<=n)return t;
  var m=/[\s,;]/.exec(t.slice(n)), e=m?n+m.index:t.length;
  var c=e-n<=14?t.slice(0,e):t.slice(0,n); if(e-n>14){var k=c.lastIndexOf(" ");if(k>n*0.5)c=c.slice(0,k);}
  c=c.replace(/[\s,;:\/·\-\u2013\u2014]+$/,""); return c.length<t.length?c+"…":t;}
