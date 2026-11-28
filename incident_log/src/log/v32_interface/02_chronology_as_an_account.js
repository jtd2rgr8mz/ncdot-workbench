/* ---- the chronology as an account of each incident ---- */
function routeText(r){if(!r.prefix&&!r.number)return "";return (r.prefix||"")+(/-$/.test(r.prefix||"")?"":" ")+(r.number||"")+(r.suffix?" "+r.suffix:"")+(r.direction?" "+r.direction:"");}
function narrativeHeading(inc){
  var st=fold(inc), b=inc.base, ds=startEvent(inc), p=ds?(ds.patch||{}):{};
  var route=[routeText(b)].concat(b.conc.map(routeText)).filter(Boolean).join(" / ");
  var where="";
  if(route){
    where=route;
    if(p.position)where+=", "+p.position; else if(b.exit)where+=" near Exit "+b.exit;
    if(b.crossStreet)where+=(b.exit||p.position)?" ("+b.crossStreet+")":" at "+b.crossStreet;
    if(b.routeName)where+=", "+b.routeName;
  }
  if(st.kind==="dismissed_report"){
    var who={"Citizen":"Citizen report","SHP":"SHP report","LEO":"Law enforcement report","Media":"Media report","DOT":"DOT report","IMAP":"IMAP report","Contractor":"Contractor report"}[st.source]||"Report";
    return who+(where?" on "+where+(b.county?", "+b.county+" County":""):(b.county?" in "+b.county+" County":", no location in the record"));
  }
  var base=st.kind==="crash"?"crash":(st.kind?typeLabel(st.kind).toLowerCase():"incident");
  var head=(st.cond.overturned?"overturned commercial vehicle "+base:(st.kind==="crash"?"vehicle crash":base)), extra=[];
  if(st.cond.fatality)extra.push("a fatality"); if(st.cond.hazmat)extra.push("hazardous material");
  if(extra.length)head+=" with "+extra.join(" and ");
  return cap(head)+(where?" on "+where:", location not given")+(b.county?", "+b.county+" County":"");
}
function eventClause(ev,inc,st,prevState){
  var p=ev.patch||{}, c=[];
  switch(ev.type){
    case "detected": c.push(p.source?(SOURCE_PROSE[p.source]||"Detected via "+p.source):"Detected"); break;
    case "lanes": var lp=lanesProse(p); if(lp)c.push(lp); break;
    case "queue": var q=describeQueue(p.queue); if(q)c.push(q==="No Queue"?"no queue":q.charAt(0).toLowerCase()+q.slice(1)); break;
    case "reopened": c.push("lanes reopened"); break;
    case "cleared": c.push("the incident cleared"+(st.startAt?", "+durationText(minutesBetween(st.startAt,ev.at)).replace(ERROR_STRING,"0 minutes")+" after it began":"")); break;
    case "cond":
      COND.forEach(function(k){if(p[k[0]]==null)return;
        if(k[0]==="imap"||k[0]==="dot")c.push(p[k[0]]?COND_PROSE[k[0]]:COND_PROSE[k[0]].replace(" responded","")+" response no longer noted");
        else c.push(p[k[0]]?COND_PROSE[k[0]]+" noted":"the "+COND_PROSE[k[0]]+" note removed");});
      if(p.weather!=null)c.push(p.weather?"weather: "+p.weather.toLowerCase():"weather note removed");
      if(p.road!=null)c.push(p.road?"road: "+p.road.toLowerCase():"road-condition note removed");
      break;
    case "icm":
      if(p.inZone!=null)c.push(p.inZone==="yes"?"in an ICM zone"+(p.part?" ("+p.part+")":""):p.inZone==="no"?"not in an ICM zone":"ICM zone unset");
      if(p.queried!=null)c.push(p.queried?"the ICM database was queried":"the ICM query mark was removed");
      function act(txt,deact,reason,what){var u=String(txt||"").toUpperCase();
        if(!txt||u.indexOf("N/A")>=0||u.indexOf("FOLLOW")>=0)return "no "+what+" was needed";
        return what+" "+txt+(deact?" was deactivated"+(reason?" per "+reason:""):" was activated");}
      if(p.sign!=null||p.signDeact!=null||p.signReason!=null)c.push(act(st.icmAt.sign,st.icmAt.signDeact,st.icmAt.signReason,"sign scenario"));
      if(p.signal!=null||p.signalDeact!=null||p.signalReason!=null)c.push(act(st.icmAt.signal,st.icmAt.signalDeact,st.icmAt.signalReason,"signal set"));
      break;
  }
  return c;
}
function narrativeText(inc,sinceLogged){
  var evs=sortedEvents(inc), st=fold(inc), groups=[], n=0, startDate=st.startAt?st.startAt.slice(0,10):null, icmRun={};
  evs.forEach(function(ev){
    if(ev.type==="icm")Object.keys(ev.patch||{}).forEach(function(k){icmRun[k]=ev.patch[k];});
    if(sinceLogged&&!(ev.logged>sinceLogged))return; n++;
    var ctxSt={startAt:st.startAt,icmAt:JSON.parse(JSON.stringify(icmRun))};
    var cl=eventClause(ev,inc,ctxSt), txt=String(ev.text||"").trim();
    var g=groups.length&&groups[groups.length-1].at===ev.at?groups[groups.length-1]:null;
    if(!g){g={at:ev.at,det:false,cl:[],notes:[]};groups.push(g);}
    if(ev.type==="detected"){g.det=true;g.detClause=cl[0];if(txt)g.detNote=txt;}
    else{g.cl=g.cl.concat(cl);if(txt)g.notes.push(txt);}
  });
  var tlab=function(at){return (startDate&&at.slice(0,10)!==startDate?at.slice(0,10)+" ":"")+atTime(at,S.fmt24);};
  var out=groups.map(function(g){
    var s;
    if(g.det){s=cap(g.detClause)+" at "+tlab(g.at)+(g.detNote?" ("+g.detNote.charAt(0).toLowerCase()+g.detNote.slice(1).replace(/\.$/,"")+")":"")+(g.cl.length?", with "+g.cl.join("; "):"")+".";}
    else s=g.cl.length?"At "+tlab(g.at)+", "+g.cl.join("; ")+".":(g.notes.length?"At "+tlab(g.at)+":":"");
    if(g.notes.length)s+=" "+g.notes.map(function(x){return sentence(cap(x));}).join(" ");
    return s;
  }).filter(Boolean);
  if(!sinceLogged&&st.startAt&&!st.clearedAt&&st.kind!=="dismissed_report")out.push("It is still ongoing.");
  if(!st.startAt&&!sinceLogged)out.unshift("No start time logged.");
  var para=out.join(" ")+(inc.base.atms?" (ATMS U"+inc.base.atms+")":"");
  return {heading:narrativeHeading(inc),text:para,count:n};
}
function narrativeHtml(inc,sinceLogged,isNew){var r=narrativeText(inc,sinceLogged);return {html:"<b>"+(isNew?"NEW: ":"")+esc(r.heading)+"</b><br>"+esc(r.text),count:r.count};}

