/* ---- Mini-Update criteria (SOP 14.3.1, 14.3.3, 15.12.2; decided by Austin 27 Nov: the SOP's criteria decide when a draft is offered) ----
   Only what the log records is checked. A draft is offered when at least one criterion is met; otherwise the output says
   which were checked and which the log cannot know, with "Draft anyway". A dismissed report gets no draft. */
var MINI_ANYWAY={};
function miniCriteria(inc){
  var st=fold(inc), b=inc.base, z=zoneIndex(inc), hi=st.peak||st, met=[];
  if(st.kind==="dismissed_report")return {dismissed:true,offer:false,met:met};
  var p=b.prefix||"", num=String(b.number||"").trim(), toll=b.suffix==="TOLL", nc12=p==="NC"&&num==="12", ncsr=(p==="NC"||p==="SR")&&!toll&&!nc12, iu=p==="I-"||p==="US";
  var lt=parseInt(hi.lanesTotal,10), lc=parseInt(hi.lanesClosed,10);
  var full=hi.affecting==="road"||(!isNaN(lt)&&lt>=2&&lc===lt&&String(hi.lanesClosed).indexOf("-")<0);
  var multiLane=hi.affecting==="road"?(isNaN(lt)||lt>=2):full;
  if(toll)met.push("incident on a toll road (14.3.1)");
  if(nc12)met.push("incident on NC 12 (14.3.1)");
  if(st.cond.hazmat)met.push("HazMat (14.3.3)");
  if(st.cond.overturned)met.push("overturned commercial vehicle (14.3.3)");
  if(z&&st.icm.queried)met.push("ICM response (14.3.3)");
  if(st.cond.fatality){
    if(!ncsr)met.push("fatality (14.3.3)");
    else if((st.cond.overturned||st.cond.hazmat||full)&&multiLane)met.push("fatality with another major-incident criterion on an NC or SR route: consider sending (14.3.1, 15.12.2)");
  }
  if(iu&&full&&multiLane)met.push("full closure in one direction on a multilane Interstate or US route: a major incident if the expected clearance is 2 or more hours for the roadway or 4 or more for the incident; confirm (14.3.1, 15.12.2)");
  return {dismissed:false,offer:met.length>0,met:met,ncsrFatality:ncsr&&!!st.cond.fatality};
}
var MINI_UNKNOWN="Not recorded in the log, so judge these yourself: a Special Alert, NCDOT, IMAP, construction, towing or emergency personnel involved, a protest, an extended investigation, media coverage, an extended closure short of major-incident criteria, a management request, or a closure expected to run 2 or more hours (SOP 14.3.1, 14.3.3). If unsure, the SOP says to send one.";
function miniOutputHtml(inc){
  if(isBlankIncident(inc))return "<div class='hintText'>Entry #"+inc.n+" is blank. Fill it in when ready; a Mini-Update draft is offered once its location and lanes are entered.</div>";
  var mc=miniCriteria(inc);
  if(mc.dismissed)return "<div class='hintText'>No Mini-Update draft: entry #"+inc.n+" is a dismissed report. It stays in the log and out of the Shift Update. If the report turns out to be a real incident, change its type and the criteria are checked again.</div>";
  if(mc.offer)return "<div class='hintText'>Mini-Update criteria met: "+esc(mc.met.join("; "))+".</div><pre>"+esc(miniUpdateText(inc))+"</pre>";
  var head="<div class='hintText'>No Mini-Update criterion that the log can check is met for entry #"+inc.n+" (SOP 14.3.1, 14.3.3)"+(mc.ncsrFatality?". A fatality alone does not call for one on an NC or SR route (14.3.1)":"")+". "+esc(MINI_UNKNOWN)+"</div>";
  if(MINI_ANYWAY[inc.id])return head+"<div class='hintText'>Drafted on request.</div><pre>"+esc(miniUpdateText(inc))+"</pre>";
  return head+"<input type='button' class='entryButton' value='Draft anyway' data-act='miniAnyway' data-r='"+inc.id+"'>";
}
function renderOutput(){
  var area=$("#outputArea");
  $$("[data-out]").forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-out")===ui.out));});
  var html="", inc=S.incidents.filter(function(i){return i.id===(ui.outInc||ui.sel);})[0];
  var byStart=function(a,b){var x=fold(a).startAt||"~",y=fold(b).startAt||"~";return x<y?-1:x>y?1:a.n-b.n;};
  if(ui.out==="update"){var allU=composeAll();html=allU.html;allU.list.forEach(function(x){if(isFresh(x.inc.id))html=html.replace(x.c.html,function(){return x.c.html.split(ERROR_STRING).join(PENDING);});});}
  else if(ui.out==="chronoSel")html=inc&&isBlankIncident(inc)?"Entry #"+inc.n+" is blank; its chronology starts when something is entered.":inc?"<span class='shiftUpdate'>"+narrativeHtml(inc).html+"</span>":"Open an entry's chronology, or use its Mini-Update button, to choose an entry.";
  else if(ui.out==="chronoAll"){var all=S.incidents.filter(function(i){return !isBlankIncident(i);}).sort(byStart).map(function(i){return narrativeHtml(i).html;});html=all.length?"<span class='shiftUpdate'>"+all.join("<br><br>")+"</span>":"No incidents have been entered.";}
  else if(ui.out==="mini")html=inc?miniOutputHtml(inc):"Use an entry's Mini-Update button to choose an entry.";
  else{
    var since=S.publishedAt, parts=[];
    S.incidents.filter(function(i){return !isBlankIncident(i);}).sort(byStart).forEach(function(i){var r=narrativeHtml(i,since||"",!!(since&&i.events.every(function(e){return e.logged>since;})));if(r.count)parts.push(r.html);});
    html=parts.length?"<span class='shiftUpdate'>"+(since?"Logged since "+stampTime(since)+" ("+stampDate(since)+")":"Nothing has been marked published yet; showing everything")+"<br><br>"+parts.join("<br><br>")+"</span>":"Nothing new since the last update.";
  }
  if(!area.contains(document.activeElement)||ui.outDirty!==true)area.innerHTML=html;
  $("#pubInfo").textContent=OUT_LABEL[ui.out]+(ui.out==="chronoSel"||ui.out==="mini"?(inc?" (#"+inc.n+")":""):"")+" · "+(S.publishedAt?"Last marked published at "+stampTime(S.publishedAt)+" on "+stampDate(S.publishedAt)+".":"Not yet marked published.");
}
/* names the carried engine and forms call */
function renderList(){renderRows();}
function renderDetail(){}
function refreshDerived(){refreshRows();}
function touch(full){save();if(full)renderRows();else refreshRows();renderOutput();}

