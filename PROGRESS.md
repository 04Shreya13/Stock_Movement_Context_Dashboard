# Progress Log

Coding agents: read this at the start of every session and update it at the end of every phase or major step.

## Current status (2026-12-03)
- **Phases 1–3:** done. Phase 3 MVP was submitted with the old merged dashboard (tag `pre-redesign`).
- **Final project (due 2026-12-04):**
  - Phase 3 feedback: the stock dropdown sat above a different chart from the one it controlled.
  - `main` now serves Haley's redesign (`branch_haley`) rebuilt as static HTML, with all numbers from `analysis.py`
    (new: `flag_cutoffs`, `daily_moves`, `flagged_dates_in_order`, `news_window_is_partial`, `monthly_changes`). Tests: 32 pass.
  - QA agent skill: `.claude/skills/dashboard-qa/SKILL.md` (PORTS). Runs: `qa/run1_before.md` (old dashboard),
    `qa/run2_after.md`, `qa/run3_final.md` (PASS: 0 high, 0 medium). Decisions: `qa/decisions.md`.
  - Sumin's Module 10 tests are merged and run with unittest.

## Still to do for the final project
- [ ] Record the 5–8 minute demo video on the live app and update the link in `README.md`.
- [ ] Write the response letter (feedback item, QA skill and PORTS, accepted / changed / rejected advice, one contribution per teammate) and upload `response-letter.pdf`.
- [ ] Optional: turn on Safari → Developer → "Allow remote automation" and rerun the Safari part of the QA skill.

## Open items
- Audit CR-SHREYA-01 (on branch `audit-shreya`): 10-Q risk sections that only update the 10-K can look complete.

## Where older work lives
- Standalone Streamlit version: branch `audit-app-shreya` (the commit audited in Module 9).
- Individual Module 6 cleaning: branches `cleaning-shreya`, `branch_Sumin`, `branch_Victor`, `branch_grant`.
- Grant's first prototype archives were removed from `main` and remain in git history (commits 65daf90, 166770b).

## Decisions made
- Context, not causation: the tool never claims a news item or filing caused a price move.
- Output is research leads for human follow-up (an analyst brief), not a verdict or trading signal.
- Python for all data and analysis, with a static HTML front end. No paid APIs.
- Flags are fixed at each company's 95th percentile and never recomputed.
- Hosting is GitHub Pages, so the instructor can open the app with no sign-in. Free Pages needs a public repository.

## Phase history
| Phase | Brief | Status | Notes |
|-------|-------|--------|-------|
| 1 | vision + data fit | Done | |
| 2 | `phases/phase-2.pdf` | Built | Fresh-agent test not done |
| 3 | MVP, due 2026-11-09 | Done | Old merged dashboard, tag `pre-redesign` |
| Final | Due 2026-12-04 | Built and QA passed | Haley's design as HTML; video and letter remain |
