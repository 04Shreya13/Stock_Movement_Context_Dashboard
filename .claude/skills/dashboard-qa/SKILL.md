---
name: dashboard-qa
description: First-time-user QA of the Stock Movement Context Dashboard. Use when asked to test, audit or check the dashboard (live link or local preview) for usability and correctness problems, especially controls whose link to a chart is unclear. Reports findings only; never edits app code.
---

# Dashboard QA: first-time-user check

Run this the same way every time, so a "before" run and an "after" run can be compared fairly.
Before starting, write down which site you are testing (live link or local preview), its git commit, and today's date.

## Purpose
Act as a **first-time user**: an investor-relations analyst who has never seen this dashboard and
wants to decide which large stock moves deserve a closer look. Find usability and correctness problems
that our demo video does not show.

Give special attention to our Phase 3 feedback: *"When I select different stock options it doesn't show
up in the figure."* The code worked, but the stock dropdown sat above the first chart while it controlled
a different chart further down. Any control whose link to its chart is unclear is the main thing to catch.

## Outputs
One markdown report, saved in `qa/`:
- File name: use the name the person gives (for example `qa/run1_before.md`); otherwise `qa/YYYY-MM-DD_dashboard-qa.md`.
- At the top: date, site tested (URL), git commit, browser and window sizes used.
- Then a short **Summary**:
  - counts of confirmed findings by severity (high / medium / low) and the number of possible problems;
  - one line: "Phase 3 issue (stock dropdown far from its chart): **fixed / not fixed / partly fixed**",
    followed by the evidence (where the stock control sits, which chart it changes, and the finding ID or screenshot).
- **Controls map**: one row per control: control name, where it sits on the page, the chart or panel
  you *expected* it to change, and what *actually* changed.
- **Findings table** with these columns:

  | ID | Exact selections / steps | Expected result | Observed result | Evidence | Severity | Proposed fix |
  |---|---|---|---|---|---|---|

  Evidence is a screenshot file path (saved under `qa/evidence/`) or the exact numbers seen.
  Severity: **high** = wrong number, crash, or a user would likely misread the main result;
  **medium** = confusing or missing label, unit, scope or limit; **low** = cosmetic.
- Two separate sections: **Confirmed problems** (reproduced, with evidence) and
  **Possible problems / guesses** (not reproduced or based on judgement). Never mix them.
- **Independent number checks**: each number checked, the dashboard value, your recalculated value,
  and match / mismatch.
- **What was not tested**, and why.

## Rules
1. **Do not edit app code** (`web/`, `src/`, `app.py`, `data/`). Only report. You may write files in `qa/` only.
2. **Controls first.** First list every control on every page, view and tab: every dropdown, button, tab,
   toggle, link, chart click, date picker and download. Do not rely on a list from an earlier run; the page
   may have changed. For each control, first write down which chart, table or panel you expect it to
   change, *then* use it, then record what actually changed. A control that changes something far from
   where it sits, or whose target is not labelled, is a finding.
3. **Test all 8 stocks**: AAPL, ADBE, AMZN, GOOGL, META, MSFT, NVDA, TSLA. For each, confirm that every
   chart, table and panel meant to follow the selected stock switches to it, and that the ones meant to
   show all stocks stay unchanged.
4. **Edge cases.** Try each one. If the dashboard has no control that allows it (for example, no date
   picker), write "not applicable: no such control" and test the closest equivalent instead:
   - empty selection (a period or stock with no flagged days, e.g. NVDA in 2026);
   - single-day range;
   - weekend-only range;
   - start date after end date;
   - the dataset's first and last dates (2024-12-02 and 2026-03-31);
   - a narrow phone-width window (about 390 px) and a laptop window (about 1400 px).
   Record whether the app crashes, shows a blank area, or shows a clear message.
5. **Labels.** Every chart and table needs a clear title, axis labels, units (%, USD, days), scope
   (which stock, which period), and any relevant limit. Missing ones are findings.
