# Dashboard QA — Run 2 ("after": Haley's dashboard as HTML)

| | |
|---|---|
| Skill | `dashboard-qa` (`.claude/skills/dashboard-qa/SKILL.md`, final version `0158e84`, unchanged for this run) |
| Date | 2026-12-03, 19:45–20:15 PST |
| Site tested | Live link: https://04shreya13.github.io/Stock_Movement_Context_Dashboard/ |
| Version | `main` = `2c4eb805f48854864613d113665da07134d33f99` (merge of `final_redesign`); all 7 live files match it |
| Browsers | Google Chrome (headless, fresh profile, light mode), driven by `qa/checks/browser_haley.mjs`. **Safari: not run** (see "What was not tested") |
| Window sizes | 1400 × 900 and 390 × 844 |
| Raw results | `qa/evidence/run2/results.json` and screenshots in `qa/evidence/run2/` |

## Summary

- **Confirmed findings: 0 high, 5 medium, 3 low. Possible problems: 4.**
- **Phase 3 issue (stock dropdown far from its chart): partly fixed.**
  On a laptop it is fixed: the Company dropdown is in a fixed sidebar beside the chart (dropdown 153 px from the
  top, chart 367 px, both on the first screen, and the sidebar stays in view while scrolling); switching to TSLA
  visibly changes the heading, metrics and chart (`02_after_company_TSLA_top.png`, `03_scrolled_context_sidebar.png`).
  On a phone it is not fully fixed: the sidebar fills the first screen, so after changing the company only the top
  47 px of the chart is visible (**R2-F1**, `13_phone_after_company_change.png`).
- **Numbers:** every value checked matches the independent recalculation, including all 32 stock × year flag counts.
  No console errors, no crash, no sign-in, no overflow at 390 or 1400 px. All 32 unit tests pass.

### What works
- Opens on Haley's default (AAPL, 2025, Apr 09, 2025, "Flagged day 8 of 15 · Top 5%"), and the live site matches `main`.
- Sidebar controls: Company, Year, Flagged day, Previous / Widest / Next (walked all 15 AAPL 2025 flagged days in order;
  stops at both ends), Chart view (Close + range, Candles, Range %), Focus (Nearby days = 21 trading days).
- Clicking the chart selects any day; an unflagged day says "15 flagged days available. Current chart day is not flagged."
- Short summary, source records (7), news date selector, SEC tab with the annual 10-K context for "refers to 10-K" filings.
- Compare tab: company chips (remove / add; empty shows "Choose at least one company to compare."), co-flagging date,
  chart and table, both CSV exports, company summary, monthly heatmap (1 month for 2024, 16 for All years).
- All three downloads match the page; the dashboard's own wording makes no causal claim or prediction.

### What doesn't
- Phone: controls push the chart below the first screen (R2-F1).
- Compare tab: the Chart view and Focus controls stay active but change nothing there (R2-F2).
- The co-flagging date dropdown has no visible label (R2-F3).
- First date: the short news window is not explained (R2-F4, Run 1 F4 again).
- 41 news excerpts use causal phrasing ("in the wake of"…) without the source-wording label (R2-F5).
- Small: a "↑" arrow on the dollar range, no colour legend on the heatmap, no message when a year has no flags.

## Rule 9: live link and version
Opened in a fresh Chrome profile in 1.96 s; page text has no sign-in, log-in or password prompt. SHA-256 of each
live file vs `git show origin/main:web/<file>`: index.html, style.css, data.js, summaries.js, brief.js, charts.js,
app.js: **all 7 match** (`main` `2c4eb80`).

## Tests
`PYTHONPATH=src uv run python -m unittest discover -s tests -v` → **Ran 32 tests, OK**.

## Controls map

