/* Controls, state and page updates for the dashboard.

   Every number comes from web/data.js, which is written by the tested Python
   backend (src/dso576_python/export_web.py). This file looks values up and
   formats them; it does not decide what is flagged or which news matches.

   Layout rule (Phase 3 feedback): every control sits inside the card of the
   chart it changes, and says what it applies to. */

const DATA = window.STOCK_DATA;
const SYMBOLS = Object.keys(DATA.companies);
const SHORTLIST_KEY = 'stock-context-shortlist';
const MISSING = 'Unavailable';

/* One colour per stock, the same everywhere. MSFT, NVDA and TSLA also have
   dashes, because eight colours can't all be told apart by colour alone. */
const STOCK_STYLES = {
  AAPL: { color: '#2a78d6' },
  ADBE: { color: '#eb6834' },
  AMZN: { color: '#1baf7a' },
  GOOGL: { color: '#eda100' },
  META: { color: '#e87ba4' },
  MSFT: { color: '#008300', dash: '7 4' },
  NVDA: { color: '#6250d6', dash: '2 4' },
  TSLA: { color: '#9b1d3a', dash: '10 3 2 3' },
};

const state = {
  view: 'explorer',      // explorer, compare or shortlist
  period: 'full',        // shared by the explorer and compare views
  stock: 'AAPL',
  selected: null,        // the selected trading day, 'YYYY-MM-DD'
  chartMode: 'close',    // 'close' (close + high-low band) or 'range'
  focus: 'full',         // 'full' period or 'nearby' (10 trading days either side)
  tab: 'news',
  newsDate: null,        // which news summary date is shown in the news tab
  sortColumn: null,
  sortAscending: true,
  hiddenLines: new Set(),
};

let shortlist = loadShortlist();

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
  if (value === null || value === undefined) return MISSING;
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function percent(value) {
  if (value === null || value === undefined) return MISSING;
  return (value * 100).toFixed(2) + '%';
}

function signedPercent(value) {
  if (value === null || value === undefined) return MISSING;
  return (value >= 0 ? '+' : '') + percent(value);
}

