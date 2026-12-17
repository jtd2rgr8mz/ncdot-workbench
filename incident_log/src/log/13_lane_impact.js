/* ---- lane impact over the whole incident, and the optional details of a Shift Update line (26 Nov) ---- */
function closesTravel(affecting,closed){return affecting==="road"||(affecting!=="shoulder"&&affecting!=="exit"&&parseInt(closed,10)>0);}
/* called by fold after each lanes entry: keeps the highest travel-lane closure, and takes the lanes as reopened
   when a later entry shows none closed (shoulder only, or all open) */
function noteLanes(s,ev){
  if(s.layout&&(cleanBlocked(s.layout,s.blocked).length||s.special))s.everMarked=true;
  var n=parseInt(s.lanesClosed,10);
  if(closesTravel(s.affecting,s.lanesClosed)){
    var cand={at:ev.at,affecting:s.affecting,lanesClosed:s.lanesClosed,lanesTotal:s.lanesTotal,main:s.affecting!=="ramp"?1:0,w:n>0?n:99};
    if(!s.peak||cand.main>s.peak.main||(cand.main===s.peak.main&&cand.w>s.peak.w))s.peak=cand;
    else if(cand.main===s.peak.main&&cand.w===s.peak.w){cand.at=s.peak.at;s.peak=cand;}   /* same size: keep its first time, take the newer total */
    s.autoReopen=false;
  }
  else if(s.peak&&!s.reopenedAt&&!s.clearedAt&&(s.affecting==="shoulder"||(s.affecting!=="exit"&&n===0))){
    s.reopenedAt=ev.at; s.autoReopen=true; s.status="reopened";
  }
}
/* Any lane closing or reopening typed in the entry line is a new change, however soon it follows (Austin, 27 Nov:
   corrections go through the chronology's edit actions). Filling in a value that was empty, or the total lane count,
   still completes the entry before it. */
function laneChange(last,patch){
  if(last.type!=="lanes")return false;
  var p=last.patch, differs=function(k){var a=p[k],b=patch[k];return a!=null&&b!=null&&String(a)!==""&&String(b)!==""&&String(a)!==String(b);};
  return differs("lanesClosed")||differs("affecting");
}
/* What the entry line and the map show for the lanes (17 Dec, Austin: "It shouldn't clear the amount of lanes in the
   output log when the event is cleared. The initial, last, any others must be kept in log and not be downed to 0").
   Once the incident has cleared, the line keeps the highest closure on record, the one the Shift Update reports,
   instead of the 0 of the final "all open" state; each earlier state stays in the chronology, the lane view's history
   rows and the Shift Update's "Updates:". Before it clears the line shows the lanes as they are now, because a count
   typed there is the next state: lanes reopened (0) and then closed again (1) must each be typed as a change. A lane
   field clicked into on a cleared entry shows the state now, so a count typed there is still a new state. */
