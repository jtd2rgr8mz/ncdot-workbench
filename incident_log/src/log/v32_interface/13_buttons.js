/* ---- buttons ---- */
function deleteWithUndo(inc,msg,fn){var snap=JSON.stringify(S);fn();ui.form=null;ui.ld=null;save();renderRows();renderOutput();undoable(msg,snap);}
document.addEventListener("click",function(e){
  var ln=e.target.closest("[data-lane]");
  if(ln&&ui.ld&&!e.target.closest("select")){var k=ln.getAttribute("data-lane"),ix=ui.ld.blocked.indexOf(k);if(ix>=0)ui.ld.blocked.splice(ix,1);else ui.ld.blocked.push(k);renderLaneDiagram();return;}
  var t=e.target.closest("[data-act],[data-new],[data-edit],[data-del],[data-out],[data-filter]"); if(!t)return;
  var inc=t.hasAttribute("data-r")?incOf(t):currentInc();
  if(t.hasAttribute("data-filter")){ui.filter=t.getAttribute("data-filter");initControls();renderRows();return;}
  if(t.hasAttribute("data-out")){ui.out=t.getAttribute("data-out");ui.outDirty=false;renderOutput();return;}
  if(t.hasAttribute("data-new")){ui.form={type:t.getAttribute("data-new"),evId:null};ui.ld=null;renderEvForm();return;}
  if(t.hasAttribute("data-edit")){var ci=currentInc();ui.ld=null;var ev=ci.events.filter(function(x){return x.id===t.getAttribute("data-edit");})[0];ui.form={type:ev.type,evId:ev.id};renderEvForm();$("#evform").scrollIntoView({block:"center"});return;}
  if(t.hasAttribute("data-del")){var cd=currentInc(),id=t.getAttribute("data-del");deleteWithUndo(cd,"Chronology entry deleted.",function(){cd.events=cd.events.filter(function(x){return x.id!==id;});});return;}
  var act=t.getAttribute("data-act");
  if(act==="saveEv")saveEvForm();
  else if(act==="cancelEv"){ui.form=null;ui.ld=null;renderEvForm();}
  else if(act==="startTime"){var si=currentInc(),se=si&&startEvent(si);if(se){var sp=dtParts(se.at);$("#evform [name=time]").value=fmtHM(sp.h,sp.mi,S.fmt24);var sd=$("#evform [name=date]");sd.value=se.at.slice(0,10);sd.dataset.touched="1";
    if(ui.form&&ui.form.type==="lanes"&&!ui.form.evId&&ui.ld){var s0=fold({events:si.events.filter(function(e){return e.at<=se.at&&e.type==="lanes";})});
      /* lane keys (L0, L1, LS ...) are positions in a layout, so the start's marks are taken with the start's layout and special
         location, not today's (11 Dec, review of PR #14) */
      if(s0.layout){ui.ld.layout=JSON.parse(JSON.stringify(s0.layout));ui.ld.blocked=cleanBlocked(s0.layout,s0.blocked).slice();}else ui.ld.blocked=[];
      ui.ld.special=s0.special||"";ui.ld.specialOther=s0.specialOther||"";
      var lrow=$("#lanediag")&&$("#lanediag").parentNode;if(lrow)lrow.innerHTML=lanesFormHtml();renderLaneDiagram();}}}   /* 4 Dec: log the situation at the start; a new lanes entry then starts from the marks at that time, not the latest */
  else if(act==="nowTime"){var n=nowAt(),p=dtParts(n);$("#evform [name=time]").value=fmtHM(p.h,p.mi,S.fmt24);$("#evform [name=date]").value=n.slice(0,10);}
  else if(act==="toggleHidden"){ui.showHidden=!!t.checked;ui.rowSig={};S.incidents.forEach(function(i){ui.rowSig[i.id]="";});touch(false);}
  else if(act==="exitList"&&inc){ui.exitFree[inc.id]=false;touch(true);}
  else if(act==="okFilled"&&inc){inc.base.exitBy="";delete WORDS[inc.id];if(inc.base.countyBy==="page")inc.base.countyBy="";touch(false);}
  if(!inc)return;
  if(act==="addConc"){inc.base.conc.push(newConc());touch(true);}
  else if(act==="rmConc"){inc.base.conc.splice(+t.getAttribute("data-i"),1);touch(true);}
  else if(act==="toggleChrono"){ui.sel=ui.sel===inc.id?null:inc.id;ui.form=null;ui.ld=null;renderRows();renderOutput();}
  else if(act==="openLanes"){ui.sel=inc.id;ui.form={type:"lanes",evId:null};ui.ld=null;renderRows();var f=$("#evform");if(f)f.scrollIntoView({block:"center"});}
  else if(act==="miniAnyway"){MINI_ANYWAY[inc.id]=true;ui.outInc=inc.id;ui.out="mini";renderOutput();}
  else if(act==="showMini"){ui.outInc=inc.id;ui.out="mini";ui.outDirty=false;renderOutput();$("#outputArea").scrollIntoView({block:"start"});}
  else if(act==="delInc"){deleteWithUndo(inc,"Entry #"+inc.n+" removed with its whole chronology.",function(){S.incidents=S.incidents.filter(function(x){return x!==inc;});if(ui.sel===inc.id)ui.sel=null;});}
  else if(act==="clearInc"){deleteWithUndo(inc,"Entry #"+inc.n+" cleared.",function(){forgetLookups(inc.id);inc.base=newBase();inc.events=[];delete CHECKED[inc.id];TIME_KEYS.forEach(function(k){delete BAD[inc.id+"|"+k];});});}
  else if(act==="dupInc"){
    var st=fold(inc), c=makeIncident({source:st.source,kind:st.kind}); c.base=JSON.parse(JSON.stringify(inc.base)); delete c.base.snap; delete c.base.include; c.base.atms="";c.base.tims="";c.base.conc.forEach(function(x){x.tims="";});
    var lp={affecting:st.affecting,lanesClosed:st.lanesClosed,lanesTotal:st.lanesTotal}; if(st.layout){lp.layout=JSON.parse(JSON.stringify(st.layout));lp.blocked=st.blocked.slice();lp.special=st.special;lp.specialOther=st.specialOther;}
    addEventTo(c,"lanes",c.events[0].at,lp,"");
    S.incidents.push(c);showNew(c);touch(true);
    var num=$("[data-num='"+c.id+"']");if(num){num.style.animationPlayState="running";num.style.animationDirection="reverse";}
  }
});
function newIncident(){var i=makeIncident();S.incidents.push(i);ui.focusTo=null;showNew(i);touch(true);var el=$("table[data-row='"+i.id+"'] [data-f='prefix']");if(el)el.focus();}
function composeShiftUpdate(){
  ui.out="update";ui.outDirty=false;refreshRows();renderOutput();
  var all=composeAll(), msg="Some entries contain errors.  Please correct these.";
  if(all.html.indexOf(ERROR_STRING)<0)return;
  all.list.forEach(function(x){x.c.problems.forEach(function(p){if(/^Incidents on SRs/.test(p.msg))msg=p.msg;if(/Duplicate ATMS/.test(p.msg))msg="Some entries contain duplicate ATMS numbers.  Please correct these.";});});
  bar(msg,[],true,8000);
}

