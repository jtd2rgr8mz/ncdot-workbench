/* ---- when errors show: an entry may stay unfilled until the operator is ready to use it (10 Dec, Austin: "It shouldn't
   throw an error if no content of an entry is present, it may be unfilled until ready to use/fill").
   A field left empty is not an error until Compose, Copy or Mark update published asks for the update; from then on that
   entry is checked in full. A value that is typed and wrong (an ATMS number of the wrong length, a time that cannot be
   read, more lanes closed than there are) is pointed out at once. After a reload, an import or an Undo, entries are quiet
   again until the next Compose. (Before 10 Dec an entry was checked in full as soon as focus left it, and entries already
   in the log were checked from the start, so a half-filled entry turned red while it waited.) ---- */
var CHECKED={}, BAD={};   /* ids of entries checked in full (since Compose, Copy or Mark published); typed times that could not be read, by id|field */
function isFresh(id){return !CHECKED[id];}
ui.countyAll={};ui.exitAll={};ui.countyCleared={};ui.exitCleared={};ui.snapOpen={};ui.countySig={};
var BAD_TIME="Not a time: type digits such as 1435, 2:35 PM or 9p.";
var TIME_KEYS=["start","reopened","cleared"];
var PENDING="<span class='hintText'>___</span>";
function reviewExcept(id){}   /* leaving an entry no longer checks it in full (10 Dec) */
var pointerHeld=false, leaveTarget;
function rowOf(el){var t=el&&el.closest&&el.closest("table[data-row]");return t?t.getAttribute("data-row"):null;}
function noteLeave(el){leaveTarget=rowOf(el);if(!pointerHeld)setTimeout(flushLeave,0);}
function flushLeave(){if(leaveTarget===undefined)return;var id=leaveTarget;leaveTarget=undefined;reviewExcept(id);}
/* wait for the click to finish before repainting, so a button does not move from under the pointer */
document.addEventListener("pointerdown",function(e){pointerHeld=true;noteLeave(e.target);},true);
["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){pointerHeld=false;setTimeout(flushLeave,0);},true);});
document.addEventListener("focusin",function(e){noteLeave(e.target);if(rowOf(e.target))setTimeout(refreshRows,0);});
document.addEventListener("focusout",function(e){if(rowOf(e.target))setTimeout(function(){if(!pointerHeld)refreshRows();},0);});
document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("#composeButton,#copyOut,#markPub")){CHECKED={};S.incidents.forEach(function(i){CHECKED[i.id]=true;});refreshRows();renderOutput();}},true);