function shownLanes(st){
  if(st.peak&&st.clearedAt&&!closesTravel(st.affecting,st.lanesClosed))
    return {lanesClosed:st.peak.lanesClosed,lanesTotal:st.peak.lanesTotal,affecting:st.peak.affecting,at:st.peak.at,kept:true};
  return {lanesClosed:st.lanesClosed,lanesTotal:st.lanesTotal,affecting:st.affecting,at:null,kept:false};
}
function keptTitle(st,sl){return sl.kept?"Highest closure, "+(sl.affecting==="road"?"road closed":sl.lanesClosed+" of "+sl.lanesTotal+" lanes closed")+" at "+atTime(sl.at,S.fmt24)+", kept after the incident cleared (the Shift Update reports it). The chronology keeps every state. Click the field to see or change the state now.":"";}
document.addEventListener("focusin",function(e){   /* a kept count gives way to the state now while the field is being typed in */
  var el=e.target,k=el.getAttribute&&el.getAttribute("data-f"); if(k!=="lanesClosed"&&k!=="lanesTotal")return;
  var inc=incOf(el); if(!inc)return; var st=fold(inc); if(shownLanes(st).kept)el.value=st[k];
});
document.addEventListener("focusout",function(e){
  var el=e.target,k=el.getAttribute&&el.getAttribute("data-f"); if((k==="lanesClosed"||k==="lanesTotal")&&incOf(el))setTimeout(refreshRows,0);
});
function peakNote(inc,st){
  if(!st.peak||st.kind==="dismissed_report")return "";
  var differs=st.peak.lanesClosed!==st.lanesClosed||st.peak.affecting!==st.affecting, out=[];
  if(differs)out.push("Shift Update reports the highest closure, "+(st.peak.affecting==="road"?"road closed":st.peak.lanesClosed+" of "+st.peak.lanesTotal+(st.peak.affecting==="ramp"?" ramp":"")+" lanes closed")+" ("+atTime(st.peak.at,S.fmt24)+"). To correct a wrong one, edit it in the chronology");
  if(st.autoReopen)out.push("Lanes reopened "+atTime(st.reopenedAt,S.fmt24)+" is taken from the lanes entry showing none closed; type another time to replace it");
  return out.join(" · ");
}
/* ---- what changed after the incident was first reported (26 Nov) ----
   The template line has one reopened time and gives the highest closure, so a lane that opens and closes again, or a
   move to the shoulder, would not show. These are the later states from the chronology, in time order. */
