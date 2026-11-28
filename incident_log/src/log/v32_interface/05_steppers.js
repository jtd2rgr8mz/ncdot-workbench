/* ---- steppers ---- */
function stepper(id,key,input,what){
  function b(d,face,verb){return "<button type='button' class='stepButton' tabindex='-1' data-step='"+d+"' data-for='"+key+"' data-r='"+id+"' aria-label='"+verb+" "+what+"' title='"+verb+" "+what+(TIME_KEYS.indexOf(key)>=0?" by a minute (empty: now)":"")+"'>"+face+"</button>";}
  return "<span class='stepper'>"+b(-1,"&minus;","Decrease")+input+b(1,"+","Increase")+"</span>";
}
function lineField(id,key){return $("table[data-row='"+id+"'] input[data-f='"+key+"']");}
function commit(el){el.dispatchEvent(new Event("change",{bubbles:true}));}
function stepTime(id,key,dir){
  var el=lineField(id,key); if(!el)return;
  var inc=incOf(el), find=function(i){return key==="start"?startEvent(i):i.events.filter(function(e){return e.type===key;}).sort(function(a,b){return a.at<b.at?1:-1;})[0];};
  var ev=inc&&find(inc), typed=el.value.trim(), hm=typed?parseHM(typed):null;
  if(!typed){var p=dtParts(nowAt());el.value=fmtHM(p.h,p.mi,S.fmt24);commit(el);return;}
  if(!hm){commit(el);return;}
  if(!ev||fmtHM(hm.h,hm.m,S.fmt24)!==atTime(ev.at,S.fmt24)){   /* typed but not yet taken */
    commit(el); if(!inc)inc=S.incidents[S.incidents.length-1]; ev=find(inc); if(!ev)return; el=lineField(inc.id,key);
  }
  var d=dtToDate(ev.at); d.setMinutes(d.getMinutes()+dir); var old=ev.at; ev.at=dateToDt(d);
  if(key==="start")inc.events.forEach(function(e){if(e!==ev&&e.src==="row"&&e.at===old&&(e.type==="lanes"||e.type==="queue"))e.at=ev.at;});
  else ev.logged=stamp();
  el.value=atTime(ev.at,S.fmt24); touch(false);
}
function stepNumber(id,key,dir){
  var el=lineField(id,key); if(!el)return;
  var size=parseFloat(el.step)||1, min=parseFloat(el.min), max=parseFloat(el.max), cur=parseFloat(el.value);
  var v=isNaN(cur)?(dir>0?size:0):cur+dir*size;
  v=String(Math.round(Math.min(max,Math.max(min,v))*100)/100);
  if(v===el.value)return;
  el.value=v; commit(el);
}
function step(id,key,dir){if(TIME_KEYS.indexOf(key)>=0)stepTime(id,key,dir);else stepNumber(id,key,dir);}
document.addEventListener("mousedown",function(e){if(e.target.closest&&e.target.closest("[data-step]"))e.preventDefault();});   /* focus stays where it was */
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-step]");if(b)step(b.getAttribute("data-r"),b.getAttribute("data-for"),+b.getAttribute("data-step"));});
document.addEventListener("keydown",function(e){
  var el=e.target,key=el.getAttribute&&el.getAttribute("data-f");
  if((e.key!=="ArrowUp"&&e.key!=="ArrowDown")||TIME_KEYS.indexOf(key)<0||!el.hasAttribute("data-r"))return;
  e.preventDefault(); stepTime(el.getAttribute("data-r"),key,e.key==="ArrowUp"?1:-1);
});

