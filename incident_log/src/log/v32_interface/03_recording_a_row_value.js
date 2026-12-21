/* ---- recording a row value as a chronology entry ---- */
function latestLogged(inc){var l=null;inc.events.forEach(function(e){if(!l||e.logged>=l.logged)l=e;});return l;}
function stateBefore(inc,ev){return fold({events:inc.events.filter(function(e){return e!==ev&&(e.at<ev.at||(e.at===ev.at&&inc.events.indexOf(e)<inc.events.indexOf(ev)));})});}
function prune(inc,ev){   /* conditions and ICM entries keep only what differs from the state before them */
  if(ev.type!=="cond"&&ev.type!=="icm")return;
  var b=stateBefore(inc,ev),p=ev.patch;
  Object.keys(p).forEach(function(k){
    var before=ev.type==="cond"?((k==="weather"||k==="road")?(b.wx[k]||""):!!b.cond[k]):b.icm[k];
    if(before===p[k]||(before==null&&(p[k]===""||p[k]===false)))delete p[k];
  });
  if(!Object.keys(p).length&&!ev.text)inc.events=inc.events.filter(function(e){return e!==ev;});
}
/* ---- one moment, one record (16 Dec 2026) ----
   Austin: "the incident log's logic creates duplicate logged events like the initial lane closure and diagram, lane reopened,
   cleared". The same milestone could be logged twice and was kept twice: a reopened or cleared time typed in the line and
   then the chronology's "Lanes reopened" or "Cleared" button, and the lane counts typed in the line and then the diagram
   drawn for that same closure at the start time. The chronology then read "lanes reopened; lanes reopened". Now:
   - two entries of one kind at the same time are one entry when they say the same thing: two reopenings, two clearings,
     or two lane entries for the same closure (the line's counts and the diagram that agrees with them; the diagram's
     detail is kept). Notes of both are kept. Lane entries that differ stay apart (27 Nov: each change is its own entry).
   - "Lanes reopened" or "Cleared" logged again while the incident already shows that time changes the time on record
     rather than adding a second one, as typing it in the line does.
   Saved logs with such pairs are joined when the page opens or a log is imported, and the bar offers Undo. */
function joinText(a,b){a=String(a||"").trim();b=String(b||"").trim();if(!a)return b;if(!b||a===b)return a;return a+(/[.!?]$/.test(a)?" ":". ")+b;}
function countsOnly(p){return !p.layout;}
function sameClosure(a,b){   /* two lane entries' patches describe the same closure */
  var pa=a||{},pb=b||{},js=function(p){return JSON.stringify({a:p.affecting==null?"":p.affecting,c:p.lanesClosed==null?"":String(p.lanesClosed),t:p.lanesTotal==null?"":String(p.lanesTotal),l:p.layout||null,b:p.layout?cleanBlocked(p.layout,p.blocked):[],s:p.special||"",o:p.specialOther||""});};
  if(js(pa)===js(pb))return true;
  if(countsOnly(pa)===countsOnly(pb))return false;   /* both drawn, or both typed, and different: a real change */
  var c=countsOnly(pa)?pa:pb, d=countsOnly(pa)?pb:pa, dd=deriveLanes(d.layout,d.blocked,d.special);
  var closed=String(c.lanesClosed==null?"":c.lanesClosed), total=String(c.lanesTotal==null?"":c.lanesTotal);
  if(closed===""||parseInt(closed,10)!==dd.closed)return false;
  if(total!==""&&parseInt(total,10)!==dd.total)return false;
  var travel=function(x){return x==="primary"||x==="road";};
  var ca=c.affecting||"primary", da=d.affecting||dd.affecting;
  return ca===da||(travel(ca)&&travel(da))||(ca==="primary"&&da==="shoulder"&&dd.closed===0);
}
/* 19 Dec, Austin: "the redundant first entry of road lane selection still persists". Lane counts typed in the line and
   the diagram drawn a minute or two later for that same closure are one closure, not two states: the diagram only says
   which lanes. So a counts-only lanes entry is joined with the next lanes entry when that one is a diagram of the same
   closure and nothing reopened or cleared between them. Only counts that close a travel lane are joined. The joined entry keeps the earlier time (when the closure was
   first logged) and takes the diagram's detail; a diagram that shows a different count is a real change and stays apart. */
