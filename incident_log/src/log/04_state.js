/* ======================= state ======================= */
var S=null, ui={sel:null,filter:"all",out:"update",form:null,saveOk:true,exitFree:{},showHidden:false,exitSig:""};
function freshState(){var t=nowAt().slice(0,10);return {v:1,shift:{date:t,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:1,publishedAt:null,incidents:[]};}
function newBase(){return {prefix:"",number:"",suffix:"",direction:"",conc:[],routeName:"",exit:"",exitKey:"",crossStreet:"",crossBy:"",county:"",atms:"",tims:"",icmZone:0};}
function newConc(){return {prefix:"",number:"",suffix:"",direction:"",tims:""};}
function addEventTo(inc,type,at,patch,text){var e={id:uid(),type:type,at:at,logged:stamp(),patch:patch||{},text:text||""};inc.events.push(e);return e;}
/* Entries are numbered by their place in the log, 1, 2, 3 ..., as v32 numbers its entry lines: an empty log (first
   opening, Clear All, New shift with nothing open, the last entry removed) starts again at 1, and removing an entry
   closes the gap (10 Dec, Austin: "when clearing or first opening it should (re)start the list at 1"). */
function renumber(){if(!S)return;S.incidents.forEach(function(i,k){i.n=k+1;});S.nextN=S.incidents.length+1;}
function makeIncident(opts){
  opts=opts||{};
  var inc={id:uid(),n:S.nextN++,base:newBase(),events:[]};
  addEventTo(inc,"detected",opts.at||nowAt(),{source:opts.source||"",kind:opts.kind==null?INCIDENT_TYPES[0][0]:opts.kind},"");
  return inc;
}
function load(){
  var raw=null;try{raw=localStorage.getItem(STORE_KEY)||localStorage.getItem(OLD_KEY);}catch(e){ui.saveOk=false;}
  if(!raw){S=freshState();return;}
  try{var o=JSON.parse(raw); if(!o||o.v!==1||!Array.isArray(o.incidents))throw new Error("shape"); S=o;}
  catch(e){try{localStorage.setItem(STORE_KEY+".corrupt",raw);}catch(x){} S=freshState();}
  renumber();
  ui.mergedOnLoad=mergeAllDuplicates(); if(ui.mergedOnLoad)ui.mergeSnap=raw;   /* 16 Dec: pairs logged twice before the fix */
}
var saveTimer=null;
function save(){
  clearTimeout(saveTimer);
  saveTimer=setTimeout(saveNow,150);
}
function saveNow(){
  saveTimer=null;   /* a write that has happened is no longer pending, so closing the page does not write this copy again */
  renumber();
  {
    try{localStorage.setItem(STORE_KEY,JSON.stringify(S));ui.saveOk=true;var d=new Date();$("#savemsg").className="";$("#savemsg").textContent="Saved "+pad(d.getHours())+":"+pad(d.getMinutes())+":"+pad(d.getSeconds());}
    catch(e){ui.saveOk=false;$("#savemsg").className="bad";$("#savemsg").textContent="NOT SAVED: browser storage unavailable. Use Export.";}
  }
}
window.addEventListener("pagehide",function(){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;saveNow();}});
/* Every open copy of the page shares one saved log. When another tab or window saves it (Clear All there, say), this page
   takes that version, so it never writes its older entries back over it (Austin's report of 4 Dec, 9:04 PM ET). */
window.addEventListener("storage",function(e){
  if(e.key!==STORE_KEY&&e.key!==null)return;
  var raw=null,o=null; try{raw=localStorage.getItem(STORE_KEY);}catch(x){return;}
  if(raw){try{o=JSON.parse(raw);}catch(x){return;} if(!o||o.v!==1||!Array.isArray(o.incidents))return;} else o=freshState();
  if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}
  S=o; renumber(); if(ui.sel&&!S.incidents.some(function(i){return i.id===ui.sel;}))ui.sel=null;
  ui.form=null; ui.ld=null; ui.outInc=null; ui.outDirty=false;
  initControls(); renderRows(); renderOutput();
  bar("The log was changed in another tab or window. This page now shows that version ("+S.incidents.length+" entries).",[],false,8000);
});

