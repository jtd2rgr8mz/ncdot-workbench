/* ======================= exit lookup (from the exit-list snapshot) ======================= */
var IDX=JSON.parse($("#exit-index").textContent);
function routeKey(r){
  if(!r.number)return null;
  if(r.prefix===INTERSTATE_PREFIX){var k="I-"+parseInt(r.number,10);if(r.suffix==="BUS")k+=" BUS";return k;}
  return liveExitKey(r);
}
/* ---- exits of US and NC routes (18 Dec 2026, Austin: "Exits are still not populating for like US-1 N or S") ----
   The stored exit list (data/exit_index.json) holds interstates only, so a US or NC freeway (US 1, US 64, NC 540 ...) had
   no exit list at all. Their exits are read from NCDOT's exit table (NCDOT_HighwayExitsER on ArcGIS Online, Q3 2022 data)
   the first time a route is entered, and kept in this browser, so the list is there offline afterwards. A route's key names
   NCDOT's qualifier the way the interstate keys do ("US-1", "US-70 BUS", "NC-540": a toll road or expressway is the
   numbered route itself). IDX.live marks the keys that came this way: such a list is NCDOT's signed exits, not a complete
   account of the route (a US route also has counties and crossings with no exit), so it never narrows the county list
   and never fills an exit in from the county alone. */
var QUAL_KEY={"1":" ALT","2":" BYP","5":"E","6":"W","7":" CONN","8":" TRK","9":" BUS"};
function liveExitKey(r){
  var q=routeQualifier(r.suffix);
  if(!/^(US|NC)$/.test(r.prefix||"")||!r.number||q==null)return null;
  return r.prefix+"-"+parseInt(r.number,10)+(QUAL_KEY[q]||"");
}
IDX.live={};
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
  /* an interstate always has an exit list; a US or NC route has one only where NCDOT's exit table lists exits on it */
  var out=[];[inc.base].concat(inc.base.conc).forEach(function(r){var k=routeKey(r);if(k&&(r.prefix===INTERSTATE_PREFIX||(IDX.routes[k]||[]).length))out.push({key:k,r:r});});return out;
}
function travelOf(r){var m=/^(North|South|East|West)/.exec(r.direction||"");return m?m[1].charAt(0):"";}
function axisOf(d){return (d==="N"||d==="S")?"NS":"EW";}
var DIRLET={north:"N",south:"S",east:"E",west:"W"}, DIRWORD={N:"northbound",S:"southbound",E:"eastbound",W:"westbound"};
/* ---- exit-list notes: movement evidence kept apart from context (14 Dec 2026) ----
   A note in the exit list mixes several kinds of statement. Only one kind may hide an exit: a movement on the route itself,
   in a wording whose meaning is certain (which directions of travel on the route have an exit here). Everything else is
   context, shown beside the chosen exit and never used to classify it: connected roads and destinations (with their
   directions), signing (current and former), history, construction and opening dates, and the interchange's form. A clause
   that speaks of movements in a wording not recognised is flagged as incomplete movement data, never guessed from, and a
   note cut short in the stored exit list says so. Every clause keeps its source text. */
var NOTE_KINDS=[["movement","Movements on this route"],["connected","Connected roads and destinations"],["signing","Signing"],["history","History"],
  ["construction","Construction and openings"],["facility","Interchange"],["other","Other notes"],["incomplete","Movement data incomplete (not used)"],["contradicted","Contradicted by NCDOT road data (not used)"],["cut","Note cut short"]];
/* movement clauses that NCDOT's own road data contradicts, keyed route|exit|county; live NCDOT data wins over the exit list.
   Read 14 Dec 2026 in Austin's desktop browser, NCDOT_StateMaintainedRoadsQtr: the ramps named for the exit, their direction of
   travel (Direction OI = drawn in the direction of travel) and the I-85 carriageway each one leaves or joins. */