var lastJoins=[];   /* the joins of the last call, for the bar; kept off the record */
function joinCountsWithDiagram(inc,evs,gone){
  var joined=[];
  evs.forEach(function(a,i){
    if(a.type!=="lanes"||gone.indexOf(a)>=0||!countsOnly(a.patch||{})||!closesTravel(a.patch.affecting,a.patch.lanesClosed))return;   /* "0 closed" is no closure: a shoulder drawn after it is a change */
    for(var j=i+1;j<evs.length;j++){
      var b=evs[j]; if(gone.indexOf(b)>=0)continue;
      if(b.type==="reopened"||b.type==="cleared")return;
      if(b.type!=="lanes")continue;
      if(countsOnly(b.patch||{})||!sameClosure(a.patch,b.patch))return;
      a.patch=JSON.parse(JSON.stringify(b.patch)); a.text=joinText(a.text,b.text); if(b.logged>a.logged)a.logged=b.logged;
      gone.push(b); joined.push({from:b.at,to:a.at}); return;
    }
  });
  lastJoins=joined;
}
function mergeDuplicates(inc){
  var evs=sortedEvents(inc), gone=[];
  joinCountsWithDiagram(inc,evs,gone);
  evs.forEach(function(a,i){
    if(gone.indexOf(a)>=0)return;
    for(var j=i+1;j<evs.length&&evs[j].at===a.at;j++){
      var b=evs[j]; if(gone.indexOf(b)>=0||b.type!==a.type)continue;
      var dup=(a.type==="reopened"||a.type==="cleared")||(a.type==="lanes"&&sameClosure(a.patch,b.patch));
      if(!dup)continue;
      if(a.type==="lanes"&&countsOnly(a.patch||{})&&!countsOnly(b.patch||{}))a.patch=JSON.parse(JSON.stringify(b.patch));   /* the diagram's detail is kept */
      a.text=joinText(a.text,b.text); if(b.logged>a.logged)a.logged=b.logged; if(b.src==="row")a.src="row";
      gone.push(b);
    }
  });
  if(gone.length)inc.events=inc.events.filter(function(e){return gone.indexOf(e)<0;});
  return gone.length;
}
function situationSig(events){var s=fold({events:events});delete s.lastAt;return JSON.stringify(s);}
function sameSituation(inc,at,patch){var upto=inc.events.filter(function(e){return e.at<=at;});
  return situationSig(upto)===situationSig(upto.concat([{id:"candidate",type:"lanes",at:at,logged:"",patch:patch,text:""}]));}
function mergeAllDuplicates(){var n=0;(S&&S.incidents||[]).forEach(function(i){if(Array.isArray(i.events))n+=mergeDuplicates(i);});return n;}
function mergedNote(n,snap){if(n)undoable(n+" duplicate chronology "+(n===1?"entry was":"entries were")+" joined with the entry logged at the same time for the same thing (their notes kept).",snap);}
function rowEvent(inc,type,patch){
  var last=latestLogged(inc), now=Date.now();
  if(last&&last.type===type&&last.src==="row"&&now-Date.parse(last.logged)<COALESCE_MS&&!laneChange(last,patch)){
    Object.keys(patch).forEach(function(k){last.patch[k]=patch[k];}); last.logged=stamp(); prune(inc,last); return last;
  }
  var st=fold(inc), at=nowAt();
  if((type==="lanes"||type==="queue")&&st.startAt&&!inc.events.some(function(e){return e.type===type;}))at=st.startAt;   /* initial situation */
  var e=addEventTo(inc,type,at,patch,""); e.src="row"; prune(inc,e); return e;
}
function setTimedEvent(inc,type,val){
  var evs=inc.events.filter(function(e){return e.type===type;}).sort(function(a,b){return a.at<b.at?1:-1;}), ev=evs[0];
  if(!String(val).trim()){if(ev)inc.events=inc.events.filter(function(e){return e!==ev;});return true;}
  var hm=parseHM(val); if(!hm)return false;
  var at=resolveAt(inc,hm);
  if(ev){ev.at=at;ev.logged=stamp();} else {var e=addEventTo(inc,type,at,{},"");e.src="row";}
  return true;
}
function setStart(inc,val){
  var hm=parseHM(val); if(!hm)return false; var ds=startEvent(inc);
  if(!ds){addEventTo(inc,"detected",resolveAt(inc,hm),{source:"",kind:INCIDENT_TYPES[0][0]},"");return true;}
  var old=ds.at, d=old.slice(0,10), at=d+"T"+pad(hm.h)+":"+pad(hm.m);
  if(S.shift.crossesMidnight&&old.slice(11,13)>="12"&&hm.h<12&&d===S.shift.date)at=addDays(d,1)+"T"+pad(hm.h)+":"+pad(hm.m);
  ds.at=at;
  inc.events.forEach(function(e){if(e!==ds&&e.src==="row"&&e.at===old&&(e.type==="lanes"||e.type==="queue"))e.at=at;});   /* initial situation moves with the start */
  return true;
}
function ensureDetected(inc){var ds=startEvent(inc);if(!ds)ds=addEventTo(inc,"detected",nowAt(),{source:"",kind:INCIDENT_TYPES[0][0]},"");return ds;}

