/* ======================= page wiring ======================= */
$("#pageControls").insertAdjacentHTML("afterbegin"," "+controlsHtml());
$("#entries").insertAdjacentHTML("beforebegin",wordsBoxHtml());   /* 20 Dec: location in words, above the log */
$("#composeButton").addEventListener("click",composeShiftUpdate);
$("#newInc").addEventListener("click",newIncident);
/* Clear All is confirmed on the button itself, where the operator is looking; Undo follows in the bar */
var clearArmed=0, clearTimer=null;
function clearReset(){clearTimeout(clearTimer);clearArmed=0;var b=$("#clearAll");b.value="\u00d7 Clear All";b.classList.remove("armed");}
$("#clearAll").addEventListener("click",function(){
  var n=S.incidents.length;
  if(!n){this.value="Nothing to clear";clearTimer=setTimeout(clearReset,1500);return;}
  if(!clearArmed){clearTimeout(clearTimer);clearArmed=Date.now();this.value="Click again to clear all "+n;this.classList.add("armed");clearTimer=setTimeout(clearReset,6000);return;}
  if(Date.now()-clearArmed<400)return;   /* a double-click is not a confirmation */
  clearReset();
  var snap=JSON.stringify(S); S.incidents=[]; S.nextN=1; S.shift.date=nowAt().slice(0,10); S.publishedAt=null; initControls(); ui.sel=null; ui.form=null; ui.ld=null; ui.outInc=null; ui.outDirty=false; save(); renderRows(); renderOutput(); undoable("All entries cleared; shift date set to today. Export before closing if the record is needed.",snap);
});
document.addEventListener("click",function(e){if(clearArmed&&e.target.id!=="clearAll")clearReset();});
$("#copyOut").addEventListener("click",function(){
  var area=$("#outputArea"),r=document.createRange();r.selectNodeContents(area);var s=getSelection();s.removeAllRanges();s.addRange(r);
  var ok=false;try{ok=document.execCommand("copy");}catch(x){}
  if(!ok&&navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(area.innerText).then(function(){$("#pubInfo").textContent="Copied.";});}
  else $("#pubInfo").textContent=ok?"Copied.":"Copy not available here; text is selected, press Ctrl+C.";
});
$("#markPub").addEventListener("click",function(){S.publishedAt=stamp();save();renderOutput();});
$("#outputArea").addEventListener("input",function(){ui.outDirty=true;});
$("#exp").addEventListener("click",function(){
  var blob=new Blob([JSON.stringify(S,null,1)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="tmc_incident_log_"+S.shift.date+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
});
$("#expGeo").addEventListener("click",saveLogGeoJSON);
var importMode="replace";
$("#impR").addEventListener("click",function(){importMode="replace";$("#file").click();});
$("#impM").addEventListener("click",function(){importMode="merge";$("#file").click();});
$("#file").addEventListener("change",function(e){
  var f=e.target.files[0]; if(!f)return; var rd=new FileReader();
  rd.onload=function(){
    try{
      var o=JSON.parse(rd.result); if(!o||o.v!==1||!Array.isArray(o.incidents))throw new Error("Not an incident log export");
      if(importMode==="replace"){askConfirm("Replace the current log ("+S.incidents.length+" incidents) with the imported one ("+o.incidents.length+")?","Replace",function(){var snap=JSON.stringify(o);S=o;CHECKED={};var m=mergeAllDuplicates();if(m)mergedNote(m,snap);ui.sel=null;ui.form=null;ui.outInc=null;initControls();save();renderRows();renderOutput();});e.target.value="";return;}
      else{var have={};S.incidents.forEach(function(i){have[i.id]=1;});var add=o.incidents.filter(function(i){return !have[i.id];});
        add.forEach(function(i){i.n=S.nextN++;if(Array.isArray(i.events))mergeDuplicates(i);S.incidents.push(i);});CHECKED={};bar("Merged "+add.length+" incident(s); "+(o.incidents.length-add.length)+" already present were skipped.",[],false,8000);}
      ui.sel=null;ui.form=null;initControls();save();renderRows();renderOutput();
    }catch(x){bar("Import failed: "+x.message,[],true);}
    e.target.value="";
  };
  rd.readAsText(f);
});
$("#newShift").addEventListener("click",function(){
  var done=S.incidents.filter(function(i){return fold(i).status==="cleared";}).length, open=S.incidents.length-done;
  askConfirm("Start a new shift? "+done+" cleared incident(s) will be removed; "+open+" open stay with their history. Export first to keep the full record.","Start new shift",function(){
    var snap=JSON.stringify(S);
    S.incidents=S.incidents.filter(function(i){return fold(i).status!=="cleared";});
    /* a new shift is today's shift: keeping the old date put typed times on that date (durations of hundreds of hours) */
    S.shift.date=nowAt().slice(0,10); S.publishedAt=null; ui.sel=null; ui.form=null; ui.ld=null; ui.outInc=null; ui.outDirty=false; initControls(); save(); renderRows(); renderOutput();
    undoable("New shift started; shift date set to today.",snap);
  });
});
$("#helpBtn").addEventListener("click",function(){var d=$("#help");if(d.showModal)d.showModal();else d.setAttribute("open","");});
$("#helpClose").addEventListener("click",function(){var d=$("#help");if(d.close)d.close();else d.removeAttribute("open");});
window.addEventListener("beforeunload",function(e){if(!ui.saveOk){e.preventDefault();e.returnValue="";}});

