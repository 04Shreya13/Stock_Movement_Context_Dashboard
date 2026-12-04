# Dashboard QA — Run 1 ("before")

| | |
|---|---|
| Skill | `dashboard-qa` (`.claude/skills/dashboard-qa/SKILL.md`, committed in `253eba4`) |
| Date | 2026-12-03, 16:13–16:40 PST |
| Site tested | Live link: https://04shreya13.github.io/Stock_Movement_Context_Dashboard/ |
| Version | `main` on GitHub = `044c33f06382d73a304d6f9d063a45816a3aa8cc` (all 6 live files match it; see Rule 9 check) |
| Browser | Google Chrome, headless, fresh profile, driven by `qa/checks/browser_run1.mjs` |
| Window sizes | 1400 × 900 (laptop) and 390 × 844 (phone) |
| Raw results | `qa/evidence/run1/results.json`, screenshots in `qa/evidence/run1/` |

## Summary

- **Confirmed findings:** 1 high, 3 medium, 1 low. **Possible problems:** 2.
- **Phase 3 issue (stock dropdown far from its chart): not fixed.**
  The "Select a stock to investigate" dropdown sits in the top filter bar, 258 px from the top of the page.
  The chart it controls ("02 / Pick a stock") starts at 1,592 px, more than a full screen lower (900 px
  window), and does not scroll into view. At the top of the page the only visible change after switching
  AAPL → TSLA is that the Tesla line in the all-eight chart becomes darker. See **F1** and screenshots
  `qa/evidence/run1/02_top_before_stock_change_AAPL.png` and `03_top_after_stock_change_TSLA.png`.
- All numbers checked independently match (Rule 6). No console errors, no crash, no sign-in. All 20 unit tests pass.

## Rule 9: live link and version

- Opened in a fresh Chrome profile: loaded in 1.1–2.2 s, **no sign-in or account prompt** (page text scanned for sign-in/log-in/password/account: none).
- SHA-256 of each live file vs `git show origin/main:web/<file>`:

  | File | Live = `main`? |
  |---|---|
  | index.html, style.css, app.js, charts.js, summaries.js, data.js | all 6 **match** |

## Tests

`PYTHONPATH=src uv run python -m unittest discover -s tests -v` → **Ran 20 tests, OK**.

## Controls map

Expected target was written before using each control. "Distance" = vertical distance on a 1400-px-wide page.

| Control | Where it sits | Expected to change | What actually changed | OK? |
|---|---|---|---|---|
| PERIOD dropdown | Top filter bar (258 px) | Everything on the page (both charts, tables, context) | Coverage line, all-eight chart, summary table, stock chart, flagged-day table, selected day all changed | Yes: a page-wide filter in a page-wide place |
| SELECT A STOCK TO INVESTIGATE dropdown | Top filter bar (258 px), directly above the **all-eight** chart | The chart just below it | Stock chart (1,592 px), cards, flagged-day table, context panel. The all-eight chart only darkens one line | **No → F1** |
| Legend buttons (8) on all-eight chart | Inside the chart box | Show/hide that line | Exactly that; hiding all 8 shows "All stocks are hidden. Click a name above…" | Yes |
| Summary-table column headers (7) | Under the all-eight chart | Sort the table | Sorts ↑/↓ correctly (checked on "Change over period") | Yes |
| Summary-table company names (8) | Summary table, 853–1238 px | Select that stock | Stock chart and context change 350–700 px further down, out of view | **No → F1** |
| Company cards (8) | Directly above the stock chart | Stock chart below | Stock chart, table and context changed | Yes |
| Close price / Daily range % toggle | Top-right of the stock chart | That chart's y-values and legend | Exactly that (ticks become 0.0%, 5.0%…) | Yes |
| Click on stock chart / flagged dots | The stock chart | Selected day + context panel | Selected day, metrics and context panel changed | Yes |
| Flagged-day table rows | "03 / Find a movement" | Selected day + context | Selected day, chart marker, context changed | Yes |
| Nearby news / SEC filing tabs | Context panel | Which list is shown | Exactly that | Yes |
| News and filing expanders ("Read full …") | Context panel | Open the full text | Opened | Yes |
| ☆ Shortlist button | Context panel heading | Save this day; sidebar count +1 | Count 0 → 1 → 2 | Yes |
| Review shortlist (sidebar) | Sidebar | Show the shortlist view | Explorer hidden, shortlist shown | Yes |
| Review context ↗ (shortlist) | Shortlist card | Open that day's context | Correct stock/day selected, but page jumps to the **top**, 1,954 px above the context | **No → F2** |
| Remove (shortlist) | Shortlist card | Remove that item | Count 2 → 1 | Yes |
| ↓ Export shortlist | Header | Download a CSV | `stock-context-shortlist.csv` downloaded; values match (Rule 8) | Yes |
| Movement explorer (sidebar) | Sidebar | Back to the explorer | Back to the explorer | Yes |
| Data & methodology / About the data ↗ | Sidebar / notice | Open the method dialog | Dialog opens; × closes it | Yes |
| Links: brand, Project source, Herculean dataset (×2), team's cleaned dataset | Sidebar, footer, dialog | Open those pages | Correct URLs; footer links open a new tab | Yes |
| Hover on either chart | Charts | Tooltip with values | Tooltips show date, values and units | Yes |
| Date picker | — | — | **Not applicable: no such control.** Period is a dropdown (Full range, 2024, 2025, 2026) | — |

