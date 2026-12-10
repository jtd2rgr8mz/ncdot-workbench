/* ======================= composing (ports of the template's logic) ======================= */
function describeQueue(q){
  if(q===""||q==null)return null;
  var len=Math.round(4*parseFloat(q))/4;
  if(len<=0)return "No Queue"; if(len<1)return "Queue of less than a mile"; if(len>1)return "Queue of "+len+" miles"; return "Queue of 1 mile";
}
/* A dismissed report: a civilian-reported event that could not be verified or is not on a covered roadway.
   It is not responded to, so it is kept in the log but left out of the Shift Update. */
function isDismissed(inc){return fold(inc).kind==="dismissed_report";}
function isEmptyIncident(inc){var b=inc.base;return !b.prefix&&!b.number&&!b.atms&&!b.tims&&!b.exit&&!b.crossStreet;}
/* a blank entry: nothing filled in but what Add Entry gives it (a start time and the default type). It waits quietly,
   left out of the Shift Update, the chronologies and the Mini-Update until something is entered (10 Dec). Before, an entry
   with only lanes, queue or a detection source counted as empty and was left out of the Shift Update without a word. */
function isBlankIncident(inc){
  var b=inc.base; if(!isEmptyIncident(inc)||b.county||b.routeName||b.suffix||b.direction||b.conc.length)return false;
  return inc.events.every(function(e){var p=e.patch||{};return e.type==="detected"&&!p.source&&(p.kind==null||p.kind===INCIDENT_TYPES[0][0])&&!e.text;});
}
function composeIncident(inc,ctx){
  ctx=ctx||{}; var P=[]; function prob(field,msg,level){P.push({field:field,msg:msg,level:level||"err"});}
  var b=inc.base, st=fold(inc), use24=false;
  var required=!!(st.cond.overturned||st.cond.fatality||st.cond.hazmat);
  var start=st.startAt;
  var entry="";
  if(st.kind==="crash"){
    if(!st.layout&&!st.everMarked)prob("lanes","Vehicle crash: lanes are required. Mark the blocked lanes and shoulders (Lanes entry).");   /* 4 Dec: lanes marked earlier still count after the counts are typed in the line */
    else if(!st.everMarked&&!st.special&&!cleanBlocked(st.layout,st.blocked).length)prob("lanes","Vehicle crash: no lane, shoulder or special location is marked.");
  }

  /* start time */
  if(start){entry=atTime(start,false)+", ";}else{entry=ERROR_STRING+", ";prob("start","Start time (a Detected entry) is required");}

  /* location */
  function dirWarn(r,tag){
    if(!r.direction)return;
    var al=allowedDirections(r), nm=(r.prefix||"")+(/-$/.test(r.prefix||"")?"":" ")+(r.number||"");
    if(/^(Inner|Outer)/.test(r.direction)&&!dirInfo(r).innerOuter)prob(tag+"direction","Inner/Outer applies only to I-277 and I-485 (SOP 14.3.8). Use North, South, East, West or Both Directions.","warn");
    else if(al.indexOf(r.direction)<0)prob(tag+"direction","“"+r.direction+"” is not a direction for "+nm.trim()+" (allowed here: "+al.slice(1).join(", ")+").","warn");
  }
  function routeLoc(r,tag){
    dirWarn(r,tag);
    var loc=r.prefix; if(!r.prefix){loc=ERROR_STRING;prob(tag+"prefix","Route type is required");}
    if(!/-$/.test(loc))loc+=" ";
    if(!r.number){loc+=ERROR_STRING;prob(tag+"number","Road number is required");}else loc+=r.number;
    if(r.suffix)loc+=suffixText(r.suffix);
    if(!r.direction){loc+=" (direction) "+ERROR_STRING;prob(tag+"direction","Direction is required");}else loc+=" "+r.direction;
    return loc;
  }
  var location;
  if(b.prefix===SECONDARY_ROAD_PREFIX&&!required){
    prob("prefix","Incidents on SRs should only be included if they involve an overturned commercial vehicle, a fatality, or hazardous material.");
    location=ERROR_STRING;
  }else{
    location=routeLoc(b,"");
    b.conc.forEach(function(c,i){if(c.prefix||c.number||(USE_TIMS_NUMBER&&c.tims))location+="/"+routeLoc(c,"c"+i+".");});
    if(b.routeName)location+=" ("+b.routeName+")";
    var landmark="near ",valid=false,usingExit=false;
    if(b.exit){landmark+="Exit "+b.exit;valid=true;usingExit=true;}
    if(!b.crossStreet){prob("crossStreet","Cross street is empty","warn");}
    else{landmark+=usingExit?" ("+b.crossStreet+")":b.crossStreet;valid=true;}
    if(!valid){landmark+=ERROR_STRING;prob("exit","Exit number or cross street is required");}
    if(location.indexOf(INTERSTATE_PREFIX)>=0&&landmark.indexOf("Exit")<0){
      var es="near Exit"; if(landmark.indexOf(ERROR_STRING)<0)es+=" "+ERROR_STRING;
      landmark=landmark.replace("near",es); prob("exit","Interstates require an exit number");
    }
    var county=b.county; if(!county){county=ERROR_STRING;prob("county","County is required");}
    location=location+" "+landmark+" - "+county+" County";
  }
  entry+=location+", ";

  /* affected lanes */
  var hi=st.peak||st;   /* the highest closure on record; the latest state when no travel lane was ever closed */
  function closedMessage(conclusion){
    var lc=hi.lanesClosed,lt=hi.lanesTotal,m="";
    if(hi.affecting==="road")m="Road"; else if(hi.affecting==="exit")m="Exit Ramp";
    else if(hi.affecting==="shoulder"||lc==="0")m="Shoulder";
    else if(lc===lt&&!(lc===""||String(lc).indexOf("-")>=0)){m=hi.affecting==="ramp"?"Exit Ramp":"Road";}
    return m===""?"":m+(conclusion?" Reopened":" Closed");
  }
  var lanesText;
  if(hi.affecting==="primary"||hi.affecting==="road"||required){
    lanesText=closedMessage(false);
    if(lanesText===""){
      var lt=parseInt(hi.lanesTotal,10), lc=parseInt(hi.lanesClosed,10), ltT=lt, lcT=lc;
      if(hi.lanesTotal===""||isNaN(lt)||lt<1){ltT=ERROR_STRING;prob("lanes","Total lanes is required");}
      if(hi.lanesClosed===""||isNaN(lc)||lc<0||lc>lt){lcT=ERROR_STRING;prob("lanes","Lanes closed must be 0 to total lanes");}
      lanesText=lcT+" of "+ltT+(hi.affecting==="ramp"?" Ramp":"")+(lt===1?" Lane Closed":" Lanes Closed");
    }
  }else{
    lanesText=ERROR_STRING;
    prob("lanes","“"+AFFECT_LABEL[hi.affecting]+"” is only included in a shift update with an overturned commercial vehicle, fatality or hazardous material. Change what is affected or add the condition.");
  }
  entry+=lanesText+", ";

  /* detected by */
  var src=st.source; if(!src){src=ERROR_STRING;prob("source","Detection source is required");}
  entry+="Detected via "+src+", ";

  /* conclusion */
  var conclusion=closedMessage(true);
  if(conclusion===""){
    if(hi.affecting==="ramp")conclusion+="Ramp ";
    conclusion+=hi.lanesClosed==="1"?"Lane Reopened":"Lanes Reopened";
  }
  var ro=st.reopenedAt, cl=st.clearedAt;
  if(!ro){
    if(!cl){conclusion="";}
    else{conclusion+=" at (reopened time) "+ERROR_STRING+", ";prob("state","Incident cleared with no Lanes Reopened entry (add a Reopened entry)");}
  }else{
    if(cl&&ro===cl)conclusion+="/"; else conclusion+=" at "+atTime(ro,false)+", ";
  }
  if(!cl){conclusion+="Incident Ongoing";}
  else{
    conclusion+="Incident Cleared at "+atTime(cl,false)+", Incident Duration of ";
    if(!(start&&ro))conclusion+=ERROR_STRING; else conclusion+=durationText(minutesBetween(start,cl));
  }
  entry+=conclusion+", ";

  /* queue */
  var q=describeQueue(st.maxQueue);   /* the maximum observed queue (SOP 14.2.8) */
  if(q===null){entry+="Queue of "+ERROR_STRING;prob("queue","Queue length is required");}else entry+=q;

  /* ids */
  if(USE_TIMS_NUMBER||USE_ATMS_NUMBER){
    var ids="";
    function idVal(v,label,min,max,field){
      if(!v){prob(field,label+" number is required");return ERROR_STRING;}
      if(v.length<min||v.length>max){prob(field,label+" number must be "+min+" digits");return "(digit count) "+ERROR_STRING;}
      return v;
    }
    if(USE_TIMS_NUMBER){
      ids+="TIMS ";
      if(!b.tims&&!REQUIRE_TIMS_NUMBER)ids+="incident not created";
      else{ids+=idVal(b.tims,"TIMS",6,6,"tims");b.conc.forEach(function(c,i){if(c.number){ids+="/"+idVal(c.tims,"TIMS",6,6,"c"+i+".tims");}});}
    }
    if(USE_ATMS_NUMBER){
      if(USE_TIMS_NUMBER)ids+=", ";
      ids+="ATMS ";
      if(!b.atms&&!REQUIRE_ATMS_NUMBER)ids+="event not created";
      else{
        var dup=ctx.dupAtms&&b.atms&&ctx.dupAtms[b.atms]>1;
        var v=dup?ERROR_STRING:idVal(b.atms,"ATMS",11,11,"atms");
        if(dup)prob("atms","Duplicate ATMS number on another incident");
        ids+=(v.indexOf(ERROR_STRING)<0?"U":"")+v;
      }
    }
    entry+=", "+ids;
  }

  /* conditions */
  var conds=[];COND.forEach(function(c){if(st.cond[c[0]]||(c[0]==="imap"&&/IMAP/i.test(st.source)))conds.push(c[1]);});
  if(conds.length)entry+=", "+conds.join(", ");

  /* ICM */
  var zi=ctx.zoneIdx||0;
  if(zi&&st.icm.queried){
    function wasActivated(txt,deact){if(deact)return true;if(!txt)return false;var u=txt.toUpperCase();return !(u.indexOf("N/A")>=0||u.indexOf("FOLLOW")>=0);}
    function resp(txt,deact,reason,field){
      if(!wasActivated(txt,deact))return "N/A - Follow SOP";
      if(!deact)return txt+" (active)";
      if(!txt){prob(field,"ICM response marked deactivated but never entered");return ERROR_STRING;}
      var d=" (deactivated"; if(!(!reason||reason.toUpperCase().indexOf("N/A")>=0))d+=" per "+reason; return txt+d+")";
    }
    var act=wasActivated(st.icm.sign,st.icm.signDeact)?"Activated, ":"Database Queried, ";
    entry+=", ICM "+act+"Sign Scenario: "+resp(st.icm.sign,st.icm.signDeact,st.icm.signReason,"icm");
  }
  var extra=chosenExtras(inc);
  extra.forEach(function(x){if(!x.note&&x.key!=="updates")entry+=", "+esc(x.text);});
  entry+=".";
  extra.forEach(function(x){if(x.key==="updates")entry+=" "+esc(x.text);});
  extra.forEach(function(x){if(x.note)entry+=" "+esc(sentence(cap(x.text)));});

  /* exit cross-check (advisory only; never changes the text) */
  var exMs=lookupExit(inc), exOpen=exMs.some(function(m){return !isBadRow(m.row);});
  if(!exOpen)exMs.forEach(function(m){
    var f=m.row[6]||"";
    if(f.indexOf("c")>=0||f.indexOf("u")>=0)prob("exit",m.route+" Exit "+m.row[0]+" is shown as "+(f.indexOf("u")>=0?"unopened":"closed/former")+" in the exit-list snapshot","warn");
  });
  var tied=entry.indexOf(ERROR_STRING)>=0;
  return {html:entry,problems:P,hasError:tied,start:start,state:st,location:location,lanesText:lanesText};
}