function showToast(message) {
  byId('toast').textContent = message;
  byId('toast').style.display = 'block';
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(function () { byId('toast').style.display = 'none'; }, 2600);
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

/* Flagged dates, largest range first (ranked by the backend). */
function flaggedByRange() {
  return DATA.flagged[state.period][state.stock];
}

/* The same flagged dates in calendar order (also from the backend). */
function flaggedInOrder() {
  return DATA.flagged_in_order[state.period][state.stock];
}

function selectedDay() {
  return state.selected ? dayLookup[state.stock][state.selected] : null;
}

/* The default day is the widest flagged day, already ranked by the backend. */
function chooseDefaultDay() {
  const dates = flaggedByRange();
  selectDayQuietly(dates.length > 0 ? dates[0] : null);
}

function selectDayQuietly(date) {
  state.selected = date;
  state.newsDate = null;   // the news tab starts on the newest summary again
}

/* ============================================================
   VIEW 1: COMPANY EXPLORER
   ============================================================ */

function renderStockOptions() {
  let options = '';
  SYMBOLS.forEach(function (symbol) {
    options += '<option value="' + symbol + '">' + escapeHtml(DATA.companies[symbol]) + ' (' + symbol + ')</option>';
  });
  byId('stock').innerHTML = options;
}

/* Flagged days in calendar order, each with its range, so the list reads like a timeline. */
function renderFlaggedPicker() {
  const picker = byId('flaggedPicker');
  const dates = flaggedInOrder();
  if (dates.length === 0) {
    picker.innerHTML = '<option value="">No flagged days for this stock in this period</option>';
    picker.disabled = true;
    return;
  }
  picker.disabled = false;
  let options = '';
  const day = selectedDay();
  if (!day || !day.is_flagged) {
    // The chart can select any day; say so instead of pretending a flagged day is chosen
    options += '<option value="">' + (day ? day.date + ' · not a flagged day (chosen on the chart)' : 'Choose a flagged day') + '</option>';
  }
  dates.forEach(function (date) {
    const range = percent(dayLookup[state.stock][date].daily_range_pct);
    options += '<option value="' + date + '">' + date + ' · ' + range + ' range</option>';
  });
  picker.innerHTML = options;
  picker.value = day && day.is_flagged ? day.date : '';
}

/* Previous / Widest / Next (Haley's design). Previous and Next move through the
   flagged days in calendar order and never wrap around; Widest jumps to the
   flagged day with the largest range. All three use lists made by the backend. */
function stepTargets() {
  const dates = flaggedInOrder();
  const ranked = flaggedByRange();
  let previous = null;
  let next = null;
  if (state.selected) {
    // Dates are 'YYYY-MM-DD' text, so comparing them as text compares them in time
    dates.forEach(function (date) {
      if (date < state.selected) previous = date;
      if (date > state.selected && next === null) next = date;
    });
  }
  return { previous: previous, next: next, widest: ranked.length > 0 ? ranked[0] : null, dates: dates };
}

function renderStepButtons() {
  const targets = stepTargets();
  byId('prevFlag').disabled = targets.previous === null;
  byId('nextFlag').disabled = targets.next === null;
  byId('widestFlag').disabled = targets.widest === null || targets.widest === state.selected;

  const position = targets.dates.indexOf(state.selected);
  let text = '';
  if (targets.dates.length === 0) {
    text = 'No flagged days for this stock in this period. Click the chart to inspect any day.';
  } else if (position >= 0) {
    text = 'Flagged day ' + (position + 1) + ' of ' + targets.dates.length + ' in this period, in date order.';
    if (state.selected === targets.widest) text += ' This is the widest.';
  } else {
    text = 'The selected day is not flagged. ' + targets.dates.length + ' flagged days in this period: use Previous or Next to reach the nearest one.';
  }
  byId('flagPosition').textContent = text;
}

function renderHeading() {
  byId('chartTitle').innerHTML = escapeHtml(DATA.companies[state.stock]) + ' <span>· ' + state.stock + '</span>';
  const days = daysInPeriod(state.stock);
  byId('stockCoverage').textContent = days[0].date + ' to ' + days[days.length - 1].date + ' · ' + days.length + ' trading days';
  const day = selectedDay();
  byId('selectedDate').textContent = day ? day.date : 'No day selected';
  const pill = byId('flagPill');
  if (!day) {
    pill.textContent = 'Choose a day on the chart';
    pill.className = 'pill';
  } else if (day.is_flagged) {
    pill.textContent = 'Flagged · top 5% range for ' + state.stock;
    pill.className = 'pill flagged';
  } else {
    pill.textContent = 'Not a flagged day';
    pill.className = 'pill';
  }
}

function renderMetrics() {
  const day = selectedDay();
  byId('closeMetric').textContent = day ? money(day.close) : '—';
  // The change is a coloured pill: green up, red down, grey when there is no previous close
  const change = byId('changeMetric');
  if (!day) {
    change.textContent = '';
    change.className = 'delta';
  } else if (day.close_change === null) {
    change.textContent = 'No previous close in the data';
    change.className = 'delta neutral';
  } else if (day.close_change >= 0) {
    change.textContent = '↑ ' + signedPercent(day.close_change) + ' vs previous close (adjusted)';
    change.className = 'delta up';
  } else {
    change.textContent = '↓ ' + signedPercent(day.close_change) + ' vs previous close (adjusted)';
    change.className = 'delta down';
  }
  byId('rangeMetric').textContent = day ? percent(day.daily_range_pct) : '—';
  byId('rangeDollarMetric').textContent = day ? money(day.range_dollars) + ' between high and low' : '';
  byId('rangeDollarMetric').className = day ? 'delta neutral' : 'delta';
  byId('coMetric').textContent = day ? day.co_flag_count + ' of 8' : '—';
}

const NEARBY_DAYS = 10;

/* The rows the chart shows: the whole period, or the selected day with
   10 trading days either side (Haley's "Nearby trading days" focus). */
function chartRows() {
  const rows = daysInPeriod(state.stock);
  const position = rows.findIndex(function (day) { return day.date === state.selected; });
  if (state.focus !== 'nearby' || position < 0) return rows;
  return rows.slice(Math.max(0, position - NEARBY_DAYS), position + NEARBY_DAYS + 1);
}

function renderFocusHint() {
  const rows = chartRows();
  let text = 'Click anywhere on the chart to inspect the nearest trading day. Hover for values.';
  if (state.focus === 'nearby' && !state.selected) {
    text = 'Nearby days needs a selected day, so the full period is shown. ' + text;
  } else if (state.focus === 'nearby') {
    text = 'Showing ' + rows.length + ' trading days around ' + state.selected + ' (' + rows[0].date + ' to ' + rows[rows.length - 1].date + '). ' + text;
  }
  byId('focusHint').textContent = text;
}

function drawDetailChart() {
  renderFocusHint();
  const rows = chartRows();
  Charts.drawDetail(byId('detailChart'), {
    symbol: state.stock,
    rows: rows,
    focusLabel: state.focus === 'nearby' && state.selected ? 'trading days ' + rows[0].date + ' to ' + rows[rows.length - 1].date : null,
    mode: state.chartMode,
    selected: state.selected,
    onSelect: selectDay,
    tooltipRows: function (day) {
      return [
        { value: money(day.close), label: 'close' },
        { value: signedPercent(day.close_change), label: 'vs previous close' },
        { value: money(day.high), label: 'high' },
        { value: money(day.low), label: 'low' },
        { value: percent(day.daily_range_pct), label: 'daily range' },
        { value: day.is_flagged ? 'Yes' : 'No', label: 'flagged' },
        { value: day.co_flag_count + ' of 8', label: 'stocks flagged that day' },
      ];
    },
  });
}

/* ---------- the selected day's context (directly under the chart) ---------- */

const SOURCE_WORDING = "Source's wording, not a conclusion of this dashboard";

/* Haley's numbered excerpts: up to `count` whole sentences copied from the text.
   A sentence that uses causal wording gets a label, so a source's "due to"
   is never read as the dashboard's own conclusion (QA F3). */
function numberedExcerpts(text, count) {
  const sentences = window.pickSentences(text, count);
  if (sentences.length === 0) {
    return '<p class="data-note">No concise excerpt found. Read the full source text below.</p>';
  }
  let html = '';
  sentences.forEach(function (sentence, index) {
    const number = String(index + 1).padStart(2, '0');
    const label = sentence.sourceWording ? '<em class="source-wording">' + SOURCE_WORDING + '</em>' : '';
    html += '<div class="takeaway"><span>' + number + '</span><p>' + escapeHtml(sentence.text) + label + '</p></div>';
  });
  return html;
}

/* One sentence as plain text, labelled the same way, for the short summary. */
function firstExcerpt(text) {
  const sentences = window.pickSentences(text, 1);
  if (sentences.length === 0) return null;
  const label = sentences[0].sourceWording ? ' <em class="source-wording">' + SOURCE_WORDING + '</em>' : '';
  return escapeHtml(sentences[0].text) + label;
}

function fullText(title, text) {
  return '<details class="filing-section"><summary>' + escapeHtml(title) + '</summary><div class="filing-text">' + escapeHtml(text) + '</div></details>';
}

/* Topic tags for a news summary (Haley's design). They only describe what the
   text mentions; they are keyword matches, not judgements. */
const TOPICS = [
  { label: 'Trade & tariffs', rx: /tariff|trade policy/i },
  { label: 'Earnings', rx: /earnings|quarterly results/i },
  { label: 'AI & technology', rx: /artificial intelligence|\bAI\b|chip|Blackwell/i },
  { label: 'Regulation', rx: /regulat|antitrust|litigation/i },
  { label: 'Supply chain', rx: /supply chain|manufactur/i },
  { label: 'Demand', rx: /demand|consumer spending/i },
];

function topicTags(text) {
  let html = '';
  TOPICS.forEach(function (topic) {
    if (topic.rx.test(text || '')) html += '<span class="topic">' + topic.label + '</span>';
  });
  return html ? '<div class="topics">' + html + '<span class="muted"> mentioned</span></div>' : '';
}

/* Calendar days, not trading days (QA F5), so the unit is stated. */
function filingAgeText(day) {
  if (day.filed_same_day) return 'Filed on the selected date; publication time unavailable.';
  const unit = day.filing_age_days === 1 ? ' calendar day' : ' calendar days';
  return 'Filed ' + day.filing_age_days + unit + ' before the selected day';
}

/* Haley's "Short summary": the day's facts in plain sentences. */
function renderShortSummary(day) {
  let html = '<h4>Price move</h4><p>' + money(day.close) + ' close';
  if (day.close_change !== null) html += ' · ' + signedPercent(day.close_change) + ' vs previous close (adjusted)';
  html += '. Intraday range ' + percent(day.daily_range_pct) + ' (' + money(day.range_dollars) + ').</p>';

  html += '<h4>Shared movement</h4><p>Stocks flagged that day: ' + day.co_flag_count + ' of 8. ' +
    state.stock + '\'s flag cutoff is ' + percent(DATA.cutoffs[state.stock]) + ', its 95th-percentile daily range.</p>';

  if (day.news_ids.length > 0) {
    const newest = newsById[day.news_ids[0]];
    const excerpt = firstExcerpt(newest.highlights);
    html += '<h4>News context · ' + newest.date + '</h4><p>' +
      (excerpt || 'No concise sentence available; see Company news.') + '</p>';
  } else {
    html += '<h4>News context</h4><p>No news summaries in the selected day and the 7 days before it.</p>';
  }

  if (day.filing_id !== null) {
    const filing = filingById[day.filing_id];
    html += '<h4>Latest filing</h4><p>' + escapeHtml(filing.document_type) + ' · ' + filing.date + ' · ' + filingAgeText(day) + '.</p>';
  } else {
    html += '<h4>Latest filing</h4><p>No filing on or before this date.</p>';
  }
  html += '<p class="data-note">Dataset excerpts need verification. Shared flags do not establish a common cause.</p>';
  html += sourceRecordsHtml(day);
  html += '<button class="outline brief-button" data-brief="download">↓ Download analyst brief (Markdown)</button>';
  byId('shortSummary').innerHTML = html;
}

/* ---------- analyst brief (Haley's design) ---------- */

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
    day: day,
    previousDay: position > 0 ? allDays[position - 1] : null,
    peers: peers,
    cutoff: DATA.cutoffs[state.stock],
    // The cutoff always uses the whole history, whatever period is shown
    history: { first: allDays[0].date, last: allDays[allDays.length - 1].date, count: allDays.length },
    news: day.news_ids.slice(0, 2).map(function (id) { return newsById[id]; }),
    filing: day.filing_id === null ? null : filingById[day.filing_id],
    annual: day.annual_risk_id === null ? null : filingById[day.annual_risk_id],
    filingAge: day.filing_id === null ? null : filingAgeText(day).replace(/^Filed/, 'filed'),
    format: { money: money, percent: percent, signedPercent: signedPercent },
    pick: function (text) { return window.pickSentences(text, 1)[0] || null; },
    isSourceWording: window.isSourceWording,
  };
}