| Control | Where it sits | Expected to change | What actually changed | OK? |
|---|---|---|---|---|
| Company | Sidebar, fixed, 153 px | Explorer heading, metrics, chart, context | All of those (beside them, on the same screen); on Compare, only the co-flagging outline and date | Laptop yes; phone **R2-F1**; Compare see P3 |
| Year | Sidebar | Both tabs | Explorer and Compare (chart, co-flag dates, summary, heatmap) | Yes |
| Flag unusual ranges ("Top 5%") | Sidebar | Nothing (fixed) | Fixed label | Yes |
| Flagged day | Sidebar | Selected day | Selected day and context; on Compare, the co-flagging date follows | Yes |
| ← Previous / Widest / Next → | Sidebar | Selected day | As expected; disabled at the ends and with no flags | Yes |
| Chart view | Sidebar | Explorer chart | Close + range / Candles (250 candles) / Range %; **nothing on the Compare tab** | **R2-F2** |
| Focus | Sidebar | Explorer chart | Full period / 21 nearby days; **nothing on the Compare tab** | **R2-F2** |
| Company explorer / Compare companies tabs | Under the header | The view | As expected | Yes |
| Chart click and flagged dots | Explorer chart | Selected day | Nearest day selected (points 2.5 px apart on All years, see P4) | Yes |
| Company news / SEC filing tabs | News & SEC card | The panel | As expected | Yes |
| News summary date | News tab | The summary shown | As expected ("Earlier news in the selected window") | Yes |
| Source records, Read full …, Annual risk context expanders | Summary / SEC card | Open the text | As expected | Yes |
| Download analyst brief | Short summary | Download | `stock-context-brief-AAPL-2025-04-09.md`, matches the page | Yes (see R2-F5) |
| Company chips ×, Add a company… | Compare | Compare chart | Lines removed / added | Yes |
| Co-flagging date (unlabelled) | Compare | Co-flagging card | Headline and bars change (e.g. 1/8 on Aug 01, 2025) | **R2-F3** |
| Co-flagging chart / table tabs | Co-flagging card | The view | As expected | Yes |
| Export co-flagging table / Export company summary | Compare cards | Downloads | CSVs match the page | Yes |
| About the data … expander, links | Footer | Open / follow | Opens; dataset and source links correct | Yes |
| Date picker | — | — | **Not applicable: no such control** | — |

## Findings

### Confirmed problems