## Findings

### Confirmed problems

| ID | Exact selections / steps | Expected result | Observed result | Evidence | Severity | Proposed fix |
|---|---|---|---|---|---|---|
| F1 | Fresh load at 1400 × 900, stay at the top. In "SELECT A STOCK TO INVESTIGATE" choose **Tesla (TSLA)**. Also: scroll to the summary table and click **Alphabet** | The chart next to the control shows Tesla | Nothing near the dropdown visibly changes except the TSLA line in the all-eight chart getting darker. The Tesla chart, flagged days and context update 1,334 px below (stock chart at 1,592 px; window is 900 px tall), and the page does not scroll. Same for the summary-table names. On a 390-px phone the gap is 1,594 px (dropdown 482 px, chart 2,076 px). **This is the Phase 3 feedback.** | `02_top_before_stock_change_AAPL.png`, `03_top_after_stock_change_TSLA.png`; positions in `results.json` → `positions`, `sizes` | **High** | Move the stock control into section 02, directly above the stock chart it drives, labelled e.g. "Stock shown in the charts below". Keep only the page-wide period filter at the top. Summary-table names should either scroll to the stock chart or say "opens below" |
| F2 | Save META 2025-04-07 with ☆ Shortlist → sidebar **Review shortlist** → **Review context ↗** | Lands on META 2025-04-07's context panel | Correct stock and day are selected, but the page scrolls to the **top** (scrollY 0). The context panel is at 1,954 px, so the user sees the all-eight chart instead of what they asked to review | `results.json` → `controlTests.reviewContextOpened` (scrollY 0), `positions.contextPanel.top` 1954 | Medium | Scroll to the context panel (or the stock chart), not the top of the page |
| F3 | AAPL, Full range, default day 2025-04-09, Nearby news: read the "Development mentioned" / "Market context" highlighted sentences across stocks and days | Highlighted sentences give context only, without saying what caused a move | The sentence picker shows the AI news text's own causal wording, under labels that look like the dashboard's own findings. Of the 11,172 sentences the picker selects across all 3,888 news records, **294** contain "driven by", "due to", "caused", "because of", "drove" or "led to", e.g. *"Development mentioned: … noting fluctuations driven by broader market trends and investor sentiment."* and *"What to watch: … reconfiguration of market leadership due to tariff talk"*. The page does label these "SELECTED SENTENCES · NOT A SUMMARY" and "AI-generated news summary" | `results.json` → `wordingSourceData` (counts + 4 examples), `wording.selectedSentencesWithCausalWords` | Medium | Have the sentence picker skip (or rank last) sentences with causal wording; or tag them "source's wording — not a verified cause". Leave the full source text unchanged |
| F4 | Full range, AAPL, click the far-left edge of the stock chart (selects **2024-12-02**, the first date) | The news note explains why there are few summaries | The note says "Selected day and the 7 calendar days before it · **2** daily summaries", but the news data only starts on 2024-12-01, so 6 of the 8 days in the window are outside the dataset. The page doesn't say so, and a user could read it as "little news that week" | `results.json` → `firstDate.newsNote`; news first date 2024-12-01 (`data/cleaned/news.parquet`) | Medium | When the window starts before 2024-12-01, add "News data starts 2024-12-01, so this window is shorter" |
| F5 | Any flagged day → SEC filing tab | Age unit is unambiguous | "Filed 68 days before the selected day". These are **calendar** days (2025-01-31 → 2025-04-09), while the rest of the page counts **trading** days ("332 trading days") | `08_filing_tab.png`; `results.json` → `controlTests.filingTab` | Low | Say "calendar days" |