function sourceRecordsHtml(day) {
  let items = '';
  window.Brief.sourceRecords(briefInput(day)).forEach(function (record) {
    items += '<li><b>' + record.ref + '</b> · ' + escapeHtml(record.kind) + ' · ' + escapeHtml(record.date) +
      ' · row ' + escapeHtml(record.row) + ' · <a href="' + record.url + '" target="_blank" rel="noreferrer">dataset table ↗</a></li>';
  });
  return '<details class="filing-section source-records"><summary>Source records</summary><ul>' + items + '</ul></details>';
}

function downloadBrief() {
  const day = selectedDay();
  if (!day) return;
  const text = window.Brief.markdown(briefInput(day));
  downloadFile('stock-context-brief-' + state.stock + '-' + day.date + '.md', text, 'text/markdown;charset=utf-8');
  showToast('Analyst brief downloaded');
}

/* News tab (Haley's design): pick one summary date at a time. */
function renderNews(day) {
  if (day.news_ids.length === 0) {
    byId('newsPanel').innerHTML = '<div class="empty">No news summaries are available for this company in the selected date window.</div>' +
      (day.news_window_partial ? '<p class="data-note">News data starts on 2024-12-01, so this window is only partly covered.</p>' : '');
    return;
  }
  const items = day.news_ids.map(function (id) { return newsById[id]; });
  if (!state.newsDate || !items.some(function (item) { return item.date === state.newsDate; })) {
    state.newsDate = items[0].date;
  }
  let options = '';
  items.forEach(function (item) {
    const label = item.date + (item.date === day.date ? ' (selected day)' : '');
    options += '<option value="' + item.date + '"' + (item.date === state.newsDate ? ' selected' : '') + '>' + label + '</option>';
  });

  let html = '<p class="data-note">Selected day and the 7 calendar days before it · ' + items.length + ' daily summaries. AI-written; verify the original reporting.</p>';
  if (day.news_window_partial) {
    html += '<p class="data-note warn">News data starts on 2024-12-01, so this 8-day window is only partly covered.</p>';
  }
  html += '<label class="inline-label">NEWS SUMMARY DATE <select id="newsDate">' + options + '</select></label>';

  const item = items.find(function (entry) { return entry.date === state.newsDate; });
  let label = item.date + (item.date === day.date ? ' · SELECTED DAY' : ' · earlier in the window') + ' · AI-generated news summary';
  if (item.highlights_low_info) label += ' · Limited information';
  html += '<article class="news-item"><span class="news-date">' + escapeHtml(label) + '</span>' +
    topicTags(item.highlights) + numberedExcerpts(item.highlights, 2) +
    fullText('Read full AI summary', item.highlights) + '</article>';
  byId('newsPanel').innerHTML = html;
}

