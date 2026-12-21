/* ---- location in words (20 Dec 2026, Austin: "allowing users (operators) to search by natural language to a degree. Like
   'US-1 S at Tryon Road' or 'on US-1 heading towards Tryon Road'") ----
   One box above the log reads a location as an operator would say it and fills a new entry's own fields: route (and a dual
   route after "/"), direction, county, exit, cross street. Nothing else is derived here: the exit comes from the cross street
   through the same match the cross street field uses (autofill), so it is filled only where one listed exit fits. A fixed
   grammar, not a language model: the same words always give the same fields, offline, and every field it fills is said
   under the entry. What the words leave open stays open: "heading towards Tryon Road" names no direction, so none is set
   (route evidence, not a guess; ways-of-working rule on incomplete data).
   Words read:
     route      I-40, I 40, I40, Interstate 40, US-1, US 1, U.S. 1, NC-54, SR 1010; suffix BUS/Business, BYP/Bypass, ALT, CONN,
                TRK/Truck, TOLL, EXP; US 19E / 19W. A second route after "/" or "&" is the dual route.
     direction  North, NB, northbound, N (only right after the route) ... Inner/Outer Loop, both directions, inbound, outbound;
                "heading south" too.
     position   at, @, near, by; approaching, before, prior to, heading/going towards, towards, to; past, after, beyond;
                between X and Y; from X to/towards Y.
     exit, MM   "exit 98A", "MM 293", "mile marker 293", "milepost 293.4".
     county     "in Wake County", "Wake Co".
   "From X towards Y" on an interstate also gives the direction, from the order of the two exits in the exit list (exit
   numbers rise northbound or eastbound, the same rule the exit list's travel order uses; I-26 too, whose numbers rise from
   Madison County, exit 3, to Polk County, exit 67, eastbound); not on the loops or a US or NC route, where the order is said
   and the direction left to the operator. */
var WORDS={}, WORDS_WAIT={};
var W_PREFIX={interstate:"I-",i:"I-",us:"US",nc:"NC",sr:"SR"};
var W_SUFFIX={bus:"BUS",business:"BUS",byp:"BYP",bypass:"BYP",alt:"ALT",alternate:"ALT",conn:"CONN",connector:"CONN",trk:"TRK",truck:"TRK",toll:"TOLL",exp:"EXP",expressway:"EXP"};
var W_DIR={n:"North",nb:"North",north:"North",northbound:"North",s:"South",sb:"South",south:"South",southbound:"South",
  e:"East",eb:"East",east:"East",eastbound:"East",w:"West",wb:"West",west:"West",westbound:"West"};