function context(){
  var dup={};S.incidents.forEach(function(i){if(!isEmptyIncident(i)&&i.base.atms)dup[i.base.atms]=(dup[i.base.atms]||0)+1;});
  return {dupAtms:dup};
}
function zoneIndex(inc){
  if(!S.autoIcm)return +inc.base.icmZone||0;
  var routes=[inc.base].concat(inc.base.conc);
  for(var z=1;z<ICM_LOC.length;z++){
    for(var k=0;k<routes.length;k++){if(routes[k].number&&icmMatch(ICM_LOC[z],routes[k].number,inc.base.exit))return z;}
  }
  return 0;
}
function composeAll(){
  var c=context(), sections=SECTION_HEADINGS.map(function(){return "";}), icmSec=ICMZ.items.map(function(){return "";}),NL="<br><br>";
  var list=S.incidents.filter(function(i){return !isBlankIncident(i)&&!isDismissed(i);}).map(function(i){var cx=composeIncident(i,Object.assign({zoneIdx:zoneIndex(i)},c));return {inc:i,c:cx,zone:zoneIndex(i)};});
  list.sort(function(a,b){ if(!a.c.start&&b.c.start)return -1; if(a.c.start&&!b.c.start)return 1; return (a.c.start||"")<(b.c.start||"")?-1:(a.c.start||"")>(b.c.start||"")?1:a.inc.n-b.inc.n; });
  list.forEach(function(x){
    var line=NL+x.c.html;
    if(x.zone)icmSec[x.zone]+=line; else sections[sectionFor(divisionOf(x.inc.base.county))]+=line;
  });
  icmSec.forEach(function(txt,z){
    if(!txt)return; var s=sectionFor(ICMZ.ids[z]);
    if(sections[s]==="")sections[s]+=NL+"No Incidents.";
    sections[s]+=NL+"<b>"+esc(ICMZ.items[z])+"</b>"+txt;
  });
  var out="";
  for(var i=0;i<SECTION_HEADINGS.length-1;i++){if(sections[i]!==""){if(out!=="")out+=NL;out+="<b>"+SECTION_HEADINGS[i]+"</b>"+sections[i];}}
  var last=SECTION_HEADINGS.length-1; if(sections[last]!==""){if(out!=="")out+=NL;out+="<b>Statewide (DIVISION 8/11)</b>"+sections[last];}
  if(out==="")out="No incidents have been entered.";
  return {html:"<span class='shiftUpdate'>"+out+"</span>",list:list};
}

