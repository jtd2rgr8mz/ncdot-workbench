// Variant recorder: loads a page, imports a log, records the outputs deterministically (clock and ids fixed).
// Usage: node record_variant.js <page> <log .json> <out .json>
const { chromium } = require('playwright');
const fs = require('fs');
const [,, pagePath, logPath, outPath] = process.argv;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  // NCDOT unreachable on any machine, not only where the network is closed. The error is the one a closed network
  // gives (net::ERR_NAME_NOT_RESOLVED), because the page's console errors are part of the recording.
  await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.addInitScript(() => {            // freeze the clock and the random ids
    const T = Date.parse('2026-11-26T20:00:00Z'), R = Date;
    class D extends R { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } }
    window.Date = D; let s = 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  });
  await p.goto('file://' + pagePath);
  const log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  const out = await p.evaluate((log) => {
    const L = window.IncidentLog, r = {}, tryit = (k, f) => { try { r[k] = f(); } catch (e) { r[k] = 'THROWS: ' + e.message; } };
    L.setState(JSON.parse(JSON.stringify(log)));
    const S = L.state;
    tryit('composeAll', () => { const a = L.composeAll(); return { html: a.html, list: a.list.map(x => ({ n: x.c.n, html: x.c.html, problems: x.c.problems })) }; });
    S.incidents.forEach((inc, i) => {
      const k = 'inc' + inc.n + '.';
      tryit(k + 'fold', () => JSON.parse(JSON.stringify(L.fold(inc))));
      tryit(k + 'composeIncident', () => L.composeIncident(inc));
      tryit(k + 'chronologyText', () => L.chronologyText(inc));
      tryit(k + 'chronologyTextSince', () => L.chronologyText(inc, '2026-11-26T18:57:00.000Z'));
      tryit(k + 'chronologyTextFields', () => L.chronologyTextFields(inc));
      tryit(k + 'narrativeText', () => L.narrativeText(inc));
      tryit(k + 'miniUpdateText', () => L.miniUpdateText(inc));
      tryit(k + 'zoneIndex', () => L.zoneIndex(inc));
      tryit(k + 'allowedDirections', () => L.allowedDirections(inc.base));
      tryit(k + 'lookupExit', () => L.lookupExit(inc));
      tryit(k + 'exitGroups', () => L.exitGroups(inc));
      inc.events.forEach(ev => { tryit(k + 'describeEvent.' + ev.id, () => L.describeEvent(ev)); tryit(k + 'describeEventFields.' + ev.id, () => L.describeEventFields(ev)); });
    });
    tryit('parseHM', () => ['1435', '2:35 PM', '9p', '0', '2575', ''].map(x => L.parseHM(x)));
    return r;
  }, log);
  // what the operator sees: the rendered page
  out['dom.entries'] = await p.evaluate(() => document.querySelector('#entries').innerText);
  await p.click('#composeButton');
  out['dom.outputAfterCompose'] = await p.evaluate(() => document.querySelector('#outputArea').innerText);
  out['pageErrors'] = errs;
  fs.writeFileSync(outPath, JSON.stringify(out, null, 1));
  await b.close();
  console.log('keys', Object.keys(out).length, 'errors', errs.length);
})();
