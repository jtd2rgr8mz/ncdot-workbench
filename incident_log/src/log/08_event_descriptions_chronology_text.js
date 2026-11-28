/* ======================= event descriptions / chronology text ======================= */
function describeEventFields(ev){   /* the original field-by-field wording, kept; see part B */
  var p=ev.patch||{},parts=[];
  switch(ev.type){
    case "detected": parts.push("Detected"+(p.source?" via "+p.source:"")); if(p.kind)parts.push(typeLabel(p.kind)); break;
    case "lanes":
      if(p.layout)parts.push("Blocked: "+blockedText(p.layout,p.blocked,p.special,p.specialOther));
      if(p.affecting!=null)parts.push("Affecting: "+AFFECT_LABEL[p.affecting]);
      if(p.lanesClosed!=null||p.lanesTotal!=null)parts.push((p.lanesClosed!=null?p.lanesClosed:"?")+" of "+(p.lanesTotal!=null?p.lanesTotal:"?")+" lanes closed");
      break;
    case "queue": parts.push(describeQueue(p.queue)||"Queue not given"); break;
    case "reopened": parts.push("Lanes/road reopened"); break;
    case "cleared": parts.push("Incident cleared"); break;
    case "cond": COND.forEach(function(c){if(p[c[0]]!=null)parts.push(c[1]+(p[c[0]]?"":" (removed)"));});
      if(p.weather!=null)parts.push("Weather: "+(p.weather||"not set")); if(p.road!=null)parts.push("Road: "+(p.road||"not set")); break;
    case "icm":
      if(p.inZone!=null)parts.push(p.inZone==="yes"?"In ICM zone"+(p.part?": "+p.part:""):p.inZone==="no"?"Not in an ICM zone":"ICM zone not set");
      else if(p.part!=null)parts.push("ICM part: "+(p.part||"none"));
      if(p.queried!=null)parts.push(p.queried?"ICM database queried":"ICM query unchecked");
      if(p.sign!=null)parts.push("Sign scenario: "+(p.sign||"none"));
      if(p.signDeact!=null)parts.push("Sign scenario "+(p.signDeact?"deactivated":"active")+(p.signReason?" per "+p.signReason:""));
      if(p.signal!=null)parts.push("Signal set: "+(p.signal||"none"));
      if(p.signalDeact!=null)parts.push("Signal set "+(p.signalDeact?"deactivated":"active")+(p.signalReason?" per "+p.signalReason:""));
      break;
    case "note": break;
  }
  var d=parts.join("; ");
  if(ev.text)d+=(d?" — ":"")+ev.text;
  return d||"(no detail)";
}
/* ===== Proposed 2026-11-20, part B: the chronology as an account of each incident ===== */
var SOURCE_PROSE={"CCTV":"Seen on camera","Radio Traffic":"Heard on responder radio traffic","CAD Feed":"Found in the CAD feed",
  "maps":"Seen as congestion on a traffic map","Media":"Reported by the media","IMAP":"Reported by IMAP","SHP":"Reported by SHP",
  "LEO":"Reported by law enforcement","Citizen":"Reported by a citizen","DOT":"Reported by DOT","Contractor":"Reported by a contractor"};
