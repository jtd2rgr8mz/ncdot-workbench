// ---------- results out: a text summary to paste into a log, and a JSON file to keep or share ----------
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes()); };
const r5 = p => { const l = ll(p); return [+l[0].toFixed(5), +l[1].toFixed(5)]; };
function resultJSON() { const src = G || SV, s = G ? G.scen : SV.s, out = {app: "NCDOT Detour Workbench", version: VERSION, exported: new Date().toISOString(),
    scenario: {id: s.id, title: s.t, card: s.card, corrected: s.corrected || null, approximate: s.approx || null, routeId: s.rid, lrs: G ? G.lrsShown : SV.s.lrs, position: G ? G.lrsSource : SV.s.lrsSource},
    data: {source: G ? G.source : "saved view", taken: G ? G.taken : "2026-11-02", bridgeCrossings: G ? (G.bridgesRead ? G.bridgeSplits.length : "bridge records not read") : null, areaMiles: src.box / 5280, upstreamMiles: src.up, downstreamMiles: src.down}, incident: r5(src.P)};
  if (G && RESULT) out.courses = RESULT.courses.map((c, i) => ({rank: i + 1, miles: +mi(c.len), turns: c.turns, turnsWithoutCamera: c.unc, signUpstream: !c.ns, sign: c.dms ? c.dms.name : null, exit: c.exitName, rejoin: c.reName, roads: c.mainNames,
    secondaryMiles: +mi(c.sec), legs: c.legs.map(g => ({road: g.nm, miles: +mi(g.L)})), directions: directions(c).map(d => ({step: d.text, miles: d.mi == null ? null : +mi(d.mi), camera: d.turn ? (d.cam ? d.cam.name : null) : undefined})), questions: c.qs.map(q => ({text: q.text, decides: q.dq, camera: q.cam ? q.cam.name : null, cameraFeet: q.cam ? q.cam.ft : null, answer: answerOf(q.id), answeredBy: answeredBy(q.id), evidence: answers.has(q.id) ? null : (G.auto && G.auto.has(q.id) ? G.auto.get(q.id).how : (G.autoNote && G.autoNote.get(q.id)) || null), at: q.p ? r5(q.p) : null})),
    line: c.steps.filter(x => x.e.rf !== 1).flatMap(x => orient(x.e, x.from)).map(r5)}));
  if (G && RESULT) { out.searchLimitReached = !!RESULT.limit; out.questionsLookedUp = autoSummary(); }
  if (G) { const pl = plan(), cam = x => x && {name: x.c.name, location: x.c.descr || null, at: r5(x.c.p)};
    out.plan = {signRule: {routeMiles: SIGN_ROUTE_MI, feedingRoadMiles: SIGN_ADJ_MI, complete: pl.full, routeMilesChecked: pl.upMi, carriagewayEnds: pl.ends, signDataTaken: pl.taken},
      signs: pl.signs.map((x, n) => Object.assign({n: n + 1, name: x.d.name, location: x.d.descr || null, on: x.pos === "route" ? "affected route" : "feeding road"},
        x.pos === "route" ? {milesBeforeIncident: +x.mi.toFixed(2)} : {road: x.road, milesToRoute: +x.mi.toFixed(2), joinsMilesBeforeIncident: +x.joinMi.toFixed(2)}, {facingUnclear: x.unclear, facingNote: x.why || null, at: r5(x.d.p)})),
      cameras: {verify: pl.cams.verify && Object.assign(cam(pl.cams.verify), {feet: pl.cams.verify.ft}), verifyAlso: (pl.cams.also || []).map(x => Object.assign(cam(x), {feet: x.ft})), queue: pl.cams.queue.map(x => Object.assign(cam(x), {milesBeforeIncident: +x.mi.toFixed(2)})),
        downstream: pl.cams.down && Object.assign(cam(pl.cams.down), {milesPastIncident: +pl.cams.down.mi.toFixed(2)}),
        courseTurns: planTurns().map(x => ({n: x.n, camera: x.q.cam ? x.q.cam.name : null, feet: x.q.cam ? x.q.cam.ft : null}))}}; }
  if (QUICK) { const qr = r => r && {miles: +mi(r.ft), legs: qSteps(r).map(l => ({road: l.nm, miles: +mi(l.L)})), line: r.path.flatMap(e => e.pts).map(r5)};
    out.quick = {normalMiles: QUICK.normal ? +mi(QUICK.normal.ft) : null, shortest: qr(QUICK.primary), second: qr(QUICK.alternate)}; }
  if (G && ROUTE.kept.length) out.keptRoutes = ROUTE.kept.map(k => ({name: k.name, stops: k.stops.map(x => ({label: x.label, road: x.road, at: r5(x.p)})), miles: +mi(k.res.ft), throughClosure: k.res.usesClosed, legs: k.res.legs.map(l => ({road: l.nm, miles: +mi(l.L)})),
    turns: k.res.turns.map(t => ({movement: t.from + ": " + t.dir + " onto " + t.to, camera: t.cam ? t.cam.name : null, at: r5(t.p)})), line: k.res.path.flatMap(x => orient(x.e, x.from)).map(r5)}));
  if (G && ROUTE.res && ROUTE.res.path) { const r = ROUTE.res; out.route = {from: nm(ROUTE.a.e), to: nm(ROUTE.b.e), stops: ROUTE.via.map(x => nm(x.e)), miles: +mi(r.ft), throughClosure: r.usesClosed, legs: r.legs.map(l => ({road: l.nm, miles: +mi(l.L)})),
    turns: r.turns.map(t => ({movement: t.from + ": " + t.dir + " onto " + t.to, camera: t.cam ? t.cam.name : null, at: r5(t.p)})), line: r.path.flatMap(x => orient(x.e, x.from)).map(r5)}; }
  return out; }
