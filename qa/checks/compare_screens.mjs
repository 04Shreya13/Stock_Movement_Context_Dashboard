// Screenshots for the visual comparison: Haley's Streamlit app vs our HTML rebuild.
// "reference" = the design being matched (Haley's Streamlit app);
// "build" = our HTML version being checked against it.
// Usage (project root):
//   node qa/checks/compare_screens.mjs reference http://127.0.0.1:8599/
//   node qa/checks/compare_screens.mjs build     http://127.0.0.1:8000/
// Saves PNGs in qa/evidence/comparison/ with matching section numbers.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [which, url] = process.argv.slice(2);
const OUT = 'qa/evidence/comparison';
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9335',
  '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'cmp-')), 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch('http://127.0.0.1:9335/json/list')).json()).find((t) => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 1; const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => { const id = nextId++; ws.send(JSON.stringify({ id, method, params })); return new Promise((r) => waiting.set(id, r)); };
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result?.value;
async function shot(name) {
  await sleep(700);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, `${which}_${name}.png`), Buffer.from(r.result.data, 'base64'));
  console.log('saved', `${which}_${name}.png`);
}
// Find the first visible element whose own text contains `text`, and scroll it to the top
const scrollToText = (text, tag = '*') => js(`(() => {
  const all = [...document.querySelectorAll('${tag}')].filter(e => e.offsetParent !== null && e.textContent.trim().startsWith(${JSON.stringify(text)}));
  const el = all.sort((a, b) => a.textContent.length - b.textContent.length)[0];
  if (!el) return false; el.scrollIntoView({ block: 'start' }); return true; })()`);
const clickText = (text, tag = 'button') => js(`(() => {
  const el = [...document.querySelectorAll('${tag}')].find(e => e.offsetParent !== null && e.textContent.trim().includes(${JSON.stringify(text)}));
  if (!el) return false; el.click(); return true; })()`);

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
// Headless Chrome can report a dark colour scheme, which switches Streamlit to its dark
// theme; force light mode for both apps so the comparison matches a normal user
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await send('Page.navigate', { url });

if (which === 'reference') {
  // Streamlit draws in stages: wait for the day context and a Plotly chart
  for (let i = 0; i < 150; i++) { await sleep(300); if (await js(`document.body.innerText.includes('Selected-day context') && !!document.querySelector('.js-plotly-plot')`)) break; }
  await sleep(2500);
  await shot('1_explorer_top');
  console.log('context', await scrollToText('Selected-day context'));
  await shot('2_day_context');
  console.log('sec tab', await clickText('SEC filing', '[role=tab]'));
  await sleep(1500);
  await shot('3_filing_tab');
  await js(`scrollTo(0,0); document.querySelector('[data-testid=stMain]')?.scrollTo?.(0,0)`);
  console.log('compare tab', await clickText('Compare companies', '[role=tab]'));
  for (let i = 0; i < 60; i++) { await sleep(300); if (await js(`document.body.innerText.includes('Monthly price changes')`)) break; }
  await sleep(2500);
  console.log('compare top', await scrollToText('Compare price performance'));
  await shot('4_compare_top');
  console.log('coflag', await scrollToText('Co-flagging'));
  await shot('5_compare_coflag_summary');
  console.log('monthly', await scrollToText('Monthly price changes'));
  await shot('6_compare_monthly');
  console.log('about', await clickText('About the data', 'summary'));
  await sleep(800);
  await js(`[...document.querySelectorAll('summary')].find(e => e.textContent.includes('About the data'))?.scrollIntoView({ block: 'start' })`);
  await shot('7_about_and_footer');
} else {
  for (let i = 0; i < 100; i++) { await sleep(200); if (await js(`!!window.STOCK_DATA && document.getElementById('loading').hidden`)) break; }
  await sleep(800);
  await shot('1_explorer_top');
  await js(`document.getElementById('dayContextTitle').scrollIntoView({ block: 'start' })`);
  await shot('2_day_context');
  await js(`document.querySelector('[data-tab=filing]').click()`);
  await shot('3_filing_tab');
  await js(`document.querySelector('[data-view=compare]').click(); scrollTo(0, 0)`);
  await shot('4_compare_top');
  await js(`document.querySelector('.summary-table').scrollIntoView({ block: 'start' })`);
  await shot('5_compare_coflag_summary');
  await js(`document.querySelector('[data-view=shortlist]').click(); scrollTo(0, 0)`);
  await shot('6_shortlist');
  await js(`document.querySelector('[data-view=explorer]').click(); document.getElementById('methodBtn').click()`);
  await shot('7_about_dialog');
}
ws.close(); chrome.kill();
