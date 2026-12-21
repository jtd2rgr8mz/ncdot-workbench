/* ======================= event forms ======================= */
function timeFieldHtml(at){var p=dtParts(at);return "<label>Time <input name='time' class='w-time ef' value='"+fmtHM(p.h,p.mi,S.fmt24)+"'></label> <label>Date <input name='date' type='date' class='ef' value='"+at.slice(0,10)+"'></label> <button class='btn sm' data-act='nowTime' type='button'>Now</button>"+(currentInc()&&startEvent(currentInc())?" <button class='btn sm' data-act='startTime' type='button' title='The incident start time (for the situation at the start)'>Start</button>":"");}
function resolveAt(inc,hm){
  var ref="";inc.events.forEach(function(e){if(e.at>ref)ref=e.at;});
  var hh=pad(hm.h)+":"+pad(hm.m);
  if(!ref){var d=S.shift.date; if(S.shift.crossesMidnight&&hm.h<12)d=addDays(d,1); return d+"T"+hh;}
  var rd=ref.slice(0,10),best=null;
  [-1,0,1].forEach(function(k){var c=addDays(rd,k)+"T"+hh,diff=Math.abs(dtToDate(c)-dtToDate(ref));if(best===null||diff<best.diff)best={c:c,diff:diff};});
  return best.c;
}
function optSel(name,label,opts,cur){return "<label>"+label+" <select name='"+name+"' class='ef'><option value=''>(not set)</option>"+opts.map(function(o){return "<option"+(o===cur?" selected":"")+">"+esc(o)+"</option>";}).join("")+"</select></label>";}
/* ---- lanes / shoulders form with clickable diagram ---- */
function initLaneDraft(ev,st){
  var p=ev?ev.patch:{}, lay=p.layout||st.layout||defaultLayout(st.lanesTotal), bl=p.blocked||(ev?[]:st.blocked)||[];
  if(!p.layout&&ev&&st.layout)lay=st.layout;
  ui.ld={layout:JSON.parse(JSON.stringify(lay)),blocked:cleanBlocked(lay,bl).slice(),special:p.special!=null?p.special:(ev?"":st.special),specialOther:p.specialOther!=null?p.specialOther:(ev?"":st.specialOther),
    affecting:p.affecting!=null?p.affecting:null,affTouched:p.affecting!=null};
  /* an entry being edited keeps "Report as" only where it was chosen over what its diagram gives */
  if(ev&&p.affecting!=null&&p.layout&&p.affecting===deriveLanes(p.layout,p.blocked||[],p.special).affecting)ui.ld.affTouched=false;
}
function lanesFormHtml(){
  var L=ui.ld; if(!L)return "";
  return "<div class='lcfg'><label><input type='checkbox' class='lc' data-lc='ls' "+(L.layout.ls?"checked":"")+"> Left shoulder</label> <label><input type='checkbox' class='lc' data-lc='rs' "+(L.layout.rs?"checked":"")+"> Right shoulder</label> "+
    "<label>Travel lanes <select class='lc' data-lc='n'>"+[1,2,3,4,5,6,7,8].map(function(n){return "<option"+(n===L.layout.names.length?" selected":"")+">"+n+"</option>";}).join("")+"</select></label> "+
    "<span class='hint'>Traffic flows toward the top. Click a lane or shoulder to mark it blocked.</span></div>"+
    "<div id='lanediag' role='group' aria-label='Lane diagram'></div>"+
    "<div class='lcfg'><label>Special location <select class='lc' data-lc='special'><option value=''>(none)</option>"+SPECIAL_LOCATIONS.map(function(o){return "<option"+(o===L.special?" selected":"")+">"+esc(o)+"</option>";}).join("")+"</select></label> "+
    "<label id='spOtherL' style='display:"+(L.special==="Other"?"inline":"none")+"'>Describe <input class='lc' data-lc='specialOther' value='"+esc(L.specialOther||"")+"'></label> "+
    "<label>Report as <select class='lc' data-lc='affecting' name='affecting'>"+AFFECT.map(function(a){return "<option value='"+a[0]+"'>"+a[1]+"</option>";}).join("")+"</select></label> "+
    "<label><input name='lanesClosed' class='w-d' type='number' readonly tabindex='-1'> of <input name='lanesTotal' class='w-d' type='number' readonly tabindex='-1'> travel lanes closed</label></div><div class='lsum' id='lsum'></div>";
}
function renderLaneDiagram(){
  var L=ui.ld,box=$("#lanediag"); if(!L||!box)return;
  L.blocked=cleanBlocked(L.layout,L.blocked);
  box.innerHTML=laneKeys(L.layout).map(function(k){
    var bk=L.blocked.indexOf(k)>=0, sh=(k==="LS"||k==="RS");
    return "<div class='lnw"+(sh?" shw":"")+"'><button type='button' class='ln"+(sh?" sh":"")+(bk?" bk":"")+"' data-lane='"+k+"' aria-pressed='"+bk+"'><span class='ar'>"+(sh?"":"▲")+"</span><span class='nm'>"+esc(laneName(L.layout,k))+"</span><span class='stt'>"+(bk?"BLOCKED":"open")+"</span></button>"+
      (sh?"":"<select class='lc' data-lc='name' data-i='"+k.slice(1)+"' aria-label='Lane name'>"+LANE_NAMES.map(function(n){return "<option"+(n===L.layout.names[+k.slice(1)]?" selected":"")+">"+n+"</option>";}).join("")+"</select>")+"</div>";
  }).join("");
  var d=deriveLanes(L.layout,L.blocked,L.special);
  if(L.affTouched&&L.affecting==="shoulder"&&d.closed>0)L.affTouched=false;   /* a travel lane marked: no longer a shoulder-only entry */
  if(!L.affTouched)L.affecting=d.affecting;
  var a=$("#evform [name=affecting]"); if(a)a.value=L.affecting||d.affecting;
  var c=$("#evform [name=lanesClosed]"),tt=$("#evform [name=lanesTotal]"); if(c)c.value=d.closed; if(tt)tt.value=d.total;
  $("#lsum").textContent="Blocked: "+blockedText(L.layout,L.blocked,L.special,L.specialOther)+" — "+d.closed+" of "+d.total+" travel lanes"+(d.shoulder?", shoulder affected":"")+".";
  var dup=L.layout.names.filter(function(n,i){return L.layout.names.indexOf(n)!==i;}); if(dup.length)$("#lsum").textContent+=" Duplicate lane name: "+dup[0]+".";
}
function evFormFields(type,ev,st){
  var p=ev?ev.patch:{}, v=function(k,d){return p[k]!=null?p[k]:d;};
  switch(type){
    case "detected": return "<label>Detected via "+"<select name='source' class='ef'>"+DETECTION_SOURCES.map(function(o,i){var val=i===0?"":o;return "<option value='"+esc(val)+"'"+(val===v("source",st.source)?" selected":"")+(DETECTION_HELP[o]?" title='"+esc(DETECTION_HELP[o])+"'":"")+">"+esc(o)+"</option>";}).join("")+"</select></label> <span class='hint'>First detection, not confirmation (SOP 15.4.2).</span>";
    case "lanes": return lanesFormHtml();
    case "queue": return "<label>Queue <input name='queue' class='ef w-num' type='number' min='0' max='100' step='0.25' placeholder='0.00' value='"+esc(v("queue",st.queue))+"'> mile(s)</label>";
    case "reopened": return "";
    case "cleared": return ev?"":(st.reopenedAt?"<span class='hint'>Lanes reopened "+atTime(st.reopenedAt,true)+"</span> ":"<label>Lanes reopened time (24 h, required) <input name='reopenTime' class='ef w-time' placeholder='HHMM'></label> ")+"<label><input type='checkbox' name='queueZero' class='ef' "+(describeQueue(st.queue)==="No Queue"?"disabled":"checked")+"> Queue gone (0)</label>";
    case "cond": return COND.map(function(c){var cur=p[c[0]]!=null?p[c[0]]:!!st.cond[c[0]];return "<label><input type='checkbox' name='cond_"+c[0]+"' class='ef' "+(cur?"checked":"")+"> "+c[1]+"</label>";}).join(" ")+
      "<br>"+optSel("weather","Weather",WEATHER,v("weather",st.wx.weather))+" "+optSel("road","Road condition",ROAD_COND,v("road",st.wx.road));
    case "icm": var ic=st.icm; return "<label>In an ICM zone <select name='inZone' class='ef'><option value=''>(not set)</option><option value='yes'"+(v("inZone",ic.inZone)==="yes"?" selected":"")+">Yes</option><option value='no'"+(v("inZone",ic.inZone)==="no"?" selected":"")+">No</option></select></label> "+
      "<label>ICM part <input name='part' class='ef' list='icmParts' placeholder='"+(ICM_PARTS.length?"choose or type":"type (option list to come)")+"' value='"+esc(v("part",ic.part))+"'></label><datalist id='icmParts'>"+ICM_PARTS.map(function(o){return "<option value='"+esc(o)+"'>";}).join("")+"</datalist> <span class='hint'>Exit-based zone check says: "+esc(ICMZ.items[zoneIndex(currentInc())]||"not in a zone")+"</span><br>"+
      "<label><input type='checkbox' name='queried' class='ef' "+(v("queried",ic.queried)?"checked":"")+"> ICM Database Queried</label><br>"+
      "<label>Sign scenario <input name='sign' class='ef' placeholder='N/A - Follow SOP' value='"+esc(v("sign",ic.sign))+"'></label> <label><input type='checkbox' name='signDeact' class='ef' "+(v("signDeact",ic.signDeact)?"checked":"")+"> Deactivated</label> <label>per <input name='signReason' class='ef' placeholder='optional' value='"+esc(v("signReason",ic.signReason))+"'></label>";
    default: return "";
  }
}
function renderEvForm(){
  var box=$("#evform"); if(!box)return; var f=ui.form, inc=currentInc();
  if(!f||!inc){box.innerHTML="";return;}
  var st=fold(inc), ev=f.evId?inc.events.filter(function(e){return e.id===f.evId;})[0]:null;
  if(f.evId&&!ev){ui.form=null;box.innerHTML="";return;}
  var at=ev?ev.at:nowAt();
  if(f.type==="lanes"&&(!ui.ld||ui.ldFor!==(f.evId||"new")+":"+inc.id)){initLaneDraft(ev,st);ui.ldFor=(f.evId||"new")+":"+inc.id;}
  box.innerHTML="<div class='evform' data-type='"+f.type+"'><h4>"+(ev?"Edit":"Add")+" — "+TYPE_LABEL[f.type]+"</h4><div class='row'>"+timeFieldHtml(at)+"</div><div class='row'>"+evFormFields(f.type,ev,st)+"</div>"+
    "<div class='row'><label style='flex:1'>Note "+(f.type==="note"?"<textarea name='text' class='ef' placeholder='free text, any length'>"+esc(ev?ev.text:"")+"</textarea>":"<input name='text' class='ef' style='width:100%' placeholder='optional detail' value='"+esc(ev?ev.text:"")+"'>")+"</label></div>"+
    "<div class='row'><button class='btn pri' data-act='saveEv' type='button'>"+(ev?"Save changes":"Add to chronology")+"</button> <button class='btn' data-act='cancelEv' type='button'>Cancel</button><span class='hint' id='evMsg'></span></div></div>";
  if(f.type==="lanes")renderLaneDiagram();
  var first=$("#evform .ef:not([name=time]):not([name=date])"); if(first&&f.type!=="lanes")first.focus();
}
function formVal(name){var el=$("#evform [name='"+name+"']");return el?(el.type==="checkbox"?el.checked:el.value):null;}
function collectPatch(type,st){
  var p={};
  if(type==="detected")p.source=formVal("source");
  else if(type==="lanes"){var L=ui.ld,d=deriveLanes(L.layout,L.blocked,L.special);
    p.affecting=formVal("affecting")||d.affecting;p.lanesClosed=String(d.closed);p.lanesTotal=String(d.total);
    p.layout=JSON.parse(JSON.stringify(L.layout));p.blocked=cleanBlocked(L.layout,L.blocked);p.special=L.special||"";p.specialOther=L.special==="Other"?(L.specialOther||""):"";}
  else if(type==="queue")p.queue=formVal("queue");
  else if(type==="cond"){COND.forEach(function(c){var nv=!!formVal("cond_"+c[0]);if(nv!==!!st.cond[c[0]])p[c[0]]=nv;});
    ["weather","road"].forEach(function(k){var nv=formVal(k);if(nv!==null&&nv!==(st.wx[k]||""))p[k]=nv;});}
  else if(type==="icm"){["inZone","part","queried","sign","signDeact","signReason"].forEach(function(k){var nv=formVal(k);if(nv!==null&&nv!==st.icm[k])p[k]=nv;});}
  return p;
}
function saveEvForm(){
  var inc=currentInc(),f=ui.form; if(!inc||!f)return;
  var msg=$("#evMsg"); var hm=parseHM(formVal("time")); if(!hm){msg.textContent=" Enter a valid time.";return;}
  var date=formVal("date"), at=(date||"")?date+"T"+pad(hm.h)+":"+pad(hm.m):resolveAt(inc,hm);
  var st=fold(inc), text=(formVal("text")||"").trim();
  if((f.type==="reopened"||f.type==="cleared")&&/[ap]/i.test(formVal("time")||"")){msg.textContent=" Use 24-hour time (for example 1435).";return;}
  if(f.type==="lanes"&&st.kind==="crash"&&!st.everMarked&&!cleanBlocked(ui.ld.layout,ui.ld.blocked).length&&!ui.ld.special){msg.textContent=" Mark at least one blocked lane or shoulder, or choose a special location.";return;}
  if(f.evId){
    var ev=inc.events.filter(function(e){return e.id===f.evId;})[0], patch=ev.type==="cond"||ev.type==="icm"?collectPatchEdit(ev,st):collectPatch(ev.type,st);
    if(ev===startEvent(inc)&&at!==ev.at){var old0=ev.at;inc.events.forEach(function(e){if(e!==ev&&e.src==="row"&&e.at===old0&&(e.type==="lanes"||e.type==="queue"))e.at=at;});}   /* 4 Dec: as in the line, the initial situation moves with the start */
    ev.at=at;ev.patch=patch;ev.text=text;
  }else{
    var t=f.type,patch=collectPatch(t,st);
    if((t==="cond"||t==="icm")&&!Object.keys(patch).length&&!text){msg.textContent=" Nothing changed.";return;}
    if(t==="queue"&&patch.queue===""){msg.textContent=" Enter a queue length.";return;}
    if(t==="note"&&!text){msg.textContent=" Enter a note.";return;}
    /* 17 Dec, taken from the copy Austin sent (05a421fa): a lane entry without a note that leaves the situation at its time as the
       chronology already has it records nothing; a second "Cleared" only corrects the one on record, so it asks for no reopened time */
    if(t==="lanes"&&!text&&sameSituation(inc,at,patch)){msg.textContent=" Nothing changed: the chronology already records this.";return;}
    if(t==="cleared"&&!st.clearedAt){
      if(!st.reopenedAt){
        var rtxt=formVal("reopenTime")||"", rh=parseHM(rtxt);
        if(!rh||/[ap]/i.test(rtxt)||digits(rtxt).length<3){msg.textContent=" Enter the lanes-reopened time in 24-hour format (for example 1435) before clearing.";return;}
        var rat=at.slice(0,10)+"T"+pad(rh.h)+":"+pad(rh.m); if(rat>at)rat=addDays(at.slice(0,10),-1)+"T"+pad(rh.h)+":"+pad(rh.m);
        if(rat>at){msg.textContent=" Reopened time cannot be after the cleared time.";return;}
        addEventTo(inc,"reopened",rat,{},"");
      }
      if(formVal("queueZero")&&describeQueue(st.queue)!=="No Queue")addEventTo(inc,"queue",at,{queue:"0"},"");
    }
    /* 16 Dec: a reopening or clearing already on record is changed, not logged a second time (as the line's time field does) */
    var onRecord=t==="cleared"?st.clearedAt:t==="reopened"&&!st.autoReopen?st.reopenedAt:null,
        ex=onRecord&&inc.events.filter(function(e){return e.type===t&&e.at===onRecord;}).pop();
    if(ex){
      var was=ex.at; ex.at=at; ex.logged=stamp(); ex.text=joinText(ex.text,text);
      bar(TYPE_LABEL[t]+" was already logged at "+atTime(was,S.fmt24)+(was===at?"; the note was added to that entry.":"; that entry now reads "+atTime(at,S.fmt24)+" instead of a second one being added."),[],false,8000);
    }
    else addEventTo(inc,t,at,patch,text);
  }
  mergeDuplicates(inc);
  var jn=lastJoins.filter(function(x){return x.from!==x.to;})[0];
  if(jn)bar("The diagram fills in the lanes entry of "+atTime(jn.to,S.fmt24)+" (same closure, now with which lanes) instead of a second entry at "+atTime(jn.from,S.fmt24)+".",[],false,8000);
  ui.form=null; ui.ld=null; touch(true);
}
function collectPatchEdit(ev,stNow){  // editing a conditions/ICM entry: re-read every box and keep only values that differ from "before this entry"
  var before=fold({events:inc_before(ev)});
  return collectPatch(ev.type,before);
}
function inc_before(ev){var inc=currentInc();return inc.events.filter(function(e){return e.id!==ev.id&&(e.at<ev.at||(e.at===ev.at&&inc.events.indexOf(e)<inc.events.indexOf(ev)));});}

