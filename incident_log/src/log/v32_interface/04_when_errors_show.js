/* ---- when errors show: an entry still being entered stays quiet about what is not filled in yet.
   It is checked in full once focus or a click leaves it, or on Compose, Copy or Mark published.
   Entries already in the log when the page opens, and imported ones, are checked from the start. ---- */
var FRESH={}, BAD={};   /* ids of entries still being entered; typed times that could not be read, by id|field */
ui.countyAll={};ui.exitAll={};ui.countyCleared={};ui.exitCleared={};ui.snapOpen={};ui.countySig={};
var BAD_TIME="Not a time: type digits such as 1435, 2:35 PM or 9p.";
var TIME_KEYS=["start","reopened","cleared"];
var PENDING="<span class='hintText'>___</span>";
function reviewExcept(id){
  var changed=false;
  Object.keys(FRESH).forEach(function(k){
    if(k===id)return;
    var inc=S.incidents.filter(function(i){return i.id===k;})[0];
    if(inc&&isEmptyIncident(inc))return;   /* nothing typed yet */
    delete FRESH[k];changed=true;
  });
  if(changed){refreshRows();renderOutput();}
}
var pointerHeld=false, leaveTarget;
function rowOf(el){var t=el&&el.closest&&el.closest("table[data-row]");return t?t.getAttribute("data-row"):null;}
function noteLeave(el){leaveTarget=rowOf(el);if(!pointerHeld)setTimeout(flushLeave,0);}
function flushLeave(){if(leaveTarget===undefined)return;var id=leaveTarget;leaveTarget=undefined;reviewExcept(id);}
/* wait for the click to finish before repainting, so a button does not move from under the pointer */
document.addEventListener("pointerdown",function(e){pointerHeld=true;noteLeave(e.target);},true);
["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){pointerHeld=false;setTimeout(flushLeave,0);},true);});
document.addEventListener("focusin",function(e){noteLeave(e.target);if(rowOf(e.target))setTimeout(refreshRows,0);});
document.addEventListener("focusout",function(e){if(rowOf(e.target))setTimeout(function(){if(!pointerHeld)refreshRows();},0);});
document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("#composeButton,#copyOut,#markPub")){FRESH={};refreshRows();renderOutput();}},true);

