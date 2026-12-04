// Browser part of dashboard-qa Runs 2 and 3 (Haley's dashboard as HTML), in Chrome.
// Drives a fresh headless Chrome profile over the Chrome DevTools Protocol
// (Node 24 has fetch and WebSocket built in, so nothing needs installing).
//
// Run from the project root:
//   node qa/checks/browser_haley.mjs <url> <evidence-folder>
// Writes <evidence-folder>/results.json and screenshots.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_TO_TEST = process.argv[2];
const OUT = process.argv[3];
mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'qa-profile-'));   // fresh profile every run
const downloads = mkdtempSync(join(tmpdir(), 'qa-downloads-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9338',
  `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch('http://127.0.0.1:9338/json/list')).json()).find((t) => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 1; const waiting = new Map(); const consoleProblems = [];
ws.addEventListener('message', (event) => {
  const m = JSON.parse(event.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') consoleProblems.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) consoleProblems.push(m.params.type + ': ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) consoleProblems.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
const send = (method, params = {}) => { const id = nextId++; ws.send(JSON.stringify({ id, method, params })); return new Promise((r) => waiting.set(id, r)); };
async function js(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result.exceptionDetails) return 'PAGE ERROR: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 300);
  return res.result.result.value;
}
async function shot(name) { await sleep(250); const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, name), Buffer.from(r.result.data, 'base64')); }
async function viewport(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 }); await sleep(400); }
async function realClick(x, y) { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(200); }
const setSelect = (id, value) => js(`(() => { const e = document.getElementById('${id}'); e.value = '${value}'; e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; })()`);

await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true });
await viewport(1400, 900);
const R = { url: URL_TO_TEST, started: new Date().toISOString() };

// ---------- load ----------
const t0 = Date.now();
await send('Page.navigate', { url: URL_TO_TEST });
for (let i = 0; i < 300; i++) { await sleep(200); if (await js(`!!document.getElementById('loading') && document.getElementById('loading').hidden`) === true) break; }
R.loadSeconds = (Date.now() - t0) / 1000;
await sleep(600);
R.signInPrompt = await js(`(/sign.?in|log.?in|password/i.exec(document.body.innerText) || [null])[0]`);
await shot('01_first_load.png');

const SNAP = `(() => { const t = id => document.getElementById(id)?.textContent.trim();
  return { view: document.querySelector('.st-tab.active[data-view]')?.dataset.view, company: document.getElementById('company').value, year: document.getElementById('year').value,
    picker: document.getElementById('flaggedPicker').value, pickerDisabled: document.getElementById('flaggedPicker').disabled, pickerOptions: document.getElementById('flaggedPicker').options.length - (document.getElementById('flaggedPicker').disabled ? 0 : 1),
    caption: t('flagCaption'), prev: document.getElementById('prevFlag').disabled, widest: document.getElementById('widestFlag').disabled, next: document.getElementById('nextFlag').disabled,
    title: t('chartTitle'), date: t('selectedDate'), label: t('flagLabel'), close: t('closeMetric'), change: t('changeMetric'), range: t('rangeMetric'), rangeDollars: t('rangeDollarMetric'), co: t('coMetric'),
    chartAria: document.querySelector('#detailChart svg')?.getAttribute('aria-label'), yTitle: document.querySelector('#detailChart .axis-title')?.textContent,
    context: t('contextTitle'), summary: document.getElementById('shortSummary').innerText.replace(/\\s+/g, ' ').slice(0, 420),
    coHeadline: t('coflagHeadline'), coCaption: t('coflagCaption'), coDate: document.getElementById('coflagDate').value, scrollY: Math.round(scrollY) }; })()`;
const POS = `(() => { const out = {}; for (const id of ['company','year','flaggedPicker','prevFlag','chartMode','focus','chartTitle','detailChart','contextTitle','shortSummary','newsPanel','compareChart','coflagDate','coflagChart','heatmap']) {
  const e = document.getElementById(id); if (!e) continue; const r = e.getBoundingClientRect(); out[id] = { top: Math.round(r.top + scrollY), left: Math.round(r.left), width: Math.round(r.width), visible: e.offsetParent !== null }; }
  out.viewportHeight = innerHeight; out.pageHeight = document.documentElement.scrollHeight; out.sidebarFixed = getComputedStyle(document.querySelector('aside')).position; return out; })()`;

// ---------- control inventory ----------
R.controls = await js(`(() => { const seen = {}; const out = [];
  for (const el of document.querySelectorAll('select, button, a[href], summary, input, [role=tab], [tabindex]')) {
    const where = el.closest('aside') ? 'sidebar' : el.closest('#compareView') ? 'compare tab' : el.closest('#explorerView') ? 'explorer tab' : 'main';
    const label = (el.closest('label')?.querySelector('span')?.textContent || el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 50);
    const key = el.tagName + '|' + (el.id || el.className?.baseVal || el.className) + '|' + where;
    if (seen[key]) { seen[key].count++; continue; }
    seen[key] = { tag: el.tagName.toLowerCase(), id: el.id || null, cls: String(el.className?.baseVal ?? el.className), label, where, count: 1 }; out.push(seen[key]); }
  return out; })()`);
R.positions = await js(POS);
R.open = await js(SNAP);

// ---------- Phase 3 check: company control vs the chart it changes ----------
await js(`scrollTo(0,0)`);
await setSelect('company', 'TSLA'); await sleep(300);
R.phase3 = { afterTSLA: await js(SNAP), chartVisible: await js(`(() => { const r = document.getElementById('detailChart').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()`),
  companyVisible: await js(`(() => { const r = document.getElementById('company').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()`) };
await shot('02_after_company_TSLA_top.png');
// Scrolled down to the news: is the company control still in view?
await js(`document.getElementById('contextTitle').scrollIntoView({ block: 'start' })`); await sleep(200);
R.phase3.companyVisibleWhenScrolled = await js(`(() => { const r = document.getElementById('company').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`);
await shot('03_scrolled_context_sidebar.png');
await js(`scrollTo(0,0)`); await setSelect('company', 'AAPL');

// ---------- all 8 stocks (2025) ----------
R.stocks = [];
for (const s of ['AAPL', 'ADBE', 'AMZN', 'GOOGL', 'META', 'MSFT', 'NVDA', 'TSLA']) { await setSelect('company', s); await sleep(120); R.stocks.push(await js(SNAP)); }
await setSelect('company', 'AAPL');

// ---------- every year × stock: flagged counts and default day ----------
R.years = {};
for (const y of ['full', '2024', '2025', '2026']) {
  await setSelect('year', y); R.years[y] = {};
  for (const s of ['AAPL', 'ADBE', 'AMZN', 'GOOGL', 'META', 'MSFT', 'NVDA', 'TSLA']) {
    await setSelect('company', s); await sleep(80); const x = await js(SNAP);
    R.years[y][s] = { flagged: x.pickerDisabled ? 0 : x.pickerOptions, date: x.date, label: x.label, caption: x.caption, buttons: [x.prev, x.widest, x.next] };
  }
}
// ---------- edge: no flags (NVDA 2026) ----------
await setSelect('year', '2026'); await setSelect('company', 'NVDA'); await sleep(200);
R.noFlags = await js(SNAP); R.noFlags.pickerText = await js(`document.getElementById('flaggedPicker').selectedOptions[0]?.textContent`);
await shot('04_no_flags_NVDA_2026.png');
// ---------- Previous / Next / Widest walk (AAPL 2025) ----------
await setSelect('year', '2025'); await setSelect('company', 'AAPL');
await js(`(() => { const p = document.getElementById('flaggedPicker'); p.value = p.options[1].value; p.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const walk = [await js(`document.getElementById('selectedDate').textContent`)];
for (let i = 0; i < 25; i++) { if (await js(`document.getElementById('nextFlag').disabled`)) break; await js(`document.getElementById('nextFlag').click()`); walk.push(await js(`document.getElementById('selectedDate').textContent`)); }
R.walk = { visited: walk.length, last: await js(SNAP) };
await js(`document.getElementById('widestFlag').click()`); R.afterWidest = await js(SNAP);
// ---------- chart click on an unflagged day, then the picker ----------
let box = await js(`(() => { const e = document.querySelector('#detailChart svg'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
await sleep(200); await realClick(box.x + box.w * 0.8, box.y + box.h * 0.5);
R.chartClick = await js(SNAP); R.chartClick.pickerText = await js(`document.getElementById('flaggedPicker').selectedOptions[0]?.textContent`);
// ---------- chart view and focus ----------
R.views = {};
for (const m of ['candles', 'range', 'band']) { await setSelect('chartMode', m); R.views[m] = await js(`({ rects: document.querySelectorAll('#detailChart rect').length, band: !!document.querySelector('#detailChart .range-band'), yTitle: document.querySelector('#detailChart .axis-title').textContent, legend: document.getElementById('seriesName').textContent })`); if (m === 'candles') await shot('05_candles.png'); }
await setSelect('focus', 'nearby'); R.views.nearbyDots = await js(`document.querySelectorAll('#detailChart .day-dot').length`); await shot('06_nearby.png');
await setSelect('focus', 'full');
// ---------- first and last dataset dates (All years) ----------
await setSelect('year', 'full'); await setSelect('company', 'AAPL');
box = await js(`(() => { const e = document.querySelector('#detailChart svg'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
await sleep(200); await realClick(box.x + 66, box.y + box.h / 2); R.firstDate = await js(SNAP);
R.firstDate.news = await js(`document.getElementById('newsPanel').innerText.slice(0, 300)`);
await realClick(box.x + box.w - 20, box.y + box.h / 2); R.lastDate = await js(SNAP);
// ---------- news date and SEC tab, annual context (TSLA 2024-12-18) ----------
await setSelect('year', '2024'); await setSelect('company', 'TSLA'); await setSelect('flaggedPicker', '2024-12-18'); await sleep(150);
R.tsla = await js(SNAP);
await js(`document.querySelector('[data-tab=filing]').click()`);
R.filing = await js(`document.getElementById('filingPanel').innerText.slice(0, 900)`);
R.filingExpanders = await js(`[...document.querySelectorAll('#filingPanel summary')].map(s => s.textContent)`);
await js(`document.getElementById('contextTitle').scrollIntoView({ block: 'start' })`); await shot('07_filing_tab_TSLA.png');
await js(`document.querySelector('[data-tab=news]').click()`);
const newsOptions = await js(`[...document.querySelectorAll('#newsDate option')].map(o => o.value)`);
if (Array.isArray(newsOptions) && newsOptions.length > 1) { await js(`(() => { const s = document.getElementById('newsDate'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); }
R.newsSecond = await js(`document.getElementById('newsPanel').innerText.slice(0, 400)`);
// ---------- source records and brief download (AAPL 2025-04-09) ----------
await setSelect('year', '2025'); await setSelect('company', 'AAPL'); await sleep(150);
R.defaultAgain = await js(SNAP);
R.sourceRecords = await js(`[...document.querySelectorAll('#shortSummary .st-expander p')].map(p => p.innerText)`);
await js(`document.querySelector('[data-brief]').click()`); await sleep(1200);
// ---------- compare tab ----------
await js(`document.querySelector('.st-tab[data-view=compare]').click()`); await sleep(400); await js(`scrollTo(0,0)`);
R.compare = await js(`({ chips: [...document.querySelectorAll('.chip')].map(c => c.textContent.replace('×','')), lines: document.querySelectorAll('#compareChart svg path').length, legend: document.querySelector('.compare-legend')?.innerText, yTitle: document.querySelector('#compareChart .axis-title')?.textContent, coDate: document.getElementById('coflagDate').value, headline: document.getElementById('coflagHeadline').textContent, caption: document.getElementById('coflagCaption').textContent, bars: [...document.querySelectorAll('.co-fit-row')].map(r => r.getAttribute('aria-label')), summary: [...document.querySelectorAll('#summaryTable tbody tr')].map(r => r.innerText.replace(/\\t/g, ' | ')), summaryCaption: document.getElementById('summaryCaption').textContent, heatCells: document.querySelectorAll('.heatmap tbody td').length, heatSample: [...document.querySelectorAll('.heatmap tbody td')].slice(0, 4).map(td => td.title) })`);
await shot('08_compare_top.png');
// Sidebar controls while on the compare tab: what visibly changes?
const beforeCompare = await js(`document.getElementById('compareView').innerText.length + '|' + document.getElementById('compareChart').innerHTML.length`);
await setSelect('chartMode', 'candles'); await sleep(150);
R.compareSidebar = { chartModeChangesCompare: (await js(`document.getElementById('compareView').innerText.length + '|' + document.getElementById('compareChart').innerHTML.length`)) !== beforeCompare };
await setSelect('chartMode', 'band');
await setSelect('focus', 'nearby'); R.compareSidebar.focusChangesCompare = (await js(`document.getElementById('compareView').innerText.length + '|' + document.getElementById('compareChart').innerHTML.length`)) !== beforeCompare;
await setSelect('focus', 'full');
await setSelect('company', 'NVDA'); await sleep(150);
R.compareSidebar.companyNVDA = await js(`({ chips: [...document.querySelectorAll('.chip')].map(c => c.textContent.replace('×','')), caption: document.getElementById('coflagCaption').textContent, coDate: document.getElementById('coflagDate').value, outlined: document.querySelector('.co-fit-row.co-selected span')?.textContent })`);
await setSelect('company', 'AAPL');
// Remove all chips: empty compare chart
for (const s of ['AAPL', 'MSFT', 'NVDA', 'TSLA']) await js(`document.querySelector('[data-remove-chip=${s}]')?.click()`);
R.compareEmpty = await js(`document.getElementById('compareChart').innerText`);
await js(`(() => { const s = document.getElementById('addCompany'); s.value = 'GOOGL'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
R.compareAfterAdd = await js(`[...document.querySelectorAll('.chip')].map(c => c.textContent.replace('×',''))`);
// Co-flag table tab and date change
await js(`document.querySelector('[data-cotab=table]').click()`);
R.coTable = await js(`document.getElementById('coflagTable').innerText`);
await setSelect('coflagDate', '2025-08-01'); await sleep(150);
R.coAug1 = await js(`({ headline: document.getElementById('coflagHeadline').textContent, table: document.getElementById('coflagTable').innerText })`);
await setSelect('coflagDate', '2025-04-09');
await js(`document.getElementById('exportCoflag').click()`); await sleep(800);
await js(`document.getElementById('exportSummary').click()`); await sleep(800);
await js(`document.getElementById('heatmap').scrollIntoView({ block: 'start' })`); await shot('09_heatmap.png');
// Compare, year 2024 (one month) and All years
await setSelect('year', '2024'); R.compare2024 = await js(`({ heatCols: document.querySelectorAll('.heatmap tfoot td').length, headline: document.getElementById('coflagHeadline').textContent })`);
await setSelect('year', 'full'); R.compareFull = await js(`({ heatCols: document.querySelectorAll('.heatmap tfoot td').length, summaryCaption: document.getElementById('summaryCaption').textContent })`);
await setSelect('year', '2025');
// About expander and links
await js(`[...document.querySelectorAll('summary')].find(s => s.textContent.includes('About the data')).click()`);
R.about = await js(`[...document.querySelectorAll('summary')].find(s => s.textContent.includes('About the data')).parentElement.innerText`);
R.links = await js(`[...document.querySelectorAll('a[href]')].map(a => a.textContent.trim() + ' -> ' + a.href).filter((v, i, all) => all.indexOf(v) === i)`);
// ---------- downloads ----------
R.downloads = {};
for (const f of readdirSync(downloads).filter((x) => /\.(md|csv)$/.test(x))) R.downloads[f] = readFileSync(join(downloads, f), 'utf8');
// ---------- labels ----------
await js(`document.querySelector('.st-tab[data-view=explorer]').click()`); await sleep(300);
R.labels = await js(`({ metricLabels: [...document.querySelectorAll('.metric-label')].map(e => e.textContent.trim()), legend: document.querySelector('.chart-legend').innerText, yTitle: document.querySelector('#detailChart .axis-title').textContent, xTicks: [...document.querySelectorAll('#detailChart svg > text:not(.axis-title)')].filter(t => +t.getAttribute('y') > 200).map(t => t.textContent), helpTitles: [...document.querySelectorAll('[title]')].map(e => e.getAttribute('title')).slice(0, 12) })`);
// ---------- context, not causation ----------
R.wording = await js(`(() => {
  const rx = /\\b(caused|causes|because of|due to|drove|driven by|led to|explains? the move|will (rise|fall)|buy|sell signal|predict)/gi;
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll('.takeaway, .source-text, #shortSummary p:not(.st-caption)').forEach(e => e.remove());
  const own = clone.textContent.replace(/\\s+/g, ' ');
  const hits = [...own.matchAll(rx)].map(m => own.slice(Math.max(0, m.index - 60), m.index + 60));
  // Every excerpt the page can show: is causal wording always labelled?
  const causal = /\\b(caused|because of|due (primarily |mainly |largely )?to|drove|driven by|led to|in response to)\\b/i;
  let shown = 0, causalShown = 0, unlabelled = [];
  for (const n of STOCK_DATA.news) for (const p of pickSentences(n.highlights, 2)) { shown++; if (causal.test(p.text)) { causalShown++; if (!p.sourceWording) unlabelled.push(p.text.slice(0, 140)); } }
  return { dashboardWordingHits: hits, newsExcerpts: shown, newsExcerptsWithCausalWords: causalShown, unlabelled: unlabelled.slice(0, 5), unlabelledCount: unlabelled.length };
})()`);
// ---------- window sizes ----------
R.sizes = {};
for (const [w, h] of [[1400, 900], [390, 844]]) {
  await viewport(w, h); await js(`scrollTo(0,0)`); await sleep(300);
  R.sizes[w] = await js(`(() => { const top = id => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
    return { pageWidth: document.documentElement.scrollWidth, innerWidth, overflow: document.documentElement.scrollWidth > innerWidth + 1,
      cutText: [...document.querySelectorAll('select, button, .st-metric b, .delta, .chart-heading *')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2).map(e => (e.id || e.className) + ': ' + (e.selectedOptions ? e.selectedOptions[0]?.textContent : e.textContent).trim().slice(0, 40)),
      companyTop: top('company'), chartTop: top('detailChart'), contextTop: top('contextTitle'), pageHeight: document.documentElement.scrollHeight }; })()`);
  await shot(`10_top_${w}px.png`);
}
await viewport(390, 844); await js(`document.getElementById('detailChart').scrollIntoView({ block: 'start' })`); await shot('11_phone_chart.png');
R.consoleProblems = consoleProblems;
R.finished = new Date().toISOString();
writeFileSync(join(OUT, 'results.json'), JSON.stringify(R, null, 2));
ws.close(); chrome.kill(); await sleep(400);
rmSync(profile, { recursive: true, force: true }); rmSync(downloads, { recursive: true, force: true });
console.log('done', R.loadSeconds, 's load;', consoleProblems.length, 'console problems');
