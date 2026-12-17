/* ---- typing into a line ---- */
function applyField(inc,key,el){
  var v=el.type==="checkbox"?el.checked:el.value, b=inc.base;
  if(/^(c\d+\.)?(prefix|number|suffix|direction|tims)$/.test(key)||key==="routeName"||key==="crossStreet"||key==="county"||key==="atms"){
    if(key==="atms"||/tims$/.test(key)){v=digits(v);}
    var changed=String(b[key]===undefined?"":b[key])!==String(v);
    setPath(b,key,v);
    if(changed&&key==="crossStreet"){   /* typed by the operator: no longer follows the exit; an exit found from the old text is dropped */
      b.crossBy="";
      if(b.exitBy==="cross"){b.exit="";b.exitKey="";b.exitBy="";if(b.countyBy==="exit"){b.county="";b.countyBy="";}}
    }
    if(changed&&/^(prefix|number|suffix)$/.test(key)){   /* another route: drop what was derived for the old one */
      if(b.exitBy==="page"||b.exitBy==="cross"){b.exit="";b.exitKey="";b.exitBy="";}
      if(b.countyBy){b.county="";b.countyBy="";}
      delete ui.countyCleared[inc.id];delete ui.exitCleared[inc.id];delete ui.countyAll[inc.id];delete ui.exitAll[inc.id];
    }
    if(changed&&key==="county"){
      b.countyBy=""; delete ui.countyAll[inc.id]; delete ui.exitAll[inc.id];
      ui.countyCleared[inc.id]=!v; delete ui.exitCleared[inc.id];
      if(b.exitBy==="page"||b.exitBy==="cross"){b.exit="";b.exitKey="";b.exitBy="";}
    }
    return "base";
  }
  if(key==="exit"){
    if(el.tagName==="SELECT"){
      if(v==="__keep")return "none";
      if(v==="__other"){ui.exitFree[inc.id]=true;ui.rowSig[inc.id]="";return "exitFree";}
      if(v===""){b.exit="";b.exitKey="";ui.exitCleared[inc.id]=true;if(b.countyBy==="exit"){b.county="";b.countyBy="";}}
      else {var pp=v.split("|");b.exit=pp[1];b.exitKey=pp[0]+"|"+pp[2];
        if(COUNTY.items.indexOf(pp[2])>0){if(b.county!==pp[2]){b.county=pp[2];b.countyBy="exit";}}
        else if(b.countyBy==="exit"){b.county="";b.countyBy="";}}
    } else {
      if(b.exit!==v&&b.countyBy==="exit"){b.county="";b.countyBy="";}
      b.exit=v;b.exitKey="";if(!v)ui.exitCleared[inc.id]=true;
    }
    b.exitBy=""; delete ui.countyAll[inc.id]; fillCross(inc);
    return "base";
  }
  if(key==="icmZone"){b.icmZone=parseInt(v,10)||0;return "base";}
  if(key==="start"){if(!String(v).trim())return "none"; return setStart(inc,v)?"events":"bad";}
  if(key==="source"){ensureDetected(inc).patch.source=v;return "events";}
  if(key==="kind"){ensureDetected(inc).patch.kind=v;return "events";}
  if(key==="reopened"||key==="cleared"){return setTimedEvent(inc,key,v)?"events":"bad";}
  if(key==="lanesClosed"||key==="lanesTotal"||key==="affecting"){
    /* a count typed in the new line has no row of its own yet: read the line it was typed in (4 Dec: this threw, and each try left a hidden empty entry) */
    var t=$("table[data-row='"+inc.id+"']")||(el.closest&&el.closest("table[data-row]")), g=function(k){var e=t&&t.querySelector("[data-f='"+k+"']");return e?e.value:"";};
    var st=fold(inc), p={lanesClosed:g("lanesClosed"),lanesTotal:g("lanesTotal"),affecting:g("affecting")};
    if(shownLanes(st).kept)["lanesClosed","lanesTotal","affecting"].forEach(function(k){if(k!==key)p[k]=st[k];});   /* 17 Dec: the other two fields show the kept highest closure; the state now is what is changed */
    if(st.layout&&key!=="affecting"){p.layout=false;p.blocked=[];}   /* counts typed in the line: the diagram no longer matches them */
    rowEvent(inc,"lanes",p); return "events";
  }
  if(key==="queue"){if(String(v).trim()==="")return "none"; rowEvent(inc,"queue",{queue:v}); return "events";}
  if(/^cond_/.test(key)){var p2={};p2[key.slice(5)]=!!v;rowEvent(inc,"cond",p2);return "events";}
  if(/^(queried|sign|signDeact|signReason)$/.test(key)){var p3={};p3[key]=v;rowEvent(inc,"icm",p3);return "events";}
  return "none";
}
function onField(e,isChange){
  var el=e.target, key=el.getAttribute&&el.getAttribute("data-f"); if(!key||!el.hasAttribute("data-r"))return;
  if(!isChange&&(el.tagName==="SELECT"||el.type==="checkbox"||/^(start|reopened|cleared|lanesClosed|lanesTotal|queue|sign|signReason)$/.test(key)))return;   /* these are taken when the value is finished */
  /* the new line's field that made an entry belongs to that entry from then on: re-drawing the rows removes the focused field,
     and Chrome then sends it a change event, which made a second entry for every keystroke (4 Dec, Austin's 5 identical entries) */
  var inc=incOf(el)||(el._madeInc&&S.incidents.filter(function(i){return i.id===el._madeInc;})[0])||null, isNew=!inc;
  if(isNew&&el.getAttribute("data-r")==="__new"&&!el.isConnected)return;
  if(el.tagName==="SELECT"&&(el.value==="__all"||el.value==="__allExits")){   /* widen a narrowed list; nothing is recorded */
    if(!inc)return;
    var county=el.value==="__all", cell=el.parentNode;
    (county?ui.countyAll:ui.exitAll)[inc.id]=true;
    cell.innerHTML=county?countyHtml(inc):exitCellHtml(inc);
    (county?ui.countySig:ui.rowSig)[inc.id]=county?countySigRow(inc):exitSigRow(inc);
    var s=cell.querySelector("select"); s.focus(); refreshRows(); return;
  }
  if(isNew){
    if(el.type!=="checkbox"&&!String(el.value).trim())return;
    if(TIME_KEYS.indexOf(key)>=0&&!parseHM(el.value)){paint(el,V32_RED,BAD_TIME);return;}   /* nothing is created from a value that cannot be read */
    var at=nowAt(); if(key==="start"){var hm=parseHM(el.value);if(hm)at=resolveAt({events:[]},hm);}
    inc=makeIncident({at:at}); S.incidents.push(inc); ui.focusTo=inc.id; el._madeInc=inc.id;
  }
  var r;
  try{r=applyField(inc,key,el);}
  catch(x){if(isNew){S.incidents=S.incidents.filter(function(i){return i!==inc;});S.nextN--;}throw x;}   /* a failed first value leaves no entry behind */
  if(r==="bad"){BAD[inc.id+"|"+key]=el.value;refreshRows();paint(el,V32_RED,BAD_TIME);return;}
  delete BAD[inc.id+"|"+key];
  if(isNew)showNew(inc);
  if(isChange&&/^(prefix|number|suffix|direction|exit|county|crossStreet)$/.test(key))autofill(inc,true);
  if((key==="start"||key==="reopened"||key==="cleared")&&r==="events"){var hm2=parseHM(el.value);if(hm2)el.value=fmtHM(hm2.h,hm2.m,S.fmt24);}
  touch(isNew||r==="exitFree");
  if(r==="exitFree"){var ti=$("table[data-row='"+inc.id+"'] .exitCell input[type=text]");if(ti)ti.focus();}
}
document.addEventListener("input",function(e){onField(e,false);});
document.addEventListener("change",function(e){
  var el=e.target;
  if(el.classList&&el.classList.contains("lc")&&ui.ld){
    var L=ui.ld,w=el.getAttribute("data-lc");
    if(w==="ls")L.layout.ls=el.checked; else if(w==="rs")L.layout.rs=el.checked;
    else if(w==="n"){L.layout.names=presetNames(+el.value);}
    else if(w==="name"){L.layout.names[+el.getAttribute("data-i")]=el.value;}
    else if(w==="special"){L.special=el.value;var so=$("#spOtherL");if(so)so.style.display=el.value==="Other"?"inline":"none";}
    else if(w==="specialOther")L.specialOther=el.value;
    else if(w==="affecting"){L.affTouched=true;L.affecting=el.value;}
    renderLaneDiagram();return;
  }
  if(el.matches&&el.matches("#evform [name=time]")){var inc=currentInc(),hm=parseHM(el.value);
    if(hm){el.value=fmtHM(hm.h,hm.m,S.fmt24);var d=$("#evform [name=date]");if(d&&!d.dataset.touched&&!ui.form.evId)d.value=resolveAt(inc,hm).slice(0,10);}return;}
  if(el.matches&&el.matches("#evform [name=date]")){el.dataset.touched="1";return;}
  if(el.id==="shiftDate"){S.shift.date=el.value||S.shift.date;save();refreshRows();return;}
  if(el.id==="crossMid"){S.shift.crossesMidnight=el.checked;save();renderOutput();return;}
  if(el.id==="fmt24"){S.fmt24=el.checked;save();renderRows();renderOutput();return;}
  if(el.id==="autoIcm"){S.autoIcm=el.checked;save();refreshRows();renderOutput();return;}
  onField(e,true);
});
/* v32: typing "b" in a direction list picks "in Both Directions" */
document.addEventListener("keyup",function(e){var el=e.target;if(el.tagName==="SELECT"&&/direction$/.test(el.getAttribute("data-f")||"")&&e.key&&e.key.toUpperCase()==="B"){
  for(var k=0;k<el.options.length;k++)if(/BOTH/i.test(el.options[k].text)){el.selectedIndex=k;el.dispatchEvent(new Event("change",{bubbles:true}));break;}}});