var COND_PROSE={imap:"IMAP responded",overturned:"overturned commercial vehicle",fatality:"fatality",hazmat:"hazardous material",dot:"DOT responded"};
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):s;}
function sentence(s){s=String(s==null?"":s).trim();return !s?"":/[.!?”"]$/.test(s)?s:s+".";}
/* what is closed, in words: from the lane diagram where there is one, otherwise from the lane counts */
function lanesProse(p){
  var lay=p.layout, s=[];
  if(lay){
    var bl=cleanBlocked(lay,p.blocked), n=lay.names.length;
    var trav=lay.names.map(function(x,i){return "L"+i;}).filter(function(k){return bl.indexOf(k)>=0;}).map(function(k){return laneName(lay,k);});
    var ls=bl.indexOf("LS")>=0, rs=bl.indexOf("RS")>=0;
    if(ls&&rs)s.push("both shoulders closed"); else if(ls)s.push("left shoulder closed"); else if(rs)s.push("right shoulder closed");
    if(p.affecting==="exit")s.push("exit ramp closed");
    if(!trav.length)s.push(n===1?"the lane is open":"all "+n+" lanes open");
    else if(trav.length===n)s.push(n===1?"the lane is closed":"all "+n+" lanes closed");
    else s.push(trav.length+" of "+n+" lanes closed ("+trav.join(", ")+")");
  }
  else if(p.affecting==="road")s.push("road closed");
  else if(p.affecting==="exit")s.push("exit ramp closed");
  else if(p.affecting==="shoulder"&&(p.lanesClosed==null||p.lanesClosed===""||p.lanesClosed==="0"))s.push("shoulder closed");
  else if(p.lanesClosed!=null||p.lanesTotal!=null)s.push((p.lanesClosed!=null&&p.lanesClosed!==""?p.lanesClosed:"?")+" of "+(p.lanesTotal!=null&&p.lanesTotal!==""?p.lanesTotal:"?")+(p.affecting==="ramp"?" ramp":"")+" lanes closed");
  else if(p.affecting!=null)s.push(AFFECT_LABEL[p.affecting].toLowerCase());
  if(p.special)s.push("at "+(p.special==="Other"&&p.specialOther?p.specialOther:p.special.toLowerCase()));
  return s.join("; ");
}
/* an entry in prose; opt.inHeader: the chronology heading already gives the type and the Detected entry's own text */
function describeEvent(ev,opt){
  opt=opt||{}; var p=ev.patch||{}, parts=[];
  switch(ev.type){
    case "detected": parts.push(p.source?(SOURCE_PROSE[p.source]||"Detected via "+p.source):"Detected"); if(p.kind&&!opt.inHeader)parts.push(typeLabel(p.kind).toLowerCase()); break;
    case "lanes": parts.push(lanesProse(p)); break;
    case "queue": parts.push(describeQueue(p.queue)||"Queue not given"); break;
    case "reopened": parts.push("Lanes reopened"); break;
    case "cleared": parts.push("Incident cleared"); break;
    case "cond": COND.forEach(function(c){if(p[c[0]]!=null)parts.push(COND_PROSE[c[0]]+(p[c[0]]?"":" no longer noted"));});
      if(p.weather!=null)parts.push(p.weather?"weather "+p.weather.toLowerCase():"weather not set");
      if(p.road!=null)parts.push(p.road?"road "+p.road.toLowerCase():"road condition not set"); break;
    case "icm":
      if(p.inZone!=null)parts.push(p.inZone==="yes"?"in an ICM zone"+(p.part?" ("+p.part+")":""):p.inZone==="no"?"not in an ICM zone":"ICM zone not set");
      else if(p.part!=null)parts.push("ICM part "+(p.part||"cleared"));
      if(p.queried!=null)parts.push(p.queried?"ICM database queried":"ICM database query unmarked");
      if(p.sign!=null)parts.push(p.sign?"sign scenario "+p.sign:"no sign scenario");
      if(p.signDeact!=null)parts.push("sign scenario "+(p.signDeact?"deactivated":"active")+(p.signReason?" per "+p.signReason:""));
      if(p.signal!=null)parts.push(p.signal?"signal set "+p.signal:"no signal set");
      if(p.signalDeact!=null)parts.push("signal set "+(p.signalDeact?"deactivated":"active")+(p.signalReason?" per "+p.signalReason:""));
      break;
  }
  parts=parts.filter(Boolean);
  var d=(ev.type==="detected"&&parts.length===2)?parts[0]+" ("+parts[1]+")":parts.join("; ");
  d=sentence(cap(d));
  var t=ev.text&&!(opt.inHeader&&ev.type==="detected")?ev.text:"";
  if(ev.type==="note")return t||"(no detail)";          /* a note is shown as it was typed */
  t=sentence(cap(t));
  return (ev.type==="lanes"&&t)?t+" "+d:(d+(t?" "+t:""));  /* for lanes, what happened comes before what is closed */
}
/* heading: what and where, once */
function chronologyHeading(inc){
  var b=inc.base, ds=startEvent(inc), p=ds?(ds.patch||{}):{}, kind=fold(inc).kind;
  var where=(b.number||b.prefix)?routeShort(inc):"location not given";
  if(p.position)where+=", "+p.position;      /* an exact place, which names the exit itself */
  else if(b.exit)where+=" near Exit "+b.exit;
  if(b.crossStreet)where+=(b.exit||p.position)?" ("+b.crossStreet+")":" at "+b.crossStreet;
  if(b.county)where+=" - "+b.county+" County";
  return (kind?typeLabel(kind)+" — ":"")+where;
}
/* status line: where the incident stands, in prose */
function chronologyStatus(inc){
  var st=fold(inc), ds=startEvent(inc), t=function(a){return atTime(a,S.fmt24);};
  var note=ds&&ds.text?" ("+ds.text.charAt(0).toLowerCase()+ds.text.slice(1).replace(/\.$/,"")+")":"";
  if(!st.startAt)return "No start time logged.";
  if(st.kind==="dismissed_report")return (SOURCE_PROSE[st.source]||"Reported")+" at "+t(st.startAt)+note+"; dismissed without a response.";
  if(st.clearedAt)return "Started "+t(st.startAt)+note+(st.reopenedAt&&st.reopenedAt!==st.clearedAt?", lanes reopened "+t(st.reopenedAt):"")+", cleared "+t(st.clearedAt)+" ("+durationText(minutesBetween(st.startAt,st.clearedAt))+").";
  var out="Ongoing since "+t(st.startAt)+note+"."+(st.reopenedAt?" Lanes reopened at "+t(st.reopenedAt)+".":"");
  if(!st.reopenedAt){
    var now=lanesProse({layout:st.layout,blocked:st.blocked,affecting:(st.layout||st.lanesTotal!=="")?st.affecting:null,
      lanesClosed:st.lanesClosed===""?null:st.lanesClosed,lanesTotal:st.lanesTotal===""?null:st.lanesTotal,special:st.special,specialOther:st.specialOther});
    if(now)out+=" "+sentence(cap(now));
  }
  var q=describeQueue(st.queue); if(q)out+=" "+sentence(q);
  return out;
}
function chronologyText(inc,sinceLogged){
  var lines=["#"+inc.n+" "+chronologyHeading(inc)+(inc.base.atms?"  (ATMS U"+inc.base.atms+")":""),"    "+chronologyStatus(inc)], st=fold(inc), n=0;
  var firstDate=st.startAt?st.startAt.slice(0,10):null, prevAt=null;
  sortedEvents(inc).forEach(function(ev){
    if(sinceLogged&&!(ev.logged>sinceLogged))return; n++;
    var d=ev.at.slice(0,10), lab=(firstDate&&d!==firstDate?d+" ":"")+atTime(ev.at,S.fmt24);
    lines.push("    "+(ev.at===prevAt?Array(lab.length+1).join(" "):lab)+"  "+describeEvent(ev,{inHeader:true})); prevAt=ev.at;   /* same time: shown once */
  });
  return {text:lines.join("\n"),count:n};
}
/* ===== end of part B ===== */
function typeLabel(k){var r=INCIDENT_TYPES.filter(function(x){return x[0]===k;})[0];return r?r[1]:k;}
var TYPE_LABEL={detected:"Detected",lanes:"Lanes / shoulders",queue:"Queue",reopened:"Reopened",cleared:"Cleared",cond:"Conditions",icm:"ICM",note:"Note"};
function routeShort(inc){
  var b=inc.base; if(!b.number&&!b.prefix)return "(new incident)";
  var r=(b.prefix||"?")+(/-$/.test(b.prefix)?"":" ")+(b.number||"?")+(b.suffix?" "+b.suffix:"");
  return r+(b.direction?" "+b.direction.replace("in Both Directions","Both"):"");
}
function incidentHeadline(inc){
  var b=inc.base, bits=[routeShort(inc)];
  if(b.exit)bits.push("Exit "+b.exit); if(b.crossStreet)bits.push(b.crossStreet); if(b.county)bits.push(b.county+" Co.");
  return bits.join(" · ");
}
function chronologyTextFields(inc,sinceLogged){   /* the original chronology, kept; see part B */
  var lines=["#"+inc.n+" "+incidentHeadline(inc)+(inc.base.atms?"  (ATMS U"+inc.base.atms+")":"")], st=fold(inc), n=0;
  var firstDate=st.startAt?st.startAt.slice(0,10):null;
  sortedEvents(inc).forEach(function(ev){
    if(sinceLogged&&!(ev.logged>sinceLogged))return; n++;
    var d=ev.at.slice(0,10), t=atTime(ev.at,S.fmt24);
    lines.push("  "+(firstDate&&d!==firstDate?d+" ":"")+t+"  "+describeEventFields(ev));
  });
  return {text:lines.join("\n"),count:n};
}