### Possible problems / guesses

Based on judgement, not reproduced as errors.

| ID | Exact selections / steps | Expected result | Observed result | Evidence | Severity | Proposed fix |
|---|---|---|---|---|---|---|
| P1 | Flagged-day table header **Co-flags**; values like "8 / 8" | A first-time user understands the column | Not explained in or near the table. "Stocks flagged that day" is explained elsewhere on the page and in the dialog. A first-time user may not connect them | `labels.eventHeaders` in `results.json` | Medium (judgement) | Rename the header to "Stocks flagged that day" or add a tooltip |
| P2 | Summary table, Full range | Columns in one table use one price basis | "Last close" is the unadjusted close; "Change over period" uses adjusted close. Explained only in the methodology dialog. No current mismatch is visible to the eye (no splits in the period for these columns), but a user recomputing change from closes could get a different number | Methodology dialog text; BUILD_SPEC.md | Low (judgement) | Add "(adjusted)" to the "Change over period" header |

## Rule 4: edge cases

| Case | Result |
|---|---|
| Empty selection: **NVDA, 2026** (no flagged days) | Clear message: "No flagged trading days for this stock in the selected period. Choose another period or stock, or click the chart above to inspect any day." Metrics show "—", context panel hidden. Clicking the chart then selects 2026-02-13 and the context returns. No crash. Also empty: AAPL/ADBE/NVDA in 2024, TSLA in 2026, all behave the same. `05_empty_NVDA_2026.png` |
| All lines hidden on the all-eight chart | Clear message, no crash. `07_all_lines_hidden.png` |
| Single-day range | **Not applicable: no such control** (no date picker). Closest: period 2024 (21 trading days): works, chart and table correct |
| Weekend-only range | **Not applicable: no such control.** |
| Start date after end date | **Not applicable: no such control.** |
| First date 2024-12-02 | Selected by clicking the chart's left edge: close $239.59, range 1.52%, 0 of 8, filing 10-K "Filed 31 days before". News note issue → **F4** |
| Last date 2026-03-31 | Selected by clicking the chart's right edge: close $253.79, range 3.30%, 0 of 8, filing "Filed 60 days before". Correct |
| Phone width 390 px | No sideways scrolling (page width 390 = window), no cut-off text. Phase 3 gap is larger here (F1). `12_top_390px.png` |
| Laptop 1400 px | No sideways scrolling, no cut-off text (the earlier "8 of 8 stocks f…" clipping is gone). `12_top_1400px.png` |

## Rule 3: all 8 stocks

Each stock chosen in the stock dropdown (Full range). For every stock, the stock chart title, cards, summary-table highlight,
flagged-day table, selected-day metrics and context panel all switched to that stock. The all-eight chart's
lines were unchanged (same line data) and only the highlighted line moved to the chosen stock. Correct behaviour; placement problem → F1.

