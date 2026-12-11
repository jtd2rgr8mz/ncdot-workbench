// What is due and what is left to do, from the incident's own record. No DOM. The SOP is the guide (sections cited).

const HOUR = 3600000;
// Mini-Update follow-ups (SOP 14.3.5, as the incident log's reminder words it): at least hourly up to 4 hours after
// the first one, then every 2 hours. `sent` are the times the operator recorded sending one. Returns when the next is
// due, or null when none has been sent yet.
export function nextMiniUpdate(sent, now = new Date()) {
  const t = (sent || []).map(s => +new Date(s)).filter(n => !isNaN(n)).sort((a, b) => a - b);
  if (!t.length) return null;
  const first = t[0], last = t[t.length - 1], step = last - first < 4 * HOUR ? HOUR : 2 * HOUR, due = new Date(last + step);
  return {due, step: step / HOUR, late: +now > +due, minutes: Math.round((+due - +now) / 60000)};
}
// The next Shift Update (SOP 14.2): 5:15 AM, 1:15 PM and 9:15 PM.
export function nextShiftUpdate(now = new Date()) {
  const at = (d, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 15);
  const times = [at(now, 5), at(now, 13), at(now, 21), at(new Date(+now + 24 * HOUR), 5)];
  const due = times.find(t => +t > +now);
  return {due, minutes: Math.round((+due - +now) / 60000)};
}
// When the incident is over (SOP 2.4): what the operator put in place for it, to take down again. Built from the
// incident's own record, so nothing is listed that was not used.
export function overList(inc, assessment) {
  const out = [];
  if (inc.devices && inc.devices.signs.length) out.push({key: "dms", text: `Clear the message from ${inc.devices.signs.length} sign(s): ${inc.devices.signs.join(", ")}`});
  if (inc.detour) out.push({key: "detour", text: "End the detour: remove its text from TIMS and tell the agencies that were routing traffic"});
  out.push({key: "tims", text: "Update the TIMS entry: end time, and the condition back to normal"});
  if (assessment && assessment.alert && assessment.alert.call === "yes") out.push({key: "alert", text: "Cancel the Special Alert"});
  if (inc.mini && inc.mini.length) out.push({key: "mini", text: "Send the final Mini-Update on the same thread"});
  out.push({key: "log", text: "Record Reopened and Cleared in the log, so the Shift Update line is complete"});
  return out;
}
export const clock = d => d.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});
