// Browser part of dashboard-qa Run 1 (live site, before the redesign).
// Drives a fresh headless Chrome profile over the Chrome DevTools Protocol
// (Node 24 has fetch and WebSocket built in, so nothing needs installing).
//
// Run from the project root:
//   node qa/checks/browser_run1.mjs [url]
// Writes qa/evidence/run1/results.json and screenshots in the same folder.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_TO_TEST = process.argv[2] || 'https://04shreya13.github.io/Stock_Movement_Context_Dashboard/';
const OUT = 'qa/evidence/run1';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'qa-profile-'));   // fresh profile every run
const downloads = mkdtempSync(join(tmpdir(), 'qa-downloads-'));

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--window-size=1400,900', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 1;
const waiting = new Map();
const consoleProblems = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') consoleProblems.push('exception: ' + msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) consoleProblems.push(msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
  if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(msg.params.entry.level)) consoleProblems.push('log ' + msg.params.entry.level + ': ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
});
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => waiting.set(id, resolve));
}
async function js(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result.exceptionDetails) throw new Error('page error: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 400));
  return res.result.result.value;
}
async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, name), Buffer.from(res.result.data, 'base64'));
  return join(OUT, name);
}
async function viewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await sleep(400);
}
async function realClick(x, y) {   // a real mouse click at page coordinates in the viewport
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
  await sleep(150);
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true });
await viewport(1400, 900);

const results = { url: URL_TO_TEST, started: new Date().toISOString() };

// ---------- load ----------
const t0 = Date.now();
await send('Page.navigate', { url: URL_TO_TEST });
for (let i = 0; i < 300; i++) {
  await sleep(200);
  try { if (await js(`!!document.getElementById('explorer') && !document.getElementById('explorer').hidden`)) break; } catch {}
}
results.loadSeconds = (Date.now() - t0) / 1000;
await sleep(500);
results.signInPrompt = await js(`/sign.?in|log.?in|password|account/i.test(document.body.innerText) ? document.body.innerText.match(/.{0,40}(sign.?in|log.?in|password|account).{0,40}/i)[0] : null`);
await shot('01_first_load_top.png');

// Snapshot of everything a stock change should (or should not) update
const SNAP = `(() => {
  const t = (id) => (document.getElementById(id) || {}).textContent?.trim() ?? null;
  const rel = document.querySelector('#relativeChart svg');
  const bold = rel ? [...rel.querySelectorAll('path:not(.faded)')].map(p => p.getAttribute('stroke')) : [];
  const relPaths = rel ? [...rel.querySelectorAll('path')].map(p => p.getAttribute('d')).sort().join('|').length : 0;
  return {
    period: document.getElementById('period').value, stock: document.getElementById('stock').value,
    coverage: t('coverage'), chartTitle: t('chartTitle'), stockCoverage: t('stockCoverage'),
    eventCount: t('eventCount'), firstEventRow: document.querySelector('#eventRows tr')?.innerText.replace(/\\s+/g,' ').trim(),
    selectedDate: t('selectedDate'), selectedPrice: t('selectedPrice'), rangeMetric: t('rangeMetric'), coMetric: t('coMetric'),
    contextHidden: document.getElementById('contextPanel').hidden, contextTitle: t('contextTitle'), compareTitle: t('compareTitle'),
    detailAria: document.querySelector('#detailChart svg')?.getAttribute('aria-label') || t('detailChart'),
    relativeBoldStroke: bold, relativePathsSignature: relPaths,
    summaryChosen: document.querySelector('#summaryRows tr.chosen')?.dataset.stock, cardActive: document.querySelector('.company-card.active')?.dataset.stock,
    filingAge: document.querySelector('.filing-age')?.textContent, filingType: document.querySelector('.filing-type')?.textContent,
    newsNote: document.querySelector('#newsPanel .data-note, #newsPanel .empty')?.textContent,
    scrollY: Math.round(scrollY),
  };
})()`;
const POS = `(() => {
  const ids = ['period','stock','coverage','relativeChart','summaryTable','chartTitle','companyCards','detailChart','eventRows','contextPanel'];
  const out = {};
  for (const id of ids) { const el = document.getElementById(id); if (!el) continue; const r = el.getBoundingClientRect(); out[id] = { top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), left: Math.round(r.left), width: Math.round(r.width) }; }
  out.viewportHeight = innerHeight; out.pageHeight = document.documentElement.scrollHeight;
  return out;
})()`;

