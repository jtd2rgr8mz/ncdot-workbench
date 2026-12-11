// NC State Plane feet (EPSG:2264, the unit of NCDOT's road data) to and from latitude / longitude (NAD83), for the map.
// Lambert conformal conic with North Carolina's constants, the same formulas as the workbench's map
// (workbench/src/app/14_map.js, LCC). tests/app/editor.test.mjs checks it against NCDOT's own projection of a point.
const a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(2 * f - f * f), ft = 1200 / 3937, rad = Math.PI / 180;
const p1 = (36 + 10 / 60) * rad, p2 = (34 + 20 / 60) * rad, p0 = 33.75 * rad, l0 = -79 * rad, x0 = 2000000 * ft;
const m = p => Math.cos(p) / Math.sqrt(1 - e * e * Math.sin(p) ** 2), ts = p => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2);
const n = Math.log(m(p1) / m(p2)) / Math.log(ts(p1) / ts(p2)), F = m(p1) / (n * Math.pow(ts(p1), n)), r0 = a * F * Math.pow(ts(p0), n);

// [x, y] in feet -> [lat, lon] in degrees
export function toLL(x, y) {
  const X = x * ft - x0, Y = y * ft, r = Math.hypot(X, r0 - Y), tt = Math.pow(r / (a * F), 1 / n), th = Math.atan2(X, r0 - Y);
  let p = Math.PI / 2 - 2 * Math.atan(tt);
  for (let i = 0; i < 6; i++) p = Math.PI / 2 - 2 * Math.atan(tt * Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2));
  return [p / rad, (th / n + l0) / rad];
}
// latitude, longitude in degrees -> [x, y] in feet
export function fromLL(lat, lon) {
  const r = a * F * Math.pow(ts(lat * rad), n), th = n * (lon * rad - l0);
  return [(x0 + r * Math.sin(th)) / ft, (r0 - r * Math.cos(th)) / ft];
}
