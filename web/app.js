/* Controls, state and page updates for Haley's dashboard, rebuilt as HTML.

   Layout, defaults and wording follow Haley's Streamlit app (branch_haley,
   app.py). Every number comes from web/data.js, which is written by the tested
   Python backend (src/dso576_python/export_web.py). This file looks values up
   and formats them; it does not decide what is flagged or which news matches. */

const DATA = window.STOCK_DATA;
const SYMBOLS = Object.keys(DATA.companies);
const THRESHOLD = 'Top 5%';   // fixed: the 95th-percentile rule

// Haley's compare-chart colours, given out in the order companies are chosen
const COLORS = ['#16816f', '#ce8644', '#5e83b4', '#9c76ae', '#d07183', '#8b984f', '#58a5a5', '#8b8075'];
const NEARBY_DAYS = 10;

const state = {
  view: 'explorer',
  period: '2025',          // Haley's default year
  stock: 'AAPL',
  selected: null,          // 'YYYY-MM-DD'
  chartMode: 'band',       // band (Close + range), candles, range (Range %)
  focus: 'full',           // full period or nearby days
  tab: 'news',
  newsDate: null,
  compareSymbols: ['AAPL', 'MSFT', 'NVDA', 'TSLA'],
  coflagDate: null,
  coflagContext: null,
  coTab: 'chart',
};

/* ---------- small helpers ---------- */

function byId(id) {
  return document.getElementById(id);
}

function escapeHtml(text) {
  const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text === null || text === undefined ? '' : text).replace(/[&<>"']/g, function (ch) {
    return replacements[ch];
  });
}

