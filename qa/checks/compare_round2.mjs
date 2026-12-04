// Round 2 visual comparison: Haley's Streamlit app (reference) and our HTML
// rebuild (build), captured in the same states with the same steps.
// Both apps use the same tab and heading text, so one script drives both.
// Usage (project root):
//   node qa/checks/compare_round2.mjs reference http://127.0.0.1:8599/
//   node qa/checks/compare_round2.mjs build     http://127.0.0.1:8000/
// Saves PNGs in qa/evidence/comparison/round2/.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [which, url] = process.argv.slice(2);
const OUT = 'qa/evidence/comparison/round2';
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9337',
  '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'r2-')), 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch('http://127.0.0.1:9337/json/list')).json()).find((t) => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 1; const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => { const id = nextId++; ws.send(JSON.stringify({ id, method, params })); return new Promise((r) => waiting.set(id, r)); };
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result?.value;
async function shot(name) {
  await sleep(which === 'reference' ? 1500 : 500);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, `${which}_${name}.png`), Buffer.from(r.result.data, 'base64'));
  console.log('saved', `${which}_${name}.png`);
}
const scrollToText = (text) => js(`(() => {
  const all = [...document.querySelectorAll('h1,h2,h3,h4,h5,p,span,summary,div')].filter(e => e.offsetParent !== null && e.textContent.trim().startsWith(${JSON.stringify(text)}));
  const el = all.sort((a, b) => a.textContent.length - b.textContent.length)[0];
  if (!el) return false; el.scrollIntoView({ block: 'start' }); return true; })()`);
const clickText = (text, selector) => js(`(() => {
  const el = [...document.querySelectorAll('${selector}')].find(e => e.offsetParent !== null && e.textContent.trim().includes(${JSON.stringify(text)}));
  if (!el) return false; el.click(); return true; })()`);

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
// Headless Chrome may report a dark scheme, which switches Streamlit to dark mode
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
await send('Page.navigate', { url });
for (let i = 0; i < 150; i++) { await sleep(300); if (await js(`document.body.innerText.includes('Selected-day context')`)) break; }
await sleep(which === 'reference' ? 3000 : 800);

const log = (label, ok) => console.log(label, ok);
await shot('1_explorer_top');
log('context', await scrollToText('Selected-day context'));
await shot('2_day_context');
log('sources', await clickText('Source records', 'summary'));
await shot('3_source_records');
log('sec tab', await clickText('SEC filing', '[role=tab]'));
await shot('4_filing_tab');
await js(`scrollTo(0,0); document.querySelector('[data-testid=stMain]')?.scrollTo?.(0,0)`);
log('compare tab', await clickText('Compare companies', '[role=tab]'));
for (let i = 0; i < 60; i++) { await sleep(300); if (await js(`document.body.innerText.includes('Monthly price changes')`)) break; }
await sleep(which === 'reference' ? 2500 : 500);
log('compare top', await scrollToText('Compare price performance'));
await shot('5_compare_top');
log('coflag', await scrollToText('Co-flagging'));
await shot('6_compare_coflag_summary');
log('monthly', await scrollToText('Monthly price changes'));
await shot('7_compare_monthly');
log('about', await clickText('About the data', 'summary'));
await sleep(600);
await js(`[...document.querySelectorAll('summary')].find(e => e.textContent.includes('About the data'))?.scrollIntoView({ block: 'start' })`);
await shot('8_about_and_footer');
ws.close(); chrome.kill();
