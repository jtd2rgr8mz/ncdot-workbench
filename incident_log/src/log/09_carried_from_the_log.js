/* ======================= carried from the log ======================= */
function statusChip(st){var lab={none:"no start",active:"Active",reopened:"Lanes reopened",cleared:"Cleared"}[st.status];return "<span class='chip "+st.status+"'>"+lab+"</span>";}
function deleteIncident(inc){
  var snap=JSON.stringify(S), n=inc.n;
  S.incidents=S.incidents.filter(function(x){return x!==inc;});ui.sel=null;ui.form=null;save();renderList();renderDetail();renderOutput();
  undoable("Incident #"+n+" deleted with its whole chronology.",snap);
}

function selectHtml(name,opts,val,extra){return "<select data-b='"+name+"' data-f='"+name+"' "+(extra||"")+">"+opts.map(function(o,i){var v=i===0?"":o;return "<option value='"+esc(v)+"'"+(v===val?" selected":"")+(opts===DETECTION_SOURCES&&DETECTION_HELP[o]?" title='"+esc(DETECTION_HELP[o])+"'":"")+">"+esc(o)+"</option>";}).join("")+"</select>";}
function routeFields(r,tag){
  return selectHtml(tag+"prefix",ROUTE_PREFIXES,r.prefix)+" <input data-b='"+tag+"number' data-f='"+tag+"number' class='w-num' type='number' min='1' max='9999' placeholder='road #' value='"+esc(r.number)+"'> "+
    selectHtml(tag+"suffix",ROUTE_SUFFIXES,r.suffix)+" "+dirSelectHtml(tag,r);
}
function getPath(b,path){var m=/^c(\d+)\.(.+)$/.exec(path);return m?b.conc[+m[1]][m[2]]:b[path];}
function setPath(b,path,v){var m=/^c(\d+)\.(.+)$/.exec(path);if(m)b.conc[+m[1]][m[2]]=v;else b[path]=v;}
function startEvent(inc){var d=inc.events.filter(function(e){return e.type==="detected";});d.sort(function(a,b){return a.at<b.at?-1:a.at>b.at?1:0;});return d[0]||null;}
function currentInc(){return S.incidents.filter(function(i){return i.id===ui.sel;})[0]||null;}

function keysFor(inc){return [routeKey(inc.base)].concat(inc.base.conc.map(routeKey)).filter(Boolean);}

