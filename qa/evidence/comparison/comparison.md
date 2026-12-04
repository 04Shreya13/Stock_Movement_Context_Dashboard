# Visual comparison: Haley's Streamlit app vs our HTML rebuild

Naming: **reference** = the design being matched (Haley's Streamlit app); **build** = our HTML
version being checked against it.

- **Reference (Haley's app):** `branch_haley` at `3dbdee3` ("updated website post meeting"), run locally with
  Streamlit 1.66.1 from a separate git worktree (`final_redesign` untouched). Files `reference_*.png`.
- **Build (our HTML version):** `final_redesign` at `e8a4c27` (steps a + b), local preview of `web/`. Files `build_*.png`.
- Both: headless Chrome, 1400 × 900, light colour scheme forced. Headless Chrome reported a dark scheme
  at first, which switched Streamlit to its dark theme and made Haley's metrics nearly invisible; that is
  not what a normal user sees, so the screenshots were retaken in light mode.
- Script: `qa/checks/compare_screens.mjs`. Date: 2026-12-03.

Legend: ✅ matches Haley's · 🟥 still the old dashboard or not built yet · 🔷 different on purpose.

## 1. Explorer top (`*_1_explorer_top.png`)
- ✅ Teal "Stock Context" header band; company · ticker heading; selected date with a flag pill on the right.
- ✅ Three metrics: closing price with +15.33% vs previous close, daily range with $28.72, stocks flagged 8 of 8.
- ✅ Flagged-day picker with range; Previous / Widest / Next; "Flagged day 8 of …" caption.
- 🔷 **Controls are inside the chart card, not in the sidebar.** Haley's sidebar holds the controls, which is the
  same "control away from its chart" pattern as our Phase 3 feedback (QA F1). The sidebar holds navigation instead.
- 🔷 Views are switched from the sidebar; Haley uses tabs under the header. Could be moved to tabs (see "left").
- 🔷 "Context, not causation" notice band kept (Haley has it only in the footer caption).
- 🔷 Default period is Full range (BUILD_SPEC opening view); Haley defaults to 2025. Same default day either way (2025-04-09).
- 🔷 No "Top 10%" threshold option (team decision: fixed 95th percentile).
- 🔷 Dates shown as 2025-04-09 (BUILD_SPEC §7); Haley shows "Apr 09, 2025".
- 🟥 Chart views: Haley defaults to **Close + range** (shaded high–low band) and also has **Candlesticks** and
  **Range %**, plus a **Focus: Full period / Nearby days** zoom. Ours has Close / Range % only → step (e).
- 🟥 Haley's chart has a y-axis title ("Unadjusted price (USD)") and a point marker on every day; ours has neither.
- 🟥 Haley's metric changes are coloured pills (green ↑ +15.33%, grey $28.72); ours are plain text.
- 🟥 Ours still has the old "01 / PRICE MOVEMENT" eyebrow and the old site's fonts (DM Sans / Manrope); Haley's uses Streamlit's Source Sans.

## 2. Day context (`*_2_day_context.png`)
- ✅ "Short summary" card beside "News & SEC filings" tabs, directly under the chart; same four parts
  (price move, shared movement with the cutoff 4.33%, news context, latest filing) and the same caption.
- ✅ News tab: "News summary date" selector, "selected trading day" note, topic tags (Trade & tariffs, Supply chain).
- 🔷 Shortlist button on the summary card (our shortlist feature; Haley has none).
- 🔷 Filing line says "Filed 68 calendar days before the selected day" (Haley: "68 days old" in the summary, "calendar days" in the tab).
- 🟥 Haley's summary card ends with a **"Source records"** expander (record IDs P1, H1, P0, C1, N1, F1 with links) → step (c).
- 🟥 Haley shows news excerpts as a **numbered list (01, 02) of 2 sentences**; ours is a "Selected sentences · not a summary"
  box with 3 topic-labelled sentences (Development mentioned / Market context / What to watch). Linked to QA F3 (pending).

## 3. SEC filing tab (`*_3_filing_tab.png`)
- ✅ Heading "10-Q · date", age line, "Performance & financial position", "Risks management reported".
- 🔷 Ours keeps the "background context, not news from that day" and "excerpted" notes.
- 🟥 Haley shows **one** numbered sentence for MD&A and one for risks, with **one** "Read full MD&A and risk excerpts"
  expander; ours shows three labelled sentences per part and two expanders. Visibly longer.
- 🟥 Haley puts the annual 10-K risk context in a collapsed expander; ours shows it open.

## 4–6. Compare companies (`reference_4/5/6`, `build_4/5`)
- ✅ Separate view; relative performance chart indexed to 100.
- 🔷 Period selector sits inside the compare card (Haley: the sidebar Year applies to both tabs).
- 🔷 Ours uses **adjusted** closes for the index and the period change (BUILD_SPEC §7); Haley uses unadjusted
  closes. Numbers differ: e.g. 2025 AAPL change, Haley +11.49% (unadjusted).
- 🟥 Haley has a **"Companies to compare"** multi-select (default AAPL, MSFT, NVDA, TSLA) and a y-axis title; ours shows all eight with legend toggles → step (d).
- 🟥 **Co-flagging panel** (date selector, bar chart of each stock's range vs its own cutoff tick, table tab, "Export co-flagging table" CSV) is missing → step (d).
- 🟥 **Company summary** in Haley's compact form (Ticker, Close, Period Δ, Flags, Max %) with "Export company summary" CSV; ours is the old wide table without export → step (d).
- 🟥 **Monthly price changes** heatmap with its caption is missing → step (d).

## 7. About / footer (`reference_7_about_and_footer.png`, `build_7_about_dialog.png`)
- 🔷 Ours keeps the "Data & methodology" dialog (opened from the sidebar and the notice); Haley uses an "About the data &
  how to use this dashboard" expander at the page bottom. The "How to explore" text is now in our dialog.
- 🟥 Haley's footer caption ("STOCK CONTEXT / Historical research using The Fin AI / Herculean (CC BY 4.0) … No price predictions or investment recommendations.") is not on ours.

## Not in Haley's app (kept in ours)
- Review shortlist view with CSV export; the "Open ↗" link from Compare to the explorer; the first-date news note (QA F4).

## Note on the analyst brief
Haley's `app.py` builds an analyst brief (`build_analyst_brief`) and has a Markdown writer (`analyst_markdown`),
but `analyst_markdown` is **never called**: her app shows only the "Source records" list, with no download button.
A downloadable brief would therefore be new, built from her unused function's layout.
