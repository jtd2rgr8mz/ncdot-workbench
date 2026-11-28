/* ======================= exit lookup (from the exit-list snapshot) ======================= */
var IDX=JSON.parse($("#exit-index").textContent);
function routeKey(r){if(r.prefix!==INTERSTATE_PREFIX||!r.number)return null;var k="I-"+parseInt(r.number,10);if(r.suffix==="BUS")k+=" BUS";return k;}
function isBadRow(row){var f=row[6]||"";return f.indexOf("c")>=0||f.indexOf("u")>=0;}
/* Rows that match the typed exit on the route itself AND in a shared stretch (I-40 exit 131 vs I-85 exit 131) are both returned;
   a stored exitKey (route|county) picks one. (Fix for the 2026-11-05 finding: closed I-40 rows 131 and 153 hid the real I-85 exits.) */
function lookupExit(inc){
  var ex=String(inc.base.exit||"").trim().toUpperCase(); if(!ex)return [];
  var out=[],keys=[routeKey(inc.base)].concat(inc.base.conc.map(routeKey)).filter(Boolean);
  keys.forEach(function(key){
    function scan(k,shared){
      (IDX.routes[k]||[]).forEach(function(r){
        var rx=r[0].toUpperCase(), same=rx===ex, base=/^\d+$/.test(ex)&&rx.replace(/[^0-9]/g,"")===ex&&/^\d+[A-Z\-]*$/.test(rx);
        if(same||base){out.push({route:k,shared:shared,row:r});}
      });
    }
    scan(key,false);
    var ov=IDX.overlap[key];
    if(ov){var n=parseInt(digits(ex),10);if(n>=+ov.from&&n<=+ov.to)scan(ov.route,true);}
  });
  if(inc.base.exitKey){var f=out.filter(function(m){return (m.route+"|"+m.row[2])===inc.base.exitKey;});if(f.length)out=f;}
  return out;
}
/* ---- exit list in travel order, narrowed by direction of travel ---- */
function routePairs(inc){
  var out=[];[inc.base].concat(inc.base.conc).forEach(function(r){var k=routeKey(r);if(k)out.push({key:k,r:r});});return out;
}
function travelOf(r){var m=/^(North|South|East|West)/.exec(r.direction||"");return m?m[1].charAt(0):"";}
function axisOf(d){return (d==="N"||d==="S")?"NS":"EW";}
var DIRLET={north:"N",south:"S",east:"E",west:"W"};
function noteHides(note,t){   // four wordings only; a note on the other axis from the direction of travel hides nothing
  if(!note||!t)return "";
  var reason="";
  String(note).toLowerCase().split(";").forEach(function(p){
    p=p.trim(); var m,d;
    if((m=/^(north|south|east|west)bound exit and (?:north|south|east|west)bound entrance(?: only)?$/.exec(p))||(m=/^(north|south|east|west)bound exit and entrance only$/.exec(p))||(m=/^(north|south|east|west)bound exit$/.exec(p))){
      d=DIRLET[m[1]]; if(axisOf(d)===axisOf(t)&&d!==t)reason="no exit for this direction of travel";
    }else if((m=/^no (north|south|east|west)bound exit$/.exec(p))){
      d=DIRLET[m[1]]; if(axisOf(d)===axisOf(t)&&d===t)reason="no exit for this direction of travel";
    }
  });
  return reason;
}
function buildExitGroups(inc){
  var groups=[],hidden=0,cur=String(inc.base.exit||"").trim().toUpperCase();
  function add(route,label,rows,t){
    var items=rows.map(function(r){
      var why=isBadRow(r)?"closed or unopened":noteHides(r[5],t);
      var val=route+"|"+r[0]+"|"+r[2];
      var isCur=cur&&String(r[0]).toUpperCase()===cur&&(!inc.base.exitKey||inc.base.exitKey===route+"|"+r[2]);
      return {val:val,route:route,exit:r[0],mile:r[1],county:r[2],loc:r[3]||r[4]||"",hidden:why,isCur:isCur};
    });
    if(t&&(t==="S"||t==="W"))items.reverse();
    groups.push({label:label,items:items});
  }
  routePairs(inc).forEach(function(p){
    var t=travelOf(p.r);
    add(p.key,p.key,IDX.routes[p.key]||[],t);
    var ov=IDX.overlap[p.key];
    if(ov){
      var rows=(IDX.routes[ov.route]||[]).filter(function(r){var n=parseInt(digits(r[0]),10);return n>=+ov.from&&n<=+ov.to;});
      add(ov.route,ov.route+" exits shared with "+p.key+" (I-85 numbering)",rows,t?(t==="N"||t==="E"?"N":"S"):"");
    }
  });
  groups.forEach(function(g){g.items.forEach(function(it){if(it.hidden&&!it.isCur)hidden++;});});
  return {groups:groups,hidden:hidden};
}
function exitSig(inc){
  var pairs=routePairs(inc);
  return pairs.map(function(p){return p.key+":"+(p.r.direction||"");}).join(",")+"|"+ui.showHidden+"|"+(ui.exitFree[inc.id]?1:0)+"|"+(pairs.length?"s":"t");
}
function exitBoxHtml(inc){
  var pairs=routePairs(inc), b=inc.base;
  var txt="<input data-b='exit' data-f='exit' class='w-exit' maxlength='5' placeholder='optional' value='"+esc(b.exit)+"'>";
  if(!pairs.length)return "<span class='exbox'>"+txt+"</span>";
  if(ui.exitFree[inc.id])return "<span class='exbox'>"+txt+" <button class='btn sm' data-act='exitList' type='button'>choose from list</button></span>";
  var g=buildExitGroups(inc), found=false, h="<span class='exbox'><select data-exit='1' data-f='exit'><option value=''>(exit)</option>";
  g.groups.forEach(function(gr){
    var opts="";
    gr.items.forEach(function(it){
      if(it.hidden&&!ui.showHidden&&!it.isCur)return;
      var sel=it.isCur&&!found; if(sel)found=true;
      var lab="Exit "+it.exit+" · MM "+(it.mile||"?")+" · "+String(it.loc).slice(0,42)+(it.county?" ("+it.county+")":"")+(it.hidden?" ["+it.hidden+"]":"");
      opts+="<option value='"+esc(it.val)+"'"+(sel?" selected":"")+">"+esc(lab)+"</option>";
    });
    if(opts)h+="<optgroup label='"+esc(gr.label)+"'>"+opts+"</optgroup>";
  });
  if(b.exit&&!found)h+="<option value='__keep' selected>"+esc(b.exit)+" (not in list)</option>";
  h+="<option value='__other'>Other exit… (type it)</option></select>";
  if(g.hidden||ui.showHidden)h+=" <label class='hint'><input type='checkbox' data-act='toggleHidden' "+(ui.showHidden?"checked":"")+"> show "+g.hidden+" hidden (closed, unopened, or no exit for this direction)</label>";
  return h+"</span>";
}
function syncExit(inc){
  var sig=exitSig(inc), box=$("#exitBox");
  if(box&&ui.exitSig!==sig){box.innerHTML=exitBoxHtml(inc);ui.exitSig=sig;}
  var cs=$("#ident [data-b=county]"); if(cs&&cs.value!==(inc.base.county||""))cs.value=inc.base.county||"";
}