| ID | Exact selections / steps | Expected result | Observed result | Evidence | Severity | Proposed fix |
|---|---|---|---|---|---|---|
| R2-F1 | Phone, 390 × 844, fresh load. In the sidebar Company, choose Tesla · TSLA | The chart for TSLA is visible after the change | The sidebar (484 px) fills the first screen. After the change the heading and metrics update (634–747 px) but only the top 47 px of the chart is on screen (chart starts at 797 px). Phase 3 issue on phones | `13_phone_after_company_change.png`; `results.json` → `sizes.390` | Medium | Make the sidebar collapsible on phones like Streamlit's (a "Controls" toggle), or compact it so the chart starts on the first screen |
| R2-F2 | Compare companies tab. In the sidebar, change Chart view to Candles, then Focus to Nearby days | The control says it does not apply here, or something visible changes | Nothing on the Compare tab changes; both controls stay fully active, so a user cannot tell what they control | `results.json` → `compareSidebar` (`chartModeChangesCompare: false`, `focusChangesCompare: false`) | Medium | On the Compare tab, disable Chart view and Focus and label them "Company explorer only" |
| R2-F3 | Compare companies tab: the full-width dropdown under the chart ("Apr 09, 2025") | The dropdown says what it changes | No visible label (only a hidden screen-reader label "Co-flagging date"); it changes the co-flagging card below | `08_compare_top.png` | Medium | Show the label "Co-flagging date" above it |
| R2-F4 | Year All years, AAPL; click the chart's first point (Dec 02, 2024); news tab | The news note explains why there are few summaries | "Selected day + prior seven calendar days" lists only Dec 02 and Dec 01, 2024. News data starts on 2024-12-01, so 6 of the 8 days are outside the data, with no note (Run 1 F4 again) | `12_first_date_news.png` | Medium | Add "News data starts on 2024-12-01, so this window is only partly covered." when the window starts earlier |
| R2-F5 | AAPL, 2025, Apr 09, 2025 → Download analyst brief; read N2. Also scan every news excerpt the page can show | Excerpts with causal wording carry the "Source's wording…" label | N2: "Apple ceded its position … **in the wake of** tariff-related pain" has no label, in the brief and on the page (Apr 08 news). 41 excerpts use clearly causal phrases the label misses ("in the wake of", "spurred by", "boosted by", "hit by", "weighed on"…). Another 198 use only "amid", which means "during", not "because of" | `results.json` → `downloads`; follow-up count | Medium | Add the clearly causal phrases to the label's list; leave "amid" out |
| R2-F6 | Any day: the Daily range metric | The dollar range has no direction | Shows "↑ $28.72"; an up arrow suggests the range rose | `01_first_load.png` | Low | Drop the arrow on the dollar range |
| R2-F7 | Compare tab: Monthly price changes | A colour legend says what red and green mean | No legend (Haley's Plotly heatmap had a colour bar); every cell shows its value, so the colours only repeat it | `09_heatmap.png` | Low | Add a small "red = fall · green = rise" legend |
| R2-F8 | Year 2026, Company NVDA | A message says why the flagged-day controls are disabled | Picker reads "No flagged days in this period"; Previous / Widest / Next are greyed out; the caption under them is empty | `04_no_flags_NVDA_2026.png` | Low | Caption "No flagged days for NVDA in 2026 · Top 5%. Click the chart to inspect any day." |

### Possible problems / guesses

| ID | Exact selections / steps | Expected result | Observed result | Evidence | Severity | Proposed fix |
|---|---|---|---|---|---|---|
| P1 | Metric "Flagged · 8 / 8" | Meaning clear at a glance | "8 / 8" is explained only in the ? help ("Companies meeting their own … threshold"); the short summary below says "8 of 8 companies flagged" | `01_first_load.png` | Medium (judgement) | Rename to "Companies flagged" |
| P2 | Metric "Closing price · ↑ +15.33%" | Says what the change is measured against | Only in the ? help; the short summary says "vs previous close" | `01_first_load.png` | Low (judgement) | Add "vs prev. close" to the pill |
| P3 | On Compare, change Company to NVDA | Unclear what it should change there | Changes only the outlined bar and moves the co-flagging date to NVDA's widest day (2025-04-07); the chart chips do not change. The ? help says "Applies to Company explorer. Select multiple stocks inside Compare companies." | `results.json` → `compareSidebar.companyNVDA` | Low (judgement) | None needed; help text explains |
| P4 | All years, click the first or last point | Easy to hit | Points are 2.5 px apart; the first click landed one day in (Dec 03). Nearby days makes it easy | follow-up `pointSpacingPx` | Low (judgement) | None; Focus → Nearby days covers it |

## Rule 3: all 8 stocks (Year 2025, Company dropdown)
For every stock, the heading, metrics, chart, short summary, news, filing and the co-flagging outline switched to
it; the Compare chart (chosen chips) stayed unchanged.

| Stock | Default day | Close | Change | Range | Flagged |
|---|---|---|---|---|---|
| AAPL | Apr 09, 2025 | $198.85 | +15.33% | 14.44% | 8 / 8 |
| ADBE | Apr 09, 2025 | $364.64 | +7.25% | 8.86% | 8 / 8 |
| AMZN | Apr 07, 2025 | $175.26 | +2.49% | 12.57% | 8 / 8 |
| GOOGL | May 07, 2025 | $151.38 | −7.26% | 11.34% | 1 / 8 |
| META | Apr 09, 2025 | $585.77 | +14.76% | 14.64% | 8 / 8 |
| MSFT | Apr 09, 2025 | $390.49 | +10.13% | 10.28% | 8 / 8 |
| NVDA | Apr 07, 2025 | $97.64 | +3.53% | 15.50% | 8 / 8 |
| TSLA | Apr 09, 2025 | $272.20 | +22.69% | 18.67% | 8 / 8 |

## Rule 4: edge cases

| Case | Result |
|---|---|
| Empty selection: NVDA 2026 (and AAPL/ADBE/NVDA 2024, TSLA 2026) | Opens on the year's first trading day, "Below flag threshold", controls disabled, no crash; no explaining caption → R2-F8 |
| Empty compare selection (all chips removed) | "Choose at least one company to compare." No crash |
| Single-day / weekend-only / start-after-end range | **Not applicable: no such control.** Closest: Year 2024 (21 days): works; heatmap shows 1 month |
| First date Dec 02, 2024 | Selected by clicking the first point: $239.59, "No prior close available", no change pill; news note missing → R2-F4 |
| Last date Mar 31, 2026 | Selected: $253.79. Correct |
| Phone 390 px | No sideways scrolling or cut text; chart below the first screen → R2-F1 |
| Laptop 1400 px | No sideways scrolling or cut text |

## Rule 5: labels
Chart y-axes titled ("Unadjusted price (USD)", "Daily range (%)", "First available close = 100"), legends, dated
headings, help text on every sidebar control and metric. Gaps: R2-F3, R2-F7, P1, P2.

## Rule 6: independent number checks
Scripts: `qa/checks/check_numbers.py` (Run 1) and `qa/checks/check_numbers_run2.py` (new numbers); plain pandas, no
project imports.

| Number | Dashboard | Recalculated | Match |
|---|---|---|---|
| AAPL 2025-04-09 daily range / high−low | 14.44% / $28.72 | 14.44% / $28.72 | ✅ |
| Flagged days per company, all years | 17 each | 17 each, 136 total, 0 disagreements | ✅ |
| Flagged days per stock in 2024 / 2025 / 2026 (24 values) | e.g. AAPL 0/15/2, NVDA 0/17/0, TSLA 2/15/0 | identical | ✅ |
| Change vs previous close: AAPL Apr 09 / Apr 10 2025, TSLA Dec 18 2024, NVDA Jan 02 2026 | +15.33% / −4.24% / −8.28% / +1.26% | identical | ✅ |
| Flag cutoffs (8) | AAPL 4.33% … TSLA 8.30% | identical | ✅ |
| Co-flagging, 2025-04-09: 8 ranges and cutoffs | 8/8; AAPL 14.44% … TSLA 18.67% | identical | ✅ |
| Company summary 2025 (close, Period Δ, flags, max) | AAPL $271.86, +11.99%, 15, 14.44% … | identical for all 8 | ✅ |
| Monthly change: AAPL 2025-04, TSLA 2025-09, NVDA 2025-05, GOOGL 2025-02 | −4.8%, +35.0%, +21.1%, −15.4% | identical | ✅ |
| TSLA 2025 indexed price, last day | 118.57 | 118.57 | ✅ |

## Rule 7: context, not causation
The dashboard's own wording (headings, captions, help text, footer, About text, CSV headers, brief scaffolding)
contains no causal claim, prediction or advice; the only scan hit is the disclaimer "No price predictions or
investment recommendations." Source excerpts: 285 of 7,770 news excerpts use causal wording and are labelled; 41
more use phrases the label misses → R2-F5.

## Rule 8: downloads
- **Brief** (AAPL 2025-04-09): close $198.85, high $200.61, low $171.89, range 14.44% ($28.72), +15.33%, cutoff 4.33%,
  8/8 with all eight tickers, filing 10-Q 2025-01-31 (68 calendar days): all match the page. N2 unlabelled → R2-F5.
- **Co-flagging CSV** (2025-04-09): 8 rows; ranges and cutoffs equal the chart and the independent check.
- **Company summary CSV** (2025): equals the table and the independent check (adds company names and 250 trading days).

## Comparison with Run 1 (`qa/run1_before.md`, old dashboard)

| Run 1 finding | Run 2 (Haley's design) |
|---|---|
| F1 (high) stock dropdown 1,334 px above its chart | **Fixed on laptop** (sidebar beside the chart, always in view); **partly on phone** → R2-F1 (medium) |
| F2 "Review context" jumps to the top | Not applicable: no shortlist in Haley's design |
| F3 causal wording in highlighted sentences | Mostly fixed by the label (285 labelled); 41 missed phrases → R2-F5 |
| F4 first-date news window not explained | **Still open** → R2-F4 |
| F5 "days" without "calendar" | **Fixed** ("Filed 68 calendar days before this trading day") |
| P1 "Co-flags" unexplained | Now "Flagged 8 / 8", explained in help → P1 again (possible) |
| P2 unadjusted close beside adjusted change | **Fixed**: caption "Period Δ uses first/last adjusted closes" |
| — | New in Haley's design: R2-F2, R2-F3, R2-F6, R2-F7, R2-F8 |

Severity totals: Run 1 = 1 high, 3 medium, 1 low. Run 2 = 0 high, 5 medium, 3 low.

## What was not tested, and why
- **Safari / WebKit: not run.** `safaridriver` is installed but refuses to start: "You must enable 'Allow remote
  automation' in the Developer section of Safari Settings." Only the Mac's owner can turn that on, and installing
  Playwright WebKit needs approval. Not covered in Safari: main flows, window sizes, downloads.
- Date-range edge cases: no date picker (recorded as not applicable).
- Keyboard-only use, screen readers, touch gestures, slow networks (`data.js` is 28 MB; loaded in 2 s here).
- Accuracy of news and filing text against original articles and SEC documents (no article links in the data).
- Clicks: dropdowns were changed by setting the value and firing a change event; chart clicks and hovers used mouse events.
