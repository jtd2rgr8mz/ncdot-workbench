// The app's rules (app/lib/rules.js), offline in Node: each case is an incident and what the rules must say about it,
// with the SOP section the case checks. Exit 0 only if all pass.
//
//   node tests/app/rules.test.mjs
import {incidentClass, impactLevel, routeAdvice, specialAlert, timsDraft, assess} from "../../app/lib/rules.js";
import {newIncident, confirmation} from "../../app/lib/incident.js";

let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };
const at = (road, prefix, number) => ({road, prefix, number, dir: "Eastbound", county: "Wake"});
const I40 = at("I-40", "I-", "40"), I440 = at("I-440", "I-", "440"), US70 = at("US-70", "US", "70"), SR = at("SR-1728", "SR", "1728"), RAMP = at("RMP-1112", "", "");
function inc(where, what) { const i = newIncident(); i.where = where; Object.assign(i.what, {source: "CCTV"}, what); return i; }
const run = i => { const c = confirmation(i.what); return assess(i, !!(c && c.status === "confirmed"), i.timsImpact); };

// 15.12.2 major
let a = run(inc(I40, {lanesClosed: 3, lanesTotal: 3, roadMin: 150}));
ok(a.cls.cls === "major", "15.12.2: full closure on a 3-lane Interstate, lanes closed 150 min: major");
ok(a.impact.level === "HIGH" && a.route.call === "detour", "5.9.1, 7.1.1: major is HIGH, and a full closure calls for a detour");
ok(a.alert.call === "no", "10.7.3: a full closure on I-40 without a criterion B feature: no Special Alert");
a = run(inc(I40, {lanesClosed: 3, lanesTotal: 3, roadMin: 150, features: {overturnedCommercial: true}}));
ok(a.alert.call === "yes", "10.7.3: full closure with an overturned commercial vehicle on I-40: Special Alert");
ok(run(inc(I40, {lanesClosed: 3, lanesTotal: 3, roadMin: 60, expectedMin: 200})).cls.cls !== "major", "15.12.2: lanes 60 min and incident 200 min: not major");
ok(run(inc(I40, {lanesClosed: 3, lanesTotal: 3, expectedMin: 240})).cls.cls === "major", "15.12.2: incident expected 4 hours: major");
ok(incidentClass(inc(I40, {lanesClosed: 3, lanesTotal: 3})).cls === null, "15.12.2: a full closure without expected times is not classed");

// 15.12.4 intermediate, read as the band between minor and major (R6)
ok(run(inc(I40, {lanesClosed: 1, lanesTotal: 3, expectedMin: 60, features: {injury: true}})).cls.cls === "intermediate", "15.12.4: 1 of 3 lanes, injury, 60 min: intermediate");
ok(run(inc(I40, {lanesClosed: 1, lanesTotal: 3, expectedMin: 31, features: {multiVehicle: true}})).cls.cls === "intermediate", "R6: 31 min is in the band (as printed it overlaps minor; as 'or more' it would be no class)");
ok(run(inc(I40, {lanesClosed: 1, lanesTotal: 3, expectedMin: 30, features: {multiVehicle: true}})).cls.cls === null, "R6: 30 min with more than one vehicle is neither intermediate nor minor");
ok(run(inc(I40, {lanesClosed: 0, lanesTotal: 3, expectedMin: 60, features: {injury: true}})).cls.cls === null, "15.12.4: no lane closed: not intermediate");

// 15.12.6 minor
ok(run(inc(SR, {lanesClosed: 0, lanesTotal: 2, expectedMin: 20})).cls.cls === "minor", "15.12.6: 20 min, no injury: minor");

