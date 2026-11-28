/* ======================= time handling ======================= */
function parseHM(str){   // same rules as the template's TimeVector.parseTimeString
  var d=digits(str); if(!d.length) return null;
  var h=0,m=0;
  if(d.length<=2){h=parseInt(d,10);}
  else if(d.length===3){h=parseInt(d.slice(0,1),10);m=parseInt(d.slice(1,3),10);}
  else{h=parseInt(d.slice(0,2),10);m=parseInt(d.slice(2,4),10);}
  if(m>=60){m-=60;h+=1;} if(h>=24){h%=24;}
  var ap=String(str).replace(/[^AaPp]/g,"").toUpperCase();
  if(h<12&&ap.indexOf("P")>=0)h+=12; else if(h===12&&ap.indexOf("A")>=0)h=0;
  return {h:h,m:m};
}
function fmtHM(h,m,use24){
  if(use24)return pad(h)+":"+pad(m);
  var hh=h===0?12:(h>12?h-12:h);return hh+":"+pad(m)+" "+(h<12?"AM":"PM");
}
function dtParts(at){return {y:+at.slice(0,4),mo:+at.slice(5,7),d:+at.slice(8,10),h:+at.slice(11,13),mi:+at.slice(14,16)};}
function dtToDate(at){var p=dtParts(at);return new Date(p.y,p.mo-1,p.d,p.h,p.mi);}
function dateToDt(dt){return dt.getFullYear()+"-"+pad(dt.getMonth()+1)+"-"+pad(dt.getDate())+"T"+pad(dt.getHours())+":"+pad(dt.getMinutes());}
function addDays(dateStr,n){var p=dateStr.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]+n);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
function nowAt(){return dateToDt(new Date());}
function stamp(){return new Date().toISOString();}   // full-precision, sortable: when an entry was logged / the update was published
function stampTime(x){var d=new Date(x);return fmtHM(d.getHours(),d.getMinutes(),S.fmt24);}
function stampDate(x){return dateToDt(new Date(x)).slice(0,10);}
function atTime(at,use24){var p=dtParts(at);return fmtHM(p.h,p.mi,use24);}
function minutesBetween(a,b){return Math.round((dtToDate(b)-dtToDate(a))/60000);}
function durationText(min){   // same wording as the template's toDuration
  if(min<0)return ERROR_STRING; var h=Math.floor(min/60),m=min%60;
  var hs=h===0?"":(h===1?"1 hour":h+" hours"), ms=m===0?"":(m===1?"1 minute":m+" minutes");
  var out=hs+(hs&&ms?" ":"")+ms; return out===""?ERROR_STRING:out;
}

