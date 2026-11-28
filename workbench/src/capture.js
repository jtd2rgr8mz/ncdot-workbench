// ---------- map capture ----------
// A Leaflet control: Capture takes the map as it is on screen, Export saves the selected capture as a PNG, and a drawer
// keeps every capture with its view. Vector layers are turned into images first so they appear in the capture; a capture
// waits until tiles have loaded and stopped fading in; map controls are left out and the attribution stays in.
(function () {
  const loaded = new Map();
  function loadScript(url) {
    if (!loaded.has(url)) loaded.set(url, new Promise((resolve, reject) => {
      const s = document.createElement("script"); s.src = url; s.async = true;
      s.onload = resolve; s.onerror = () => { loaded.delete(url); reject(new Error("could not load " + url)); };
      document.head.appendChild(s); }));
    return loaded.get(url);
  }
  function whenMapIdle(map, timeoutMs) {
    const busy = () => { let b = !!map._animatingZoom || !!(map._panAnim && map._panAnim._inProgress);
      map.eachLayer(l => { if (!(l instanceof L.GridLayer)) return; if (l.isLoading && l.isLoading()) b = true;
        const c = l.getContainer && l.getContainer();
        if (c && [...c.querySelectorAll(".leaflet-tile-loaded")].some(t => t.style.opacity !== "" && +t.style.opacity < 1)) b = true; });
      return b; };
    return new Promise((resolve, reject) => { const t0 = Date.now();
      (function check() { if (!busy()) return requestAnimationFrame(() => resolve());
        if (Date.now() - t0 > timeoutMs) return reject(new Error("map tiles are still loading after " + timeoutMs / 1000 + " s"));
        setTimeout(check, 100); })(); });
  }
  function snapshotVectors(container) {
    const out = [];
    container.querySelectorAll(".leaflet-pane svg, .leaflet-pane canvas").forEach((node, i) => {
      if (node.closest(".leaflet-tile-pane") || !node.parentElement || !node.parentElement.classList.contains("leaflet-pane")) return;
      const r = node.getBoundingClientRect(), pr = node.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return;
      let src;
      if (node.tagName.toLowerCase() === "svg") { const c = node.cloneNode(true); c.removeAttribute("style"); c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c)); }
      else { try { src = node.toDataURL(); } catch (e) { return; } }
      const id = "mc" + Date.now().toString(36) + i; node.setAttribute("data-map-capture", id);
      out.push({id, src, left: r.left - pr.left, top: r.top - pr.top, width: r.width, height: r.height}); });
    return out;
  }
  function swapVectors(doc, list) {
    list.forEach(v => { const n = doc.querySelector(`[data-map-capture="${v.id}"]`); if (!n) return; const img = doc.createElement("img");
      img.src = v.src; img.style.cssText = `position:absolute;left:${v.left}px;top:${v.top}px;width:${v.width}px;height:${v.height}px;transform:none;max-width:none`;
      n.replaceWith(img); });
  }
  const pad = n => String(n).padStart(2, "0");
  const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const slug = s => { const t = String(s || "").normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "");
    return t.length <= 80 ? t : t.slice(0, 80).replace(/_[^_]*$/, ""); };   // cut at a word boundary

  const CSS = `.mapcap{background:#fff;color:#222;border-radius:5px;box-shadow:0 1px 5px rgba(0,0,0,.4);font:12px/1.35 system-ui,sans-serif;max-width:250px}
.mapcap .mc-bar{display:flex;gap:4px;padding:4px;align-items:center}
.mapcap button{font:inherit;padding:3px 7px;border:1px solid #bbb;border-radius:3px;background:#f7f7f7;color:#222;cursor:pointer}
.mapcap button:hover:not(:disabled){background:#e8eefc;border-color:#1a73e8}.mapcap button:disabled{opacity:.45;cursor:default}
.mapcap .mc-status{padding:0 6px 4px;color:#555;font-size:11px}.mapcap .mc-status.err{color:#b00020}
.mapcap .mc-drawer{display:flex;gap:5px;overflow-x:auto;padding:0 4px 5px;max-width:242px}
.mapcap figure{margin:0;flex:0 0 auto;border:2px solid transparent;border-radius:3px;cursor:pointer;background:#f3f3f3}
.mapcap figure.sel{border-color:#1a73e8}.mapcap figure canvas{display:block}
.mapcap figcaption{font-size:10px;color:#555;padding:1px 3px;max-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mapcap.closed .mc-drawer,.mapcap.closed .mc-status{display:none}`;

  L.Control.MapCapture = L.Control.extend({
    options: {position: "bottomleft", html2canvasUrl: "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
      label: () => "", filePrefix: "map", thumbWidth: 110, scale: null, idleTimeoutMs: 20000, keepInImage: [".leaflet-control-attribution"],
      ignore: [], onCapture: null},
    initialize(opts) { L.setOptions(this, opts); this.captures = []; this.sel = -1; this.busy = false; },
    onAdd(map) {
      if (!document.getElementById("mapcap-css")) { const st = document.createElement("style"); st.id = "mapcap-css"; st.textContent = CSS; document.head.appendChild(st); }
      const c = this._c = L.DomUtil.create("div", "leaflet-control mapcap closed");
      c.innerHTML = `<div class="mc-bar"><button class="mc-cap" title="Capture the map as it is now (waits for tiles to finish loading). Map controls are left out; the attribution stays.">📸 Capture</button>`
        + `<button class="mc-exp" disabled title="Save the selected capture as a PNG at full resolution.">💾 Export</button>`
        + `<button class="mc-tog" title="Show or hide the captures">▸ 0</button></div><div class="mc-status"></div><div class="mc-drawer"></div>`;
      L.DomEvent.disableClickPropagation(c); L.DomEvent.disableScrollPropagation(c);
      this._status = c.querySelector(".mc-status"); this._drawer = c.querySelector(".mc-drawer");
      this._btnCap = c.querySelector(".mc-cap"); this._btnExp = c.querySelector(".mc-exp"); this._btnTog = c.querySelector(".mc-tog");
      this._btnCap.onclick = () => this.capture().catch(() => {});
      this._btnExp.onclick = () => this.exportPNG();
      this._btnTog.onclick = () => this._open(c.classList.contains("closed"));
      return c;
    },
    _open(on) { this._c.classList.toggle("closed", !on); this._btnTog.textContent = (on ? "▾ " : "▸ ") + this.captures.length; },
    _say(msg, err) { this._status.textContent = msg; this._status.classList.toggle("err", !!err); if (msg) this._open(true); },
    _select(i) { this.sel = i; [...this._drawer.children].forEach((f, k) => f.classList.toggle("sel", k === i)); this._btnExp.disabled = i < 0; },
    async capture() {
      if (this.busy) return; this.busy = true; this._btnCap.disabled = true;
      const map = this._map, el = map.getContainer(), scale = this.options.scale || Math.max(1, window.devicePixelRatio || 1);
      try {
        this._say("Waiting for the map to finish loading…");
        if (typeof window.html2canvas !== "function") await loadScript(this.options.html2canvasUrl);
        await whenMapIdle(map, this.options.idleTimeoutMs);
        this._say("Capturing…");
        const keep = this.options.keepInImage.join(","), skip = this.options.ignore.join(",");
        const vectors = snapshotVectors(el);
        let canvas;
        try {
          canvas = await window.html2canvas(el, {useCORS: true, allowTaint: false, backgroundColor: null, scale, logging: false,
            onclone: doc => swapVectors(doc, vectors),
            ignoreElements: n => !!(n.classList && ((n.classList.contains("leaflet-control") && !(keep && n.matches(keep))) || (skip && n.matches(skip))))});
        } finally { el.querySelectorAll("[data-map-capture]").forEach(n => n.removeAttribute("data-map-capture")); }
        const label = String(this.options.label() || "");
        const cap = {canvas, label, center: map.getCenter(), zoom: map.getZoom(), bounds: map.getBounds(), time: new Date()};
        this.captures.push(cap); this._thumb(cap, this.captures.length - 1); this._select(this.captures.length - 1);
        this._say(`Captured (${canvas.width} × ${canvas.height} px). Click a thumbnail to select it; double-click to go back to that view.`);
        this._open(true); if (this.options.onCapture) this.options.onCapture(cap);
        return cap;
      } catch (e) {
        this._say("Capture failed: " + e.message, true); throw e;
      } finally { this.busy = false; this._btnCap.disabled = false; }
    },
    _thumb(cap, i) {
      const w = this.options.thumbWidth, h = Math.round(w * cap.canvas.height / cap.canvas.width), r = Math.max(1, window.devicePixelRatio || 1);
      const t = document.createElement("canvas"); t.width = Math.round(w * r); t.height = Math.round(h * r); t.style.width = w + "px"; t.style.height = h + "px";
      const g = t.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(cap.canvas, 0, 0, t.width, t.height);
      const f = document.createElement("figure"), fc = document.createElement("figcaption");
      fc.textContent = cap.label || cap.time.toLocaleTimeString();
      f.title = (cap.label ? cap.label + "\n" : "") + `Captured ${cap.time.toLocaleString()}\nCentre ${cap.center.lat.toFixed(5)}, ${cap.center.lng.toFixed(5)} · zoom ${cap.zoom}\n`
        + `${cap.canvas.width} × ${cap.canvas.height} px\nClick to select it for export; double-click to return the map to this view.`;
      f.append(t, fc); f.onclick = () => this._select(i); f.ondblclick = () => this._map.setView(cap.center, cap.zoom);
      this._drawer.appendChild(f);
    },
    async exportPNG(i = this.sel) {
      const cap = this.captures[i]; if (!cap) return this._say("Nothing to export yet: capture the map first.", true);
      try {
        const blob = await new Promise((res, rej) => cap.canvas.toBlob(b => b ? res(b) : rej(new Error("the image could not be encoded")), "image/png"));
        const name = [this.options.filePrefix, slug(cap.label), "z" + cap.zoom, stamp(cap.time)].filter(Boolean).join("_") + ".png";
        const url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
        this._say(`Exported ${name}. If nothing was saved, this viewer blocks downloads: open the file in a regular browser tab.`);
        return name;
      } catch (e) {
        this._say("Export failed: " + (e.name === "SecurityError" ? "a map layer comes from a server that doesn't allow its images to be saved" : e.message), true);
      }
    }
  });
  L.control.mapCapture = opts => new L.Control.MapCapture(opts);
})();
// Copied into the NCDOT Detour Workbench 1.8.4 (2026-11-19) from Route Tracer V8 (the 8 Nov copy with the measure), unchanged except
// for one added option, pane (the pane its lines are drawn in; the workbench passes one above its road-line canvas).
// ───── Distance measure (added 2026-11-08, snapping and route path added the same day). Ported from the "Airport Distance Map" pen
// (Vue + D3): two draggable markers, a line between them and a distance that updates while either marker moves. What it does here:
// - Two markers, A (orange) and B (green). Turn the tool on with the 📏 button under the zoom buttons.
// - Snapping: dragging a marker snaps it to the nearest point ON a road or drawn line (anywhere along the line, curves included, not only
//   to its vertices or junctions) when one is within 24 screen pixels; otherwise it is placed freely. Hold Alt to place freely.
// - Path: when A and B are both on roads/lines, the line between them follows them and the distance is measured ALONG them; the straight
//   line stays visible (dashed) and its length is shown too. Along one line it is a slice of that line; across several lines the path is
//   found over the drawn lines whose ends meet within 6 ft. Where the host app has its own road network (options.network) that is used
//   first, so its rules (one-way ramps, interstate access) apply. Drawn-line paths are undirected: they do not know one-way rules.
// - Auto-fill: on first use, and with "Fill from map data", A and B are placed from the data on the map (options.auto, else the two ends of
//   the longest line in view) and the path is the data's own geometry. Once a marker has been dragged by hand, data changes do not move it.
// - The distance is great-circle (haversine, Earth radius 3959 mi as in the network view) for the straight line; the path length is the sum
//   of great-circle distances between its vertices. The pen used law of cosines on projected screen positions.
// - Not ported from the pen: snapping to airports and the airplane animation (airport-specific), and snap-back when the mouse leaves the map.
// The label at the middle of the line is part of the map (so it appears in map captures); the control (readout, fill button) is not.
(function () {
  const EARTH_MI = 3959, RAD = Math.PI / 180, COLORS = {A: "#f47825", B: "#00b26b"}, LINE = "#ffa93a", JOIN_MI = 6 / 5280;
  const CSS = `.measure-ctl{display:flex;align-items:flex-start;gap:6px;pointer-events:none}
.measure-ctl>*{pointer-events:auto}
.measure-ctl .mm-btn{display:block;width:30px;height:30px;padding:0;border:2px solid rgba(0,0,0,.2);border-radius:4px;background:#fff;color:#000;font-size:16px;line-height:26px;text-align:center;cursor:pointer;background-clip:padding-box}
.measure-ctl .mm-btn:hover{background:#f4f4f4}
.measure-ctl .mm-btn.on{background:#ffa93a;border-color:#c77400}
.measure-ctl .mm-out{display:none;background:#fff;color:#222;border-radius:5px;box-shadow:0 1px 5px rgba(0,0,0,.4);padding:5px 9px;font:12px/1.4 system-ui,sans-serif;max-width:280px}
.measure-ctl .mm-out.on{display:block}
.measure-ctl .mm-big{font-size:17px;font-weight:700}
.measure-ctl .mm-sub{color:#555}
.measure-ctl .mm-note{color:#777;font-size:11px;margin-top:2px}
.measure-ctl .mm-auto{margin-top:4px;font:inherit;font-size:11px;padding:2px 7px;border:1px solid #bbb;border-radius:3px;background:#f7f7f7;color:#222;cursor:pointer}
.measure-ctl .mm-auto:hover{background:#e8eefc;border-color:#1a73e8}
.measure-pin span{display:flex;align-items:center;justify-content:center;width:30px;height:30px;box-sizing:border-box;border:3px solid #fff;border-radius:50%;color:#fff;font:700 13px system-ui,sans-serif;box-shadow:0 1px 5px rgba(0,0,0,.65);cursor:grab;user-select:none;-webkit-user-select:none}
.measure-pin.snapped span{box-shadow:0 0 0 3px #1a73e8,0 1px 5px rgba(0,0,0,.65)}
.leaflet-dragging .measure-pin span{cursor:grabbing}
.leaflet-tooltip.measure-tip{font:700 13px system-ui,sans-serif;color:#222;border:2px solid ${LINE};padding:2px 7px}
.leaflet-tooltip.measure-tip:before{display:none}`;

  const fmt = (n, d) => n.toLocaleString("en-US", {minimumFractionDigits: d, maximumFractionDigits: d});
  function miles(a, b) {
    const f1 = a.lat * RAD, f2 = b.lat * RAD, h = Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin((b.lng - a.lng) * RAD / 2) ** 2;
    return 2 * Math.asin(Math.min(1, Math.sqrt(h))) * EARTH_MI;
  }
  function between(a, b, f) {   // point a fraction f of the way along the great circle from a to b
    const f1 = a.lat * RAD, l1 = a.lng * RAD, f2 = b.lat * RAD, l2 = b.lng * RAD, d = miles(a, b) / EARTH_MI, s = Math.sin(d);
    if (s < 1e-9) return L.latLng(a.lat, a.lng);
    const p = Math.sin((1 - f) * d) / s, q = Math.sin(f * d) / s,
      x = p * Math.cos(f1) * Math.cos(l1) + q * Math.cos(f2) * Math.cos(l2), y = p * Math.cos(f1) * Math.sin(l1) + q * Math.cos(f2) * Math.sin(l2), z = p * Math.sin(f1) + q * Math.sin(f2);
    return L.latLng(Math.atan2(z, Math.hypot(x, y)) / RAD, Math.atan2(y, x) / RAD);
  }
  const short = mi => mi < 0.1 ? fmt(mi * 5280, 0) + " ft" : fmt(mi, mi >= 100 ? 0 : mi >= 10 ? 1 : 2) + " mi";

  // ── lines: cumulative distance along a vertex list, slicing, and the point at a distance
  const CUM = new WeakMap();
  function cum(pts) { let c = CUM.get(pts); if (c && c.length === pts.length) return c; c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + miles(pts[i - 1], pts[i])); CUM.set(pts, c); return c; }
  function pointAt(pts, s) { const c = cum(pts);
    for (let i = 1; i < pts.length; i++) if (c[i] >= s) { const seg = c[i] - c[i - 1], f = seg ? (s - c[i - 1]) / seg : 0; return L.latLng(pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * f, pts[i - 1].lng + (pts[i].lng - pts[i - 1].lng) * f); }
    return pts[pts.length - 1]; }
  function slice(pts, s0, s1) { const c = cum(pts), rev = s0 > s1; if (rev) [s0, s1] = [s1, s0];
    const out = [pointAt(pts, s0)]; for (let i = 1; i < pts.length - 1; i++) if (c[i] > s0 && c[i] < s1) out.push(pts[i]); out.push(pointAt(pts, s1)); return rev ? out.reverse() : out; }
  const length = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += miles(pts[i - 1], pts[i]); return s; };
  const join = parts => { const out = []; parts.forEach(p => p.forEach((q, j) => { if (out.length && !j && miles(out[out.length - 1], q) < JOIN_MI) return; out.push(q); })); return out; };

  class Heap { constructor() { this.a = []; } get size() { return this.a.length; }
    push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a, t = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { const x = 2 * i + 1, y = x + 1; let m = i; if (x < a.length && a[x][0] < a[m][0]) m = x; if (y < a.length && a[y][0] < a[m][0]) m = y; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return t; } }

  // Shortest path between two snapped points over the drawn lines. Each line is one edge from its first to its last vertex; line ends within 6 ft are one node.
  function graphRoute(lines, sa, sb) {
    const nodes = [], cells = new Map(), kx = Math.cos(sa.ll.lat * RAD) * 6e4;
    const nodeAt = ll => { const i = Math.round(ll.lat * 6e4), j = Math.round(ll.lng * kx);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const l = cells.get((i + di) + "," + (j + dj)); if (l) for (const n of l) if (miles(n.ll, ll) < JOIN_MI) return n; }
      const n = {ll, out: [], id: nodes.length}; nodes.push(n); const k = i + "," + j; (cells.get(k) || cells.set(k, []).get(k)).push(n); return n; };
    const edges = lines.map(l => { const e = {l, L: cum(l.pts)[l.pts.length - 1], u: nodeAt(l.pts[0]), v: null}; e.v = nodeAt(l.pts[l.pts.length - 1]); e.u.out.push({e, to: e.v, fw: true}); e.v.out.push({e, to: e.u, fw: false}); return e; });
    const at = l => edges[lines.findIndex(x => x.pts === l.pts)], ea = at(sa.line), eb = at(sb.line); if (!ea || !eb) return null;
    const dist = new Map(), prev = new Map(), h = new Heap();
    const start = (n, d, pre) => { if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); prev.set(n, {pre}); h.push(d, n); } };
    start(ea.u, sa.s, slice(ea.l.pts, sa.s, 0)); start(ea.v, ea.L - sa.s, slice(ea.l.pts, sa.s, ea.L));
    const ends = new Map([[eb.u, {x: sb.s, post: slice(eb.l.pts, 0, sb.s)}], [eb.v, {x: eb.L - sb.s, post: slice(eb.l.pts, eb.L, sb.s)}]]);
    let best = null;
    while (h.size) { const [d, n] = h.pop(); if (best && d >= best.total) break; if (d > (dist.get(n) ?? Infinity)) continue;
      const en = ends.get(n); if (en && (!best || d + en.x < best.total)) best = {total: d + en.x, node: n, post: en.post};
      for (const {e, to, fw} of n.out) { const nd = d + e.L; if (nd < (dist.get(to) ?? Infinity)) { dist.set(to, nd); prev.set(to, {from: n, e, fw}); h.push(nd, to); } } }
    if (!best) return null;
    const mid = []; let n = best.node, pre; for (;;) { const p = prev.get(n); if (p.pre) { pre = p.pre; break; } mid.unshift(p.fw ? p.e.l.pts : p.e.l.pts.slice().reverse()); n = p.from; }
    const latlngs = join([pre, ...mid, best.post]); return {latlngs, miles: length(latlngs)};
  }

  L.Control.Measure = L.Control.extend({
    // options.lines(): optional, [{pts: [LatLng…], ref}] to snap to and route over (default: every polyline on the map except polygons and this tool's own)
    // options.network: optional {snap(latlng, tolPx, map) → {ll, ref}|null, route(snapA, snapB) → {latlngs, miles}|null, ensure(a, b) → Promise}
    // options.auto(): optional → {a, b, path?: [LatLng…], note?} to place the markers from the app's data
    options: {position: "topleft", snapPx: 24, lines: null, network: null, auto: null, pane: null, title: "Measure distance: drag the two markers (A and B). They snap to roads and lines; hold Alt to place freely."},
    initialize(opts) { L.setOptions(this, opts); this._pts = null; this._on = false; this._manual = false; this._sn = {}; this._alt = false; this._token = 0; },
    onAdd(map) {
      if (!document.getElementById("measure-css")) { const st = document.createElement("style"); st.id = "measure-css"; st.textContent = CSS; document.head.appendChild(st); }
      const c = this._c = L.DomUtil.create("div", "leaflet-control measure-ctl");
      c.innerHTML = `<button type="button" class="mm-btn" aria-pressed="false" title="${this.options.title}">📏</button><div class="mm-out" aria-live="polite"></div>`;
      this._btn = c.querySelector(".mm-btn"); this._out = c.querySelector(".mm-out");
      L.DomEvent.disableClickPropagation(c); L.DomEvent.disableScrollPropagation(c);
      this._btn.addEventListener("click", () => this.toggle());
      this._out.addEventListener("click", e => { if (e.target.closest(".mm-auto")) this.auto(true); });
      this._group = L.layerGroup();
      this._keys = e => { if (e.key === "Alt") this._alt = e.type === "keydown"; };
      return c;
    },
    onRemove() { this.disable(); },
    toggle() { return this._on ? this.disable() : this.enable(); },

    // ── lines available to snap to and route over
    _lines() {
      if (this.options.lines) return this.options.lines();
      const out = [], own = this._group, walk = (a, layer) => { if (L.LineUtil.isFlat(a)) { if (a.length > 1) out.push({pts: a, ref: layer}); } else a.forEach(x => walk(x, layer)); };
      this._map.eachLayer(l => { if (l instanceof L.Polyline && !(l instanceof L.Polygon) && !own.hasLayer(l) && !l.options.measureIgnore && l.options.opacity !== 0) walk(l.getLatLngs(), l); });
      return out;
    },
    _snapLines(ll, lines) {
      const map = this._map, p = map.latLngToLayerPoint(ll); let best = null, bd = this.options.snapPx;
      lines.forEach(line => { const pts = line.pts; let a = map.latLngToLayerPoint(pts[0]);
        for (let i = 1; i < pts.length; i++) { const b = map.latLngToLayerPoint(pts[i]), q = L.LineUtil.closestPointOnSegment(p, a, b), d = p.distanceTo(q);
          if (d < bd) { bd = d; best = {line, i, q, a, b}; } a = b; } });
      if (!best) return null;
      const pts = best.line.pts, c = cum(pts), segPx = best.a.distanceTo(best.b), f = segPx ? best.a.distanceTo(best.q) / segPx : 0;
      return {ll: map.layerPointToLatLng(best.q), line: best.line, s: c[best.i - 1] + f * (c[best.i] - c[best.i - 1])};
    },
    _snap(ll, lines) {
      if (this.options.network) { const s = this.options.network.snap(ll, this.options.snapPx, this._map); if (s) return Object.assign({net: true}, s); }
      return this._snapLines(ll, lines || this._lines());
    },

    // ── on / off
    enable() {
      const map = this._map; if (this._on || !map) return this;
      this._on = true; this._group.addTo(map);
      document.addEventListener("keydown", this._keys); document.addEventListener("keyup", this._keys);
      this._casing = L.polyline([], {color: "#fff", weight: 8, opacity: 0.85, interactive: false, measureIgnore: true, pane: this.options.pane || "overlayPane"}).addTo(this._group);
      this._straight = L.polyline([], {color: "#555", weight: 2, opacity: 0.9, dashArray: "5 6", interactive: false, measureIgnore: true, pane: this.options.pane || "overlayPane"}).addTo(this._group);
      this._line = L.polyline([], {color: LINE, weight: 4, opacity: 1, interactive: false, measureIgnore: true, pane: this.options.pane || "overlayPane"}).addTo(this._group);
      this._m = {};
      this._btn.classList.add("on"); this._btn.setAttribute("aria-pressed", "true"); this._out.classList.add("on");
      const b = map.getBounds(), keep = this._pts && b.contains(this._pts.A) && b.contains(this._pts.B);   // markers still in view are kept
      if (keep) this._build(); else this.auto(false);
      return this;
    },
    disable() {
      if (!this._on) return this; this._on = false; this._token++; clearTimeout(this._deb);
      document.removeEventListener("keydown", this._keys); document.removeEventListener("keyup", this._keys);
      this._group.clearLayers(); if (this._map) this._group.remove();
      this._btn.classList.remove("on"); this._btn.setAttribute("aria-pressed", "false"); this._out.classList.remove("on"); return this;
    },
    _build() {   // markers + label, from this._pts
      const map = this._map; this._tip = L.tooltip({permanent: true, direction: "top", className: "measure-tip", offset: [0, -2], interactive: false}).setLatLng(this._pts.A).setContent(""); this._group.addLayer(this._tip);
      ["A", "B"].forEach(k => {
        const m = this._m[k] = L.marker(this._pts[k], {draggable: true, autoPan: true, keyboard: true, zIndexOffset: 1200, title: "Marker " + k + ": drag to measure",
          icon: L.divIcon({className: "measure-pin keep", html: `<span style="background:${COLORS[k]}">${k}</span>`, iconSize: [30, 30], iconAnchor: [15, 15]})});
        m.on("drag", () => { const s = this._alt ? null : this._snap(m.getLatLng()); if (s) m.setLatLng(s.ll); this._pts[k] = m.getLatLng(); this._sn[k] = s; this._manual = true; this._mark(); this._path = null; this._draw(); this._later(); });
        m.on("dragend", () => { this._token++; this._full(true); });
        this._group.addLayer(m); });
      this._mark(); this._full(false);
    },
    _mark() { ["A", "B"].forEach(k => { const m = this._m[k], el = m && m._icon; if (el) el.classList.toggle("snapped", !!this._sn[k]); }); },
    _later() { clearTimeout(this._deb); this._deb = setTimeout(() => this._full(false), 120); },   // path while dragging, once the pointer pauses

    // ── fill from the map's data
    auto(force) {
      const map = this._map; if (!this._on || !map) return this; if (this._manual && !force) return this;
      let a = null; try { a = this.options.auto && this.options.auto(); } catch (e) { a = null; }
      if (!a) { let best = null, bl = 0; const bounds = map.getBounds();
        this._lines().forEach(l => { if (!l.pts.some(p => bounds.contains(p))) return; const n = cum(l.pts)[l.pts.length - 1]; if (n > bl) { bl = n; best = l; } });
        if (best) a = {a: best.pts[0], b: best.pts[best.pts.length - 1], path: best.pts, note: "the longest line in view"}; }
      this._manual = false; this._sn = {};
      if (a) { this._pts = {A: L.latLng(a.a), B: L.latLng(a.b)}; this._given = a.path ? a.path.map(p => L.latLng(p)) : null; this._why = a.note ? "Filled from " + a.note : "Filled from map data";
        const bb = L.latLngBounds([this._pts.A, this._pts.B]); if (this._given) this._given.forEach(p => bb.extend(p)); if (!map.getBounds().contains(bb)) map.fitBounds(bb.pad(0.12)); }
      else { const s = map.getSize(); this._pts = {A: map.containerPointToLatLng([s.x * 0.3, s.y * 0.5]), B: map.containerPointToLatLng([s.x * 0.7, s.y * 0.5])}; this._given = null; this._why = "Nothing on the map to fill from: placed in view"; }
      Object.values(this._m).forEach(m => this._group.removeLayer(m)); if (this._tip) this._group.removeLayer(this._tip); this._m = {};
      if (a) { ["A", "B"].forEach(k => this._sn[k] = {ll: this._pts[k], given: true}); }
      this._build(); if (this._given) { this._path = {latlngs: this._given, miles: length(this._given), via: "the map data\u2019s own geometry"}; this._draw(); }
      return this;
    },
    refreshAuto() { return this._on && !this._manual ? this.auto(false) : this; },   // the app calls this when its data changes

    // ── path between A and B
    async _full(final) {
      const tok = ++this._token; if (!this._on) return;
      this._compute();
      if (final && this.options.network && this.options.network.ensure && !this._path) {   // roads may not be loaded yet: load, then snap and route again
        try { await this.options.network.ensure(this._pts.A, this._pts.B); } catch (e) { this._netNote = e.message; }
        if (tok !== this._token || !this._on) return;
        if (this._manual) { ["A", "B"].forEach(k => { if (!this._sn[k] || !this._sn[k].net) { const s = this._snap(this._pts[k]); if (s && s.net) { this._sn[k] = s; this._pts[k] = s.ll; this._m[k].setLatLng(s.ll); } } }); this._mark(); }
        this._compute();
      }
      this._draw();
    },
    _compute() {
      const A = this._pts.A, B = this._pts.B, sa = this._sn.A, sb = this._sn.B; let r = null, via = "";
      if (sa && sb && sa.given && sb.given && this._given && !this._manual) return;   // the data's own path stays until a marker is moved
      if (sa && sb && sa.net && sb.net && this.options.network) {
        r = this.options.network.route(sa, sb); via = "NCDOT roads";
        if (!r) { r = this.options.network.route(sb, sa); if (r) { r.latlngs = r.latlngs.slice().reverse(); via = "NCDOT roads (one-way: the road runs from B to A)"; } }
      } else if (sa && sb && sa.line && sb.line) {
        if (sa.line.pts === sb.line.pts) { const l = slice(sa.line.pts, sa.s, sb.s); r = {latlngs: l, miles: Math.abs(sb.s - sa.s)}; via = "one line"; }
        else { r = graphRoute(this._lines(), sa, sb); via = "connected lines"; }
      }
      this._path = r ? {latlngs: r.latlngs, miles: r.miles, via} : null;
    },
    _draw() {
      const A = this._pts.A, B = this._pts.B, st = miles(A, B), n = Math.max(1, Math.min(64, Math.ceil(st / 25))), sp = [];
      for (let i = 0; i <= n; i++) sp.push(i === 0 ? A : i === n ? B : between(A, B, i / n));
      const p = this._path, main = p ? p.latlngs : sp, mi = p ? p.miles : st;
      this._casing.setLatLngs(main); this._line.setLatLngs(main); this._straight.setLatLngs(p ? sp : []);
      this._tip.setLatLng(p ? pointAt(p.latlngs, length(p.latlngs) / 2) : between(A, B, 0.5)).setContent(short(mi));
      const on = k => this._sn[k] ? "on a road/line" : "free";
      let note;
      if (p) note = `Along ${p.via}.` + (p.miles > 0 && st > 0 ? ` Straight line ${short(st)}.` : "");
      else if (this._sn.A && this._sn.B) note = "Both markers are on roads/lines, but no connected path was found between them: straight line shown." + (this._netNote ? " (" + this._netNote + ")" : "");
      else note = `Straight line. A ${on("A")}, B ${on("B")}; a path needs both on a road or line.`;
      this._out.innerHTML = `<div><span class="mm-big">${short(mi)}</span> <span class="mm-sub">${p ? "along the path" : "straight line"}</span></div>`
        + `<div class="mm-sub">${fmt(mi * 1.609344, mi * 1.609344 >= 10 ? 1 : 2)} km · ${fmt(mi * 5280, 0)} ft</div><div class="mm-note">${note}</div>`
        + (this._why && !this._manual ? `<div class="mm-note">${this._why}.</div>` : "") + `<button type="button" class="mm-auto" title="Place A and B from the data on the map and follow its geometry">⟲ Fill from map data</button>`;
      this._map.fire("measure:change", {miles: mi, straight: st, path: p, a: A, b: B});
    },
    // for tests and for other code on the page
    miles() { return this._pts ? (this._path ? this._path.miles : miles(this._pts.A, this._pts.B)) : null; },
    straightMiles() { return this._pts ? miles(this._pts.A, this._pts.B) : null; },
    points() { return this._pts ? {A: this._pts.A, B: this._pts.B} : null; },
    path() { return this._path; },
    setPoints(a, b) { this._pts = {A: L.latLng(a), B: L.latLng(b)}; this._manual = true; this._given = null; this._sn = {};
      if (this._on) { ["A", "B"].forEach(k => { const s = this._snap(this._pts[k]); if (s) { this._sn[k] = s; this._pts[k] = s.ll; } this._m[k].setLatLng(this._pts[k]); }); this._mark(); this._full(true); } return this; }
  });
  L.Control.Measure.miles = miles;
  L.control.measure = opts => new L.Control.Measure(opts);
})();