function renderFiling(day) {
  if (day.filing_id === null) {
    byId('filingPanel').innerHTML = '<div class="empty">No eligible 10-K or 10-Q filing is available for this company as of the selected date.</div>';
    return;
  }
  const filing = filingById[day.filing_id];
  const riskTitle = filing.risk_refers_to_10k ? 'Risks management reported · refers to 10-K' : 'Risks management reported';
  let html = '<div class="filing-meta"><h4>' + escapeHtml(filing.document_type) + ' · ' + filing.date + '</h4></div>' +
    '<p class="filing-age">' + filingAgeText(day) + '</p>' +
    '<p class="data-note">Latest filing dated on or before the selected day: background context, not news from that day. Filing text is excerpted from the filings, not the complete documents.</p>' +
    '<h3 class="summary-heading">Performance &amp; financial position</h3>' + numberedExcerpts(filing.mda_content, 1) +
    '<h3 class="summary-heading">' + riskTitle + '</h3>' + numberedExcerpts(filing.risk_content, 1) +
    '<details class="filing-section"><summary>Read full MD&amp;A and risk excerpts</summary>' +
    '<h4>MD&amp;A excerpt</h4><div class="filing-text">' + escapeHtml(filing.mda_content) + '</div>' +
    '<h4>Risk excerpt</h4><div class="filing-text">' + escapeHtml(filing.risk_content) + '</div></details>';
  if (day.annual_risk_id !== null) {
    // Shown collapsed, as in Haley's design: it is older background
    const annual = filingById[day.annual_risk_id];
    html += '<p class="data-note">This quarterly risk section refers to the annual report.</p>' +
      '<details class="filing-section"><summary>Annual risk context · 10-K filed ' + annual.date + '</summary>' +
      numberedExcerpts(annual.risk_content, 2) + fullText('Read full annual risk excerpt', annual.risk_content) + '</details>';
  }
  byId('filingPanel').innerHTML = html;
}