// 5.9 impact levels
ok(run(inc(I40, {lanesClosed: 1, lanesTotal: 3, expectedMin: 60, features: {injury: true}})).impact.level === "HIGH", "5.9.1: an Interstate with a lane affected is HIGH");
ok(run(inc(I40, {lanesClosed: 0, lanesTotal: 3})).impact.level === "MEDIUM", "5.9.1: an Interstate, shoulder only, is MEDIUM");
ok(run(inc(US70, {lanesClosed: 2, lanesTotal: 4})).impact.level === "HIGH", "5.9.1: half the lanes of a US route is HIGH");
ok(run(inc(US70, {lanesClosed: 1, lanesTotal: 4})).impact.level === "MEDIUM", "5.9.1: less than half of a US route is MEDIUM");
ok(run(inc(SR, {lanesClosed: 1, lanesTotal: 2})).impact.level === "LOW", "5.9.1: an SR is LOW unless major or intermediate");
ok(run(inc(I40, {source: "CAD Feed", lanesClosed: 0, lanesTotal: 3})).impact.level === "MEDIUM", "5.9.1: a reported (verified) incident is MEDIUM");
ok(impactLevel(inc(SR, {lanesClosed: 0, lanesTotal: 2}), null, true, "HIGH").level === "HIGH", "5.9.2: once HIGH, not lowered");

// 7.2 alternate route
ok(routeAdvice(inc(US70, {lanesClosed: 2, lanesTotal: 4, peak: true, queueMi: 1.5, expectedMin: 60})).call === "alternate", "7.2.1: half the lanes at peak with a 1.5 mi queue: alternate route");
ok(routeAdvice(inc(US70, {lanesClosed: 2, lanesTotal: 4, peak: true, queueMi: 1.5, expectedMin: 20})).call === "none", "7.2.3: expected under 30 min: no alternate route");
ok(routeAdvice(inc(I40, {lanesClosed: 3, lanesTotal: 3, roadMin: 10})).call === "maybe-detour", "7.1.1: all lanes closed briefly: a detour may not be needed");

// 10.7 Special Alert routes and congestion
ok(specialAlert(inc(I440, {lanesClosed: 3, lanesTotal: 3, features: {hazmat: true}}), true).call === "no", "10.7.1: I-440 is not a 2-digit Interstate");
ok(specialAlert(inc(I40, {lanesClosed: 1, lanesTotal: 3, queueMi: 6}), true).call === "yes", "10.7.3: congestion over 5 mi on I-40: Special Alert");
ok(specialAlert(inc(I40, {lanesClosed: 3, lanesTotal: 3, features: {hazmat: true}}), false).call === "not-yet", "10.7.1: not before it is confirmed");

// 5.8, 5.10, 5.17, 5.20 TIMS drafts
let t = timsDraft(inc(I40, {source: "SHP", unitOnScene: true, lanesClosed: 2, lanesTotal: 3, crossStreet: "Wade Ave (Exit 289)"}), true);
ok(t.type === "Vehicle Accident" && t.condition === "Lanes Closed" && t.reason === "2 of 3 lanes are closed near Wade Ave (Exit 289) due to a crash." && t.notes === "Detected via SHP. Confirmed via SHP (unit on scene). [initials]",
  "5.8, 5.10, 5.17, 5.20: confirmed crash, 2 of 3 lanes: " + JSON.stringify([t.type, t.condition, t.reason, t.notes]));
t = timsDraft(inc(I40, {source: "maps", lanesClosed: 0, lanesTotal: 3}), false);
ok(t.type === "Reported Incident" && t.condition === "Congestion" && t.reason === "There is congestion near [cross street (Exit #)] due to a reported incident." && /^Detected via HERE\. Not yet confirmed\./.test(t.notes),
  "5.8, 5.17: a verified report is a Reported Incident with congestion: " + JSON.stringify([t.type, t.condition, t.reason]));
ok(timsDraft(inc(RAMP, {lanesClosed: 1, lanesTotal: 1}), true).condition === "Ramp Closed", "5.10: a closed ramp is Ramp Closed");
ok(timsDraft(inc(I40, {lanesClosed: 3, lanesTotal: 3}), true).reason.startsWith("All lanes are closed"), "5.17: all lanes closed");

console.log(fail ? `FAILED ${fail} of ${n}` : `ALL PASS ${n}`);
process.exit(fail ? 1 : 0);
