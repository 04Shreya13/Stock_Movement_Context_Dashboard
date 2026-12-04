# Dashboard QA — Run 3 (final)

| | |
|---|---|
| Skill | `dashboard-qa` (`.claude/skills/dashboard-qa/SKILL.md`, final version `0158e84`, unchanged since Run 2) |
| Date | 2026-12-03, 20:40–21:00 PST |
| Site tested | Live link: https://04shreya13.github.io/Stock_Movement_Context_Dashboard/ |
| Version | `main` = `f51b99598f61340f5a670e83b5583d941e685747` (Run 2 fixes); all 7 live files match it |
| Browsers | Google Chrome (headless, fresh profile, light mode), same scripts as Run 2 (`qa/checks/browser_haley.mjs` plus the follow-up checks). **Safari: not run** (see below) |
| Window sizes | 1400 × 900 and 390 × 844 |
| Raw results | `qa/evidence/run3/results.json`, screenshots in `qa/evidence/run3/` |

## Verdict: **PASS**

| Pass condition | Result |
|---|---|
| No confirmed high or medium findings open | ✅ 0 high, 0 medium |
| Every other finding fixed or logged with a reason | ✅ 2 low (R3-F1, R3-F2) and 4 possible (P1–P4) logged in `qa/decisions.md` section G |
| All tests pass | ✅ 32 tests, OK |

Open limitation (not a finding about the app): Safari was not tested; see "What was not tested".

## Summary
- **Confirmed findings: 0 high, 0 medium, 2 low. Possible problems: 4** (same P1–P4 as Run 2, already decided).
- **Phase 3 issue (stock dropdown far from its chart): fixed.**
  Laptop: the Company dropdown (153 px from the top) sits in a fixed sidebar beside the chart (367 px); both are on
  the first screen and the sidebar stays in view while scrolling. Phone: the compact sidebar puts Company at 67 px,
  the stock heading at 459 px and the chart at 622 px, with 222 px of the chart on the first screen after a change
  (Run 2: 47 px). Evidence: `13_phone_after_company_change.png`, `02_after_company_TSLA_top.png`.
- All 8 Run 2 confirmed findings verified fixed on the live site (table below). Every number checked still matches
  the independent recalculation. No console errors, no crash, no sign-in, no overflow.

## Run 2 findings, rechecked

| Run 2 finding | Run 3 result | Evidence |
|---|---|---|
| R2-F1 (medium) phone: chart below the first screen | **Fixed**: sidebar 316 px (was 484); chart at 622 px, 222 px visible | `13_phone_after_company_change.png` |
| R2-F2 (medium) Chart view / Focus do nothing on Compare | **Fixed**: both disabled on Compare with "Chart view and Focus apply to the Company explorer tab."; enabled again on the explorer | `14_compare_controls_off.png` |
| R2-F3 (medium) co-flagging date unlabelled | **Fixed**: "Co-flagging date" label shown | `14_compare_controls_off.png` |
| R2-F4 (medium) first-date news window unexplained | **Fixed**: Dec 02, 2024 shows "News data starts on 2024-12-01, so this window is only partly covered." | `12_first_date_news.png` |
| R2-F5 (medium) causal phrases unlabelled | **Fixed**: 0 unlabelled across 8,053 news and filing excerpts (467 labelled); brief N2 now ends "*(Source's wording, not a conclusion of this dashboard.)*" | follow-up `causal`, `briefN2` |
| R2-F6 (low) arrow on the dollar range | **Fixed**: "$28.72" | `01_first_load.png` |
| R2-F7 (low) no heatmap legend | **Fixed**: "Fall · About 0% · Rise · darker = larger change; each cell shows its value" | `09_heatmap.png` |
| R2-F8 (low) no message when a year has no flags | **Fixed**: e.g. "No flagged days for NVDA in 2026 · Top 5%. Click the chart to inspect any day." (all 5 no-flag cases) | `04_no_flags_NVDA_2026.png` |

## Rule 9: live link and version
Fresh Chrome profile, loaded in 1.95 s, no sign-in prompt. SHA-256 of index.html, style.css, data.js, summaries.js,
brief.js, charts.js, app.js vs `git show origin/main:web/<file>`: **all 7 match** (`f51b995`).

## Tests
`PYTHONPATH=src uv run python -m unittest discover -s tests -v` → **Ran 32 tests, OK**.

## Controls map
Same 26 controls as Run 2 (`results.json` → `controls`), each tested again with the same expected targets.

| Control | Where | Expected to change | What changed | OK? |
|---|---|---|---|---|
| Company | Sidebar (fixed; top block on phones) | Explorer heading, metrics, chart, context | All of those, on the same screen at both sizes; on Compare, the outline and co-flagging date (P3) | Yes |
| Year | Sidebar | Both tabs | Both tabs | Yes |
| Flag unusual ranges ("Top 5%") | Sidebar | Nothing (fixed) | Fixed label; help icon squeezed (R3-F1) | Yes (cosmetic) |
| Flagged day, ← Previous / Widest / Next → | Sidebar | Selected day | As expected; 15 flagged AAPL 2025 days walked in order; disabled with no flags, with a caption | Yes |
| Chart view, Focus | Sidebar | Explorer chart | Explorer: Close + range / Candles / Range %, 21 nearby days. Compare: disabled with a note | Yes |
| Tabs (views, news/SEC, co-flag chart/table) | Main | Their panel | As expected | Yes |
| Chart click, flagged dots | Explorer chart | Selected day | Any day, incl. Dec 02, 2024 and Mar 31, 2026 | Yes |
| News summary date, expanders | Explorer cards | Shown text | As expected | Yes |
| Download analyst brief | Short summary | Download | Matches the page | Yes |
| Company chips ×, Add a company… | Compare | Compare chart | As expected; empty shows "Choose at least one company to compare." | Yes |
| Co-flagging date (labelled) | Compare | Co-flagging card | As expected | Yes |
| Export co-flagging table / company summary | Compare | Downloads | Match the page | Yes |
| About expander, links | Footer | Open / follow | As expected | Yes |
| Date picker | — | — | Not applicable: no such control | — |

