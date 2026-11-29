// The detour workbench and the incident log inside the app: each is its built single-file page, unchanged, in a frame.
// In the single-file app the pages travel inside it (window.__APP_DATA.pages) and are shown with srcdoc; under
// `npm run dev` they are loaded from their dist/ folders. Either way the frame has the app's origin, so the app can
// hand an incident to a page through the page's own interface (IncidentLog, the workbench's scenario list).
export function mountEmbedded(root, {key, title, src}) {
  let frame = null, ready = null;
  function open() {
    if (frame) return ready;
    frame = document.createElement("iframe");
    frame.className = "page"; frame.title = title; frame.dataset.testid = "frame-" + key;
    const html = globalThis.__APP_DATA && globalThis.__APP_DATA.pages && globalThis.__APP_DATA.pages[key];
    ready = new Promise(res => frame.addEventListener("load", () => res(frame.contentWindow), {once: true}));
    if (html) frame.srcdoc = html; else frame.src = src;
    root.appendChild(frame);
    return ready;
  }
  return {open, get frame() { return frame; }};
}