function money(value) {
  if (value === null || value === undefined) return '—';
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function percent(value) {
  if (value === null || value === undefined) return '—';
  return (value * 100).toFixed(2) + '%';
}

function signedPercent(value) {
  if (value === null || value === undefined) return '—';
  return (value >= 0 ? '+' : '') + percent(value);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* "2025-04-09" → "Apr 09, 2025" (Haley's date format). */
function longDate(text) {
  return MONTHS[Number(text.slice(5, 7)) - 1] + ' ' + text.slice(8, 10) + ', ' + text.slice(0, 4);
}

function periodLabel() {
  return state.period === 'full' ? 'All years' : state.period;
}

function showToast(message) {
  byId('toast').textContent = message;
  byId('toast').style.display = 'block';
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(function () { byId('toast').style.display = 'none'; }, 2600);
}

function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

/* A Streamlit-style expander. */
function expander(title, bodyHtml) {
  return '<details class="st-expander"><summary>' + escapeHtml(title) + '</summary><div class="expander-body">' + bodyHtml + '</div></details>';
}

/* ---------- lookups (no calculations) ---------- */

const dayLookup = {};
SYMBOLS.forEach(function (symbol) {
  dayLookup[symbol] = {};
  DATA.days[symbol].forEach(function (day) { dayLookup[symbol][day.date] = day; });
});

const newsById = {};
DATA.news.forEach(function (item) { newsById[item.id] = item; });

const filingById = {};
DATA.filings.forEach(function (item) { filingById[item.id] = item; });

function daysInPeriod(symbol) {
  return DATA.days[symbol].filter(function (day) {
    return state.period === 'full' || day.date.startsWith(state.period);
  });
}

function flaggedByRange() {
  return DATA.flagged[state.period][state.stock];
}

function flaggedInOrder() {
  return DATA.flagged_in_order[state.period][state.stock];
}

function selectedDay() {
  return state.selected ? dayLookup[state.stock][state.selected] : null;
}

/* Haley's rule: open on the widest flagged day; with no flags, the period's first day. */
function chooseDefaultDay() {
  const flagged = flaggedByRange();
  selectDayQuietly(flagged.length > 0 ? flagged[0] : daysInPeriod(state.stock)[0].date);
}

function selectDayQuietly(date) {
  state.selected = date;
  state.newsDate = null;
}

/* ============================================================
   SIDEBAR
   ============================================================ */

function renderSidebar() {
  byId('company').value = state.stock;
  byId('year').value = state.period;

  const picker = byId('flaggedPicker');
  const dates = flaggedInOrder();
  const day = selectedDay();
  if (dates.length === 0) {
    picker.innerHTML = '<option value="">No flagged days in this period</option>';
    picker.disabled = true;
  } else {
    picker.disabled = false;
    let options = '<option value="" disabled>Choose a flagged day</option>';
    dates.forEach(function (date) {
      options += '<option value="' + date + '">' + longDate(date) + ' · ' + percent(dayLookup[state.stock][date].daily_range_pct) + ' range</option>';
    });
    picker.innerHTML = options;
    picker.value = day && day.is_flagged ? day.date : '';
  }

  // Previous / Next: nearest flagged days in date order, never wrapping
  let previous = null;
  let next = null;
  dates.forEach(function (date) {
    if (date < state.selected) previous = date;
    if (date > state.selected && next === null) next = date;
  });
  byId('prevFlag').disabled = previous === null;
  byId('nextFlag').disabled = next === null;
  byId('widestFlag').disabled = dates.length === 0;
  byId('prevFlag').dataset.target = previous || '';
  byId('nextFlag').dataset.target = next || '';

  const position = dates.indexOf(state.selected);
  if (position >= 0) {
    byId('flagCaption').textContent = 'Flagged day ' + (position + 1) + ' of ' + dates.length + ' · ' + THRESHOLD;
  } else if (dates.length > 0) {
    byId('flagCaption').textContent = dates.length + ' flagged days available. Current chart day is not flagged.';
  } else {
    // QA R2-F8: say why the flagged-day controls are disabled
    byId('flagCaption').textContent = 'No flagged days for ' + state.stock + ' in ' + periodLabel() + ' · ' + THRESHOLD +
      '. Click the chart to inspect any day.';
  }
  byId('chartMode').value = state.chartMode;
  byId('focus').value = state.focus;
}

/* ============================================================
   TAB 1: COMPANY EXPLORER
   ============================================================ */

function renderHeading(day) {
  byId('chartTitle').innerHTML = escapeHtml(DATA.companies[state.stock]) + ' <span>· ' + state.stock + '</span>';
  byId('selectedDate').textContent = longDate(day.date);
  byId('flagLabel').textContent = day.is_flagged ? 'Unusual range · ' + THRESHOLD : 'Below flag threshold';
}

/* Haley's three st.metric tiles, with their coloured deltas. */
function renderMetrics(day) {
  byId('closeMetric').textContent = money(day.close);
  const change = byId('changeMetric');
  if (day.close_change === null) {
    change.textContent = '';
    change.className = 'delta';
  } else {
    change.textContent = (day.close_change >= 0 ? '↑ ' : '↓ ') + signedPercent(day.close_change);
    change.className = 'delta ' + (day.close_change >= 0 ? 'up' : 'down');
  }
  byId('rangeMetric').textContent = percent(day.daily_range_pct);
  // QA R2-F6: no arrow, because a high-low range has no direction
  byId('rangeDollarMetric').textContent = money(day.range_dollars);
  byId('coMetric').textContent = day.co_flag_count + ' / 8';
}

/* The whole period, or the selected day with 10 trading days either side. */
function chartRows() {
  const rows = daysInPeriod(state.stock);
  const position = rows.findIndex(function (row) { return row.date === state.selected; });
  if (state.focus !== 'nearby' || position < 0) return rows;
  return rows.slice(Math.max(0, position - NEARBY_DAYS), position + NEARBY_DAYS + 1);
}

function drawDetailChart() {
  const isRange = state.chartMode === 'range';
  byId('seriesName').textContent = isRange ? '━ Range %' : '━ Close';
  Charts.drawFocus(byId('detailChart'), {
    rows: chartRows(),
    // Haley's chart fills the window height (her CSS: 100dvh minus the page top)
    height: Math.max(280, Math.min(560, window.innerHeight - 430)),
    mode: state.chartMode,
    selected: state.selected,
    label: state.stock + (isRange ? ' daily range' : ' closing price') + ', ' + periodLabel(),
    formatDate: longDate,
    onSelect: selectDay,
    tooltipRows: function (row) {
      const lines = [];
      if (state.chartMode === 'candles') {
        lines.push({ value: money(row.open), label: 'open' }, { value: money(row.high), label: 'high' },
          { value: money(row.low), label: 'low' }, { value: money(row.close), label: 'close' });
      } else {
        lines.push({ value: isRange ? (row.daily_range_pct * 100).toFixed(2) : row.close.toFixed(2), label: isRange ? 'range %' : 'close' });
      }
      if (row.is_flagged) lines.push({ value: percent(row.daily_range_pct), label: 'flagged · range' });
      return lines;
    },
  });
}

/* ---------- excerpts ---------- */

const SOURCE_WORDING = "Source's wording, not a conclusion of this dashboard";

/* Haley's numbered takeaways. A sentence with causal wording is labelled, so a
   source's "due to" is never read as the dashboard's own conclusion. */
function takeaways(text, count) {
  const sentences = window.pickSentences(text, count);
  if (sentences.length === 0) {
    return '<p class="st-caption">No concise excerpt found. Read the full source text below.</p>';
  }
  let html = '';
  sentences.forEach(function (sentence, index) {
    const label = sentence.sourceWording ? '<em class="source-wording">' + SOURCE_WORDING + '</em>' : '';
    html += '<div class="takeaway"><span>' + String(index + 1).padStart(2, '0') + '</span><p>' + escapeHtml(sentence.text) + label + '</p></div>';
  });
  return html;
}

function sourceText(text) {
  return '<div class="source-text">' + escapeHtml(text || '') + '</div>';
}

/* Haley's topic badges: keyword matches, not judgements. */
const TOPICS = [
  { label: 'Trade & tariffs', rx: /tariff|trade policy/i },
  { label: 'Earnings', rx: /earnings|quarterly results/i },
  { label: 'AI & technology', rx: /artificial intelligence|\bAI\b|chip|Blackwell/i },
  { label: 'Regulation', rx: /regulat|antitrust|litigation/i },
  { label: 'Supply chain', rx: /supply chain|manufactur/i },
  { label: 'Demand', rx: /demand|consumer spending/i },
];

function topicBadges(text) {
  let html = '';
  let count = 0;
  TOPICS.forEach(function (topic) {
    if (count < 4 && topic.rx.test(text || '')) {
      html += '<span class="topic">' + topic.label + '</span>';
      count += 1;
    }
  });
  return html ? '<div class="topics">' + html + '</div>' : '';
}

/* ---------- short summary, source records, brief ---------- */

function renderShortSummary(day) {
  let html = '<p><b>Price move</b></p><p>' + money(day.close) + ' close · ' +
    (day.close_change === null ? 'No prior close available' : signedPercent(day.close_change) + ' vs previous close') +
    '. Intraday range: ' + percent(day.daily_range_pct) + '.</p>';
  html += '<p><b>Shared movement</b></p><p>' + day.co_flag_count + ' of 8 companies flagged. ' + state.stock + '\'s ' +
    THRESHOLD + ' range cutoff is ' + percent(DATA.cutoffs[state.stock]) + '.</p>';
  if (day.news_ids.length > 0) {
    const newest = newsById[day.news_ids[0]];
    const sentence = window.pickSentences(newest.highlights, 1)[0];
    html += '<p><b>News context · ' + newest.date + '</b></p><p>' +
      (sentence ? escapeHtml(sentence.text) + (sentence.sourceWording ? ' <em class="source-wording inline">' + SOURCE_WORDING + '</em>' : '') : 'No concise excerpt available.') + '</p>';
  } else {
    html += '<p class="st-caption">No news in the selected day and prior seven days.</p>';
  }
  if (day.filing_id !== null) {
    const filing = filingById[day.filing_id];
    html += '<p class="st-caption">Latest filing: ' + escapeHtml(filing.document_type) + ' · ' + filing.date + ' · ' + day.filing_age_days + ' days old.</p>';
  } else {
    html += '<p class="st-caption">No filing on or before this date.</p>';
  }
  html += '<p class="st-caption">Dataset excerpts require verification. Shared flags do not establish a common cause.</p>';

  let records = '';
  window.Brief.sourceRecords(briefInput(day)).forEach(function (record) {
    records += '<p><b>' + record.ref + '</b> · ' + escapeHtml(record.kind) + ' · ' + escapeHtml(record.date) +
      ' · row ' + escapeHtml(record.row) + ' · <a href="' + record.url + '" target="_blank" rel="noreferrer">Dataset table</a></p>';
  });
  html += expander('Source records', records);
  // Allowed addition: Haley's app builds this brief but never offers it for download
  html += '<button class="st-button" data-brief="download">Download analyst brief</button>';
  byId('shortSummary').innerHTML = html;
}

/* Everything the brief needs, looked up from data.js. brief.js only arranges it. */
function briefInput(day) {
  const allDays = DATA.days[state.stock];
  const position = allDays.indexOf(day);
  const peers = [];
  SYMBOLS.forEach(function (symbol) {
    const other = dayLookup[symbol][day.date];
    if (other) peers.push({ symbol: symbol, price_id: other.price_id, is_flagged: other.is_flagged });
  });
  return {
    symbol: state.stock,
    company: DATA.companies[state.stock],
    threshold: THRESHOLD,
    day: day,
    previousDay: position > 0 ? allDays[position - 1] : null,
    peers: peers,
    cutoff: DATA.cutoffs[state.stock],
    history: { first: allDays[0].date, last: allDays[allDays.length - 1].date, count: allDays.length },
    news: day.news_ids.slice(0, 2).map(function (id) { return newsById[id]; }),
    filing: day.filing_id === null ? null : filingById[day.filing_id],
    annual: day.annual_risk_id === null ? null : filingById[day.annual_risk_id],
    format: { money: money, percent: percent, signedPercent: signedPercent },
    pick: function (text) { return window.pickSentences(text, 1)[0] || null; },
    isSourceWording: window.isSourceWording,
  };
}

function downloadBrief() {
  const day = selectedDay();
  const text = window.Brief.markdown(briefInput(day));
  downloadFile('stock-context-brief-' + state.stock + '-' + day.date + '.md', text, 'text/markdown;charset=utf-8');
  showToast('Analyst brief downloaded');
}

/* ---------- news and SEC filing tabs ---------- */

function renderNews(day) {
  let html = '<p class="st-caption">Selected day + prior seven calendar days. AI-written dataset summaries; verify original reporting.</p>';
  // QA R2-F4: near the start of the data, the 8-day window is cut short
  if (day.news_window_partial) {
    html += '<p class="st-caption warn">News data starts on 2024-12-01, so this window is only partly covered.</p>';
  }
  if (day.news_ids.length === 0) {
    byId('newsPanel').innerHTML = html + '<div class="st-info">No news records in this window.</div>';
    return;
  }
  const items = day.news_ids.map(function (id) { return newsById[id]; });
  if (!state.newsDate || !items.some(function (item) { return item.date === state.newsDate; })) {
    state.newsDate = items[0].date;
  }
  let options = '';
  items.forEach(function (item) {
    options += '<option value="' + item.date + '"' + (item.date === state.newsDate ? ' selected' : '') + '>' + longDate(item.date) + '</option>';
  });
  html += '<label class="st-field">News summary date<select id="newsDate">' + options + '</select></label>';
  html += '<p class="st-caption">' + (state.newsDate === day.date ? 'Selected trading day' : 'Earlier news in the selected window') + '</p>';
  items.filter(function (item) { return item.date === state.newsDate; }).forEach(function (item) {
    html += topicBadges(item.highlights) + takeaways(item.highlights, 2) + expander('Read full dataset text', sourceText(item.highlights));
  });
  byId('newsPanel').innerHTML = html;
}

function renderFiling(day) {
  if (day.filing_id === null) {
    byId('filingPanel').innerHTML = '<div class="st-info">No filing on or before this day is available.</div>';
    return;
  }
  const filing = filingById[day.filing_id];
  let html = '<div class="filing-header"><h4>' + escapeHtml(filing.document_type) + ' · ' + longDate(filing.date) + '</h4>' +
    '<p>Filed ' + day.filing_age_days + ' calendar days before this trading day. Background context; same-day release times are unknown.</p></div>';
  if (day.filing_age_days === 0) {
    html += '<div class="st-warning">Same-day filing: its release time relative to trading is unknown.</div>';
  }
  html += '<h5 class="sec-title">Performance &amp; financial position</h5>' + takeaways(filing.mda_content, 1);
  html += '<h5 class="sec-title">Risks management reported</h5>' + takeaways(filing.risk_content, 1);
  html += expander('Read full MD&A and risk excerpts', '<p><b>MD&amp;A excerpt</b></p>' + sourceText(filing.mda_content) +
    '<hr class="st-divider"><p><b>Risk excerpt</b></p>' + sourceText(filing.risk_content));
  if (filing.risk_refers_to_10k) {
    html += '<p class="st-caption">The quarterly risk section refers to an annual report.</p>';
    if (day.annual_risk_id !== null) {
      const annual = filingById[day.annual_risk_id];
      html += expander('Annual risk context · ' + longDate(annual.date), '<p><b>Annual risk summary</b></p>' +
        takeaways(annual.risk_content, 2) + expander('Read full annual risk excerpt', sourceText(annual.risk_content)));
    } else {
      html += '<div class="st-info">No earlier 10-K is available in this dataset.</div>';
    }
  }
  byId('filingPanel').innerHTML = html;
}

function renderExplorer() {
  renderSidebar();
  const day = selectedDay();
  renderHeading(day);
  renderMetrics(day);
  if (state.view === 'explorer') drawDetailChart();
  byId('contextTitle').textContent = 'Selected-day context · ' + longDate(day.date);
  renderShortSummary(day);
  renderNews(day);
  renderFiling(day);
}

function selectDay(date) {
  if (!date) return;
  selectDayQuietly(date);
  renderExplorer();
  renderCompare();
}

function changeStock(symbol) {
  state.stock = symbol;
  chooseDefaultDay();
  renderExplorer();
  renderCompare();
}

function changePeriod(period) {
  state.period = period;
  chooseDefaultDay();
  renderExplorer();
  renderCompare();
}

/* ============================================================
   TAB 2: COMPARE COMPANIES
   ============================================================ */

function compareColors() {
  const colors = {};
  state.compareSymbols.forEach(function (symbol, index) { colors[symbol] = COLORS[index % COLORS.length]; });
  return colors;
}

/* Haley's multiselect: chosen companies as chips, plus a list to add more. */
function renderChips() {
  let html = '';
  state.compareSymbols.forEach(function (symbol) {
    // Streamlit's multiselect chips are red; the line colours are in the chart legend
    html += '<span class="chip">' + symbol +
      '<button data-remove-chip="' + symbol + '" aria-label="Remove ' + symbol + '">×</button></span>';
  });
  const others = SYMBOLS.filter(function (symbol) { return state.compareSymbols.indexOf(symbol) < 0; });
  if (others.length > 0) {
    html += '<select id="addCompany" aria-label="Add a company"><option value="">Add a company…</option>';
    others.forEach(function (symbol) { html += '<option value="' + symbol + '">' + symbol + '</option>'; });
    html += '</select>';
  }
  byId('companyChips').innerHTML = html;
}

function drawCompareChart() {
  const indexed = DATA.indexed[state.period];
  Charts.drawCompare(byId('compareChart'), {
    symbols: state.compareSymbols,
    dates: indexed.dates,
    series: indexed.series,
    colors: compareColors(),
    formatDate: longDate,
  });
}

/* The co-flagging date follows the explorer's day, as in Haley's app. */
function syncCoflagDate() {
  const dates = DATA.days[SYMBOLS[0]].filter(function (day) {
    return state.period === 'full' || day.date.startsWith(state.period);
  }).map(function (day) { return day.date; });
  const context = state.period + '|' + state.stock + '|' + state.selected;
  if (state.coflagContext !== context || dates.indexOf(state.coflagDate) < 0) {
    state.coflagContext = context;
    state.coflagDate = dates.indexOf(state.selected) >= 0 ? state.selected : dates[dates.length - 1];
  }
  let options = '';
  dates.forEach(function (date) {
    options += '<option value="' + date + '"' + (date === state.coflagDate ? ' selected' : '') + '>' + longDate(date) + '</option>';
  });
  byId('coflagDate').innerHTML = options;
}

/* One row per company for the co-flagging date: looked up, not computed. */
function coflagRows() {
  return SYMBOLS.map(function (symbol) {
    const day = dayLookup[symbol][state.coflagDate];
    return {
      company: DATA.companies[symbol],
      symbol: symbol,
      day: day || null,
      cutoff: DATA.cutoffs[symbol],
      status: day ? (day.is_flagged ? 'Flagged' : 'Below threshold') : 'No price record',
    };
  });
}

function renderCoflag() {
  const rows = coflagRows();
  const present = rows.filter(function (row) { return row.day; });
  const flaggedCount = present.filter(function (row) { return row.day.is_flagged; }).length;
  byId('coflagHeadline').textContent = flaggedCount + '/' + present.length + ' flagged · ' + longDate(state.coflagDate);
  byId('coflagCaption').textContent = THRESHOLD + ' · Daily range vs company cutoff · ' + state.stock + ' outlined';

  // One scale for all bars, so ranges and cutoffs can be compared
  let largest = 0;
  rows.forEach(function (row) {
    if (row.day) largest = Math.max(largest, row.day.daily_range_pct);
    largest = Math.max(largest, row.cutoff);
  });
  const scale = largest * 1.08;

  let chart = '<div class="co-fit">';
  let table = '<table class="co-fit-table"><thead><tr><th>Stock</th><th>Range</th><th>Cutoff</th><th>Flag</th></tr></thead><tbody>';
  rows.forEach(function (row) {
    const selected = row.symbol === state.stock ? ' co-selected' : '';
    const value = row.day ? percent(row.day.daily_range_pct) : 'N/A';
    const label = row.symbol + ': range ' + value + '; cutoff ' + percent(row.cutoff) + '; ' + row.status;
    const width = row.day ? (row.day.daily_range_pct / scale) * 100 : 0;
    const color = row.status === 'Flagged' ? '#168b8b' : '#b9cdd9';
    chart += '<div class="co-fit-row' + selected + '" role="img" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '">' +
      '<span>' + row.symbol + '</span><div class="co-track"><b style="width:' + width.toFixed(2) + '%;background:' + color + '"></b>' +
      (row.day ? '<i class="co-cutoff" style="left:' + ((row.cutoff / scale) * 100).toFixed(2) + '%"></i>' : '') +
      '</div><span class="co-value">' + value + '</span></div>';
    table += '<tr class="' + selected.trim() + '"><th scope="row">' + row.symbol + '</th><td>' + (row.day ? percent(row.day.daily_range_pct) : '—') +
      '</td><td>' + percent(row.cutoff) + '</td><td>' + (row.day ? (row.day.is_flagged ? 'Yes' : 'No') : 'N/A') + '</td></tr>';
  });
  chart += '<div class="co-fit-legend"><span><b style="background:#168b8b"></b>Flagged</span><span><b style="background:#b9cdd9"></b>Below cutoff</span><span>┃ Company cutoff</span></div></div>';
  table += '</tbody></table>';
  byId('coflagChart').innerHTML = chart;
  byId('coflagTable').innerHTML = table;
  const missing = SYMBOLS.length - present.length;
  byId('coflagMissing').textContent = missing > 0 ? missing + ' companies have no price record for this day and are excluded from the count and chart.' : '';
}

function exportCoflag() {
  const lines = ['Company,Ticker,Daily range %,Flag threshold %,Status,Close,Close change %'];
  coflagRows().forEach(function (row) {
    const day = row.day;
    lines.push([row.company, row.symbol, day ? (day.daily_range_pct * 100).toFixed(4) : '', (row.cutoff * 100).toFixed(4), row.status,
      day ? day.close.toFixed(2) : '', day && day.close_change !== null ? (day.close_change * 100).toFixed(4) : ''].join(','));
  });
  downloadFile('coflagging-' + state.coflagDate + '.csv', lines.join('\r\n'), 'text/csv;charset=utf-8');
}

function renderSummary() {
  byId('summaryCaption').textContent = 'All eight companies · ' + periodLabel() + ' · ' + THRESHOLD + ' · Period overview';
  let html = '<thead><tr><th>Ticker</th><th class="num">Close</th><th class="num">Period Δ</th><th class="num">Flags</th><th class="num">Max %</th></tr></thead><tbody>';
  DATA.summary[state.period].forEach(function (row) {
    html += '<tr><td>' + row.symbol + '</td><td class="num">' + money(row.last_close) + '</td><td class="num">' + signedPercent(row.period_change) +
      '</td><td class="num">' + row.flagged_days + '</td><td class="num">' + percent(row.largest_daily_range) + '</td></tr>';
  });
  byId('summaryTable').innerHTML = html + '</tbody>';
}

function exportSummary() {
  const lines = ['Company,Ticker,Last close,Change over period %,Flagged days,Largest daily range %,Trading days'];
  DATA.summary[state.period].forEach(function (row) {
    lines.push([row.company, row.symbol, row.last_close.toFixed(2), (row.period_change * 100).toFixed(4), row.flagged_days,
      (row.largest_daily_range * 100).toFixed(4), row.trading_days].join(','));
  });
  downloadFile('company-summary.csv', lines.join('\r\n'), 'text/csv;charset=utf-8');
}

/* Haley's heatmap colours: red for falls, near-white for 0, green for rises. */
function heatColor(value, largest) {
  const share = Math.min(1, Math.abs(value) / largest);
  const end = value >= 0 ? [34, 140, 117] : [191, 112, 121];
  const middle = [245, 246, 238];
  const mix = middle.map(function (start, i) { return Math.round(start + (end[i] - start) * share); });
  return 'rgb(' + mix.join(',') + ')';
}

function renderHeatmap() {
  const months = DATA.monthly.months.filter(function (month) {
    return state.period === 'full' || month.startsWith(state.period);
  });
  let largest = 0.0001;
  SYMBOLS.forEach(function (symbol) {
    months.forEach(function (month) {
      const value = DATA.monthly.change[symbol][DATA.monthly.months.indexOf(month)];
      if (value !== null) largest = Math.max(largest, Math.abs(value));
    });
  });
  let html = '<div class="heatmap-wrap"><table class="heatmap"><tbody>';
  SYMBOLS.forEach(function (symbol) {
    html += '<tr><th scope="row">' + symbol + '</th>';
    months.forEach(function (month) {
      const value = DATA.monthly.change[symbol][DATA.monthly.months.indexOf(month)];
      const text = (value >= 0 ? '+' : '') + (value * 100).toFixed(1) + '%';
      const strong = Math.abs(value) / largest > 0.6 ? 'strong' : '';
      html += '<td class="' + strong + '" style="background:' + heatColor(value, largest) + '" title="' + symbol + ' · ' + month +
        ' — Within-month price change: ' + (value >= 0 ? '+' : '') + (value * 100).toFixed(2) + '%">' + text + '</td>';
    });
    html += '</tr>';
  });
  html += '</tbody><tfoot><tr><th></th>';
  months.forEach(function (month) { html += '<td>' + month + '</td>'; });
  html += '</tr></tfoot></table></div>';
  byId('heatmap').innerHTML = html;
}

function renderCompare() {
  renderChips();
  if (state.view === 'compare') drawCompareChart();
  syncCoflagDate();
  renderCoflag();
  renderSummary();
  renderHeatmap();
}

/* ============================================================
   SWITCHING TABS AND CONNECTING CONTROLS
   ============================================================ */

function showView(name) {
  state.view = name;
  byId('explorerView').hidden = name !== 'explorer';
  byId('compareView').hidden = name !== 'compare';
  document.querySelectorAll('.st-tab[data-view]').forEach(function (tab) {
    tab.classList.toggle('active', tab.dataset.view === name);
    tab.setAttribute('aria-selected', tab.dataset.view === name);
  });
  // QA R2-F2: Chart view and Focus only change the explorer chart, so they are
  // switched off (with a note) while the Compare tab is open
  byId('chartMode').disabled = name !== 'explorer';
  byId('focus').disabled = name !== 'explorer';
  byId('explorerOnlyNote').hidden = name === 'explorer';
  // Charts measure their width, so they are drawn only once visible
  if (name === 'explorer') drawDetailChart();
  if (name === 'compare') drawCompareChart();
  Charts.hideTooltip();
}

function connectControls() {
  let options = '';
  SYMBOLS.forEach(function (symbol) {
    options += '<option value="' + symbol + '">' + escapeHtml(DATA.companies[symbol]) + ' · ' + symbol + '</option>';
  });
  byId('company').innerHTML = options;

  // Sidebar
  byId('company').addEventListener('change', function (event) { changeStock(event.target.value); });
  byId('year').addEventListener('change', function (event) { changePeriod(event.target.value); });
  byId('flaggedPicker').addEventListener('change', function (event) { selectDay(event.target.value); });
  byId('prevFlag').addEventListener('click', function () { selectDay(byId('prevFlag').dataset.target); });
  byId('nextFlag').addEventListener('click', function () { selectDay(byId('nextFlag').dataset.target); });
  byId('widestFlag').addEventListener('click', function () { selectDay(flaggedByRange()[0]); });
  byId('chartMode').addEventListener('change', function (event) {
    state.chartMode = event.target.value;
    drawDetailChart();
  });
  byId('focus').addEventListener('change', function (event) {
    state.focus = event.target.value;
    drawDetailChart();
  });

  // Tabs
  document.querySelectorAll('.st-tab[data-view]').forEach(function (tab) {
    tab.addEventListener('click', function () { showView(tab.dataset.view); });
  });
  document.querySelectorAll('.st-tab[data-tab]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      state.tab = tab.dataset.tab;
      byId('newsPanel').hidden = state.tab !== 'news';
      byId('filingPanel').hidden = state.tab !== 'filing';
      document.querySelectorAll('.st-tab[data-tab]').forEach(function (other) { other.classList.toggle('active', other === tab); });
    });
  });
  document.querySelectorAll('.st-tab[data-cotab]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      state.coTab = tab.dataset.cotab;
      byId('coflagChart').hidden = state.coTab !== 'chart';
      byId('coflagTable').hidden = state.coTab !== 'table';
      document.querySelectorAll('.st-tab[data-cotab]').forEach(function (other) { other.classList.toggle('active', other === tab); });
    });
  });

  // Explorer context
  byId('newsPanel').addEventListener('change', function (event) {
    if (event.target.id === 'newsDate') {
      state.newsDate = event.target.value;
      renderNews(selectedDay());
    }
  });
  byId('shortSummary').addEventListener('click', function (event) {
    if (event.target.closest('[data-brief]')) downloadBrief();
  });

  // Compare
  byId('companyChips').addEventListener('click', function (event) {
    const button = event.target.closest('[data-remove-chip]');
    if (!button) return;
    state.compareSymbols = state.compareSymbols.filter(function (symbol) { return symbol !== button.dataset.removeChip; });
    renderChips();
    drawCompareChart();
  });
  byId('companyChips').addEventListener('change', function (event) {
    if (event.target.id !== 'addCompany' || !event.target.value) return;
    state.compareSymbols.push(event.target.value);
    renderChips();
    drawCompareChart();
  });
  byId('coflagDate').addEventListener('change', function (event) {
    state.coflagDate = event.target.value;
    renderCoflag();
  });
  byId('exportCoflag').addEventListener('click', exportCoflag);
  byId('exportSummary').addEventListener('click', exportSummary);

  // Charts are sized in pixels, so redraw them when the window width changes
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    if (state.view === 'explorer') drawDetailChart();
    if (state.view === 'compare') drawCompareChart();
  });
}

function start() {
  connectControls();
  byId('loading').hidden = true;
  chooseDefaultDay();
  showView('explorer');
  renderExplorer();
  renderCompare();
}

start();
