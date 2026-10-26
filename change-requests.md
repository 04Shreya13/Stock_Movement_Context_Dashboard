# Change requests

> Note: no `change-requests.md` existed on any branch when this was created
> (2026-10-26), and the module-repository template was not available locally.
> This is a minimal stand-in with the sections the Module 9 brief names. Move
> the entries into the official template if it differs.

## Claims

| Name | Feature audited | Number audited | Commit checked |
|---|---|---|---|
| Shreya | Filing context for a selected day (`analysis.filing_context`; BUILD_SPEC §6 "Filing") | 95th-percentile flag: `is_flagged` / "17 flagged days per company" (BUILD_SPEC §2) | `8ace87f` (main) |

## Findings and requested changes

### CR-SHREYA-01: 10-Q risk sections that are updates get no 10-K context (feature)
- **Status:** open. **Priority:** medium. **Requested by:** Shreya.
- **Finding:** the "refers to 10-K" label is a length rule (`len(risk_content) < 2000`, `cleaning.py` line 128). It has no false positives: all 10 labelled 10-Qs say the risks are in the 10-K. Of the 41 unlabelled 10-Qs, 28 cite the 10-K or Annual Report in their risk section, and 12 explicitly say there are no material changes. I read one example in full (TSLA id 71, below).
- **Evidence:** TSLA 10-Q filed 2025-07-23 (id 71, 3,611 characters) says "Other than the risk factors set forth below, there have been no material changes from the risk factors discussed in our Annual and Quarterly Reports", then lists one risk (EV incentives). `filing_context(filings, 'TSLA', '2025-07-23')` returns `annual_risk_fallback = None`, so an analyst would see a single risk factor as if it were the full list. GOOGL id 31 (2,624 characters) looked similar in its first 900 characters; I did not read the rest.
- **Limit:** the 28 and 12 come from a keyword search ("10-K"/"Annual Report"; "no material change" and two variants) and may miss other wordings. Only TSLA id 71 was read in full.
- **Requested change:** decide as a team, then update BUILD_SPEC §6 and `filing_context` together. Either (a) also return the latest 10-K's risk text for every 10-Q, or (b) label every 10-Q risk section "Changes since the annual report; full list in the 10-K dated YYYY-MM-DD". Do not change the cleaned data for this.

### CR-SHREYA-02: show how old the filing is (feature)
- **Status:** open. **Priority:** low. **Requested by:** Shreya.
- **Finding:** the "latest filing on or before D" rule works as specified, but the filing is often weeks or months old.
- **Evidence:** across all 2,656 trading days, the age of the filing shown is a median of 44 days and a maximum of 112 days, and 32.4% of days show a filing more than 60 days old (`price_context.date − price_context.filing_date`).
- **Requested change:** in BUILD_SPEC §6, show "Filed N days before the selected day" next to the filing date, so the analyst doesn't read an old filing as news from that week.

### CR-SHREYA-03: say on screen that the flag uses later data (number)
- **Status:** open. **Priority:** medium. **Requested by:** Shreya.
- **Finding:** no calculation bug. My independent recompute matches the stored `is_flagged` and `co_flag_count` on all 2,656 rows (0 disagreements, 17 per company, 136 total). However, the threshold uses the whole sample, including days after the flagged day. BUILD_SPEC §7 notes this ("retrospective"), but no on-screen caption in §5 tells the analyst.
- **Evidence:** `audit/check_flag_threshold.py`, part 5. If each day is judged only against earlier days (after a 60-day warm-up), 93 of the 113 full-sample flags in that window are still flagged, 20 are not, and 8 other days would be flagged instead.
- **Requested change:** add a caption to the flagged-day table in BUILD_SPEC §5: "Unusual compared with this stock's full Dec 2024–Mar 2026 history, including later days; not a real-time signal."

### CR-SHREYA-04: record the percentile method in the spec (number, documentation only)
- **Status:** open. **Priority:** low. **Requested by:** Shreya.
- **Finding:** "17 per company" depends on pandas' default `linear` percentile method (`cleaning.py` line 157) together with `>=` (line 159), and on there being no tied ranges (AAPL has none).
- **Evidence:** `audit/check_flag_threshold.py`, part 4. The `lower` method with `>=` gives 18 per company (144 total), and `higher` with `>` gives 16 (128 total).
- **Requested change:** add "(pandas default linear interpolation, `>=`)" to the flag rule in BUILD_SPEC §2. No code change.

Reproduce: `uv run python audit/check_flag_threshold.py` (no project imports; reads `data/cleaned/` only).
