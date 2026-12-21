// ---------- state ----------
let G = null;                  // the road graph in memory (offline network, live load or network file)
let SV = null;                 // a saved view (two drawn routes, no graph)
let TAB = "courses", WANT = "courses", RESULT = null, SEL = 0, QUICK = null, vb = null;
// 1.9.16: one incident flow ("courses": detour, turn-by-turn, signs, log text) and tools opened on demand ("quick", "router",
// "data"); no tabs. "plan" was the sign tab and now names the flow.
const ORDER = ["courses", "quick", "router", "data"], NEEDS_G = new Set(["router"]), QSEC = "Shortest by distance";
const FLOW_ALIAS = {plan: "courses"};
const SESS = new Map(), LAST = new Map();   // "scenario|source" -> everything shown and done on that graph; scenario -> its latest key
let VIEWS = {}, SCROLL = {}, SHOWN = null;  // for what is loaded: the map view (VIEWS.all) and each tab's panel scroll; SHOWN: the tab whose panel is on screen
let REACHED = new Set(["courses"]), FIRST = true, LEGEND = null;   // workflow steps opened on this graph (their layers stay drawn); FIRST: fit the next draw
const OPEN = new Set();                     // open sections, by tab and heading
try { JSON.parse(localStorage.getItem("ncdw.open") || "[]").forEach(k => OPEN.add(k)); } catch (e) {}   // the flow always opens first; a tool is opened when asked for
const tabOk = t => !!(G || SV) && (!NEEDS_G.has(t) || !!G);
const detKey = d => { const s = d.querySelector("summary"); return s ? s.textContent.replace(/\s*\(\d+\)\s*$/, "").trim() : ""; };
const keepOpen = () => { try { localStorage.setItem("ncdw.open", JSON.stringify([...OPEN])); } catch (e) {} };
function rememberPanel() { const out = document.getElementById("out"); if (!SHOWN || !out) return; SCROLL[SHOWN] = out.scrollTop;
  out.querySelectorAll("details").forEach(d => { const k = SHOWN + ":" + detKey(d); if (d.open) OPEN.add(k); else OPEN.delete(k); }); keepOpen(); }
function rememberView() { if (MAP && vb && (G || SV)) VIEWS.all = {c: MAP.getCenter(), z: MAP.getZoom()}; }
function goTab(t) { t = FLOW_ALIAS[t] || t; if (!ORDER.includes(t)) return; rememberPanel(); rememberView(); WANT = TAB = t; REACHED.add(t); if (t !== "router") ROUTE.pick = null; vb = null; render(); }
function stash() { if (!G) return; rememberPanel(); rememberView(); const i = G.scen.id - 1, k = i + "|" + G.source;
  SESS.set(k, {i, G, status: document.getElementById("status").dataset.base || "", RESULT, SEL, QUICK, answers: [...answers],
    route: Object.assign({}, ROUTE, {via: ROUTE.via.slice(), kept: ROUTE.kept.slice()}), VIEWS, SCROLL, REACHED: new Set(REACHED)}); LAST.set(i, k); }
function restore(k) { const s = SESS.get(k); if (!s) return false; if (G !== s.G) stash();
  G = s.G; SV = null; RESULT = s.RESULT; SEL = s.SEL; QUICK = s.QUICK; answers.clear(); s.answers.forEach(([a, b]) => answers.set(a, b));
  Object.assign(ROUTE, s.route, {via: s.route.via.slice(), kept: s.route.kept.slice()}); VIEWS = s.VIEWS; SCROLL = s.SCROLL; SHOWN = null;
  REACHED = new Set(s.REACHED); vb = VIEWS.all ? 2 : null; FIRST = !VIEWS.all; document.getElementById("sc").value = s.i; setStatus(s.status); render(); return true; }   // vb: null means the map should be fitted to what is shown on the next draw
const answers = new Map();     // reviewer question id -> "yes" | "no"
const ROUTE = {a: null, b: null, via: [], kept: [], res: null, pick: null, avoid: true};

