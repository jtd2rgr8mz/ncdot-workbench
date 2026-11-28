/* ---- rendering ---- */
function visible(inc){var s=fold(inc).status;return ui.filter==="all"||(ui.filter==="open"?s!=="cleared":s==="cleared");}
function renderRows(){
  var box=$("#entries"), act=document.activeElement, key=act&&act.getAttribute&&act.getAttribute("data-f"), rid=act&&act.getAttribute&&act.getAttribute("data-r");
  box.innerHTML=S.incidents.map(function(i){return visible(i)?rowHtml(i):"";}).join("")+rowHtml(null);
  ui.rowSig={}; ui.countySig={}; S.incidents.forEach(function(i){ui.rowSig[i.id]=exitSigRow(i);ui.countySig[i.id]=countySigRow(i);});
  if(ui.sel&&currentInc())renderEvForm();
  refreshRows();
  if(key&&rid){var el=box.querySelector("[data-r='"+(ui.focusTo||rid)+"'][data-f='"+key+"']");if(el){el.focus();if(el.setSelectionRange&&el.type==="text"){try{el.setSelectionRange(el.value.length,el.value.length);}catch(x){}}}}
  ui.focusTo=null;
}
function paint(el,color,title){if(!el)return;el.style.backgroundColor=color||"";if(title)el.title=title;else if(el.hasAttribute("data-f"))el.removeAttribute("title");}
var FIELD_MAP={lanes:["lanesClosed","lanesTotal","affecting","diagram"],state:["reopened"],icm:["sign","signal"]};
function refreshRows(){
  var c=context();
  S.incidents.forEach(function(inc){
    var t=$("table[data-row='"+inc.id+"']"); if(!t)return;
    var st=fold(inc), cx=composeIncident(inc,Object.assign({zoneIdx:zoneIndex(inc)},c)), P=cx.problems, dis=st.kind==="dismissed_report";
    /* values that follow the chronology (not touched while being typed in) */
    function setv(k,v){var el=t.querySelector("[data-f='"+k+"']"),bad=BAD[inc.id+"|"+k];if(bad!=null)v=bad;if(el&&el!==document.activeElement&&el.value!==v)el.value=v;}
    var ds=startEvent(inc);
    setv("start",ds?atTime(ds.at,S.fmt24):""); setv("lanesClosed",st.lanesClosed); setv("lanesTotal",st.lanesTotal); setv("affecting",st.affecting);
    setv("source",st.source); setv("queue",st.queue); setv("reopened",st.reopenedAt?atTime(st.reopenedAt,S.fmt24):""); setv("cleared",st.clearedAt?atTime(st.clearedAt,S.fmt24):"");
    setv("kind",st.kind); setv("county",inc.base.county||"");
    var mq=t.querySelector(".maxQ"); if(mq)mq.textContent=(queueNum(st.maxQueue)!==null&&queueNum(st.maxQueue)!==queueNum(st.queue))?" (max "+st.maxQueue+" reported)":"";
    /* structural parts */
    [inc.base].concat(inc.base.conc).forEach(function(r,i){var tag=i===0?"":"c"+(i-1)+".",cell=t.querySelector(".dirCell[data-dtag='"+tag+"']");
      if(cell&&!cell.contains(document.activeElement)&&cell.firstChild.getAttribute("data-sig")!==allowedDirections(r).join("|"))cell.innerHTML=dirSel(inc.id,r,tag);});
    var act0=document.activeElement&&document.activeElement.getAttribute&&document.activeElement.getAttribute("data-r")===inc.id?document.activeElement.getAttribute("data-f"):"";
    if(act0!=="number")wantCounties(inc.base);
    var csig=countySigRow(inc), cc=t.querySelector(".countyCell"); if(cc&&ui.countySig[inc.id]!==csig&&!cc.contains(document.activeElement)){cc.innerHTML=countyHtml(inc);ui.countySig[inc.id]=csig;}
    var sig=exitSigRow(inc), ec=t.querySelector(".exitCell"); if(ec&&ui.rowSig[inc.id]!==sig&&!ec.contains(document.activeElement)){ec.innerHTML=exitCellHtml(inc);ui.rowSig[inc.id]=sig;}
    var z=zoneIndex(inc), zs=t.querySelector("[data-f='icmZone']"); if(zs){zs.disabled=!!S.autoIcm;zs.value=String(z);}
    t.querySelector(".icmQ").style.display=z?"":"none"; t.querySelector(".icmA").style.display=(z&&st.icm.queried)?"":"none";
    $$(".icmR",t).forEach(function(r,k){r.style.display=st.icm[k===0?"signDeact":"signalDeact"]?"":"none";});
    COND.forEach(function(k){var el=t.querySelector("[data-f='cond_"+k[0]+"']");if(el&&el!==document.activeElement)el.checked=!!(st.cond[k[0]]||(k[0]==="imap"&&/IMAP/i.test(st.source)));});
    ["queried","signDeact","signalDeact"].forEach(function(k){var el=t.querySelector("[data-f='"+k+"']");if(el)el.checked=!!st.icm[k];});
    ["sign","signReason","signal","signalReason"].forEach(function(k){setv(k,st.icm[k]||"");});
    t.querySelector(".dismissNote").textContent=dis?"Dismissed report: kept in the log, left out of the Shift Update.":"";
    /* highlighting, as v32 does it: red for errors, yellow for warnings and not-yet-entered times.
       The field being typed in is left alone, and an entry still being entered shows only what is wrong
       with values already in it. */
    $$("[data-f]",t).forEach(function(el){paint(el,"","");});
    t.style.backgroundColor="";
    var fresh=!!FRESH[inc.id], act=t.contains(document.activeElement)?document.activeElement.getAttribute("data-f"):null, need=[];
    var LANES=["lanesClosed","lanesTotal","affecting"], val=function(f){var el=t.querySelector("[data-f='"+f+"']");return el&&el.type!=="button"?el.value:"";};
    var skip=function(f){
      if(f===act||(LANES.indexOf(f)>=0&&LANES.indexOf(act)>=0))return true;
      if(!fresh)return false;
      if(LANES.indexOf(f)>=0)return !(val("lanesClosed")!==""&&val("lanesTotal")!=="");
      return val(f)==="";
    };
    var say=function(m){if(need.indexOf(m)<0)need.push(m);};
    if(!dis&&!isEmptyIncident(inc)){
      var byField={};
      P.forEach(function(p){(/^Vehicle crash:/.test(p.msg)?["diagram"]:FIELD_MAP[p.field]||[p.field]).forEach(function(f){var o=byField[f]||(byField[f]={level:"warn",msgs:[]});if(p.level==="err")o.level="err";o.msgs.push(p.msg);});});
      if(!st.clearedAt){if(!st.reopenedAt)byField.reopened=byField.reopened||{level:"warn",msgs:[]};byField.cleared=byField.cleared||{level:"warn",msgs:[]};}
      Object.keys(byField).forEach(function(f){var o=byField[f];if(skip(f))return;$$("[data-f='"+f+"']",t).forEach(function(el){paint(el,o.level==="err"?V32_RED:V32_YELLOW,o.msgs.join(" "));});if(o.level==="err")o.msgs.forEach(say);});
      if(cx.hasError&&!fresh)t.style.backgroundColor=V32_LINE_RED;
    }
    TIME_KEYS.forEach(function(f){if(BAD[inc.id+"|"+f]==null||f===act)return;paint(t.querySelector("[data-f='"+f+"']"),V32_RED,BAD_TIME);say(BAD_TIME);});
    var mis=countyMismatch(inc), filled=filledNotes(inc);
    if(mis&&act!=="county"&&act!=="exit"){say(mis);paint(t.querySelector("[data-f='county']"),V32_YELLOW,mis+".");}
    if(inc.base.exitBy==="page")paint(t.querySelector("[data-f='exit']"),V32_YELLOW,filled[0]+".");
    if(!ui.snapOpen[inc.id]&&t.querySelector(".snapBox"))snapShow(inc.id);   /* a changed location is said on the small view */
    var items=extraItems(inc), pk=peakNote(inc,st), er=t.querySelector(".extraRow"), eb=er.querySelector(".extraBox");
    er.style.display=items.length||pk?"":"none";
    er.querySelector(".peakNote").textContent=pk;
    var xsig=JSON.stringify([items,inc.base.include||{}]);
    if(eb.getAttribute("data-sig")!==xsig){
      var had=eb.contains(document.activeElement)?document.activeElement.getAttribute("data-x"):null;
      eb.setAttribute("data-sig",xsig); eb.innerHTML=items.length?extraHtml(inc,items):"";
      if(had){var again=eb.querySelector("[data-x='"+had+"']");if(again)again.focus();}
    }
    var nr=t.querySelector(".needRow"); nr.style.display=need.length||filled.length?"":"none";
    nr.querySelector(".needNote").textContent=need.length?"Needs attention: "+need.map(function(m){return m.replace(/\.$/,"");}).join(" · "):"";
    var fn=nr.querySelector(".filledNote"), text=filled.join(" · ");
    if(fn.getAttribute("data-text")!==text){fn.setAttribute("data-text",text);fn.innerHTML=text?esc(text)+". Check it. <input type='button' class='entryButton' value='OK' data-act='okFilled' data-r='"+inc.id+"' tabindex='-1'>":"";}
  });
}
