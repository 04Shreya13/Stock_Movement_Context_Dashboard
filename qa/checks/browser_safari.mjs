// Browser part of dashboard-qa, in Safari (same checks as browser_haley.mjs, which drives Chrome).
// Drives Safari through safaridriver (WebDriver, built into macOS; needs Safari's
// "Allow remote automation" setting and `safaridriver --enable`). Nothing to install.
// Each WebDriver session is a fresh, separate Safari window with no saved data.
//
// Run from the project root:
//   node qa/checks/browser_safari.mjs <url> <evidence-folder>
// Writes <evidence-folder>/results.json and screenshots.
//
// Differences from the Chrome script, because WebDriver works differently:
// - Downloads: the page's download links are intercepted and the file text is read
//   inside the page, so nothing is saved to the Downloads folder.
// - Console: errors are caught by a listener added after load (an error while the
//   page first loads shows up instead as the page never finishing loading).
// - Window size: Safari sets the outer window size; the script adjusts it until the
//   page width (innerWidth) is the size asked for, and records what it got.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const URL_TO_TEST = process.argv[2];
const OUT = process.argv[3];
mkdirSync(OUT, { recursive: true });
const PORT = 4445;
const driver = spawn('/usr/bin/safaridriver', ['-p', String(PORT)], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = `http://127.0.0.1:${PORT}`;
async function wd(method, path, body) {
  const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json();
  if (json.value && json.value.error) throw new Error(path + ': ' + json.value.error + ' ' + json.value.message);
  return json.value;
}
let session;
for (let i = 0; i < 50 && !session; i++) { await sleep(200); try { session = (await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } })).sessionId; } catch (e) { if (i === 49) throw e; } }
const S = `/session/${session}`;
async function js(expression) {
  try { return await wd('POST', S + '/execute/sync', { script: 'return (' + expression + ');', args: [] }); }
  catch (e) { return 'PAGE ERROR: ' + String(e.message).slice(0, 300); }
}
async function jsAsync(promiseExpression) {
  try { return await wd('POST', S + '/execute/async', { script: 'const done = arguments[arguments.length - 1]; (' + promiseExpression + ').then(done, e => done("PAGE ERROR: " + e));', args: [] }); }
  catch (e) { return 'PAGE ERROR: ' + String(e.message).slice(0, 300); }
}
async function shot(name) { await sleep(250); const b64 = await wd('GET', S + '/screenshot'); writeFileSync(join(OUT, name), Buffer.from(b64, 'base64')); }
async function viewport(w, h) {
  // Set the outer window, then correct for Safari's toolbar and borders so innerWidth/innerHeight match
  let rect = await wd('POST', S + '/window/rect', { x: 0, y: 0, width: w, height: h });
  for (let i = 0; i < 3; i++) {
    const inner = await js(`({ w: innerWidth, h: innerHeight })`);
    if (inner.w === w && inner.h === h) break;
    rect = await wd('POST', S + '/window/rect', { x: 0, y: 0, width: rect.width + (w - inner.w), height: rect.height + (h - inner.h) });
  }
  await sleep(400);
  return js(`({ innerWidth, innerHeight })`);
}
async function realClick(x, y) {
  await wd('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [
    { type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y), origin: 'viewport' }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] });
  await wd('DELETE', S + '/actions'); await sleep(200);
}
const setSelect = (id, value) => js(`(() => { const e = document.getElementById('${id}'); e.value = '${value}'; e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; })()`);

const R = { url: URL_TO_TEST, started: new Date().toISOString(), browser: null };
R.windowRequested = await viewport(1400, 900);

// ---------- load ----------
const t0 = Date.now();
await wd('POST', S + '/url', { url: URL_TO_TEST });
for (let i = 0; i < 300; i++) { await sleep(200); if (await js(`!!document.getElementById('loading') && document.getElementById('loading').hidden`) === true) break; }
R.loadSeconds = (Date.now() - t0) / 1000;
R.loaded = await js(`!!document.getElementById('loading') && document.getElementById('loading').hidden`);
R.browser = await js(`navigator.userAgent`);
// Catch later errors, and intercept downloads so their text can be checked without saving files
await js(`(() => { window.__qaErrors = []; window.__qaDownloads = [];
  addEventListener('error', e => __qaErrors.push('error: ' + e.message));
  addEventListener('unhandledrejection', e => __qaErrors.push('rejection: ' + e.reason));
  const origError = console.error; console.error = (...a) => { __qaErrors.push('console.error: ' + a.join(' ')); origError.apply(console, a); };
  const blobs = new Map(); const origURL = URL.createObjectURL;
  URL.createObjectURL = b => { const u = origURL.call(URL, b); blobs.set(u, b); return u; };
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.download && blobs.has(this.href)) { __qaDownloads.push({ name: this.download, blob: blobs.get(this.href) }); return; } return origClick.call(this); };
  return true; })()`);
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
R.downloads = await jsAsync(`Promise.all(window.__qaDownloads.map(async d => [d.name, await d.blob.text()])).then(Object.fromEntries)`);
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
  const got = await viewport(w, h); await js(`scrollTo(0,0)`); await sleep(300);
  R.sizes[w] = { windowGot: got, ...(await js(`(() => { const top = id => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
    return { pageWidth: document.documentElement.scrollWidth, innerWidth, overflow: document.documentElement.scrollWidth > innerWidth + 1,
      cutText: [...document.querySelectorAll('select, button, .st-metric b, .delta, .chart-heading *')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2).map(e => (e.id || e.className) + ': ' + (e.selectedOptions ? e.selectedOptions[0]?.textContent : e.textContent).trim().slice(0, 40)),
      companyTop: top('company'), chartTop: top('detailChart'), contextTop: top('contextTitle'), pageHeight: document.documentElement.scrollHeight }; })()`)) };
  await shot(`10_top_${w}px.png`);
}
await viewport(390, 844); await js(`document.getElementById('detailChart').scrollIntoView({ block: 'start' })`); await shot('11_phone_chart.png');
R.consoleProblems = await js(`window.__qaErrors`);
R.finished = new Date().toISOString();
writeFileSync(join(OUT, 'results.json'), JSON.stringify(R, null, 2));
await wd('DELETE', S); driver.kill(); await sleep(300);
console.log('done', R.loadSeconds, 's load;', (R.consoleProblems || []).length, 'console problems;', R.browser);