## Findings

### Confirmed problems

| ID | Exact selections / steps | Expected result | Observed result | Evidence | Severity | Proposed fix |
|---|---|---|---|---|---|---|
| R3-F1 | Laptop 1400 px, sidebar: the "?" next to "Flag unusual ranges" | A round help icon like the others | The icon is squeezed into a narrow oval because the label no longer wraps (from the Run 2 sidebar fix) | `14_compare_controls_off.png` | Low | Stop the icon from shrinking (`flex-shrink: 0`) |
| R3-F2 | Laptop 1400 px, sidebar: Chart view | Full option text | "Close + range" shows as "Close + rang…" in the half-width dropdown (Haley's app shows "Close + rar" in the same place) | `14_compare_controls_off.png` | Low | Shorter option text or a wider dropdown |

### Possible problems / guesses
Unchanged from Run 2 and already decided (`qa/decisions.md` section F): P1 "Flagged 8 / 8" wording (rejected: Haley's
label, explained in help and summary), P2 change pill without "vs previous close" (rejected: same reason), P3 Company on
the Compare tab (no change needed), P4 2.5 px point spacing on All years (no change needed: Nearby days).

## Rule 3: all 8 stocks
Same results as Run 2 for all 8 stocks (default day, close, change, range, flagged; `results.json` → `stocks`); every
explorer panel and the co-flagging outline follow the company; the Compare chart chips stay unchanged.

## Rule 4: edge cases

| Case | Result |
|---|---|
| Empty selection: NVDA 2026 and the 4 other no-flag cases | First trading day, "Below flag threshold", controls disabled, explaining caption. No crash |
| Empty compare selection | "Choose at least one company to compare." |
| Single-day / weekend-only / start-after-end range | **Not applicable: no such control** (Year 2024, 21 days, works) |
| First date Dec 02, 2024 | $239.59, "No prior close available", news note shown |
| Last date Mar 31, 2026 | $253.79 |
| Phone 390 px / laptop 1400 px | No sideways scrolling or cut text detected by the script; chart on the first screen at both |

## Rule 6: independent number checks
Rerun of `qa/checks/check_numbers.py` and `qa/checks/check_numbers_run2.py` (plain pandas, no project imports).

| Number | Dashboard | Recalculated | Match |
|---|---|---|---|
| AAPL 2025-04-09 range / high−low / change | 14.44% / $28.72 / +15.33% | 14.44% / $28.72 / +15.33% | ✅ |
| Flagged days per company, all years | 17 each | 17 each, 136 total, 0 disagreements | ✅ |
| Flagged days per stock in each year (24 values) | identical to Run 2 | identical | ✅ |
| Flag cutoffs, co-flagging on 2025-04-09, company summary 2025, monthly changes, TSLA 2025 index | as in Run 2 | identical | ✅ |

## Rule 7: context, not causation
Dashboard wording: no causal claim, prediction or advice (only hit: the "No price predictions" disclaimer). Excerpts:
467 of 8,053 news and filing excerpts carry the source-wording label; **0** clearly causal excerpts are unlabelled.

## Rule 8: downloads
Brief (AAPL 2025-04-09), co-flagging CSV (2025-04-09) and company summary CSV (2025): all values match the page and
the independent checks; the CSVs are byte-identical to Run 2's; the brief's N2 excerpt is now labelled.

## Comparison across runs

| | Run 1 (old dashboard) | Run 2 (Haley's design) | Run 3 (after fixes) |
|---|---|---|---|
| Confirmed high / medium / low | 1 / 3 / 1 | 0 / 5 / 3 | **0 / 0 / 2** |
| Possible | 2 | 4 | 4 (decided) |
| Phase 3 issue | Not fixed | Fixed on laptop, partly on phone | **Fixed** |
| Numbers vs independent checks | All match | All match | All match |

## What was not tested, and why
- **Safari / WebKit: not run.** `safaridriver` still refuses: "You must enable 'Allow remote automation' in the
  Developer section of Safari Settings." Only the Mac's owner can turn it on (Safari → Settings → Advanced →
  "Show features for web developers", then Developer → "Allow remote automation"); Playwright WebKit would need an
  install approval. Not covered in Safari: main flows, window sizes, downloads. Chrome results only.
- Date-range edge cases (no date picker), keyboard-only use, screen readers, touch gestures, slow networks, and the
  accuracy of news and filing text against original sources.

## Addendum: R3-F1 fix verified on the live site
After this report, R3-F1 was fixed (`.help { flex-shrink: 0; }`, commit `be2bcd5`) and deployed. Checked on the live
link: all three sidebar help icons measure 16 × 16 px (round); all 7 live files match `main` `be2bcd5` by SHA-256;
no console errors. R3-F2 was rejected with a reason (`qa/decisions.md` section G). The verdict stays **PASS**.
