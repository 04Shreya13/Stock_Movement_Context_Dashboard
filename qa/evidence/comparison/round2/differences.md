# Round 2: Haley's app vs the HTML rebuild, same state

- **reference** = Haley's Streamlit app (`branch_haley` `3dbdee3`), run locally from a temporary worktree.
- **build** = `final_redesign` (Step 3 redo), local preview of `web/`.
- Same state in both: AAPL, Year 2025, flagged day Apr 09, 2025 (her default), 1400 × 900, light mode.
  Same steps for both: `qa/checks/compare_round2.mjs`. Date: 2026-12-03.

| # | Section | `reference_*` / `build_*` |
|---|---|---|
| 1 | Explorer top: sidebar, header, tabs, heading, metrics, chart | `1_explorer_top` |
| 2 | Selected-day context: short summary + news | `2_day_context` |
| 3 | Source records expanded | `3_source_records` |
| 4 | SEC filing tab | `4_filing_tab` |
| 5 | Compare: price performance | `5_compare_top` |
| 6 | Compare: co-flagging + company summary | `6_compare_coflag_summary` |
| 7 | Compare: monthly price changes | `7_compare_monthly` |
| 8 | Footer + About expander | `8_about_and_footer` |

## Same as Haley's
Sidebar controls in her order (Company · Year + Flag unusual ranges · Flagged day · Previous / Widest / Next ·
"Flagged day 8 of 15 · Top 5%" · Chart view + Focus · "Historical · Dec 2024–Mar 2026"); her header band and two
tabs; "Apple · AAPL" with "Apr 09, 2025" and the "Unusual range · Top 5%" pill; the three metrics in one card with
the chart ($198.85 ↑ +15.33%, 14.44% ↑ $28.72, 8 / 8); "Selected-day context · Apr 09, 2025"; her short summary
wording; source records P1, H1, P0, C1, N1, N2, F1; "News & SEC filings" with "News summary date", topic tags,
two numbered excerpts and "Read full dataset text"; her SEC tab ("10-Q · Jan 31, 2025", "Filed 68 calendar days
before this trading day…", one excerpt each, one "Read full MD&A and risk excerpts", annual context collapsed);
Compare tab with "Companies to compare" (AAPL, MSFT, NVDA, TSLA), the co-flagging date, co-flagging chart/table
and export, company summary and export, monthly heatmap; her footer caption and "About the data & how to use this
dashboard" expander. Her selection rules: opens on the widest flagged day; a year with no flags opens on its first
trading day; Previous / Next never wrap.

## Differences, with reasons

| Difference | Where | Reason |
|---|---|---|
| "Flag unusual ranges" is a fixed "Top 5%" box, not a Top 5% / Top 10% menu | Sidebar | Allowed: team rule, fixed 95th percentile (17 flagged days per company) |
| Numbers come from `analysis.py` via `data.js`, not computed in the page | All | Allowed: team rule. Visible effect below |
| **Changes use adjusted closes**; Haley used unadjusted closes. Close, high, low shown are the same (unadjusted) | Compare chart, Period Δ, monthly heatmap, change vs previous close | Follows `analysis.py` / BUILD_SPEC. Example, 2025 AAPL Period Δ: build +11.99%, reference +11.49%; most monthly cells differ by 0.0–0.1 points. The captions say "adjusted closes" instead of her "without dividends or corporate-action adjustments" so the label matches the number |
| "⚠ Source's wording, not a conclusion of this dashboard" under excerpts with causal wording | News, SEC tab, short summary, brief | Allowed: F3 decision (tag, not skip) |
| "Download analyst brief" button under Source records | Short summary | Allowed: Haley's app builds the brief but never offers it |
| Footer and About text say changes use adjusted closes, flags are a look back, and news starts 2024-12-01 | Footer, About expander | Needed so the text matches the numbers shown; otherwise her wording |
| No Streamlit top bar ("Deploy", ⋮ menu) | Top of page | That is Streamlit's own developer chrome, not part of her design |
| Dropdowns are the browser's own menus; no clear (×) button on the flagged-day picker; ? help icons show their text on hover | Sidebar, news date | Static HTML has no Streamlit widgets; same choices and help text |
| Chart drawn as SVG, not Plotly: x-axis ticks evenly spaced ("Jan 25 … Dec 25" vs Plotly's "Jan 25 … Jan 26"); no Plotly zoom/pan toolbar | Charts | No chart library is loaded (no external services); same series, markers, band, axis titles, hover and click-to-select |
| Compare chips are red with an "Add a company…" list instead of a dropdown with search | Compare | Static HTML version of her multiselect |
| Fonts render slightly differently (Google Fonts "Source Sans 3" vs Streamlit's bundled "Source Sans Pro") | All | Same typeface family |

## Removed from the old dashboard (not in Haley's app)
Review shortlist and its CSV export; the "Context, not causation" notice band; the Data & methodology dialog
(her About expander replaces it); the stock / period / flagged-day controls inside the chart card (Run 1 fix for F1,
rolled back so Run 2 judges her design); "Review context" scrolling (F2); the first-date news note (F4);
"Stocks flagged that day" wording (P1). These were Run 1 fixes or old-dashboard features; Run 2 will judge
whether any of them is still needed.

## Nothing that could not be done in static HTML
Every part of Haley's app was rebuilt. The only Streamlit-specific behaviours not copied are the developer toolbar
and Plotly's zoom/pan toolbar (see table).