function updateSaveButton() {
  const key = state.stock + '|' + state.selected;
  const isSaved = shortlist.some(function (item) { return item.key === key; });
  byId('saveBtn').textContent = isSaved ? '★ Shortlisted' : '☆ Shortlist';
  byId('saveBtn').setAttribute('aria-pressed', isSaved);
}

function renderDayContext() {
  const day = selectedDay();
  byId('dayContext').hidden = !day;
  byId('noDayMessage').hidden = !!day;
  if (!day) {
    byId('contextTitle').textContent = 'Selected-day context · no day selected';
    byId('noDayMessage').innerHTML = 'No flagged trading days for this stock in the selected period.<br>' +
      'Choose another period or stock above, or click the chart to inspect any day.';
    return;
  }
  byId('contextTitle').textContent = 'Selected-day context · ' + DATA.companies[state.stock] + ' (' + state.stock + ') · ' + day.date;
  renderShortSummary(day);
  renderNews(day);
  renderFiling(day);
  updateSaveButton();
}

/* Redraw everything that depends on the selected day. */
function renderSelection() {
  renderFlaggedPicker();
  renderStepButtons();
  renderHeading();
  renderMetrics();
  drawDetailChart();
  renderDayContext();
}

function renderExplorer() {
  byId('stock').value = state.stock;
  byId('period').value = state.period;
  renderSelection();
}

function selectDay(date) {
  selectDayQuietly(date);
  renderSelection();
}

function changeStock(symbol) {
  state.stock = symbol;
  chooseDefaultDay();
  renderExplorer();
}

function changePeriod(period) {
  state.period = period;
  chooseDefaultDay();
  renderExplorer();
  renderCompare();
}

/* ============================================================
   VIEW 2: COMPARE COMPANIES
   ============================================================ */

