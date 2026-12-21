// ---------- bridge records: where one road passes over another ----------
// NCDOT's bridge inventory says which road a bridge carries and which roads it passes over. Where a bridge record lies
// within BRIDGE_REACH of a junction, carries one of the roads there and names another, those two cross and do not join:
// the roads the record names get a junction of their own. Roads at that junction that the record does not name stay with
// the road the bridge carries, except a one-way ramp named "A To B" whose arriving end is there and whose B is a road the
// record names (or whose leaving end is there and whose A is), and which does not itself continue through that junction:
// it goes with the road it meets, below the bridge (1.9.2;
// bridge 910348 had cut the NC-54 loop ramp RMP-1108 off I-40 WB, whose line ends where NC-54 crosses I-40).
const BRIDGE_REACH = 200;      // ft from the bridge record's point to the junction
// Ramp crossings Claude reviewed on aerial imagery where no bridge record lies within BRIDGE_REACH (1.9.7, L88): the ramp's
// route goes on through the contact and passes under or over the road. Evidence: Esri World Imagery read 15 Dec 2026 with
// NCDOT RoadData 16 lines drawn over it; NCDOT structure records named.
const REVIEWED_CROSSINGS = [
  {ramp: "80006024060", road: "40002116060", at: [1450435, 593858], evidence: "I-485 ramp beside I-77 passes under Alexandriana Rd (bridge 590350, SR2116 over I-77, 322 ft away)"},
  {ramp: "80006026060", road: "40002116060", at: [1450385, 593823], evidence: "the parallel I-485 ramp passes under the same bridge 590350"},
  {ramp: "80006021060", road: "40002116060", at: [1450844, 594141], evidence: "the I-485 ramp east of I-77 passes under bridge 590350 (175 ft away)"},
  {ramp: "80003671060", road: "40002691060", at: [1451924, 559395], evidence: "I-85 exit 39 ramp passes under Statesville Rd (bridge 590167, SR2691, 137 ft away)"},
  {ramp: "80003671060", road: "40402691060", at: [1451879, 559398], evidence: "the same ramp under the other carriageway of Statesville Rd (bridge 590167)"}];
const nrm = s => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const ridName = d => ({"1": "I-", "2": "US-", "3": "NC-", "4": "SR-", "80": "RMP-", "82": "RMP-"}[d.cls] || "?") + d.num;
const namesRoad = (text, e) => { const t = nrm(text), rn = nrm(e.rn), sn = nrm(e.sn).replace(/(EB|WB|NB|SB)$/, "");
  return (rn.length >= 3 && new RegExp(rn + "(?!\\d)").test(t)) || (sn.length >= 6 && t.includes(sn)); };
const rampMeets = (e, n) => { if (!link(e.c) || !e.one || !e.sn || e.u === e.v) return null;
  const m = String(e.sn).match(/^(.+?)\s+TO\s+(.+?)(?:\s+RAMP\b.*)?$/i); return m ? (e.v === n ? m[2] : e.u === n ? m[1] : null) : null; };
function applyBridgeRecords(g, recs) {
  const at = new Map(), out = []; g.edges.forEach(e => [e.u, e.v].forEach(n => { const L = at.get(n) || at.set(n, []).get(n); if (!L.includes(e)) L.push(e); }));
  // nodes by grid cell, in the order of g.nodes (1.9.13: a bridge looks only at the cells around it, the same nodes in the same order)
  const C = BRIDGE_REACH, cells = new Map(), idx = new Map(), put = n => { idx.set(n, idx.size); const k = Math.floor(n.p[0] / C) + "," + Math.floor(n.p[1] / C); (cells.get(k) || cells.set(k, []).get(k)).push(n); };
  g.nodes.forEach(put);
  const around = p => { const gx = Math.floor(p[0] / C), gy = Math.floor(p[1] / C), L = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) L.push(...(cells.get((gx + dx) + "," + (gy + dy)) || [])); return L.sort((a, b) => idx.get(a) - idx.get(b)); };
  (recs || []).forEach(b => { if (!/^[1468]$/.test(String(b.under))) return;       // only a bridge over a highway
    const bd = /^\d{11}$/.test(b.rid || "") ? decode(b.rid) : null, bn = bd ? ridName(bd) : null;
    const carries = e => bd ? (e.rid ? (d => d.cls === bd.cls && d.num === bd.num)(decode(e.rid)) : e.rn === bn) : namesRoad(b.carried, e);
    around(b.p).forEach(n => { if (Math.hypot(n.p[0] - b.p[0], n.p[1] - b.p[1]) > BRIDGE_REACH) return;
      const E = at.get(n) || [], mine = E.filter(carries), named = E.filter(e => !carries(e) && namesRoad(b.inter, e));
      if (!mine.length || !named.length) return;
      const goesOn = e => E.some(o => o !== e && link(o.c) && ((o.rn && o.rn === e.rn) || (o.sn && o.sn === e.sn)));   // the ramp itself continues here: not its end
      const ramps = E.filter(e => !mine.includes(e) && !named.includes(e) && !goesOn(e) && (t => !!t && named.some(o => namesRoad(t, o)) && !mine.some(o => namesRoad(t, o)))(rampMeets(e, n)));
      named.push(...ramps);
      const m = {k: n.k + "/b" + b.nbr, p: n.p, tag: "#bridge" + b.nbr, out: []}; g.nodes.push(m); put(m);
      named.forEach(e => { if (e.u === n) e.u = m; if (e.v === n) e.v = m; });
      at.set(m, named); at.set(n, E.filter(e => !named.includes(e)));
      if (named.some(e => e.rf === 1)) { if (g.src === n) g.src = m; if (g.dst === n) g.dst = m; }
      const names = L => [...new Set(L.map(e => e.sn || e.rn))];
      out.push({nbr: b.nbr, carried: b.carried, by: bd ? "route" : "name", with: names(mine), over: names(named.filter(e => !ramps.includes(e))), rampsBelow: names(ramps), also: names(E.filter(e => !named.includes(e) && !mine.includes(e))), at: [Math.round(n.p[0]), Math.round(n.p[1])],
        drivable: mine.some(a => named.some(o => allowed(a.c, o.c)))}); }); });      // drivable: the search could turn between the two before this
  return out;
}