function summaryText() { const j = resultJSON(), L = [j.scenario.title]; if (j.scenario.corrected) L.push(j.scenario.corrected); if (j.scenario.approximate) L.push(j.scenario.approximate);
  L.push($("status").dataset.base + " · LRS " + j.scenario.lrs + " on " + j.scenario.routeId);
  const legs = a => a.map(l => l.road + " " + l.miles.toFixed(2)).join("; ");
  // the incident flow (1.9.16): the chosen detour as turn-by-turn steps, what is left to answer, the other detours in a line
  // each, then the message signs and cameras; the order an operator reads it out or pastes it into the log
  if ((TAB === "courses" || TAB === "data") && G && RESULT) { const C = RESULT.courses, c = C[SEL], rt = G.routeLabel;
    if (j.searchLimitReached) L.push("Search stopped at its limit; other detours may exist.");
    if (!c) L.push("", "No detour found in the loaded area.");
    else { const jc = j.courses[SEL], open = askedQs(c).filter(q => !answerOf(q.id)), mine = askedQs(c).filter(q => answerOf(q.id));
      L.push("", "Detour" + (C.length > 1 ? " " + (SEL + 1) + " of " + C.length : "") + ": " + (jc.roads.join(" > ") || "ramps only") + ", " + jc.miles.toFixed(2) + " mi, " + jc.turns + " turns (" + jc.turnsWithoutCamera + " without camera), " + (jc.sign ? "sign " + jc.sign : "no sign upstream"));
      directions(c).forEach((d, n) => L.push((n + 1) + ". " + d.text + (d.mi != null ? ", " + mi(d.mi) + " mi" : "") + (d.turn ? (d.cam ? " [camera " + d.cam.name + "]" : " [no camera]") : "")));
      c.acts.forEach(a => L.push(a));
      mine.forEach(q => L.push("Answered " + answerOf(q.id).toUpperCase() + ": " + q.text));
      if (open.length) { L.push("Open questions (" + open.length + "):"); open.forEach(q => L.push("- " + q.text)); }
      if (C.length > 1) { L.push("", "Other detours:"); j.courses.forEach((x, i) => { if (i !== SEL) L.push((i + 1) + ". " + (x.roads.join(" > ") || "ramps only") + ": " + x.miles.toFixed(2) + " mi, " + x.turns + " turns"); }); } }
    const p = j.plan; L.push("", "Message signs: " + p.signRule.routeMiles + " mi on " + rt + ", " + p.signRule.feedingRoadMiles + " mi on feeding roads" + (p.signRule.complete ? "" : " (checked " + p.signRule.routeMilesChecked + " mi and the loaded area only)"));
    p.signs.forEach(x => L.push(x.n + ". " + x.name + (x.location ? " (" + x.location + ")" : "") + ": " + (x.on === "affected route" ? rt + ", " + x.milesBeforeIncident.toFixed(1) + " mi before" : x.road + ", " + x.milesToRoute.toFixed(1) + " mi to " + rt) + (x.facingUnclear ? " [facing unclear" + (x.facingNote ? ": " + x.facingNote : "") + "]" : "")));
    if (!p.signs.length) L.push("None found");
    const cm = p.cameras; L.push("", "Cameras", "Verify: " + (cm.verify ? cm.verify.name + " (" + cm.verify.feet + " ft)" : "none") + ((cm.verifyAlso || []).length ? "; also, equally near: " + cm.verifyAlso.map(x => x.name + " (" + x.feet + " ft)").join("; ") : ""), "Queue: " + (cm.queue.map(x => x.name + " (" + x.milesBeforeIncident.toFixed(1) + " mi)").join("; ") || "none"), "Downstream: " + (cm.downstream ? cm.downstream.name : "none"));
    (j.keptRoutes || []).forEach(k => L.push("", k.name + ": " + k.miles.toFixed(2) + " mi, " + k.turns.length + " turns" + (k.throughClosure ? " (through the closed stretch)" : ""), legs(k.legs))); }
  else if (TAB === "router" && (j.route || j.keptRoutes)) { (j.keptRoutes || []).forEach(k => L.push("", k.name + ": " + k.miles.toFixed(2) + " mi, " + k.turns.length + " turns" + (k.throughClosure ? " (through the closed stretch)" : ""), legs(k.legs)));
    if (j.route) { L.push("", "Route " + j.route.from + (j.route.stops.length ? " via " + j.route.stops.join(", ") : "") + " to " + j.route.to + ": " + j.route.miles.toFixed(2) + " mi, " + j.route.turns.length + " turns" + (j.route.throughClosure ? " (through the closed stretch)" : ""), legs(j.route.legs)); j.route.turns.forEach((t, n) => L.push((n + 1) + ". " + t.movement + (t.camera ? " [" + t.camera + "]" : " [no camera]"))); } }
  else if (TAB !== "quick" && TAB !== "router" && j.courses) { if (j.searchLimitReached) L.push("Search stopped at its limit; list may be incomplete."); j.courses.forEach(c => { L.push("", c.rank + ". " + (c.roads.join(" > ") || "ramps only") + ": " + c.miles.toFixed(2) + " mi, " + c.turns + " turns (" + c.turnsWithoutCamera + " without camera), " + (c.sign ? "sign " + c.sign : "no sign upstream"), "   Exit " + c.exit + "; rejoin " + c.rejoin, "   " + legs(c.legs));
      c.questions.filter(q => q.answer).forEach(q => L.push("   " + q.answer.toUpperCase() + ": " + q.text)); const open = c.questions.filter(q => q.decides && !q.answer).length; if (open) L.push("   " + open + " deciding question" + (open > 1 ? "s" : "") + " open"); }); }
  if ((TAB === "quick" || !G) && j.quick) { if (j.quick.shortest) L.push("", "Shortest: " + j.quick.shortest.miles.toFixed(2) + " mi (normal " + (j.quick.normalMiles ?? "?") + " mi)", legs(j.quick.shortest.legs)); if (j.quick.second) L.push("", "Second: " + j.quick.second.miles.toFixed(2) + " mi", legs(j.quick.second.legs)); }
  return L.join("\n"); }
async function copyText(s, okMsg) { try { await navigator.clipboard.writeText(s); flash(okMsg); } catch (e) { flash("Copy is blocked here"); } }
function saveFile(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type: "application/json"})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); flash("Saved " + name); }
async function shareResult() { const s = (G ? G.scen : SV.s), name = "detour_s" + s.id + "_" + stamp() + ".json", text = JSON.stringify(resultJSON(), null, 1);
  try { const file = new File([text], name, {type: "application/json"}); if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], title: name}); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { saveFile(name, text); } catch (e) { flash("Saving is blocked here"); } }