function renderCoverage() {
  const info = DATA.coverage[state.period];
  byId('coverage').textContent = info.label + ': ' + info.start_date + ' to ' + info.end_date +
    ' · ' + info.companies + ' companies · ' + info.trading_dates + ' trading dates';
}

function renderLegend() {
  let html = '';
  SYMBOLS.forEach(function (symbol) {
    const style = STOCK_STYLES[symbol];
    const isOn = !state.hiddenLines.has(symbol);
    const dash = style.dash ? ' stroke-dasharray="' + style.dash + '"' : '';
    html += '<button class="legend-button' + (isOn ? '' : ' off') + '" data-line="' + symbol + '" aria-pressed="' + isOn + '">' +
      '<svg width="26" height="8" aria-hidden="true"><line x1="1" x2="25" y1="4" y2="4" stroke="' + style.color + '" stroke-width="2"' + dash + '/></svg>' +
      symbol + '</button>';
  });
  byId('relativeLegend').innerHTML = html;
}

function drawRelativeChart() {
  const indexed = DATA.indexed[state.period];
  Charts.drawRelative(byId('relativeChart'), {
    dates: indexed.dates,
    series: indexed.series,
    symbols: SYMBOLS,
    styles: STOCK_STYLES,
    hidden: state.hiddenLines,
    selected: null,   // no stock is singled out here: this view compares all eight
    formatChange: signedPercent,
  });
}

const SUMMARY_COLUMNS = [
  { key: 'company', label: 'Company' },
  { key: 'symbol', label: 'Ticker' },
  { key: 'last_close', label: 'Last close (unadjusted)', numeric: true },
  { key: 'period_change', label: 'Change over period (adjusted)', numeric: true },
  { key: 'flagged_days', label: 'Flagged days', numeric: true },
  { key: 'largest_daily_range', label: 'Largest daily range', numeric: true },
  { key: 'trading_days', label: 'Trading days', numeric: true },
];

function summaryRowsInOrder() {
  const rows = DATA.summary[state.period].slice();
  if (state.sortColumn === null) return rows;
  const direction = state.sortAscending ? 1 : -1;
  rows.sort(function (a, b) {
    const first = a[state.sortColumn];
    const second = b[state.sortColumn];
    // Missing values always go last, whichever way the column is sorted
    if (first === null) return 1;
    if (second === null) return -1;
    if (first < second) return -1 * direction;
    if (first > second) return direction;
    return 0;
  });
  return rows;
}

function renderSummary() {
  let head = '<tr>';
  SUMMARY_COLUMNS.forEach(function (column) {
    let sortState = 'none';
    let arrow = '';
    if (state.sortColumn === column.key) {
      sortState = state.sortAscending ? 'ascending' : 'descending';
      arrow = state.sortAscending ? ' ↑' : ' ↓';
    }
    head += '<th aria-sort="' + sortState + '"' + (column.numeric ? ' class="num"' : '') + '>' +
      '<button data-sort="' + column.key + '">' + column.label + arrow + '</button></th>';
  });
  byId('summaryHead').innerHTML = head + '<th></th></tr>';

  let body = '';
  summaryRowsInOrder().forEach(function (row) {
    const flagged = row.flagged_days === null ? MISSING : row.flagged_days;
    body += '<tr>' +
      '<td>' + escapeHtml(row.company) + '</td>' +
      '<td>' + row.symbol + '</td>' +
      '<td class="num">' + money(row.last_close) + '</td>' +
      '<td class="num">' + signedPercent(row.period_change) + '</td>' +
      '<td class="num">' + flagged + '</td>' +
      '<td class="num">' + percent(row.largest_daily_range) + '</td>' +
      '<td class="num">' + row.trading_days + '</td>' +
      '<td><button class="link-button" data-open-stock="' + row.symbol + '" aria-label="Open ' + escapeHtml(row.company) + ' in the Company explorer">Open ↗</button></td></tr>';
  });
  byId('summaryRows').innerHTML = body;
}

function renderCompare() {
  byId('comparePeriod').value = state.period;
  renderCoverage();
  renderLegend();
  if (state.view === 'compare') drawRelativeChart();
  renderSummary();
}

/* ============================================================
   VIEW 3: SHORTLIST
   ============================================================ */

