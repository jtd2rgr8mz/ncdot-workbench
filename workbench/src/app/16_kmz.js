// ---------- KMZ: everything on the page as one file for Google Earth and other map apps ----------
// Folders: incident and closed stretch, every course with its numbered turns, the incident plan (signs and cameras by
// job), the shortest routes, and every traced route. Style names start with their folder's name, so files from different
// scenarios can be combined into one without their styles colliding.
const xml = s => String(s ?? "").replace(/[&<>]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"}[c]));
const kc = p => { const l = ll(p); return l[1].toFixed(6) + "," + l[0].toFixed(6) + ",0"; };      // KML order: longitude, latitude
const kmlColor = hex => "ff" + hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3);               // #rrggbb to aabbggrr
const safeId = s => String(s).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "x";
const KMZ_COLORS = ["#12a150", "#1f5fbf", "#e08a00", "#8e24aa", "#00838f", "#6d4c41"];
function buildKml() {
  const src = G || SV; if (!src) return null; const s = G ? G.scen : SV.s, styles = new Map(), used = new Set();
  const lineStyle = (key, hex, w) => { const id = safeId(key) + "_line"; if (!styles.has(id)) styles.set(id, `<Style id="${id}"><LineStyle><color>${kmlColor(hex)}</color><width>${w}</width></LineStyle></Style>`); return id; };
  const ptStyle = (key, hex, icon, scale) => { const id = safeId(key) + "_" + icon + "_pt"; if (!styles.has(id)) styles.set(id, `<Style id="${id}"><IconStyle><color>${kmlColor(hex)}</color><scale>${scale}</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/${icon}.png</href></Icon></IconStyle><LabelStyle><scale>0.8</scale></LabelStyle></Style>`); return id; };
  const line = (name, desc, sid, pts) => `<Placemark><name>${xml(name)}</name>${desc ? `<description>${xml(desc)}</description>` : ""}<styleUrl>#${sid}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${pts.map(kc).join(" ")}</coordinates></LineString></Placemark>`;
  const pt = (name, desc, sid, p) => `<Placemark><name>${xml(name)}</name>${desc ? `<description>${xml(desc)}</description>` : ""}<styleUrl>#${sid}</styleUrl><Point><coordinates>${kc(p)}</coordinates></Point></Placemark>`;
  const folder = (name, items, open) => items.length ? `<Folder><name>${xml(name)}</name>${open === false ? "<visibility>0</visibility>" : ""}${items.join("")}</Folder>` : "";
  const legs = L => L.map(l => l.nm + " " + mi(l.L) + " mi").join("; ");
  const camNote = cam => cam ? "Camera " + cam.name + ", " + cam.ft + " ft" : "No camera within 1,000 ft";
  const top = [];
  top.push(folder("Incident", [pt("Incident", s.t + ". " + s.card + ". " + s.rid + " at LRS " + (G ? G.lrsShown : s.lrs) + ".", ptStyle("Incident", "#d01010", "caution", 1.2), src.P)]));
  if (G) top.push(folder("Closed stretch", G.edges.filter(e => e.closed).map(e => line("Closed stretch", e.sn || e.rn, lineStyle("Closed stretch", "#d01010", 6), e.pts))));
  if (G && RESULT && RESULT.courses.length) top.push(folder("Courses", RESULT.courses.map((c, i) => { const f = "Course " + (i + 1), hex = KMZ_COLORS[i % KMZ_COLORS.length], items = [];
    items.push(line(f + ": " + mi(c.len) + " mi, " + c.turns + " turns", legs(c.legs) + ". Exit by " + c.exitName + "; rejoin by " + c.reName + ". " + c.unc + " turns without a camera. " + (c.dms ? "Sign " + c.dms.name + "." : "No sign upstream of the exit."), lineStyle(f, hex, i === 0 ? 6 : 4), c.steps.filter(x => x.e.rf !== 1).flatMap(x => orient(x.e, x.from))));
    c.qs.forEach((q, n) => { if (!q.p) return; const a = answerOf(q.id); items.push(pt((i + 1) + "." + (n + 1), q.text + " " + (q.dq ? camNote(q.cam) + "." : "") + (a ? " Answered " + a.toUpperCase() + (answeredBy(q.id) === "reviewer" ? "" : " (" + BY_TEXT[answeredBy(q.id)] + ")") + "." : ""), ptStyle(f, hex, "placemark_circle", 0.9), q.p)); if (q.cam) used.add(q.cam.name); });
    if (c.dms) used.add(c.dms.name);
    return folder(f + ": " + (c.mainNames.join(" > ") || "ramps only"), items, i === 0 ? true : false); })));
  if (G) { const pl = plan(), rt = G.routeLabel, sg = [], cm = [];
    pl.signs.forEach((x, n) => { sg.push(pt("Sign " + (n + 1) + ": " + x.d.name, (x.d.descr ? x.d.descr + ". " : "") + (x.pos === "route" ? rt + ", " + x.mi.toFixed(1) + " mi before the incident" : x.road + ", " + x.mi.toFixed(1) + " mi to " + rt) + (x.unclear ? ". Facing unclear" : "") + ". Inventory record, not live status.", ptStyle("Plan signs", x.pos === "route" ? "#f9a825" : "#ff7043", "square", 1), x.d.p)); used.add(x.d.name); });
    const C = pl.cams, cam = (job, x, d) => { if (!x) return; cm.push(pt(job + ": " + x.c.name, (x.c.descr ? x.c.descr + ". " : "") + d + ". Inventory record, not live status.", ptStyle("Plan cameras", job === "Verify" ? "#d01010" : "#29a3d9", "camera", job === "Verify" ? 1.1 : 0.9), x.c.p)); used.add(x.c.name); };
    cam("Verify", C.verify, C.verify ? C.verify.ft + " ft from the incident" : ""); (C.also || []).forEach(x => cam("Verify (equally near)", x, x.ft + " ft from the incident")); C.queue.forEach((x, n) => cam("Queue " + (n + 1), x, x.mi.toFixed(1) + " mi before the incident")); cam("Downstream", C.down, C.down ? C.down.mi.toFixed(1) + " mi past the incident" : "");
    top.push(folder("Incident plan" + (pl.full ? "" : " (signs checked " + pl.upMi + " mi and the loaded area only)"), [folder("Message signs", sg), folder("Cameras", cm)])); }
  if (QUICK && QUICK.primary) top.push(folder("Shortest routes", [["Shortest", QUICK.primary, "#12a150", 6], ["Second", QUICK.alternate, "#e08a00", 4]].filter(x => x[1]).map(([n, r, hex, w]) =>
    line(n + " route: " + mi(r.ft) + " mi", legs(qSteps(r)), lineStyle(n + " route", hex, w), r.path.flatMap(e => e.pts))), false));
  if (G) { const all = ROUTE.kept.concat(ROUTE.res && ROUTE.res.path ? [{name: "Current route", res: ROUTE.res, stops: routeStops()}] : []);
    top.push(folder("Traced routes", all.map((k, i) => { const r = k.res, f = k.name, items = [];
      items.push(line(f + ": " + mi(r.ft) + " mi, " + r.turns.length + " turns", legs(r.legs) + (r.usesClosed ? ". Runs through the closed stretch." : ""), lineStyle("Route " + i, i === all.length - 1 && !ROUTE.kept.includes(k) ? "#c2185b" : "#8e24aa", 5), r.path.flatMap(x => orient(x.e, x.from))));
      k.stops.forEach(x => items.push(pt(x.label, x.road, ptStyle("Route stops", "#c2185b", "placemark_square", 1), x.p)));
      r.turns.forEach((t, n) => { items.push(pt(String(n + 1), t.from + ": " + t.dir + " onto " + t.to + ". " + camNote(t.cam), ptStyle("Route turns", "#c2185b", "placemark_circle", 0.9), t.p)); if (t.cam) used.add(t.cam.name); });
      return folder(f, items); }))); }
  const shown = new Set(), devs = (G ? G.devsAll : (SV.devs || [])).filter(d => used.has(d.name) && !(G && plan().signs.some(x => x.d === d)) && !(G && [plan().cams.verify, ...(plan().cams.also || []), plan().cams.down, ...plan().cams.queue].some(x => x && x.c === d)) && !shown.has(d.name) && shown.add(d.name));
  top.push(folder("Other cameras and signs named above", devs.map(d => pt(d.name, (d.dms ? "Message sign. " : "Camera. ") + (d.descr || "") + " Inventory record, not live status.", ptStyle("Devices", d.dms ? "#f9a825" : "#29a3d9", d.dms ? "square" : "camera", 0.9), d.p))));
  const body = top.join("");
  const kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(s.t)}</name><description>${xml(($("status").dataset.base || "") + " · exported " + new Date().toLocaleString())}</description>${[...styles.values()].join("")}${body}</Document></kml>`;
  return {kml, title: s.t, placemarks: (kml.match(/<Placemark>/g) || []).length, lines: (kml.match(/<LineString>/g) || []).length};
}
// A KMZ is a zip holding doc.kml. This writes that one file into a zip without compressing it.
const crc32 = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
function kmzBlob(kml) { const data = new TextEncoder().encode(kml), name = new TextEncoder().encode("doc.kml"), crc = crc32(data), d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46)), eo = new DataView(new ArrayBuffer(22));
  lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
  ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
  eo.setUint32(0, 0x06054b50, true); eo.setUint16(8, 1, true); eo.setUint16(10, 1, true); eo.setUint32(12, 46 + name.length, true); eo.setUint32(16, 30 + name.length + data.length, true);
  return new Blob([lh, name, data, ch, name, eo], {type: "application/vnd.google-earth.kmz"}); }
async function saveKmz() { const k = buildKml(); if (!k) return; const s = G ? G.scen : SV.s, name = "detour_s" + s.id + "_" + stamp() + ".kmz", blob = kmzBlob(k.kml);
  try { const file = new File([blob], name, {type: blob.type}); if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], title: name}); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); flash("Saved " + name + " (" + k.lines + " lines, " + (k.placemarks - k.lines) + " points)"); } catch (e) { flash("Saving is blocked here"); } }
const capLabel = () => { const s = G ? G.scen : SV && SV.s; if (!s) return ""; const c = G && RESULT && RESULT.courses[SEL];
  return "S" + s.id + " " + (TAB === "courses" && c ? "course " + (SEL + 1) + " " + mi(c.len) + " mi" : TAB === "router" ? "route" : TAB === "courses" ? "shortest routes" : TAB === "plan" ? "plan" : "data"); };