| Stock | Default day | Range | Stocks flagged | Filing age shown |
|---|---|---|---|---|
| AAPL | 2025-04-09 | 14.44% | 8 of 8 | 68 days |
| ADBE | 2025-04-09 | 8.86% | 8 of 8 | 14 days |
| AMZN | 2025-04-07 | 12.57% | 8 of 8 | 60 days |
| GOOGL | 2025-05-07 | 11.34% | 1 of 8 | 13 days |
| META | 2025-04-09 | 14.64% | 8 of 8 | 70 days |
| MSFT | 2025-04-09 | 10.28% | 8 of 8 | 70 days |
| NVDA | 2025-04-07 | 15.50% | 8 of 8 | 40 days |
| TSLA | 2025-04-09 | 18.67% | 8 of 8 | 70 days |

## Rule 5: labels

Both charts have titles with scope ("Relative price performance — first trading day of period = 100";
"Apple · AAPL" plus "2024-12-02 to 2026-03-31 · 332 trading days"), tick units ($, %, index), date axes and hover
values. The flagged-day table has a look-back caption. Gaps: F4, F5, P1, P2.

## Rule 6: independent number checks

Script: `qa/checks/check_numbers.py` (plain pandas, imports nothing from `src/dso576_python`).
Run with `uv run python qa/checks/check_numbers.py`.

| Number | Dashboard shows | Recalculated | Match |
|---|---|---|---|
| AAPL 2025-04-09 daily range | 14.44% | (200.61 − 171.89) / 198.85 = 14.44% | ✅ |
| TSLA 2025-04-09 daily range | 18.67% | (274.69 − 223.88) / 272.20 = 18.67% | ✅ |
| Flagged days per company, Full range | 17 each (all 8) | 17 each, 136 total; 0 disagreements with `is_flagged` on 2,656 rows | ✅ |
| Flagged days per company in 2024 / 2025 / 2026 (24 values) | e.g. AAPL 0/15/2, ADBE 0/10/7, NVDA 0/17/0, TSLA 2/15/0 | identical for all 24 | ✅ |
| Stocks flagged on 2025-04-09 / 2024-12-18 / 2025-08-01 | 8 of 8 / 5 of 8 (TSLA) / — | 8 / 5 / 1 | ✅ |
| Change over full range (8 stocks) | AAPL +6.51%, ADBE −52.91%, AMZN −1.16%, GOOGL +68.65%, META −3.03%, MSFT −13.28%, NVDA +25.85%, TSLA +4.11% | identical | ✅ |
| Last close (8 stocks) | e.g. AAPL $253.79, NVDA $174.40 | identical | ✅ |

## Rule 7: context, not causation

- The dashboard's **own** wording (headings, notices, labels, tooltips, aria-labels, dialog, export) contains no causal
  claim, prediction or advice. The scan's only hits were the disclaimers themselves ("Nothing here proves why a stock
  moved, predicts prices…", "neither predictions nor investment recommendations").
- **Source text** shown as highlighted sentences sometimes contains causal wording → **F3**.

## Rule 8: downloads

Saved META 2025-04-07 and AAPL 2025-04-09, then ↓ Export shortlist. The CSV:

```
symbol,date,close,high,low,daily_range_percent,stocks_flagged_that_day,latest_filing_type,latest_filing_date,review_status
META,2025-04-07,516.25,539.37,481.90,11.1322,8,10-K,2025-01-29,For human follow-up
AAPL,2025-04-09,198.85,200.61,171.89,14.4430,8,10-Q,2025-01-31,For human follow-up
```

All values match the dashboard for those days (close, high, low, range 11.13% / 14.44%, 8 of 8, filing type and date).
No causal wording.

## What was not tested, and why

- **Date-range edge cases** (single day, weekend-only, start after end): no date picker exists. Recorded as not applicable.
- **Keyboard-only use and screen readers**: outside this run. Flag dots have `tabindex` and labels, but keyboard flow was not walked through.
- **Browsers other than Chrome, Safari on iPhone, dark mode, touch gestures**: only headless Chrome was available.
- **Slow networks**: `data.js` is 28 MB. It loaded in 1–2 s here, but a slow connection was not simulated.
- **Accuracy of news and filing text** against the original articles and SEC documents: out of scope, since the dataset gives no article links. The original Herculean data was not needed because no cleaned value was disputed.
- **How I clicked:** dropdowns were changed by setting the value and firing a change event (what a selection does); chart clicks and hovers used real mouse events.