var W_TOK=[
  ["route",/^(interstate|i|u\.?\s?s\.?|us|nc|sr)\s*-?\s*(\d{1,4})([ew](?![a-z0-9]))?(?![a-z0-9]|\.\d)(?:[\s-]+(bus(?:iness)?|byp(?:ass)?|alt(?:ernate)?|conn(?:ector)?|trk|truck|toll|exp(?:ressway)?)(?![a-z]))?/i],
  ["exit",/^exit\s*#?\s*(\d{1,3}[a-d]?)(?![a-z0-9])/i],
  ["mm",/^(?:mm|mile\s*marker|mile\s*post|milepost|mp)\s*#?\s*(\d{1,3}(?:\.\d+)?)(?![0-9])/i],
  ["dir",/^(?:(?:heading|going|traveling|travelling|headed)\s+)?(north|south|east|west)\s*bound(?![a-z])/i],
  ["dir",/^(nb|sb|eb|wb)(?![a-z0-9])/i],
  ["dir",/^(?:(?:heading|going|traveling|travelling|headed)\s+)(north|south|east|west)(?![a-z])/i],
  ["loop",/^(inner|outer)(?:\s+loop)?(?![a-z])/i],
  ["loop",/^(?:in\s+)?(both)\s+(?:directions|ways)(?![a-z])/i],
  ["loop",/^(inbound|outbound)(?![a-z])/i],
  ["rel",/^(?:just\s+)?(?:(at|@|near|by)|(approaching|before|prior\s+to|(?:heading|going|traveling|travelling|headed)\s+(?:towards?|to)|towards?)|(past|after|beyond)|(between)|(from)|(and|to))(?![a-z])/i],
  ["on",/^(?:on|along)(?![a-z])/i]
];
function wordsCounty(text){   /* "in Wake County", "Wake Co.", "New Hanover county": the county named, and the text without it */
  var names=COUNTY.items.slice(1), m, out={county:"",text:text};
  var re=/(?:\bin\s+)?\b([A-Za-z][A-Za-z .']*?)\s+(?:county|co\.?)(?![a-z])/ig;
  while((m=re.exec(text))){
    var w=m[1].trim().split(/\s+/), hit="";
    for(var k=Math.max(0,w.length-2);k<w.length&&!hit;k++){var cand=w.slice(k).join(" ").toLowerCase();names.forEach(function(n){if(n.toLowerCase()===cand)hit=n;});}
    if(hit){
      var drop=m[0].slice(m[0].toLowerCase().lastIndexOf(hit.toLowerCase())), at=m.index+m[0].length-drop.length, pre=text.slice(0,at).replace(/\bin\s*$/i,"");
      out={county:hit,text:(pre+" "+text.slice(m.index+m[0].length)).replace(/\s+/g," ").trim()};break;
    }
  }
  return out;
}
function readLocationWords(text){
  var r={text:String(text||"").trim(),routes:[],direction:"",county:"",exit:"",mm:"",places:[],from:"",unread:[]};
  var c=wordsCounty(r.text); r.county=c.county;
  var s=c.text, i=0, ctx="subject", lastRoute=false, joinNext=false, place=null, rel="";
  function close(){if(place){place.text=place.text.replace(/^[\s,;.\-–()]+|[\s,;.\-–()]+$/g,"").replace(/^the\s+/i,"");if(place.text)r.places.push(place);}place=null;}
  function open(kind){close();place={rel:kind,text:""};}
  while(i<s.length){
    var rest=s.slice(i), ws=/^[\s,;]+/.exec(rest); if(ws){i+=ws[0].length;if(/[,;]/.test(ws[0])&&place&&place.text){close();ctx="after";}continue;}
    if(/^[\/&]/.test(rest)&&lastRoute&&ctx==="subject"){joinNext=true;i++;continue;}
    var hit=null;
    for(var k=0;k<W_TOK.length&&!hit;k++){var m=W_TOK[k][1].exec(rest);if(m)hit={kind:W_TOK[k][0],m:m};}
    /* a single letter after the route is its direction ("US-1 S"); anywhere else it is a word of a name ("S Saunders St") */
    if(!hit&&lastRoute&&ctx==="subject"){var d1=/^([nsew])(?![a-z0-9'])\.?/i.exec(rest);if(d1)hit={kind:"dir",m:d1};}
    if(!hit&&ctx==="subject"&&!place){var d2=/^(north|south|east|west)(?![a-z])/i.exec(rest);if(d2&&r.routes.length)hit={kind:"dir",m:d2};}
    if(hit&&place&&place.text&&(hit.kind==="dir"&&!/bound|^[ns]b|^[ew]b|heading|going|travel|headed/i.test(hit.m[0])||hit.kind==="loop"&&!/loop|both|bound/i.test(hit.m[0])))hit=null;   /* inside a name: "West Street", "Inner Banks Rd" */
    if(hit&&hit.kind==="rel"&&hit.m[6]&&!(place&&(place.rel==="between"||place.rel==="from")))hit=hit.m[6].toLowerCase()==="to"?{kind:"rel",m:hit.m,as:"before"}:null;   /* "and", "to" join only after between / from */
    if(!hit){   /* a word of a name */
      var w=/^[^\s,;]+/.exec(rest)[0];
      if(!place)open(rel||"at");
      if(place)place.text+=(place.text?" ":"")+w; else r.unread.push(w);
      lastRoute=false; i+=w.length; continue;
    }
    var m=hit.m; i+=m[0].length;
    if(hit.kind==="route"){
      var pre=W_PREFIX[m[1].toLowerCase().replace(/[.\s]/g,"")], ro={prefix:pre,number:String(parseInt(m[2],10)),suffix:"",direction:""};
      if(m[3]){if(ro.number==="19"&&pre==="US")ro.suffix=m[3].toUpperCase();else ro.direction=W_DIR[m[3].toLowerCase()];}
      if(m[4])ro.suffix=W_SUFFIX[m[4].toLowerCase()]||ro.suffix;
      if(place||ctx!=="subject"){if(!place)open(rel||"at");place.text+=(place.text?" ":"")+m[0].replace(/\s+/g," ");lastRoute=false;continue;}
      if(r.routes.length&&!joinNext){open("at");place.text=m[0];continue;}   /* "I-40 US 70": a second route without "/" is a place */
      r.routes.push(ro); if(ro.direction&&!r.direction)r.direction=ro.direction; joinNext=false; lastRoute=true; continue;
    }
    lastRoute=false;
    if(hit.kind==="on"){close();ctx="subject";rel="";continue;}   /* "Tryon Road on US-1": back to the route */
    if(hit.kind==="exit"){r.exit=m[1].toUpperCase();if(place&&!place.text)place=null;continue;}
    if(hit.kind==="mm"){r.mm=m[1];if(place&&!place.text)place=null;continue;}
    if(hit.kind==="dir"){r.direction=W_DIR[m[1].toLowerCase()];continue;}
    if(hit.kind==="loop"){var lw=m[1].toLowerCase();r.direction=lw==="inner"?"Inner Loop":lw==="outer"?"Outer Loop":lw==="both"?"in Both Directions":lw==="inbound"?"Inbound":"Outbound";continue;}
    /* a position word */
    var kind=hit.as||(m[1]?"at":m[2]?"before":m[3]?"past":m[4]?"between":m[5]?"from":"before");
    if(kind==="before"&&place&&place.rel==="from"&&place.text){r.from=place.text;open("before");ctx="place";continue;}
    if(m[6]&&place&&place.rel==="between"&&place.text){place.text+=" and";continue;}
    open(kind); rel=kind; ctx="place";
  }
  close();
  r.places=r.places.filter(function(p){return p.rel!=="from"||(r.from=r.from||p.text,false);});
  return r;
}
function wordsSummary(r){   /* how the words were read, in the order an operator says them */
  var a=[];
  r.routes.forEach(function(ro,k){a.push((k?"dual route ":"")+ro.prefix+(/-$/.test(ro.prefix)?"":" ")+ro.number+suffixText(ro.suffix));});
  a.push(r.direction?r.direction:"no direction stated");
  if(r.exit)a.push("Exit "+r.exit);
  if(r.mm)a.push("MM "+r.mm);
  if(r.from)a.push("from "+r.from);
  r.places.forEach(function(p){a.push({at:"at",before:"approaching",past:"past",between:"between",from:"from"}[p.rel]+" "+p.text);});
  if(r.county)a.push(r.county+" County");
  return a.join(" · ");
}
/* the exits of the entry's own route whose road matches a name, as list positions (exit numbers rise in the list) */
function wordsExitAt(inc,name){   /* any county: "from" may name a place in the next county; a county the operator chose breaks a tie */
  var k=routeKey(inc.base), rows=(k&&IDX.routes[k])||[];
  function find(county){
    var out=[]; rows.forEach(function(row,ix){if(isBadRow(row))return;if(county&&row[2]&&row[2]!==county)return;if(crossMatches(name,row))out.push({ix:ix,exit:row[0]});});
    return uniq(out.map(function(o){return o.exit;})).length===1?out[0]:null;
  }
  return find("")||(inc.base.county&&!inc.base.countyBy?find(inc.base.county):null);
}
function wordsDirection(inc){   /* "from X towards Y": the order of the two exits on the route */
  var w=WORDS[inc.id]; if(!w||!w.read.from||!w.read.places.length||w.dirDone)return false;
  var b=inc.base, k=routeKey(b); if(!k||!(IDX.routes[k]||[]).length)return false;
  var a=wordsExitAt(inc,w.read.from), z=wordsExitAt(inc,w.read.places[0].text); w.dirDone=true;
  if(!a||!z||a.ix===z.ix){w.notes.push("The order of “"+w.read.from+"” and “"+w.read.places[0].text+"” is not found in the exit list, so the direction is left to you");return true;}
  var rising=z.ix>a.ix, info=dirInfo(b);
  var say="Exit "+a.exit+" to Exit "+z.exit+" is "+(rising?"rising":"falling")+" exit numbers";
  if(info.narrowed){
    var d=info.axis==="EW"?(rising?"East":"West"):(rising?"North":"South");
    if(b.direction&&b.direction!==d){w.notes.push(say+", which is "+d+", but the words say "+b.direction+": check the direction");return true;}
    if(!b.direction){b.direction=d;w.dirBy=true;w.notes.push("Direction "+d+" was filled in by the page: "+say);}
    return true;
  }
  w.notes.push(say+(rising?" (usually northbound or eastbound)":" (usually southbound or westbound)")+"; choose the direction");
  return true;
}
function wordsNotes(inc){var w=WORDS[inc.id];return w?["Read from “"+w.read.text+"”: "+wordsSummary(w.read)].concat(w.notes):[];}
function applyWords(inc,r){
  var b=inc.base, w=WORDS[inc.id]={read:r,notes:[]};
  if(r.routes[0]){var p=r.routes[0];b.prefix=p.prefix;b.number=p.number;b.suffix=p.suffix;}
  r.routes.slice(1).forEach(function(p){var c=newConc();c.prefix=p.prefix;c.number=p.number;c.suffix=p.suffix;c.direction=p.direction||"";b.conc.push(c);});
  if(r.direction)b.direction=r.direction;
  if(r.county){b.county=r.county;b.countyBy="";}
  var pl=r.places[0];
  if(r.exit){b.exit=r.exit;b.exitBy="";fillCross(inc);}
  if(pl){
    if(pl.rel==="between")b.crossStreet="between "+pl.text;
    else {b.crossStreet=pl.text;if(!r.exit)b.crossBy="";}
    if(pl.rel==="before"||pl.rel==="past")w.notes.push((pl.rel==="before"?"Approaching ":"Past ")+pl.text+": the Shift Update says “near” the exit or cross street");
    if(pl.rel==="between")w.notes.push("Between two places: choose the exit nearer the incident");
    if(r.places.length>1)w.notes.push("Only the first place was used; also named: "+r.places.slice(1).map(function(q){return q.text;}).join(", "));
  } else if(r.mm&&!b.crossStreet){b.crossStreet="MM "+r.mm;w.notes.push("Mile marker "+r.mm+" is kept as the cross street; choose the exit");}
  if(r.routes.length&&!r.direction&&!r.from)w.notes.push("The words name no direction; choose it");
  if(r.unread.length)w.notes.push("Not read: "+r.unread.join(" "));
  autofill(inc,true); wordsDirection(inc);
  var k=liveExitKey(b); if(k&&!(IDX.routes[k]||[]).length&&b.crossStreet&&!b.exit){   /* a US or NC route's exits arrive from NCDOT later */
    WORDS_WAIT[inc.id]=true; w.notes.push("The exits of "+routeText({prefix:b.prefix,number:b.number,suffix:b.suffix})+" are read from NCDOT's exit table; the exit is filled when they arrive, if one fits");}
}
function wordsAfterExits(inc){   /* NCDOT's exit list for the route has arrived: the cross street can now find its exit */
  if(!WORDS_WAIT[inc.id])return; delete WORDS_WAIT[inc.id];
  var w=WORDS[inc.id]; if(w)w.notes=w.notes.filter(function(n){return !/^The exits of /.test(n);});   /* they have arrived: the note is no longer true */
  autofill(inc,true); wordsDirection(inc);
}
function fillFromWords(){
  var el=$("#locWords"), text=el.value.trim(), note=$("#locWordsNote"); if(!text){note.textContent="Type a location, such as “US-1 S at Tryon Road”.";return;}
  var r=readLocationWords(text);
  if(!r.routes.length){note.textContent="No route was found in “"+text+"”. Name the route and a place: “I-40 E at Gorman Street”.";return;}
  var inc=makeIncident(); S.incidents.push(inc); applyWords(inc,r); ui.focusTo=null; showNew(inc); touch(true);
  note.textContent="Entry #"+inc.n+": "+wordsSummary(r)+". The page says under the entry what it filled; check it.";
  el.value="";
}
function wordsBoxHtml(){
  return "<div class='pageControls'> <div> <label for='locWords'>Location in words</label> <input type='text' id='locWords' size='48' autocomplete='off' spellcheck='false' "+
    "placeholder='US-1 S at Tryon Road · I-40 E approaching Gorman St · from Ten Ten Rd towards Tryon Rd'> "+
    "<input type='button' class='controlButton small' id='locWordsGo' value='Fill new entry'> <span id='locWordsNote' aria-live='polite'></span> </div> </div> ";
}
document.addEventListener("click",function(e){if(e.target&&e.target.id==="locWordsGo")fillFromWords();});
document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target&&e.target.id==="locWords"){e.preventDefault();fillFromWords();}});
