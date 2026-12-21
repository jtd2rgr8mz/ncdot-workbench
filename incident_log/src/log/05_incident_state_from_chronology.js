/* ======================= incident state from the chronology ======================= */
function sortedEvents(inc){return inc.events.map(function(e,i){return {e:e,i:i};}).sort(function(a,b){return a.e.at<b.e.at?-1:a.e.at>b.e.at?1:a.i-b.i;}).map(function(x){return x.e;});}
function fold(inc){
  var s={startAt:null,source:"",affecting:"primary",lanesClosed:"",lanesTotal:"",queue:"",status:"none",reopenedAt:null,clearedAt:null,
    kind:"",maxQueue:"",peak:null,autoReopen:false,everMarked:false,layout:null,blocked:[],special:"",specialOther:"",wx:{weather:"",road:""},
    cond:{},icm:{inZone:"",part:"",queried:false,sign:"",signDeact:false,signReason:"",signal:"",signalDeact:false,signalReason:""},lastAt:null,reclosed:false};
  sortedEvents(inc).forEach(function(ev){
    var p=ev.patch||{}; s.lastAt=ev.at;
    if(ev.type==="detected"){ if(!s.startAt){s.startAt=ev.at;s.status="active";} if(p.source!=null)s.source=p.source; if(p.kind!=null)s.kind=p.kind; }
    else if(ev.type==="lanes"){
      ["affecting","lanesClosed","lanesTotal","layout","blocked","special","specialOther"].forEach(function(k){if(p[k]!=null)s[k]=p[k];});
      s.affecting=laneAffecting(s); var pa=p.affecting==="shoulder"&&parseInt(p.lanesClosed,10)>0?s.affecting:p.affecting;
      var closes=(pa!=="shoulder"&&p.lanesClosed!=null&&parseInt(p.lanesClosed,10)>0)||pa==="road"||pa==="exit";
      if(closes&&(s.reopenedAt||s.clearedAt)){s.reopenedAt=null;s.clearedAt=null;s.status="active";s.reclosed=true;}
      noteLanes(s,ev);
    }
    else if(ev.type==="queue"){ if(p.queue!=null){s.queue=p.queue; var qn=parseFloat(p.queue); if(p.queue!==""&&!isNaN(qn)&&(s.maxQueue===""||qn>parseFloat(s.maxQueue)))s.maxQueue=p.queue;} }
    else if(ev.type==="reopened"){ s.reopenedAt=ev.at; s.autoReopen=false; if(s.status!=="cleared")s.status="reopened";
      /* 19 Dec, Austin: reopening the lanes opens the travel lanes; a shoulder marked closed stays closed until it is cleared */
      if(s.layout)s.blocked=cleanBlocked(s.layout,s.blocked).filter(function(k){return k==="LS"||k==="RS";}); }
    else if(ev.type==="cleared"){ s.clearedAt=ev.at; s.status="cleared"; s.blocked=[]; }   /* clearing resolves everything, shoulders too */
    else if(ev.type==="cond"){ Object.keys(p).forEach(function(k){if(k==="weather"||k==="road")s.wx[k]=p[k];else s.cond[k]=!!p[k];}); }
    else if(ev.type==="icm"){ Object.keys(p).forEach(function(k){s.icm[k]=p[k];}); }
  });
  return s;
}

