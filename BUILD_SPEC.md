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

Changes from Phase 1: a period selector (full range by default, with year options)
and an eight-stock overview were added. The selector replaces year tabs because
2024 is December only (21 trading days), too short to stand alone as a tab. The
threshold is fixed for the MVP (Phase 1's adjustable threshold was removed).
Phase 3 added a static HTML front end, a shortlist with CSV export, and
automatically selected sentences from the news and filing text. The final phase
rebuilt the interface on Haley's redesign: a Company explorer and a Compare
companies view, with **every control placed inside the card of the chart it
changes and labelled with what it applies to** (Phase 3 feedback: the stock
dropdown sat above a different chart from the one it controlled).

| User selects | Dashboard shows | User decides |
|---|---|---|
| Stock, period, flagged day (explorer card) | That stock's price chart, the day's close, change, range and stocks flagged | Which event to review |
| A day (flagged-day list or chart click) | Short summary, nearby news, latest filing, directly below the chart | Which potential explanations to investigate |
| News date or filing tab | Topic tags, selected sentences, full stored text one click away, quality labels | Which evidence to verify or discuss |
| Period (compare card) | Eight-stock relative price chart and summary table | Which stock deserves investigation |
| Shortlist button on a day | Saved days, exportable as CSV | Which days go forward for human follow-up |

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

## 3. Starting view and state
Title: **Stock Context** (page title "Stock Context — Stock Movement Context
Dashboard"), with the "Context, not causation" notice under it.

Tabs under the header switch between three views (Company explorer, Compare
companies, Review shortlist (n)); the sidebar holds only the brand, the dataset
dates and the methodology link. Neither filters data.
**Company explorer** (default), top to bottom: (1) the explorer card: a control
bar captioned "These controls change the chart and the day's context below."
holding the stock, period and flagged-day selectors; the stock name, coverage and
selected-day label; three metrics; the chart-view toggle; the price chart and its
look-back caption; (2) "What was happening that day": a short summary card beside
the news and SEC filing tabs. **Compare companies**: one card whose own control
bar holds the period selector, then the relative price chart and the summary
table. **Review shortlist**: saved days and the CSV export.

| State | Default | On change |
|---|---|---|
| Period | Full range | Keep the stock; select its largest flagged day in the new period. One period is shared by the explorer and compare cards; each card shows its own selector |
| Stock | AAPL | Select its largest flagged day in the current period |
| Selected day | Largest `daily_range_pct` among the stock's flagged days in the period; ties → earliest date | Set by the flagged-day selector or by clicking the chart |

Opening view: full range, AAPL, selected day 2025-04-09 (range 14.44%, 8 of 8
stocks flagged). If the stock has no flags in the period, selected day is None:
show "No flagged trading days for this stock in the selected period.", add
guidance to choose another period or stock or click the chart, keep the detail
chart, disable the flagged-day selector, and hide the day's context. Example: AAPL, ADBE and NVDA in 2024; NVDA and TSLA in
2026. Clicking the detail chart selects the nearest trading day, flagged or not;
an unflagged selection is labelled "Not a flagged day".

## 4. Compare companies
**Period selector** (inside the compare card): options "Full range" (default),
2024, 2025, 2026, each naming its coverage. **Coverage line:** the period's first
and last trading dates, company count, trading dates, and `coverage_label` (from
`year_coverage`).

**Relative price chart:** date on x; adjusted close indexed to 100 on the first
trading day of the selected period, per company; eight lines with a legend and a
reference line at 100. Title: "Relative price performance — first trading day of
period = 100". Hover: ticker, date, indexed price, change since the period's first
day. Legend toggles affect only this chart. Use one consistent color per ticker
in every view, with ticker names in the legend and hover. No line is singled out
in this view.

**Summary table:** one row per ticker, default order as in §2, sortable:
company, ticker, last close (unadjusted), change over period (adjusted), flagged
days, largest daily range, trading days. A missing value shows "Unavailable",
never 0. Each row's "Open ↗" button opens that stock in the Company explorer and
scrolls to the explorer card.

## 5. Company explorer
**Explorer controls** (in the card's control bar): stock ("Apple (AAPL)" etc.),
period, and **flagged day**: the stock's flagged days in the period in calendar
order (`flagged_dates_in_order`), each shown as "YYYY-MM-DD · 14.44% range". If the
selected day was picked on the chart and is not flagged, the selector says so
instead of showing a flagged day. With no flagged days it is disabled and reads
"No flagged days for this stock in this period".

**Previous / Widest / Next** (beside the flagged-day selector): Previous and Next
select the flagged day before or after the selected day in calendar order and
never wrap; Widest selects the flagged day with the largest range (the default
day). A button with no target is disabled. A caption says "Flagged day N of M in
this period, in date order." (adding "This is the widest." when it is), or, for an
unflagged day, how many flagged days there are.

**Heading:** company and ticker, the period's dates and trading days, the selected
date, and a label: "Flagged · top 5% range for TICKER", "Not a flagged day", or
"Choose a day on the chart".

**Metrics:** closing price with the change since the previous close ("+15.33% vs
previous close (adjusted)"; "No previous close in the data" on the first day);
daily range with high − low in dollars; "X of 8" stocks flagged that day.

**Price chart:** date on x, unadjusted close (USD) on y, line for the selected
stock with a shaded band from each day's low to high (Haley's default "Close +
range" view), distinct markers on flagged days; the chart-view toggle ("Close +
high–low range" / "Daily range %") shows daily range % on y instead. Y-axis titles:
"Close, USD (unadjusted)", "Daily range (%)", and "First trading day = 100" on the
compare chart. **Focus** toggle (beside the chart-view toggle): "Full period" or
"Nearby days (±10)", the selected day with up to 10 trading days either side
within the period, a dot on every day, and a caption naming the dates shown; with
no selected day it shows the full period and says so. Spans up to 90 trading days
label the x-axis by month and day. Hover: ticker, date, close, change vs previous close, high, low,
daily range, flag, stocks flagged that day. No interpolated or invented rows.
Look-back caption: "Flagged = this stock's daily range was in the top 5% of its own
Dec 2024 – Mar 2026 history, including later days. It is a look back, not a
real-time signal."

**Short summary** (beside the news and filing tabs): price move (close, change vs
previous close, range and dollar range); shared movement (stocks flagged that day
and the stock's flag cutoff from `flag_cutoffs`); news context (the newest news
summary's first excerpt); latest filing (type, date, age). Caption:
"Dataset excerpts need verification. Shared flags do not establish a common cause."
Then a collapsed **Source records** list and a **Download analyst brief (Markdown)**
button.

**Source records** (Haley's design): one line per record behind the day's facts,
with its date, row ID and a link to the dataset table: P1 selected price, H1 the
stock's full price history (used for the cutoff), P0 previous close, C1 the eight
stocks' prices that day, N1–N2 the two newest news summaries, F1 the filing, F2 the
annual 10-K risk context when used.

**Analyst brief** (`web/brief.js`, layout from Haley's `analyst_markdown`): a
Markdown file `stock-context-brief-TICKER-YYYY-MM-DD.md` with: What moved (close,
high, low, range, change vs previous close, cutoff and flag, stocks flagged that
day); What was reported (one excerpt from each of the two newest news summaries);
What management disclosed (filing type, date, age; MD&A, risk and annual excerpts);
Research leads — unverified (up to two of Haley's themes, each a question plus news
and filing evidence); What to verify next; Sources & limits with the source records.
Every number is the value the page shows, taken from `web/data.js`; the brief
arranges text and computes nothing. Excerpts with causal wording carry the same
label as on the page.

## 6. News and filing context
**News:** the selected stock's summaries dated D−7 through D (calendar days,
inclusive, up to eight; weekends and earlier periods included). A "News summary
date" selector inside the news tab shows one summary at a time, newest first. Each
shows its date, whether it is the selected day, "AI-generated news summary", and
"Limited information" when applicable, then topic tags (keyword matches such as
"Trade & tariffs"), two numbered excerpts and its full text behind an expander. If the
window starts before the news data does (`news_window_is_partial`), say "News data
starts on 2024-12-01, so this 8-day window is only partly covered." If none: "No
news summaries are available for this company in the selected date window."

**Filing:** the selected stock's latest 10-K or 10-Q with filing date ≤ D (may be
from an earlier period). Show document type, filing date, and "Filed N calendar
days before the selected day"; if filed on D, show "Filed on selected date; publication time
unavailable." instead. "Performance & financial position" (MD&A) and "Risks
management reported" each show one numbered excerpt; one expander holds both full
texts. If the filing is a 10-Q labelled "refers to 10-K", say so and add a collapsed
"Annual risk context" expander with the latest 10-K's risk text (two excerpts plus
the full text), labelled with its filing date. If no filing exists: "No
eligible 10-K or 10-Q filing is available for this company as of the selected
date." Filing text is excerpted from the filings, not the complete documents.

**Numbered excerpts** ("01", "02") are complete sentences copied from the stored
text by Haley's picker (`web/summaries.js`): sentences of 12–65 words, scored by
business keywords, skipping boilerplate and near-duplicates. They generate no new
claims. A sentence with causal wording ("due to", "due primarily to", "driven by",
"led to", "because of" …) is labelled "Source's wording, not a conclusion of this
dashboard" (QA F3); it is kept, not hidden.

**Shortlist:** a button saves the selected day in the browser (`localStorage`). The
shortlist view lists saved days, reopens one, removes one, or exports all as CSV:
symbol, date, close, high, low, daily range, stocks flagged that day, latest filing
type and date, review status.

Render all stored news and filing text as plain, escaped text so `$` amounts and
symbols display literally.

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
| `daily_moves(prices)` | DataFrame: symbol, date, close_change (decimal, NaN on each company's first day), range_dollars |
| `news_window_is_partial(news, date)` | bool: True when D−7 is before the first news date |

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

Acceptance checks:
- Opens on full range, AAPL, 2025-04-09; every company shows 17 flagged days.
- Every indexed series starts at 100 on the period's first day; change over period matches the adjusted endpoints.
- Switching period changes price views and counts but never thresholds, flags, co-flags, or the news/filing windows.
- NVDA in 2026 shows the no-flags message, disables the flagged-day selector and hides the day's context.
- Every control sits inside the card of the chart it changes; the stock selector and the price chart are on screen together.
- `flag_cutoffs` reproduces every stored `is_flagged`; AAPL 2025-04-09 shows +15.33% vs previous close.
- Flagged-day order, default selections and tie-breaks match `flagged_days` / `initial_date`.
- Co-flag count always covers all eight stocks; legend toggles never change metrics.
- News window is D−7..D; no filing dated after D; same-day label or filing age shown; 10-K risk shown for "refers to 10-K" 10-Qs.
- Filing text shows selected sentences plus an expander for the full text; `$` amounts display literally.
- A saved day appears in the shortlist, reopens correctly, and exports to CSV.
- The analyst brief's close, range, dollar range, change, stocks flagged, cutoff and filing age equal the page's values; no causal sentence in it is unlabelled.
- Unknown values show "Unavailable", never 0; empty states show their messages.
- `PYTHONPATH=src uv run python -m unittest discover -s tests -v` passes, including the check that `web/data.js` matches a fresh export.
