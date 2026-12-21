/* ---- lane / shoulder view under the entry line (4 Dec, Austin: "present the lane/shoulder diagram once the number
   of and out of the total lanes are filled") ----
   A picture of the roadway now, left shoulder to right shoulder, traffic toward the top. It appears once both lane
   counts of the line hold a value and follows the chronology after that. It draws only what the log knows:
   - lane positions come from the Lanes / shoulders diagram (a marked layout); with the two counts alone, which lanes
     are closed is not recorded, so when some but not all lanes are closed every lane is drawn as "?" and the caption
     gives the count and offers the diagram;
   - with counts alone the shoulders are "not marked", except that "Shoulder Closed" says one is closed without its side;
   - after "Lanes reopened" the travel lanes are open and a shoulder marked closed stays closed; "Cleared" opens everything
     (19 Dec, Austin: "If any shoulders are selected they should be kept. Clear is what resolves the incident entirely").
   Above it, smaller, each earlier lane / shoulder state of the chronology in time order, so that lanes moved during the
   incident still show after it reopens or clears (4 Dec, Austin: "It doesn't [show] it when I move the lanes").
   It is a view only: nothing is recorded from it, and it is not part of the Shift Update or any copied text. */
function laneCount(v){v=String(v==null?"":v).trim();return /^\d+$/.test(v)?parseInt(v,10):null;}
function laneViewModel(st){
  var lc=laneCount(st.lanesClosed), lt=laneCount(st.lanesTotal);
  if(lc===null||lt===null||lt<1||lc>lt)return null;   /* not both filled, or a count the line already marks as wrong */
  var cells=[], cap="", short="", ramp=st.affecting==="ramp", t=function(at){return atTime(at,S.fmt24);};
  var lane=function(name,state){cells.push({sh:false,name:name,state:state});};
  var sh=function(name,state){cells.push({sh:true,name:name,state:state});};
  var lay=st.layout&&st.layout.names&&st.layout.names.length===lt?st.layout:null, bl=lay?cleanBlocked(lay,st.blocked):[], fromDiagram=false;
  var lanesMarked=lay&&bl.some(function(k){return k!=="LS"&&k!=="RS";});
  if(st.clearedAt){
    sh("Left Shoulder","open"); for(var i=0;i<lt;i++)lane("","open"); sh("Right Shoulder","open");
    cap="Incident cleared at "+t(st.clearedAt)+": all lanes and shoulders open."; short="incident cleared";
  }else if(lay&&(!st.reopenedAt||!lanesMarked)){   /* the diagram is the latest word (a diagram showing no lane closed is itself what reopened the lanes) */
    var road=st.affecting==="road"&&!st.reopenedAt; fromDiagram=true;
    laneKeys(lay).forEach(function(k){var s=k==="LS"||k==="RS";cells.push({sh:s,name:laneName(lay,k),state:(bl.indexOf(k)>=0||(road&&!s))?"closed":"open"});});
    short=lanesProse({layout:lay,blocked:bl,affecting:st.affecting,special:st.special,specialOther:st.specialOther})+(st.reopenedAt?"; lanes reopened":"");
    cap="From the diagram: "+lanesProse({layout:lay,blocked:bl,affecting:st.affecting,special:st.special,specialOther:st.specialOther})+".";
    if(st.reopenedAt)cap+=" Lanes reopened at "+t(st.reopenedAt)+".";
  }else if(st.reopenedAt){
    var sc0=st.affecting==="shoulder";
    sh("Left Shoulder",sc0?"unk":"notm"); for(var j=0;j<lt;j++)lane("","open"); sh("Right Shoulder",sc0?"unk":"notm");
    cap="Lanes reopened at "+t(st.reopenedAt)+": "+(lt===1?"the lane is":"all "+lt+(ramp?" ramp":"")+" lanes are")+" open; "+(sc0?"a shoulder is closed, its side not recorded.":"shoulders not marked.");
    short="lanes reopened"+(sc0?"; a shoulder closed, side not recorded":"");
  }else{
    var all=st.affecting==="road"||lc===lt, none=!all&&lc===0, sc=st.affecting==="shoulder";
    sh("Left Shoulder",sc?"unk":"notm");
    for(var k=0;k<lt;k++)lane("",all?"closed":none?"open":"unk");
    sh("Right Shoulder",sc?"unk":"notm");
    var what=(lt===1?"lane":(ramp?"ramp lanes":"lanes"));
    cap=st.affecting==="road"?"Road closed: all "+lt+" "+what+" closed."
      :all?(lt===1?"The "+(ramp?"ramp ":"")+"lane is closed.":"All "+lt+" "+what+" closed.")
      :none?(lt===1?"The "+(ramp?"ramp ":"")+"lane is open.":"All "+lt+" "+what+" open.")
      :lc+" of "+lt+" "+what+" closed. Which "+(lc===1?"lane is":"lanes are")+" not recorded, so none is drawn as closed; mark "+(lc===1?"it":"them")+" on the diagram.";
    short=st.affecting==="road"?"road closed":all?"all "+lt+" "+what+" closed":none?"all "+lt+" "+what+" open":lc+" of "+lt+" "+what+" closed (which not recorded)";
    if(sc){cap+=" A shoulder is closed; its side is not recorded.";short+="; a shoulder closed, side not recorded";}
    if(st.affecting==="exit"){cap+=" Exit closed.";short+="; exit closed";}
  }
  return {cells:cells,caption:cap,short:short,ramp:ramp,fromDiagram:fromDiagram,cleared:!!st.clearedAt};
}
var LV_STT={closed:"BLOCKED",open:"open",unk:"?",notm:"not marked"};
function laneCellsHtml(cells){
  return cells.map(function(c){
    return "<div class='lvl"+(c.sh?" sh":"")+" "+c.state+"'><span class='ar'>"+(c.sh?"":"&#9650;")+"</span>"+(c.name?"<span class='nm'>"+esc(c.name)+"</span>":"")+"<span class='stt'>"+LV_STT[c.state]+"</span></div>";
  }).join("");
}
/* the lane / shoulder states of the chronology in time order: one for each lanes, reopened or cleared entry that changes the picture */
function laneHistory(inc){
  var evs=sortedEvents(inc), out=[], prev="";
  evs.forEach(function(ev,i){
    if(ev.type!=="lanes"&&ev.type!=="reopened"&&ev.type!=="cleared")return;
    var m=laneViewModel(fold({events:evs.slice(0,i+1)})); if(!m)return;
    var key=JSON.stringify([m.cells,m.short]); if(key===prev)return; prev=key;
    out.push({at:ev.at,m:m});
  });
  return out;
}
var LV_EARLIER_SHOWN=8;
function laneHistoryHtml(hist,lastAt){
  var earlier=hist.slice(0,-1); if(!earlier.length)return "";
  var hidden=Math.max(0,earlier.length-LV_EARLIER_SHOWN), d=lastAt.slice(0,10);
  return "<div class='lvhist'>"+(hidden?"<div class='lvmore'>"+hidden+" earlier change"+(hidden===1?"":"s")+" not shown (see the chronology)</div>":"")+
    earlier.slice(hidden).map(function(h){
      return "<div class='lvrow' role='img' aria-label='"+esc(atTime(h.at,S.fmt24)+": "+h.m.short)+"'><span class='lvt'>"+atTime(h.at,S.fmt24)+(h.at.slice(0,10)!==d?" <small>"+h.at.slice(5,10)+"</small>":"")+"</span>"+
        "<div class='lvx sm' aria-hidden='true'>"+laneCellsHtml(h.m.cells)+"</div><span class='lvs'>"+esc(h.m.short)+"</span></div>";
    }).join("")+"</div>";
}
function laneViewHtml(inc,m,hist){
  return laneHistoryHtml(hist||[],hist&&hist.length?hist[hist.length-1].at:"")+"<div class='lv' role='img' aria-label='"+esc(m.caption)+"'><span class='lvh'>"+(m.ramp?"Ramp lanes":"Lanes / shoulders")+" now</span>"+
    "<div class='lvx' aria-hidden='true'>"+laneCellsHtml(m.cells)+"</div></div>"+
    "<div class='lvc'>"+esc(m.caption)+(!m.cleared?" <input type='button' class='entryButton' value='"+(m.fromDiagram?"Change on the diagram":"Mark on the diagram")+"' data-act='openLanes' data-r='"+inc.id+"' tabindex='-1'>":"")+"</div>";
}
/* called by refreshRows for each line */
function refreshLaneView(inc,st,t){
  var row=t.querySelector(".laneRow"); if(!row)return;
  var m=laneViewModel(st), box=row.querySelector(".laneView"), hist=m?laneHistory(inc):[];
  var sig=m?JSON.stringify([m,hist,S.fmt24]):"";
  if(box.getAttribute("data-sig")!==sig){box.setAttribute("data-sig",sig);box.innerHTML=m?laneViewHtml(inc,m,hist):"";}
  row.style.display=m?"":"none";
}