var NOTE_NCDOT={"I-85|174A|Durham":{clause:"southbound exit and northbound entrance",why:"NCDOT has an exit ramp from I-85 northbound for this exit, “Hillandale I85 N Exit 174a” (RouteID 80002348032), besides “Hillandale I85 S Exit 174a”; both directions have an exit"}};
var NOTE_CUT=90;   /* the stored exit list (data/exit_index.json) keeps 90 characters of a note */
var MOVE_WORDS=/\b(north|south|east|west)bound\b|\b(exit|entrance|access|ramp)s?\b.*\b(north|south|east|west)(bound)?\b|\b(north|south|east|west)(bound)?\b.*\b(exit|entrance|access|ramp)s?\b/;
function noteClauses(note){
  var out=[];
  String(note||"").split(";").forEach(function(p){
    p.split(/(?<!\b(?:Bus|Alt|Byp|Conn|St|Rd|Ave|Blvd|Dr|Pkwy|Hwy|Jr|Sr|Gov|Mt|Ft|U\.S|[A-Z]))\.\s+(?=[A-Z])/).forEach(function(q){
      q.split(/ (?=(?:North|South|East|West)bound |(?:Formerly|Former|Opened|Signed|Leads to|Will|Was) )/).forEach(function(c){c=c.trim();if(c)out.push(c);});
    });
  });
  return out;
}
/* a movement on the route, in one of these wordings only:
   "<d> exit(s)", "<d> exit only", "<d> exit and entrance only", "<d> exit(s) and <other d> (left) entrance (only)":
     exits only for <d>;  "no <d> exit": no exit for <d>;
   "<d> exit and entrance", "<d> entrance and exit", "<d> left exit", "left exit <d>", "<d> exit is a left exit":
     <d> has an exit, the other direction is not described;  "no <d> entrance", "<d> entrance": entrances only, no exit fact */
function noteMovement(c){
  var l=c.toLowerCase().replace(/[.\s]+$/,""), D="(north|south|east|west)bound", m;
  function mk(d,o){return Object.assign({dir:DIRLET[d]},o);}
  if((m=new RegExp("^no "+D+" exit$").exec(l)))return mk(m[1],{none:true});
  if((m=new RegExp("^no "+D+" entrance$").exec(l)))return mk(m[1],{entrance:true});
  if((m=new RegExp("^"+D+" exits? and "+D+" (?:left )?entrance(?: only)?$").exec(l))){
    if(m[1]===m[2]||axisOf(DIRLET[m[1]])!==axisOf(DIRLET[m[2]]))return null;
    return mk(m[1],{only:true});
  }
  if((m=new RegExp("^"+D+" (?:exits?|exit only|exit and entrance only)$").exec(l)))return mk(m[1],{only:true});
  if((m=new RegExp("^"+D+" (?:exit and entrance|entrance and exit|left exit|exit is a left exit)$").exec(l))||(m=new RegExp("^left exit "+D+"$").exec(l)))return mk(m[1],{has:true});
  if((m=new RegExp("^"+D+" (?:left )?entrance$").exec(l)))return mk(m[1],{entrance:true});
  return null;
}
function classifyClause(c){
  var l=c.toLowerCase(), opened=/^(.*?)\s+(?:re)?opened\b.*$/.exec(l), mv;
  if(/\b(former|formerly|previously|was|were|permanently closed|renumbered|replaced by|known as)\b/.test(l))return {kind:"history"};
  if(/\bsigned\b|\bsignage\b|\bsigning\b|\bmileage\b|\bexit numbers? (?:based|follow)|\bexit numbered\b|\bno exit number\b|\bunnumbered\b/.test(l))return {kind:"signing"};
  if(/^exits? [0-9][0-9a-z]* (north|south|east|west)bound\b/.test(l))return {kind:"signing"};   /* exit numbers per direction */
  if(/^(north|south|east|west)bound access\b|\baccess is via\b|\bis part of exit\b|\bshared with exit\b/.test(l))return {kind:"incomplete"};   /* the route's own movements, in wordings whose effect on the exit is not certain */
  if(/\bhov|\btoll lanes\b/.test(l)&&MOVE_WORDS.test(l))return {kind:"facility"};   /* movements of managed lanes, not of the general lanes */
  if((mv=noteMovement(c)))return {kind:"movement",mv:mv};
  if(opened&&(mv=noteMovement(opened[1]))){if(mv.only){mv.only=false;mv.has=true;}return {kind:"movement",mv:mv,also:"construction"};}   /* an opening says that exit exists now, not that the other direction has none */
  if(/\b(opened|reopened|future|funded|unfunded|under construction|planned|proposed|to be converted|will be|will become|completed?|completion|contract|let in|let march|scheduled|construction|expected|reconfigured|converted|rebuilt|upgraded?|realign)\b/.test(l))return MOVE_WORDS.test(l)?{kind:"construction",also:"incomplete"}:{kind:"construction"};
  if(MOVE_WORDS.test(l)&&!/\b(i|us|nc|sr)[ -]?\d|\bvia\b|\bfrom\b|\bonto\b|\bto\b/.test(l))return {kind:"incomplete"};
  if(/\b(i|us|nc|sr)[ -]?\d|\bto\b|\bterminus\b|\bend of\b|\boverlap\b|\bconcurrency\b|\baccess\b|\bleads to\b|\bcontinues\b|\bcontinuation\b|\bconnector\b|\bvia\b|\bentrance\b/.test(l))return {kind:"connected"};
  if(MOVE_WORDS.test(l))return {kind:"incomplete"};
  if(/interchange|\bddi\b|cloverleaf|clover|parclo|c\/d|collector|left exit|roundabout|single-point|stack|trumpet|turbine|diamond|hybrid|semi-directional|interstate standards|widened|lanes/.test(l))return {kind:"facility"};
  return {kind:"other"};
}
/* every clause of a note with its kind; t (N, S, E, W or "") moves a movement on the other axis from the direction of
   travel to the connected roads: the route does not travel that way here, so it is a connected road's direction */
