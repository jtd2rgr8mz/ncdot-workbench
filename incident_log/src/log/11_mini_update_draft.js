/* ======================= Mini-Update draft (SOP 14.3.8, 14.3.9; a starting point, not a finished update) ======================= */
function plain(s){return String(s==null?"":s).replace(/<[^>]+>/g,"");}
function miniDir(d){
  if(!d)return "[direction]";
  if(d==="in Both Directions")return "Both Directions";
  if(d==="Inner Loop")return "Inner"; if(d==="Outer Loop")return "Outer";
  if(d==="Inbound"||d==="Outbound")return "[direction: North, South, East, West or Both Directions]";
  return d;
}
function miniUpdateText(inc){
  var cx=composeIncident(inc,Object.assign({zoneIdx:zoneIndex(inc)},context())), st=cx.state, b=inc.base, z=zoneIndex(inc);
  var icmResp=!!(z&&st.icm.queried);
  var attrs=[]; if(st.cond.fatality)attrs.push("Fatality"); if(st.cond.overturned)attrs.push("Overturned Commercial Vehicle"); if(st.cond.hazmat)attrs.push("HazMat");
  var kind=st.kind==="crash"?"Crash":(st.kind?typeLabel(st.kind):"Incident");
  var head=(icmResp&&/Work Zone/i.test(ICMZ.items[z])?"Work Zone ":"")+kind+(icmResp?" and ICM":"");
  var route=(b.prefix||"[type]")+(/-$/.test(b.prefix||"")?"":" ")+(b.number||"[number]")+(b.suffix?" "+b.suffix:"");
  var subject="Mini-Update: "+attrs.concat([head]).join(", ")+" – "+route+" "+miniDir(b.direction)+" – "+(b.county?b.county+" County":"[county] County");
  var loc=plain(cx.location), lanes=plain(cx.lanesText)+(st.peak&&st.reopenedAt?", reopened at "+atTime(st.reopenedAt,false):""), L=[];
  L.push("SUBJECT");L.push(subject);L.push("");
  L.push("INITIAL MINI-UPDATE (brief; send as soon as it is decided one is needed, within 30 minutes of the trigger)");
  L.push(loc+". "+lanes+" ("+kind.toLowerCase()+(attrs.length?"; "+attrs.join(", ").toLowerCase():"")+"). STOC is responding to this incident and will send additional details in the next Mini-Update.");
  L.push("");
  L.push("FOLLOW-UP OUTLINE (what the log knows)");
  L.push("Location: "+loc);
  L.push("Lanes: "+lanes);
  L.push("Started: "+(st.startAt?atTime(st.startAt,false)+" ("+st.startAt.slice(0,10)+")":"[start time]")+(st.source?", detected via "+st.source:"")+(b.atms?", ATMS U"+b.atms:""));
  L.push("Maximum observed queue: "+(describeQueue(st.maxQueue)||"[queue, in quarter-mile steps]"));
  var cnds=COND.filter(function(c){return st.cond[c[0]]||(c[0]==="imap"&&/IMAP/i.test(st.source));}).map(function(c){return c[1];});
  if(cnds.length)L.push("Conditions: "+cnds.join(", "));
  if(icmResp){L.push("ICM sign plan: "+(st.icm.sign||"[sign plan name]")+"   Signal set: "+(st.icm.signal||"[signal set]")+"   (use the plan name, not individual sign IDs)");}
  L.push("");
  L.push("TIMELINE FROM THIS LOG");
  var prevMini=null;sortedEvents(inc).forEach(function(ev){var lab=atTime(ev.at,false);L.push("  "+(ev.at===prevMini?Array(lab.length+1).join(" "):lab)+"  "+describeEvent(ev));prevMini=ev.at;});
  L.push("");
  L.push("TO ADD BY THE OPERATOR (the log does not hold these)");
  L.push("Reported vs. actual lane status: [how SHP/LE reported it, then what was confirmed, with times]");
  L.push("Response measures and times: [detection, verification and confirmation; IMAP or NCDOT on scene; Special/County Alerts; detours or alternate routes with route instructions]");
  L.push("Coordination: [name, title and Division/Agency of each person contacted]");
  L.push("Obstacles or irregular communication: [or “none”]");
  L.push("ITS devices used: [CCTV, DMS, CMS]   ITS devices needed but not working: [device IDs and why, or “none”]");
  L.push("");
  L.push("Written by: [operator]     Reviewed by: [supervisor or operator]   (required above the signature, SOP 14.1.5)");
  L.push("");
  L.push("REMINDERS (SOP 14.3): send from the STOC account to the Statewide Mini-Update list; send within 30 minutes of a Special Alert or an ICM response; follow up at least hourly up to 4 hours, then every 2 hours, and at the start and end of each shift for multi-day incidents; send a final one when conditions return to normal; reply on the same thread. An incident with a Mini-Update must also appear in the Shift Update.");
  return L.join("\n");
}

