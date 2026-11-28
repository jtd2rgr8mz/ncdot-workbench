// ---------- small helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const mi = ft => (ft / 5280).toFixed(2);
const fwy = c => c === "1", link = c => c === "80" || c === "81" || c === "82", surf = c => !fwy(c) && !link(c);
// Interstate lanes connect only to other interstates and to ramps: a road that meets an interstate's line is an overpass.
const allowed = (from, to) => !((fwy(from) && !(fwy(to) || link(to))) || (fwy(to) && !(fwy(from) || link(from))));
const decode = rid => rid[0] === "8" ? {cls: rid.slice(0, 2), inv: rid[2], num: +rid.slice(3, 8), cty: rid.slice(8)} : {cls: rid[0], inv: rid[2], num: +rid.slice(3, 8), cty: rid.slice(8)};
const plen = pts => pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
function pointAt(pts, frac) { const L = plen(pts) * frac; let acc = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= L) { const t = d ? (L - acc) / d : 0; return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]; } acc += d; }
  return pts[pts.length - 1]; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dec = (a, q) => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x * q, y * q]); } return o; };
function Heap() { const h = []; return {get size() { return h.length; },
  push(k, v) { h.push([k, v]); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } },
  pop() { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; }}; }
const LOG = []; const log = s => { LOG.push(s); const el = $("log"); if (el) { el.textContent = LOG.join("\n"); el.scrollTop = 1e9; } };