function loadShortlist() {
  // Browser storage can be blocked, so a failure just means an empty list
  try {
    const saved = JSON.parse(localStorage.getItem(SHORTLIST_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function saveShortlist() {
  try {
    localStorage.setItem(SHORTLIST_KEY, JSON.stringify(shortlist));
  } catch (error) {
    showToast('Browser storage unavailable. Export to keep your shortlist.');
  }
  updateSaveButton();
  renderShortlist();
}

/* Saved items that no longer match a record in the data are skipped. */
function validShortlistItems() {
  const items = [];
  shortlist.forEach(function (item) {
    const parts = String(item.key).split('|');
    const lookup = dayLookup[parts[0]];
    const day = lookup ? lookup[parts[1]] : null;
    if (day) items.push({ key: item.key, symbol: parts[0], day: day });
  });
  return items;
}

function renderShortlist() {
  const items = validShortlistItems();
  byId('savedCount').textContent = items.length;
  if (items.length === 0) {
    byId('shortlistItems').innerHTML = '<div class="panel empty">Your shortlist is empty.<br>Open a trading day in the Company explorer and press ☆ Shortlist to save it here.</div>';
    return;
  }
  let html = '';
  items.forEach(function (item) {
    html += '<article class="saved-card"><div><h3>' + item.symbol + ' <span class="muted">' + item.day.date + '</span></h3>' +
      '<p>Daily range ' + percent(item.day.daily_range_pct) + ' · Close ' + money(item.day.close) + ' · ' + item.day.co_flag_count + ' of 8 stocks flagged that day · For human follow-up</p></div>' +
      '<button class="outline" data-open="' + item.key + '">Review context ↗</button>' +
      '<button class="outline" data-remove="' + item.key + '" aria-label="Remove ' + item.symbol + ' ' + item.day.date + '">Remove</button></article>';
  });
  byId('shortlistItems').innerHTML = html;
}

function toggleShortlist() {
  const key = state.stock + '|' + state.selected;
  const position = shortlist.findIndex(function (item) { return item.key === key; });
  if (position >= 0) {
    shortlist.splice(position, 1);
    showToast('Removed from shortlist');
  } else {
    shortlist.push({ key: key });
    showToast('Added to review shortlist');
  }
  saveShortlist();
}

/* Opening a saved day lands on that day's context, not the top of the page (QA F2). */
function openShortlistItem(key) {
  const parts = key.split('|');
  state.stock = parts[0];
  state.period = 'full';
  selectDayQuietly(parts[1]);
  showView('explorer');
  renderExplorer();
  renderCompare();
  byId('dayContextTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exportShortlist() {
  const items = validShortlistItems();
  if (items.length === 0) {
    showToast('Add a movement to your shortlist first.');
    return;
  }
  const lines = ['symbol,date,close,high,low,daily_range_percent,stocks_flagged_that_day,latest_filing_type,latest_filing_date,review_status'];
  items.forEach(function (item) {
    const filing = item.day.filing_id === null ? null : filingById[item.day.filing_id];
    lines.push([
      item.symbol, item.day.date, item.day.close.toFixed(2), item.day.high.toFixed(2), item.day.low.toFixed(2),
      (item.day.daily_range_pct * 100).toFixed(4), item.day.co_flag_count,
      filing ? filing.document_type : MISSING, filing ? filing.date : MISSING, 'For human follow-up',
    ].join(','));
  });
  downloadFile('stock-context-shortlist.csv', lines.join('\r\n'), 'text/csv;charset=utf-8');
  showToast('Shortlist exported');
}

function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

/* ============================================================
   SWITCHING VIEWS AND CONNECTING CONTROLS
   ============================================================ */

function showView(name) {
  state.view = name;
  byId('explorerView').hidden = name !== 'explorer';
  byId('compareView').hidden = name !== 'compare';
  byId('shortlistView').hidden = name !== 'shortlist';
  document.querySelectorAll('.view-tab').forEach(function (tab) {
    const isActive = tab.dataset.view === name;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', isActive);
  });
  // Charts measure their width, so they are drawn only once visible
  if (name === 'explorer') drawDetailChart();
  if (name === 'compare') drawRelativeChart();
  Charts.hideTooltip();
}

function connectControls() {
  renderStockOptions();

  // Explorer card controls
  byId('stock').addEventListener('change', function (event) { changeStock(event.target.value); });
  byId('period').addEventListener('change', function (event) { changePeriod(event.target.value); });
  byId('flaggedPicker').addEventListener('change', function (event) {
    if (event.target.value) selectDay(event.target.value);
  });
  byId('prevFlag').addEventListener('click', function () { selectDay(stepTargets().previous); });
  byId('nextFlag').addEventListener('click', function () { selectDay(stepTargets().next); });
  byId('widestFlag').addEventListener('click', function () { selectDay(stepTargets().widest); });
  document.querySelectorAll('[data-mode]').forEach(function (button) {
    button.addEventListener('click', function () {
      state.chartMode = button.dataset.mode;
      byId('detailSeriesName').textContent = state.chartMode === 'close' ? 'Close (USD, unadjusted)' : 'Daily range %';
      byId('bandKey').hidden = state.chartMode !== 'close';
      document.querySelectorAll('[data-mode]').forEach(function (other) {
        other.classList.toggle('selected', other === button);
      });
      drawDetailChart();
    });
  });
  document.querySelectorAll('[data-focus]').forEach(function (button) {
    button.addEventListener('click', function () {
      state.focus = button.dataset.focus;
      document.querySelectorAll('[data-focus]').forEach(function (other) {
        other.classList.toggle('selected', other === button);
      });
      drawDetailChart();
    });
  });

  // Day context: tabs, news date, shortlist
  document.querySelectorAll('[data-tab]').forEach(function (button) {
    button.addEventListener('click', function () {
      state.tab = button.dataset.tab;
      byId('newsPanel').hidden = state.tab !== 'news';
      byId('filingPanel').hidden = state.tab !== 'filing';
      document.querySelectorAll('[data-tab]').forEach(function (other) {
        other.classList.toggle('selected', other === button);
      });
    });
  });
  byId('newsPanel').addEventListener('change', function (event) {
    if (event.target.id === 'newsDate') {
      state.newsDate = event.target.value;
      renderNews(selectedDay());
    }
  });
  byId('saveBtn').addEventListener('click', toggleShortlist);
  byId('shortSummary').addEventListener('click', function (event) {
    if (event.target.closest('[data-brief]')) downloadBrief();
  });

  // Compare card controls
  byId('comparePeriod').addEventListener('change', function (event) { changePeriod(event.target.value); });
  byId('relativeLegend').addEventListener('click', function (event) {
    const button = event.target.closest('[data-line]');
    if (!button) return;
    const symbol = button.dataset.line;
    if (state.hiddenLines.has(symbol)) state.hiddenLines.delete(symbol);
    else state.hiddenLines.add(symbol);
    renderLegend();
    drawRelativeChart();
  });
  byId('summaryHead').addEventListener('click', function (event) {
    const button = event.target.closest('[data-sort]');
    if (!button) return;
    const column = button.dataset.sort;
    if (state.sortColumn === column) state.sortAscending = !state.sortAscending;
    else {
      state.sortColumn = column;
      state.sortAscending = true;
    }
    renderSummary();
  });
  byId('summaryRows').addEventListener('click', function (event) {
    const button = event.target.closest('[data-open-stock]');
    if (!button) return;
    showView('explorer');
    changeStock(button.dataset.openStock);
    byId('explorerCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // View tabs and shortlist
  document.querySelectorAll('.view-tab').forEach(function (tab) {
    tab.addEventListener('click', function () { showView(tab.dataset.view); });
  });
  byId('exportBtn').addEventListener('click', exportShortlist);
  byId('shortlistItems').addEventListener('click', function (event) {
    const button = event.target.closest('[data-open],[data-remove]');
    if (!button) return;
    if (button.dataset.open) {
      openShortlistItem(button.dataset.open);
      return;
    }
    shortlist = shortlist.filter(function (item) { return item.key !== button.dataset.remove; });
    saveShortlist();
  });

  // Methodology dialog
  ['methodBtn', 'aboutBtn'].forEach(function (id) {
    byId(id).addEventListener('click', function () { byId('methodDialog').showModal(); });
  });
  byId('closeDialog').addEventListener('click', function () { byId('methodDialog').close(); });
  byId('methodDialog').addEventListener('click', function (event) {
    // A click on the dark area outside the box closes it
    if (event.target === byId('methodDialog')) byId('methodDialog').close();
  });

  // Charts are sized in pixels, so redraw them when the window width changes
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    if (state.view === 'explorer') drawDetailChart();
    if (state.view === 'compare') drawRelativeChart();
  });
}

function start() {
  connectControls();
  byId('loading').hidden = true;
  chooseDefaultDay();
  showView('explorer');
  renderExplorer();
  renderCompare();
  renderShortlist();
}

start();
