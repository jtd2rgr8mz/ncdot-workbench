/* ======================= state ======================= */
var S=null, ui={sel:null,filter:"all",out:"update",form:null,saveOk:true,exitFree:{},showHidden:false,exitSig:""};
function freshState(){var t=nowAt().slice(0,10);return {v:1,shift:{date:t,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:1,publishedAt:null,incidents:[]};}
function newBase(){return {prefix:"",number:"",suffix:"",direction:"",conc:[],routeName:"",exit:"",exitKey:"",crossStreet:"",county:"",atms:"",tims:"",icmZone:0};}
function newConc(){return {prefix:"",number:"",suffix:"",direction:"",tims:""};}
function addEventTo(inc,type,at,patch,text){var e={id:uid(),type:type,at:at,logged:stamp(),patch:patch||{},text:text||""};inc.events.push(e);return e;}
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
}
var saveTimer=null;
function save(){
  clearTimeout(saveTimer);
  saveTimer=setTimeout(saveNow,150);
}
function saveNow(){
  {
    try{localStorage.setItem(STORE_KEY,JSON.stringify(S));ui.saveOk=true;var d=new Date();$("#savemsg").className="";$("#savemsg").textContent="Saved "+pad(d.getHours())+":"+pad(d.getMinutes())+":"+pad(d.getSeconds());}
    catch(e){ui.saveOk=false;$("#savemsg").className="bad";$("#savemsg").textContent="NOT SAVED: browser storage unavailable. Use Export.";}
  }
}
window.addEventListener("pagehide",function(){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;saveNow();}});