function classifyNote(note,t,key){
  var bad=key&&NOTE_NCDOT[key];
  var out=noteClauses(note).map(function(c){var k=classifyClause(c);k.text=c;
    if(k.kind==="movement"&&bad&&c.toLowerCase()===bad.clause){k.kind="contradicted";k.why=bad.why;}
    if(k.kind==="movement"&&t&&axisOf(k.mv.dir)!==axisOf(t)){k.kind="connected";k.otherAxis=true;}
    return k;});
  var s=String(note||"");   /* the length before trimming: a cut can end on a space */
  if(s.length>=NOTE_CUT&&!/[.)]$/.test(s.trim()))out.push({kind:"cut",text:"the stored exit list keeps the first "+NOTE_CUT+" characters of this note; the rest is not known here"});
  return out;
}
function noteHides(note,t,key){   /* only movements on the route itself, on the axis of the direction of travel; context never hides */
  if(!note||!t)return "";
  var hide=false, has=false;
  classifyNote(note,t,key).forEach(function(k){
    if(k.kind!=="movement")return; var v=k.mv;
    if((v.only&&v.dir!==t)||(v.none&&v.dir===t))hide=true;
    if((v.only||v.has)&&v.dir===t)has=true;
  });
  return hide&&!has?"no exit for this direction of travel":"";   /* notes that disagree hide nothing */
}
/* the notes of the chosen exit, grouped by kind, for the exit cell */
function exitNotesHtml(inc){
  var rows=lookupExit(inc).filter(function(m){return m.row[5];}); if(!rows.length)return "";
  var t="";routePairs(inc).forEach(function(p){if(!t)t=travelOf(p.r);});
  return rows.map(function(m){
    var ks=classifyNote(m.row[5],m.shared&&t?(t==="N"||t==="E"?"N":"S"):t,m.route+"|"+m.row[0]+"|"+m.row[2]), h="";
    NOTE_KINDS.forEach(function(kd){
      var list=ks.filter(function(k){return k.kind===kd[0]||(k.also===kd[0]);}); if(!list.length)return;
      h+="<div class='exitNote exitNote-"+kd[0]+"'><b>"+esc(kd[1])+":</b> "+list.map(function(k){
        var x=esc(k.text);
        if(k.why)x+=" <i>("+esc(k.why)+")</i>";
        if(k.otherAxis)x+=" <i>(a direction this route does not travel here)</i>";
        if(k.kind==="movement"&&kd[0]==="movement")x+=" <i>("+esc(k.mv.only?"exits only for "+DIRWORD[k.mv.dir]+" travel":k.mv.none?"no exit for "+DIRWORD[k.mv.dir]+" travel":k.mv.has?DIRWORD[k.mv.dir]+" travel has an exit":"an entrance; says nothing of exits")+")</i>";
        return x;}).join(" · ")+"</div>";
    });
    return h?"<div class='hintText exitNotes' data-exit-notes='"+esc(m.route+"|"+m.row[0]+"|"+m.row[2])+"'>Exit "+esc(m.row[0])+" on "+esc(m.route)+(m.row[2]?" ("+esc(m.row[2])+")":"")+", exit-list note:"+h+"</div>":"";
  }).join("");
}
function buildExitGroups(inc){
  var groups=[],hidden=0,cur=String(inc.base.exit||"").trim().toUpperCase();
  function add(route,label,rows,t){
    var items=rows.map(function(r){
      var why=isBadRow(r)?"closed or unopened":noteHides(r[5],t,route+"|"+r[0]+"|"+r[2]);
      var val=route+"|"+r[0]+"|"+r[2];
      var isCur=cur&&String(r[0]).toUpperCase()===cur&&(!inc.base.exitKey||inc.base.exitKey===route+"|"+r[2]);
      return {val:val,route:route,exit:r[0],mile:r[1],county:r[2],loc:exitCross(r)||r[3]||"",full:[r[4],r[3]].filter(Boolean).join(" · "),hidden:why,isCur:isCur};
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

