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