function laneState(run){
  var o={kind:"lanes",closed:null,total:null,ramp:run.affecting==="ramp",names:[],sh:"unknown",special:run.special?(run.special==="Other"&&run.specialOther?run.specialOther:run.special):""};
  var lay=run.layout, bl=lay?cleanBlocked(lay,run.blocked):[], ls=bl.indexOf("LS")>=0, rs=bl.indexOf("RS")>=0;
  var n=parseInt(run.lanesClosed,10), t=parseInt(run.lanesTotal,10);
  if(lay){
    o.names=bl.filter(function(k){return k!=="LS"&&k!=="RS";}).map(function(k){return laneName(lay,k);});
    o.total=lay.names.length; o.closed=o.names.length; o.sh=ls&&rs?"LR":ls?"L":rs?"R":"none";
  }else{o.total=isNaN(t)?null:t; o.closed=isNaN(n)?null:n;}
  if(run.affecting==="road"){o.kind="road";o.names=[];}
  else if(run.affecting==="exit"){o.kind="exit";o.names=[];}
  else if(run.affecting==="shoulder"){o.closed=0;o.names=[];if(o.sh==="none"||o.sh==="unknown")o.sh="some";}
  return o;
}
function sameTravel(a,b){return a.kind===b.kind&&a.ramp===b.ramp&&a.closed===b.closed&&(a.total===null||b.total===null||a.total===b.total);}
/* an entry that says less about the same closure (counts typed in the line, "shoulder" with no side) keeps what was known */
function carry(next,prev){
  if(!prev)return next;
  var sides=prev.sh==="L"||prev.sh==="R"||prev.sh==="LR";
  if(next.sh==="some"&&sides)next.sh=prev.sh;
  if(sameTravel(next,prev)){
    if(next.sh==="unknown")next.sh=prev.sh;
    if(!next.names.length)next.names=prev.names;
    if(next.total===null)next.total=prev.total;
  }
  return next;
}
function stateText(o,prev){
  var out=[], ramp=o.ramp?"Ramp ":"";
  if(o.kind==="road")out.push("Road Closed");
  else if(o.kind==="exit")out.push("Exit Ramp Closed");
  else if(o.closed===0){ if(prev&&(prev.kind!=="lanes"||prev.closed>0))out.push("All "+ramp+"Lanes Open"); }
  else if(o.closed!==null){
    if(o.total!==null&&o.closed>=o.total)out.push(o.ramp?"Exit Ramp Closed":"Road Closed");
    else out.push(o.closed+(o.total!==null?" of "+o.total:"")+" "+ramp+(o.total===1||(o.total===null&&o.closed===1)?"Lane":"Lanes")+" Closed"+(o.names.length?" ("+o.names.join(", ")+")":""));
  }
  var had=prev&&prev.sh!=="none"&&prev.sh!=="unknown";
  if(o.sh==="L")out.push("Left Shoulder Closed"); else if(o.sh==="R")out.push("Right Shoulder Closed");
  else if(o.sh==="LR")out.push("Both Shoulders Closed"); else if(o.sh==="some")out.push("Shoulder Closed");
  else if(o.sh==="none"&&had)out.push("Shoulders Open");
  if(o.special)out.push("at "+o.special);
  return out.join(", ");
}
function updateList(inc,st){
  if(!st.startAt||st.kind==="dismissed_report")return [];
  var run={affecting:"primary",lanesClosed:"",lanesTotal:"",layout:null,blocked:[],special:"",specialOther:""};
  var lane=null, queue=null, slots=[], by={};
  function slot(at){if(!by[at]){by[at]={at:at};slots.push(by[at]);}return by[at];}
  sortedEvents(inc).forEach(function(ev){
    var p=ev.patch||{};
    if(ev.type==="lanes"){
      Object.keys(run).forEach(function(k){if(p[k]!=null)run[k]=p[k];}); run.affecting=laneAffecting(run);
      lane=carry(laneState(run),lane); slot(ev.at).lane=lane;
    }else if(ev.type==="reopened"&&lane){
      lane=carry({kind:"lanes",closed:0,total:lane.total,ramp:lane.ramp,names:[],sh:lane.sh,special:lane.special},lane); slot(ev.at).lane=lane;
      run.affecting="primary"; run.lanesClosed="0"; run.layout=false; run.blocked=[];
    }else if(ev.type==="queue"&&p.queue!=null){
      var q=describeQueue(p.queue); if(q){queue=q; slot(ev.at).queue=q;}
    }
  });
  slots.sort(function(a,b){return a.at<b.at?-1:a.at>b.at?1:0;});
  var out=[], shown=null, shownText="", shownQueue="", first=true;
  var peak=st.peak;
  slots.forEach(function(s){
    var bits=[], start=s.at<=st.startAt;
    if(s.lane){
      var text=stateText(s.lane,shown);
      /* "All Lanes Open" is only said on a change, so compare the states and not the words */
      var changed=!shown||!sameTravel(s.lane,shown)||s.lane.sh!==shown.sh||s.lane.names.join()!==shown.names.join()||s.lane.special!==shown.special;
      if(start){
        /* the line already gives the starting state, unless a later one was higher */
        if(peak&&peak.at>s.at&&text)bits.push(text);
        shown=s.lane; shownText=text;
      }else if(changed){ if(text)bits.push(text); shown=s.lane; shownText=text; }
    }
    if(s.queue){
      if(!start&&shownQueue&&s.queue!==shownQueue)bits.push(s.queue);
      shownQueue=s.queue;
    }
    if(bits.length)out.push({at:s.at,text:bits.join(", "),lane:s.lane});
  });
  /* a single reopening is already in the line */
  if(out.length===1&&out[0].at===st.reopenedAt&&out[0].lane&&out[0].lane.closed===0&&(out[0].lane.sh==="none"||out[0].lane.sh==="unknown")&&/^All (Ramp )?Lanes Open(, Shoulders Open)?$/.test(out[0].text))return [];
  return out;
}
function updatesText(inc,st){
  var list=updateList(inc,st); if(!list.length)return "";
  var day=st.startAt.slice(0,10);
  return "Updates: "+list.map(function(u){
    var d=u.at.slice(0,10);
    return (d!==day?+d.slice(5,7)+"/"+(+d.slice(8,10))+" ":"")+atTime(u.at,false)+" "+u.text;
  }).join("; ")+".";
}
/* details that are on record for an incident but are not part of the template's wording */
function extraItems(inc){
  var st=fold(inc), out=[], evs=sortedEvents(inc);
  if(st.kind==="dismissed_report")return out;
  function add(key,text,label){out.push({key:key,text:text,label:label||text,note:key.indexOf("note:")===0});}
  var ups=updatesText(inc,st);
  if(ups)add("updates",ups,"Later updates (on unless unticked)");
  var lanes=[], sides={}, shoulderSeen=false, special="";
  var run={layout:null,blocked:[],special:"",specialOther:""};
  evs.forEach(function(ev){
    if(ev.type!=="lanes")return; var p=ev.patch||{};
    ["layout","blocked","special","specialOther"].forEach(function(k){if(p[k]!=null)run[k]=p[k];});
    if(p.affecting==="shoulder")shoulderSeen=true;
    if(run.layout)cleanBlocked(run.layout,run.blocked).forEach(function(k){
      if(k==="LS"||k==="RS")sides[k]=true; else{var n=laneName(run.layout,k);if(lanes.indexOf(n)<0)lanes.push(n);}});
    if(run.special)special=run.special==="Other"&&run.specialOther?run.specialOther:run.special;
  });
  if(lanes.length)add("lanepos","Blocked Lane(s): "+lanes.join(", "));
  var now=st.layout?cleanBlocked(st.layout,st.blocked):[], sh=[];
  [["LS","Left"],["RS","Right"]].forEach(function(x){if(sides[x[0]])sh.push(x[1]+" Shoulder "+(now.indexOf(x[0])>=0?"Closed":"was Closed"));});
  if(!sh.length&&(shoulderSeen||st.affecting==="shoulder"))sh.push(st.affecting==="shoulder"?"Shoulder Closed":"Shoulder was Closed");
  /* without a peak, "Shoulder Closed" is already what the entry is about, but the side is still extra */
  if(sh.length)add("shoulder",sh.join(", "));
  if(st.peak&&closesTravel(st.affecting,st.lanesClosed)&&st.lanesClosed!==st.peak.lanesClosed)add("lanesnow","Currently "+st.lanesClosed+" of "+st.lanesTotal+" Lanes Closed");
  if(special)add("special","Location: "+special);
  if(st.wx.weather)add("weather","Weather: "+st.wx.weather);
  if(st.wx.road)add("road","Road Condition: "+st.wx.road);
  var q=describeQueue(st.queue), mq=describeQueue(st.maxQueue);
  if(q&&mq&&q!==mq)add("queuenow","Current "+q);
  var s=inc.base.snap;
  if(s&&s.lat!=null&&s.key===snapKey(inc.base))add("ref","Reference Point (interchange or crossing): "+s.lat+", "+s.lon);
  evs.forEach(function(ev){
    var t=String(ev.text||"").trim(); if(!t)return;
    add("note:"+ev.id,t,"Note "+atTime(ev.at,S.fmt24)+": "+(t.length>60?t.slice(0,57)+"…":t));
  });
  return out;
}
/* later updates go in unless switched off; the other details only when ticked */
function included(inx,key){return key==="updates"?inx[key]!==false:!!inx[key];}
function chosenExtras(inc){var inx=inc.base.include||{};return extraItems(inc).filter(function(x){return included(inx,x.key);});}
function extraHtml(inc,items){
  var inx=inc.base.include||{};
  return "<div> &nbsp;Include in Shift Update:&nbsp; "+items.map(function(x){
    return "<label class='extraItem' title='"+esc(x.text)+"'><input type='checkbox' data-x='"+esc(x.key)+"' data-r='"+inc.id+"'"+(included(inx,x.key)?" checked":"")+"> "+esc(x.label)+"</label>";}).join(" ")+"</div>";
}
document.addEventListener("change",function(e){
  var el=e.target; if(!el.getAttribute||!el.getAttribute("data-x"))return;
  var inc=S.incidents.filter(function(i){return i.id===el.getAttribute("data-r");})[0]; if(!inc)return;
  var inx=inc.base.include||(inc.base.include={}), k=el.getAttribute("data-x");
  if(k==="updates"){if(el.checked)delete inx[k]; else inx[k]=false;}
  else if(el.checked)inx[k]=true; else delete inx[k];
  touch(false);
});
