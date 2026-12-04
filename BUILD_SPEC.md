# Stock Movement Context Dashboard — Phase 2 Build Specification

## 1. Vision and decision
An investor-relations analyst at a large investment firm needs to explain unusual
stock movements before speaking with investors. Today, for each move, the analyst
finds the wide day on a separate price chart, then searches a news site and the
SEC filing site for that date one company at a time; with the dashboard, they pick
a stock, see its unusually wide days ranked, and open one day to see that week's
news summaries and the filing in effect on that day side by side.
The analyst decides which movements and disclosures deserve further human review.
The tool supplies historical context, not causal conclusions, forecasts, or
trading advice.

Changes from Phase 1: a year selector (with "All years") and an eight-stock comparison
were added; the threshold is fixed (Phase 1's adjustable threshold was removed).
Phase 3 added a static HTML front end. The final phase rebuilt the interface as an
HTML copy of **Haley's redesign** (`branch_haley`, `app.py`): a control sidebar, a
Company explorer tab and a Compare companies tab. All numbers still come from
`analysis.py`.

| User selects | Dashboard shows | User decides |
|---|---|---|
| Company, year, flagged day (sidebar; or Previous / Widest / Next, or a chart click) | The stock's price chart, the day's close and change, range, stocks flagged | Which event to review |
| (the selected day) | Short summary, source records, nearby news, latest filing, below the chart | Which potential explanations to investigate |
| News date or SEC filing tab | Topic tags, numbered excerpts, full stored text one click away | Which evidence to verify or discuss |
| Companies to compare, co-flagging date (Compare tab) | Indexed prices, each stock's range vs its cutoff on that date, period summary, monthly changes | Whether a move was shared and which stock deserves investigation |
| Download analyst brief | A Markdown brief of the day's facts, excerpts, unverified research leads and sources | What goes forward for human follow-up |

## 2. Data contract
Use the committed canonical files in `data/cleaned/` exactly as they are. **Never
download, re-clean, or regenerate data**, and never use the `sample/` CSVs as data.
This dataset is the team-adopted cleaning (`docs/team_reconciliation.md`; rules in
`docs/cleaning_decision_log.md`).

| Table (rows) | Grain and key | Columns |
|---|---|---|
| `prices` (2,656) | Company × trading day; `symbol` + `date` | id, symbol, date, open, high, low, close, adj_close, volume, daily_range_pct |
| `news` (3,888) | Company × calendar day; `symbol` + `date` | id, symbol, date, highlights, highlights_low_info |
| `filings` (73) | One 10-K/10-Q; `symbol` + `date` + `document_type` | id, symbol, date, document_type, mda_content, risk_content, risk_refers_to_10k |
| `price_context` (2,656) | Company × trading day; `symbol` + `date` | price_id, symbol, date, high, low, close, daily_range_pct, is_flagged, co_flag_count, news_id, highlights_low_info, filing_id, filing_date, document_type, risk_refers_to_10k, filed_same_day, latest_10k_id, latest_10k_date |

`date` columns are datetimes at day grain; `filings.date` is the filing date, not
the fiscal period end. Tickers, in this order for tables and controls: AAPL Apple,
ADBE Adobe, AMZN Amazon, GOOGL Alphabet, META Meta, MSFT Microsoft, NVDA Nvidia,
TSLA Tesla. Price coverage is 2024-12-02 to 2026-03-31 (332 trading days per
company): 2024 is December only, 2025 is complete, 2026 is January–March.

**Flag rule (fixed for the MVP):** a day is flagged when `daily_range_pct =
(high − low) / close` is at or above that company's 95th percentile over the full
range. It is computed once in cleaning and stored as `is_flagged`: 17 flagged days
per company, 136 in total. The dashboard never recomputes thresholds, per period
or otherwise. `co_flag_count` is the number of the eight companies flagged that date.

**Quality labels:** "Limited information" when `highlights_low_info` is true (news
summary under 300 characters); "refers to 10-K" when `risk_refers_to_10k` is true
(10-Q risk section under 2,000 characters that points to the annual report).

## 3. Layout, starting view and state
Haley's layout, as static HTML:
- **Sidebar** (navy), top to bottom: "↗ STOCK CONTEXT"; Company ("Apple · AAPL" …);
  Year ("All years", 2026, 2025, 2024) beside "Flag unusual ranges", shown as a fixed
  "Top 5%"; Flagged day; ← Previous · Widest · Next →; a caption "Flagged day N of M ·
  Top 5%" (or "M flagged days available. Current chart day is not flagged."); Chart
  view ("Close + range", "Candles", "Range %") beside Focus ("Full period", "Nearby
  days"); "Historical · Dec 2024–Mar 2026". Help icons show Haley's help text on hover.
- **Main**: the "Stock Context" header band, then tabs **Company explorer** and
  **Compare companies**; at the bottom a footer caption and an "About the data & how to
  use this dashboard" expander.

| State | Default | On change |
|---|---|---|
| Company | AAPL | Select its widest flagged day in the year; with none, the year's first trading day |
| Year | 2025 | Same rule as Company. "All years" is the full range |
| Selected day | Widest flagged day in the year (ties → earliest) | Set by the flagged-day picker, Previous / Next, Widest, or a chart click (any trading day) |
| Chart view, Focus | Close + range, Full period | Redraw the chart only |

Opening view: AAPL, 2025, Apr 09, 2025 (range 14.44%, 8 / 8 flagged, flagged day 8 of
15). A year with no flags for the stock (AAPL, ADBE, NVDA in 2024; NVDA, TSLA in 2026)
opens on its first trading day, labelled "Below flag threshold"; the flagged-day
picker reads "No flagged days in this period", Previous, Widest and Next are disabled,
and the caption says "No flagged days for NVDA in 2026 · Top 5%. Click the chart to
inspect any day."

After QA Run 2: on the Compare tab, Chart view and Focus are disabled with the note
"Chart view and Focus apply to the Company explorer tab." On phones (≤ 850 px) the
sidebar sits above the page as a compact two-column grid, so the chart starts on the
first screen.

## 4. Company explorer tab
**Heading:** "Company · TICKER", and on the right the selected date ("Apr 09, 2025")
with a pill "Unusual range · Top 5%" or "Below flag threshold".

**Metrics and chart, in one card:** Closing price with a coloured change pill vs the
previous close (`daily_moves`); Daily range with high − low in dollars (no arrow); Flagged
"X / 8". Legend "━ Close ● Flagged ● Selected". Chart: date on x; y titled
"Unadjusted price (USD)" (close line with a marker each day and a shaded daily high–low
band; or candles from open, high, low, close) or "Daily range (%)". Flagged days are
amber markers; the selected day a navy marker with a dotted line. Hover shows the
date and value; clicking selects the nearest day. "Nearby days" shows the selected day
with up to 10 trading days either side. The chart's height follows the window.

**Selected-day context · date**, two cards side by side:
- **Short summary**: Price move ("$198.85 close · +15.33% vs previous close. Intraday
  range: 14.44%."); Shared movement ("8 of 8 companies flagged. AAPL's Top 5% range
  cutoff is 4.33%.", cutoff from `flag_cutoffs`); News context (the newest summary's
  first excerpt); "Latest filing: 10-Q · 2025-01-31 · 68 days old."; "Dataset excerpts
  require verification. Shared flags do not establish a common cause."; a **Source
  records** expander; a **Download analyst brief** button.
- **News & SEC filings**, tabs **Company news** and **SEC filing** (§5).

**Source records:** P1 selected price, H1 company price history used for the percentile
threshold, P0 previous available close, C1 same-day peer prices, N1–N2 the two newest
news summaries, F1 the filing, F2 the annual risk context when used; each with date,
row ID and a link to its dataset table.

**Analyst brief** (`web/brief.js`, Haley's `analyst_markdown` layout): Markdown file
`stock-context-brief-TICKER-YYYY-MM-DD.md`: What moved; What was reported (one excerpt
per news summary); What management disclosed; Research leads — unverified (up to two
of Haley's themes, each a question with news and filing evidence); What to verify next;
Sources & limits with the source records. Every number is the value the page shows,
from `web/data.js`; the brief computes nothing.

## 5. News and filing context
**Company news:** caption "Selected day + prior seven calendar days. AI-written dataset
summaries; verify original reporting." The stock's summaries dated D−7 to D
(`news_context`). If the window starts before the news data (`news_window_is_partial`):
"News data starts on 2024-12-01, so this window is only partly covered." A "News summary date" selector (newest first) shows one summary:
"Selected trading day" or "Earlier news in the selected window", topic tags, two
numbered excerpts, and "Read full dataset text". None: "No news records in this window."

**SEC filing:** the latest 10-K or 10-Q dated ≤ D (`filing_context`): "10-Q · Jan 31,
2025", "Filed N calendar days before this trading day. Background context; same-day
release times are unknown." (a warning if filed that day); "Performance & financial
position" and "Risks management reported", one excerpt each; "Read full MD&A and risk
excerpts". If the risk section refers to the 10-K: "The quarterly risk section refers to
an annual report." and a collapsed "Annual risk context · date" (two excerpts plus the
full text). None: "No filing on or before this day is available."

**Numbered excerpts** ("01", "02") are whole sentences copied by Haley's picker
(`web/summaries.js`): 12–65 words, scored by business keywords, skipping boilerplate
and near-duplicates. A sentence with causal wording ("due to", "due primarily to",
"driven by", "in response to", "led to" …) is labelled "Source's wording, not a
conclusion of this dashboard"; it is kept, not hidden. The list also covers "in the wake of", "spurred
by", "weighed on" and similar (QA Run 2); "amid" is not included. Stored text is shown escaped.

## 6. Compare companies tab
- **Compare price performance**: "Companies to compare" chips (default AAPL, MSFT, NVDA,
  TSLA; remove with ×, add from a list), and their prices indexed to 100 at the year's
  first adjusted close (`indexed_prices`), y titled "First available close = 100", with
  a dotted line at 100. With none chosen: "Choose at least one company to compare."
- **Co-flagging date** selector (labelled): follows the explorer's selected day; any trading date in
  the year.
- **Co-flagging** card: "X/8 flagged · date", "Top 5% · Daily range vs company cutoff ·
  TICKER outlined"; tabs Co-flagging chart (one bar per stock with its cutoff tick) and
  Co-flagging table (Stock, Range, Cutoff, Flag); "Export co-flagging table" CSV:
  Company, Ticker, Daily range %, Flag threshold %, Status, Close, Close change %.
- **Company summary** card: Ticker, Close, Period Δ, Flags, Max % for the year
  (`year_summary`); "Export company summary" CSV with company names and trading days.
- **Monthly price changes**: heatmap of each stock's change from the first to the last
  adjusted close of each month in the year (`monthly_changes`), red for falls and green
  for rises, with a colour legend.

## 7. Metrics
Backend ratios are decimals; the interface formats them once as percentages with
two decimals (0.05 → 5.00%). Dates display as YYYY-MM-DD, dollars with two
decimals, counts as integers.

| Metric — question answered | Source and calculation | Scope |
|---|---|---|
| Relative price — how did stocks move against each other? | `adj_close / first adj_close in period × 100` | Each ticker, selected period |
| Change over period — how much did each stock move? | `last adj_close / first adj_close − 1` | Each ticker, selected period |
| Last close — latest quoted price | Last `close` in period | Each ticker, selected period |
| Daily range — how wide was the day's swing? | `daily_range_pct = (high − low) / close` | One company, one day |
| Flag — was the swing unusual for this company? | Stored `is_flagged` (§2) | One company, one day |
| Flagged days / largest range / trading days | Count of `is_flagged`; max `daily_range_pct`; count of price rows | Each ticker, selected period |
| Co-flags — did many stocks swing together? | Stored `co_flag_count` | All eight stocks on a date; never filtered |
| News window | Same symbol, `D − 7 ≤ date ≤ D` | Any period |
| Filing context | Latest filing with `date ≤ D`, same symbol | Any period |
| Filing age — how old is the filing shown? | Calendar days from filing `date` to D | One filing, one day |
| Change vs previous close — how much did the stock move that day? | `adj_close / previous trading day's adj_close − 1` (`daily_moves`) | One company, one day |
| Range in dollars | `high − low` (`daily_moves`) | One company, one day |
| Monthly change — how did each month go? | `last adj_close in month / first adj_close in month − 1` (`monthly_changes`) | Each ticker, each month |
| Flag cutoff — what range counts as unusual for this stock? | 95th percentile of the company's `daily_range_pct` over the full range (`flag_cutoffs`); display only, must reproduce `is_flagged` | One company |

Period changes use adjusted prices at both ends; the last close is the unadjusted
quote. Daily range measures the intraday swing, not direction or a close-to-close
return. Percentile thresholds use the whole sample, so they are retrospective,
not real-time signals.

## 8. Architecture and backend contracts
Each module has one job; analysis functions are pure: they never modify inputs,
read UI state, use the network, or keep mutable globals. Unsupported periods or
tickers raise `ValueError`.

| Module | Job | Output |
|---|---|---|
| `constants.py` | Ticker list (`COMPANIES`), `YEARS`, `PERIODS = ('full', 2024, 2025, 2026)`, `FLAG_QUANTILE = 0.95` | Constants |
| `cleaning.py` | Agreed cleaning, fixed flags, joins (already run; do not rerun) | Canonical Parquet files |
| `data_loader.py` | Load and validate the four canonical files | Dict of DataFrames |
| `analysis.py` | Filtering, aggregation and context lookup | Values and DataFrames below |
| `phase2.py` | Validate, then export all backend tables | `outputs/analysis/` (git-ignored) |
| `export_web.py` | Run the backend and write everything the site shows | `web/data.js` |
| `web/charts.js` | Draw the SVG charts it is given | Chart elements |
| `web/summaries.js` | Pick sentences from stored text; detect causal wording | Numbered excerpts |
| `web/brief.js` | Arrange the day's values into source records and the analyst brief | Source records, Markdown brief |
| `web/app.js`, `web/index.html`, `web/style.css` | Controls, state, layout, formatting | Interface |
| `app.py` | Serve `web/` locally | Local preview |

The validator recomputes the stored news and filing links by calling
`cleaning.build_price_context`, so it checks that the stored data matches the
cleaning logic, not that the logic itself is right (the tests cover that).
`cleaning.py` keeps its own copy of the ticker set so it can run as a standalone
script; a test checks it equals `constants.COMPANIES`.

The browser never computes flags, co-flags, rankings, news windows, or filing
lookups: it looks them up in `web/data.js`. A test checks the committed file matches
a fresh export, so rerun `export_web` after any data or backend change.

`period` is `'full'` or a year from `YEARS`; `date` is any date-like value.

| Function | Returns |
|---|---|
| `load_cleaned(directory='data/cleaned')` | dict: `prices`, `news`, `filings`, `price_context` (DataFrames); raises `FileNotFoundError` / `ValueError` if missing or invalid |
| `validate_data(data)` | dict: `rows` (dict of row counts), `flagged_days` (int), `validated` (True) |
| `year_coverage(prices, period)` | dict: `period`, `start_date`, `end_date` (Timestamps), `companies`, `trading_dates` (ints), `coverage_label` (str) |
| `year_summary(prices, context, period)` | DataFrame, 8 rows: symbol, company, trading_days, last_close, period_change, flagged_days, largest_daily_range, start_date, end_date |
| `indexed_prices(prices, period)` | DataFrame: symbol, date, adj_close, indexed_price, period_change |
| `stock_series(context, period, symbol)` | DataFrame: all 18 `price_context` columns, date ascending |
| `flagged_days(context, period, symbol)` | Same columns, flagged rows only, range descending then date ascending |
| `initial_date(context, period, symbol='AAPL')` | Timestamp of the first `flagged_days` row, or None |
| `date_comparison(context, date)` | DataFrame, 8 rows in ticker order: symbol, daily_range_pct, is_flagged, co_flag_count (NaN when no trading that date) |
| `news_context(news, symbol, date)` | DataFrame: id, symbol, date, highlights, highlights_low_info; newest first |
| `filing_context(filings, symbol, date)` | dict: `filing` and `annual_risk_fallback` (each a dict with id, symbol, date, document_type, mda_content, risk_content, risk_refers_to_10k, or None), `filed_same_day` (bool) |
| `filing_age_days(filing_date, date)` | int: calendar days from the filing to the date (0 = same day) |
| `flagged_dates_in_order(context, period, symbol)` | list of Timestamps: the `flagged_days` dates in calendar order |
| `flag_cutoffs(prices)` | DataFrame, 8 rows in ticker order: symbol, cutoff (decimal) |
| `daily_moves(prices)` | DataFrame: symbol, date, close_change (decimal, NaN on each company's first day), range_dollars, open |
| `news_window_is_partial(news, date)` | bool: True when D−7 is before the first news date |
| `monthly_changes(prices)` | DataFrame: symbol, month ('YYYY-MM'), change (decimal) |

## 9. Technical choices
Python 3.13 with pandas and pyarrow, managed by `uv` (`pyproject.toml`, `uv.lock`).
The tables are small enough to keep in memory; no database or AI API is needed.
The interface is a static HTML, CSS and JavaScript site with no build step and no
server-side code: Python produces every figure ahead of time, so the page loads
once and then responds instantly. Keep long text in `news` and `filings` and look
it up by id; never copy it into `price_context`.

The MVP runs locally with `python app.py`. Deployment is any static host serving
the `web/` folder, such as Vercel.

Commands (project root; macOS needs `PYTHONPATH=src` because Python 3.13 ignores
the hidden editable-install `.pth` file):
```bash
PYTHONPATH=src uv run python -m unittest discover -s tests -v
PYTHONPATH=src uv run python -m dso576_python.phase2
PYTHONPATH=src uv run python -m dso576_python.export_web
```

## 10. Data limitations
News highlights are LLM-written summaries with no publication times; filings have
dates but no times. There is no market index, only eight large companies over a
short period. The short-text quality flags are length heuristics. Cleaning kept
every observation, imputed nothing, and removed no extremes.

## 11. Build order and acceptance
Done in Phase 2: canonical data on `main`, backend, tests. Phase 3 build order:
1. `export_web.py` writes `web/data.js` through the tested backend.
2. Period selector, coverage banner, relative price chart, summary table.
3. Stock selector, detail chart, flagged-day table with selection state.
4. Selected-day metrics, eight-stock comparison, news and filing panels.
5. Shortlist and CSV export.
6. Check every item below.

Final phase build order: rebuild Haley's `app.py` as HTML on top of the tested
backend (sidebar and explorer, short summary and brief, news and filing tabs, Compare
tab), then QA with the `dashboard-qa` skill (`.claude/skills/dashboard-qa/`).

Acceptance checks:
- Opens on AAPL, 2025, Apr 09, 2025 ("Flagged day 8 of 15 · Top 5%"); every company has 17 flagged days over all years.
- Every indexed series starts at 100 on the year's first day; Period Δ matches the adjusted endpoints.
- Changing the year changes the views and counts but never thresholds, flags, stocks flagged, or the news/filing windows.
- NVDA in 2026 opens on its first trading day, labelled "Below flag threshold", with the flagged-day controls disabled.
- `flag_cutoffs` reproduces every stored `is_flagged`; AAPL 2025-04-09 shows +15.33% vs previous close.
- Flagged-day order, default selections and tie-breaks match `flagged_days` / `flagged_dates_in_order`.
- The co-flagging chart and table cover all eight stocks; the CSV exports match them.
- News window is D−7..D; no filing dated after D; filing age shown in calendar days; annual risk context shown for "refers to 10-K" filings.
- Excerpts are whole source sentences; causal wording is labelled; `$` amounts display literally.
- The analyst brief's close, range, change, stocks flagged, cutoff and filing age equal the page's values; no causal sentence in it is unlabelled.
- `PYTHONPATH=src uv run python -m unittest discover -s tests -v` passes, including the check that `web/data.js` matches a fresh export.