6. **Recalculate at least two key numbers independently** from `data/cleaned/` using plain pandas,
   **without importing anything from `src/dso576_python`**. Save the script in `qa/checks/` so others can rerun it.
   Required:
   - (a) one day's daily range: `(high − low) / close`, from `prices.parquet`;
   - (b) the flag count per company. `BUILD_SPEC.md` defines the flag as: *"a day is flagged when
     `daily_range_pct = (high − low) / close` is at or above that company's 95th percentile over the full
     range."* So: for each company separately, take its daily range on every trading day from 2024-12-02
     to 2026-03-31 (332 days each, not just the period shown on screen); find the 95th percentile with
     linear interpolation (pandas' default `quantile`, as used in `cleaning.py`); flag days with range
     `>=` that value. Expected: 17 per company, 136 in total. Compare with the counts the dashboard shows
     and with `is_flagged` in `price_context.parquet`.
7. **Context, not causation.** Read every piece of on-screen text, tooltip and export. Flag any wording that
   says or implies news or a filing *caused* a price move ("caused", "because of", "due to", "drove",
   "led to", "explains the move"), or that gives a prediction or trading advice.
8. **Downloads.** If the page offers any download (a report, brief, CSV or other export), download it,
   open it, and check that its numbers, dates and stock names match what the dashboard shows for the same
   selection. Any mismatch is a finding. Also apply Rule 7 to its text.
9. **Live link and version.** When testing the live link: open it in a fresh browser profile and confirm
   it loads with no sign-in or account prompt. Then confirm it matches `main` on GitHub: download each file
   the live page loads and compare it with the same file from `git show origin/main:web/<file>`
   (a SHA-256 hash comparison is enough). Any sign-in prompt or any mismatch is a **high**-severity finding.
   When testing a local preview, write "not applicable: local preview" and instead record the branch and commit served.
10. **Facts versus guesses.** Only call something confirmed if you reproduced it and have evidence.
11. Write so a teammate can verify each finding: exact clicks, in order, from a fresh page load.

## Tools
- **Browser:** Google Chrome, headless or visible, on the live link
  (https://04shreya13.github.io/Stock_Movement_Context_Dashboard/) or a local preview of the HTML site.
  For the local preview, run `python3 -m http.server 8000 --directory web` from the project root and open
  http://127.0.0.1:8000/. This serves the `web/` folder as is, the same files GitHub Pages publishes.
  Start from a fresh browser profile each run so
  anything saved in the browser by an earlier visit doesn't change results. Take screenshots for evidence.
- **Test in both Chrome and Safari/WebKit.** Run the full check in Chrome, then repeat the main flows and the
  window-size checks in Safari (driven with `safaridriver`, which needs Safari Settings → Developer →
  "Allow remote automation" turned on) or another WebKit browser. If one of them cannot be run, say which,
  why, and what was not covered, under "What was not tested".
- **Terminal and Python:** `uv run python` with pandas, for the independent checks.
- **Tests:** `PYTHONPATH=src uv run python -m unittest discover -s tests -v` (unittest, not pytest).
  Report the result; a failing test is a finding.
- Read-only git commands (`git log`, `git rev-parse HEAD`) to record which version was tested.

## Sources
- This repository, especially `BUILD_SPEC.md` (what the dashboard is supposed to do) and
  `src/dso576_python/analysis.py` (how numbers are produced).
- The cleaned dataset: `data/cleaned/prices.parquet`, `news.parquet`, `filings.parquet`, `price_context.parquet`.
- The data overview: `docs/data_and_pipeline.md`.
- The original data: Hugging Face `TheFinAI/Herculean`, revision `52d3ecb` (only if a cleaned value is disputed).
- Phase 3 feedback: *"When I select different stock options it doesn't show up in the figure."*
- Earlier QA reports in `qa/`, to compare runs.