// ---------- control inventory ----------
results.controls = await js(`(() => {
  const els = [...document.querySelectorAll('select, button, a[href], summary, input, [role=button], [tabindex]')];
  const seen = new Set(); const out = [];
  for (const el of els) {
    const section = el.closest('section, aside, header, footer, dialog, .panel, .notice')?.querySelector('.eyebrow')?.textContent
      || el.closest('aside') && 'sidebar' || el.closest('header') && 'header' || el.closest('footer') && 'footer' || el.closest('dialog') && 'dialog' || el.closest('.notice') && 'notice' || '';
    const label = (el.closest('label')?.childNodes[0]?.textContent || el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g,' ').trim().slice(0, 60);
    const key = el.tagName + '|' + (el.id || el.className?.baseVal || el.className) + '|' + section;
    const r = el.getBoundingClientRect();
    if (seen.has(key)) { out.find(o => o.key === key).count++; continue; }
    seen.add(key);
    out.push({ key, tag: el.tagName.toLowerCase(), id: el.id || null, cls: String(el.className?.baseVal ?? el.className), label, section, top: Math.round(r.top + scrollY), count: 1 });
  }
  return out;
})()`);
results.positions = await js(POS);

// ---------- Phase 3 check: change the stock dropdown from the top of the page ----------
await js(`scrollTo(0,0)`);
const beforeTop = await js(SNAP);
await shot('02_top_before_stock_change_AAPL.png');
await js(`(() => { const s = document.getElementById('stock'); s.value = 'TSLA'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(300);
const afterTop = await js(SNAP);
await shot('03_top_after_stock_change_TSLA.png');
results.phase3 = {
  before: beforeTop, after: afterTop,
  detailChartVisibleAtTop: await js(`(() => { const r = document.getElementById('detailChart').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()`),
  eventTableVisibleAtTop: await js(`(() => { const r = document.getElementById('eventRows').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })()`),
};
await js(`document.getElementById('detailChart').scrollIntoView({block:'center'})`);
await sleep(200);
await shot('04_detail_chart_after_TSLA.png');

// ---------- all 8 stocks through the stock dropdown (full range) ----------
results.stocks = [];
for (const s of ['AAPL', 'ADBE', 'AMZN', 'GOOGL', 'META', 'MSFT', 'NVDA', 'TSLA']) {
  await js(`(() => { const e = document.getElementById('stock'); e.value = '${s}'; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(150);
  results.stocks.push(await js(SNAP));
}
results.summaryFull = await js(`[...document.querySelectorAll('#summaryRows tr')].map(r => r.innerText.split('\\t').map(x => x.trim()))`);
results.summaryHeaders = await js(`[...document.querySelectorAll('#summaryHead th')].map(h => h.textContent.trim())`);

// ---------- every stock × period: flagged-day counts ----------
results.periodCounts = {};
for (const p of ['full', '2024', '2025', '2026']) {
  await js(`(() => { const e = document.getElementById('period'); e.value = '${p}'; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(150);
  results.periodCounts[p] = { coverage: await js(`document.getElementById('coverage').textContent`), stocks: {} };
  for (const s of ['AAPL', 'ADBE', 'AMZN', 'GOOGL', 'META', 'MSFT', 'NVDA', 'TSLA']) {
    await js(`(() => { const e = document.getElementById('stock'); e.value = '${s}'; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(80);
    const snap = await js(SNAP);
    results.periodCounts[p].stocks[s] = { eventCount: snap.eventCount, selectedDate: snap.selectedDate, contextHidden: snap.contextHidden, firstEventRow: snap.firstEventRow };
  }
}

// ---------- edge case: empty selection (NVDA, 2026) ----------
await js(`(() => { const e = document.getElementById('period'); e.value = '2026'; e.dispatchEvent(new Event('change', { bubbles: true })); const s = document.getElementById('stock'); s.value = 'NVDA'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(200);
results.emptyNVDA2026 = await js(SNAP);
results.emptyNVDA2026.eventMessage = await js(`document.getElementById('eventRows').innerText.trim()`);
await js(`document.getElementById('eventRows').scrollIntoView({block:'center'})`);
await sleep(200);
await shot('05_empty_NVDA_2026.png');
// Click a day on the chart in an empty period: does the context come back?
const chartBox = await js(`(() => { const e = document.querySelector('#detailChart svg'); e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
await sleep(200);
await realClick(chartBox.x + chartBox.w * 0.5, chartBox.y + chartBox.h * 0.5);
results.emptyNVDA2026AfterChartClick = await js(SNAP);

// ---------- edge case: shortest period (2024, December only) ----------
await js(`(() => { const e = document.getElementById('period'); e.value = '2024'; e.dispatchEvent(new Event('change', { bubbles: true })); const s = document.getElementById('stock'); s.value = 'AAPL'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(200);
results.period2024AAPL = await js(SNAP);

// ---------- edge case: first and last dataset dates (click chart edges, full range) ----------
await js(`(() => { const e = document.getElementById('period'); e.value = 'full'; e.dispatchEvent(new Event('change', { bubbles: true })); const s = document.getElementById('stock'); s.value = 'AAPL'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(200);
let box = await js(`(() => { const e = document.querySelector('#detailChart svg'); e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
await sleep(200);
await realClick(box.x + 53, box.y + box.h / 2);
results.firstDate = await js(SNAP);
results.firstDate.newsPanelText = await js(`document.getElementById('newsPanel').innerText.slice(0, 300)`);
await realClick(box.x + box.w - 21, box.y + box.h / 2);
results.lastDate = await js(SNAP);
await shot('06_last_date_selected.png');

// ---------- other controls ----------
results.controlTests = {};
// Chart mode buttons
await js(`document.querySelector('[data-mode=range]').click()`);
await sleep(150);
results.controlTests.rangeMode = { aria: await js(`document.querySelector('#detailChart svg').getAttribute('aria-label')`), legend: await js(`document.getElementById('detailSeriesName').textContent`), yTicks: await js(`[...document.querySelectorAll('#detailChart svg text')].slice(0,3).map(t=>t.textContent)`) };
await js(`document.querySelector('[data-mode=close]').click()`);
// Legend toggle on the relative chart: hide all lines
await js(`document.getElementById('relativeChart').scrollIntoView({block:'center'})`);
const legendBefore = await js(SNAP);
// Re-find each button before clicking: every click redraws the legend
for (const s of ['AAPL','ADBE','AMZN','GOOGL','META','MSFT','NVDA','TSLA']) await js(`document.querySelector('[data-line=${s}]').click()`);
await sleep(150);
results.controlTests.hideAllLines = { message: await js(`document.getElementById('relativeChart').innerText.trim()`), detailUnchanged: (await js(SNAP)).chartTitle === legendBefore.chartTitle };
await shot('07_all_lines_hidden.png');
for (const s of ['AAPL','ADBE','AMZN','GOOGL','META','MSFT','NVDA','TSLA']) await js(`document.querySelector('[data-line=${s}]').click()`);
// Summary table sort + row click
await js(`document.querySelector('[data-sort=period_change]').click()`);
results.controlTests.sortChangeAsc = await js(`[...document.querySelectorAll('#summaryRows tr')].map(r => r.dataset.stock)`);
await js(`document.querySelector('[data-sort=period_change]').click()`);
results.controlTests.sortChangeDesc = await js(`[...document.querySelectorAll('#summaryRows tr')].map(r => r.dataset.stock)`);
await js(`document.querySelector('#summaryRows tr[data-stock=GOOGL] button').click()`);
await sleep(150);
results.controlTests.summaryRowClickGOOGL = await js(SNAP);
// Company card click
await js(`document.querySelector('.company-card[data-stock=META]').click()`);
await sleep(150);
results.controlTests.cardClickMETA = await js(SNAP);
// Flagged-day row click (third row)
await js(`document.querySelectorAll('#eventRows tr')[2].click()`);
await sleep(150);
results.controlTests.eventRow3META = await js(SNAP);
// Tabs
await js(`document.querySelector('[data-tab=filing]').click()`);
results.controlTests.filingTab = { newsHidden: await js(`document.getElementById('newsPanel').hidden`), filingHidden: await js(`document.getElementById('filingPanel').hidden`), heading: await js(`document.getElementById('filingPanel').innerText.slice(0, 400)`) };
await js(`document.getElementById('contextPanel').scrollIntoView({block:'start'})`);
await sleep(200);
await shot('08_filing_tab.png');
await js(`document.querySelector('[data-tab=news]').click()`);
// Shortlist: save two days, view, export, open, remove
await js(`document.getElementById('saveBtn').click()`);
await js(`(() => { const s = document.getElementById('stock'); s.value = 'AAPL'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(150);
await js(`document.getElementById('saveBtn').click()`);
results.controlTests.saveCount = await js(`document.getElementById('savedCount').textContent`);
results.controlTests.shortlistSavedDays = [results.controlTests.eventRow3META, await js(SNAP)];
await js(`document.getElementById('exportBtn').click()`);
await sleep(1500);
const files = readdirSync(downloads).filter((f) => f.endsWith('.csv'));
results.controlTests.exportFiles = files;
results.controlTests.exportCsv = files.length ? readFileSync(join(downloads, files[0]), 'utf8') : null;
await js(`document.getElementById('shortlistNav').click()`);
await sleep(200);
await js(`scrollTo(0,0)`);
await shot('09_shortlist_view.png');
results.controlTests.shortlistView = await js(`document.getElementById('shortlistItems').innerText`);
results.controlTests.shortlistViewExplorerHidden = await js(`document.getElementById('explorer').hidden`);
await js(`document.querySelector('[data-open]').click()`);
await sleep(300);
results.controlTests.reviewContextOpened = await js(SNAP);
await js(`document.getElementById('shortlistNav').click()`);
await js(`document.querySelector('[data-remove]').click()`);
results.controlTests.afterRemoveCount = await js(`document.getElementById('savedCount').textContent`);
await js(`document.getElementById('overviewNav').click()`);
// Methodology dialog and About button
await js(`document.getElementById('aboutBtn').click()`);
results.controlTests.aboutOpensDialog = await js(`document.getElementById('methodDialog').open`);
await shot('10_method_dialog.png');
await js(`document.getElementById('closeDialog').click()`);
results.controlTests.dialogClosed = !(await js(`document.getElementById('methodDialog').open`));
results.controlTests.links = await js(`[...document.querySelectorAll('a[href]')].map(a => ({ text: a.textContent.trim(), href: a.href, target: a.target }))`);
// Tooltip text on the detail chart (hover)
box = await js(`(() => { const e = document.querySelector('#detailChart svg'); e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
await sleep(200);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + box.w * 0.6, y: box.y + box.h / 2 });
await sleep(200);
results.controlTests.detailTooltip = await js(`document.getElementById('chartTooltip').innerText`);
box = await js(`(() => { const e = document.querySelector('#relativeChart svg'); e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
await sleep(200);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + box.w * 0.6, y: box.y + box.h / 2 });
await sleep(200);
results.controlTests.relativeTooltip = await js(`document.getElementById('chartTooltip').innerText`);
await shot('11_relative_tooltip.png');

// ---------- labels: chart titles, axes ----------
results.labels = await js(`(() => ({
  relativeTitle: document.querySelector('#relativeChart').closest('section').previousElementSibling?.innerText,
  relativeAxisText: [...document.querySelectorAll('#relativeChart svg text')].map(t => t.textContent),
  detailTitle: document.getElementById('chartTitle').textContent,
  detailAxisText: [...document.querySelectorAll('#detailChart svg text')].map(t => t.textContent),
  eventHeaders: [...document.querySelectorAll('.events th')].map(t => t.textContent),
}))()`);

// ---------- context, not causation: scan the page's own wording ----------
results.wording = await js(`(() => {
  const rx = /\\b(caused|causes|because of|due to|drove|driven by|led to|explains? the move|will (rise|fall)|buy|sell signal|predict)/gi;
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll('.quick-summary, .filing-text, #newsPanel details, #filingPanel').forEach(e => e.remove());
  const own = clone.textContent.replace(/\\s+/g, ' ');
  const attrs = [...document.querySelectorAll('[title],[aria-label]')].map(e => (e.getAttribute('title')||'') + ' ' + (e.getAttribute('aria-label')||'')).join(' ');
  const hitsOwn = [...(own + ' ' + attrs).matchAll(rx)].map(m => (own + ' ' + attrs).slice(Math.max(0, m.index - 60), m.index + 60));
  const source = [...document.querySelectorAll('.quick-summary li')].map(li => li.textContent);
  const hitsSource = source.filter(s => rx.test(s));
  return { hitsInDashboardWording: hitsOwn, selectedSentencesShown: source.length, selectedSentencesWithCausalWords: hitsSource.slice(0, 5), notice: document.querySelector('.notice').innerText };
})()`);
// Same scan over every news summary in the data (source text the site can display)
results.wordingSourceData = await js(`(() => {
  const rx = /\\b(caused|because of|due to|drove|driven by|led to)\\b/i;
  const all = window.STOCK_DATA.news.map(n => n.highlights || '');
  const picked = all.map(t => window.summarizeSource(t, 'news')).flat().map(p => p.label + ': ' + p.text);
  return { newsRecords: all.length, recordsWithCausalWords: all.filter(t => rx.test(t)).length, selectedSentences: picked.length, selectedSentencesWithCausalWords: picked.filter(t => rx.test(t)).length, examples: picked.filter(t => rx.test(t)).slice(0, 4) };
})()`);

// ---------- window sizes ----------
results.sizes = {};
for (const [w, h] of [[1400, 900], [390, 844]]) {
  await viewport(w, h);
  await js(`scrollTo(0,0)`);
  await sleep(300);
  results.sizes[w] = await js(`(() => {
    const overflowX = document.documentElement.scrollWidth > innerWidth + 1;
    const clipped = [...document.querySelectorAll('.chart-metric b, .company-card *, .price, th, .tag')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim().slice(0, 40));
    const r = (id) => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); return Math.round(b.top + scrollY); };
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth, overflowX, clippedText: clipped, stockTop: r('stock'), relativeTop: r('relativeChart'), detailTop: r('detailChart'), pageHeight: document.documentElement.scrollHeight };
  })()`);
  await shot(`12_top_${w}px.png`);
}

results.consoleProblems = consoleProblems;
results.finished = new Date().toISOString();
writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 2));
ws.close();
chrome.kill();
await sleep(500);
rmSync(profile, { recursive: true, force: true });
rmSync(downloads, { recursive: true, force: true });
console.log('done', results.loadSeconds, 's load;', consoleProblems.length, 'console problems');
