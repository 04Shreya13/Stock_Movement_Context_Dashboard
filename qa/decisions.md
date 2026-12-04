# QA decisions log

What we did with each suggestion from the `dashboard-qa` agent (`.claude/skills/dashboard-qa/SKILL.md`),
and with problems found in the QA tooling itself. Status: **accept** (done as suggested), **change**
(done differently from the suggestion), **reject** (not done), **pending** (not decided yet).

## A. Problems found in our own QA script during Run 1

These were bugs in `qa/checks/browser_run1.mjs`, not in the dashboard. Both were found because a result
looked wrong and was checked against the page before it went into the report.

| # | What was wrong | How we found it | Fix | Result |
|---|---|---|---|---|
| S1 | "Hide all 8 lines" only hid AAPL. The script clicked all 8 legend buttons from one list, but each click redraws the legend, so clicks 2–8 landed on buttons that were no longer on the page | Result showed axis labels instead of the expected "All stocks are hidden" message | Look up each legend button again just before clicking it | Rerun: message "All stocks are hidden. Click a name above to show its line." appears; dashboard behaviour was correct |
| S2 | The CSV export check read the wrong file. The download folder also held a Chrome internal file, and the script opened the first file in the folder | Result was 14 MB of binary data instead of a short CSV | Only read files ending in `.csv` | Rerun: the exported CSV has 2 rows and matches the dashboard |

## B. Run 1 findings (`qa/run1_before.md`)

| ID | Finding (short) | Agent's proposed fix | Planned action | Status | Reason |
|---|---|---|---|---|---|
| F1 | Stock dropdown (and summary-table names) change a chart 1,334 px below, out of view. **Phase 3 feedback** | Move the stock control into the stock section, directly above the chart it drives, with a label saying what it applies to | Redesign step (a): every control sits next to the chart it controls and says what it applies to | accept | It is our only Phase 3 feedback item and the agent reproduced exactly what the professor saw |
| F2 | "Review context ↗" selects the right day but scrolls to the top, ~1,950 px above that day's context | Scroll to the context panel instead of the top | Redesign step (a): opening a saved day scrolls to that day's chart and context | accept | Same kind of problem as F1: a control changing something out of view |
| F3 | Highlighted news sentences sometimes repeat the source's causal wording ("driven by", "due to"): 294 of 11,172 | Skip or rank last sentences with causal words, **or** tag them "source's wording — not a verified cause" | Keep the sentences and label each one "Source's wording, not a conclusion of this dashboard" (redesign step 1) | **change** | The agent offered two options; we chose to tag, not skip, because hiding source text would hide data the analyst needs to see. We also widened the detection: our first pattern missed "due **primarily** to" in Apple's 10-Q MD&A, found while testing, so qualifier words are now allowed. A second gap was found in step (c) testing: NVDA 2025-09-15 showed "stock rallied **in response to** the Nvidia deal" unlabelled, so market phrasings were added ("in response to", "fueled by", "triggered by", "sparked by", "on the back of", "weighed on"). With Haley's picker, 341 of 7,770 news excerpts shown now carry the label |
| F4 | First date (2024-12-02) shows "2 daily summaries" without saying news data starts 2024-12-01 | Add a note when the news window starts before 2024-12-01 | Add the note in the redesigned news panel | accept | A missing limit; small change |
| F5 | Filing age says "days" but means calendar days | Say "calendar days" | Redesign step (b): "Filed N calendar days before the selected day" (Haley's wording) | accept | Matches Haley's design and removes the ambiguity with "trading days" |
| P1 | "Co-flags" column header isn't explained in the table | Rename to "Stocks flagged that day" or add a tooltip | Rename the header in the redesign | accept | Plain words cost nothing; the analyst shouldn't need the dialog to read a column |
| P2 | Summary table mixes unadjusted "Last close" with adjusted "Change over period" | Add "(adjusted)" to the change header | Label the price basis wherever a change or close is shown in the redesign | accept | Spec says relative performance uses adjusted prices; the label makes that visible |

## C. Changes made on `final_redesign` so far, and where each came from

Source: **Run 1 finding (F#/P#)** = driven by the QA agent's report; **Haley's design** = taken from Haley's
Streamlit redesign (`branch_haley`, commit `3dbdee3`); **own choice** = decided while rebuilding, not asked for
by either. Commits: (a) `613c90e`, (b) `e8a4c27`.

| # | Change | Commit | Source | Why |
|---|---|---|---|---|
| R1 | Stock, period and flagged-day selectors moved into a control bar inside the price-chart card, captioned "These controls change the chart and the day's context below." | (a) | Run 1 finding (F1) | F1 reproduced the Phase 3 feedback: the stock dropdown sat 1,334 px above the chart it changed |
| R2 | Compare view has its own period selector inside its card; summary-table rows open a stock with an "Open ↗" button that scrolls to the explorer card | (a) | Run 1 finding (F1) | Same rule as R1: a control sits next to what it changes, and a control that changes another view says so |
| R3 | "Review context ↗" scrolls to the day's context instead of the top of the page | (a) | Run 1 finding (F2) | F2: it landed ~1,950 px above the context it opened |
| R4 | News note when the 8-day window starts before 2024-12-01 (`news_window_is_partial`) | (a) | Run 1 finding (F4) | F4: "2 daily summaries" on 2024-12-02 with no explanation |
| R5 | "Co-flags" wording replaced by "Stocks flagged that day" everywhere | (a) | Run 1 finding (P1) | P1: the column header was unexplained jargon |
| R6 | Compare table headers say "Last close (unadjusted)" and "Change over period (adjusted)" | (a) | Run 1 finding (P2) | P2: two price bases sat side by side unlabelled |
| R7 | Filing age says "calendar days" | (b) | Run 1 finding (F5) **and** Haley's design | F5 flagged the ambiguous unit; Haley's app already used "calendar days" |
| R8 | Two views in the sidebar: Company explorer and Compare companies (plus the shortlist) | (a) | Haley's design | Her app splits the explorer and the comparison into two tabs |
| R9 | Teal gradient header band "Stock Context" | (a) | Haley's design | Her app heading |
| R10 | Explorer heading: company · ticker, selected date and a flag label pill on the right | (a) | Haley's design | Her chart heading |
| R11 | Three metrics above the chart: close with change vs previous close, daily range with high − low in dollars, stocks flagged that day | (a) | Haley's design | Her three `st.metric` tiles |
| R12 | Flagged-day selector listing flagged days with their range | (a) | Haley's design | Her sidebar "Flagged day" picker |
| R13 | Short summary card beside the News & SEC filings tabs, directly under the chart | (a) | Haley's design | Her "Short summary" + "News & SEC filings" columns |
| R14 | News tab shows one summary date at a time, with topic tags | (a) | Haley's design | Her "News summary date" selector and topic badges |
| R15 | Filing tab headings "Performance & financial position", "Risks management reported" | (a) | Haley's design | Her SEC tab wording |
| R16 | Previous / Widest / Next buttons with a "Flagged day N of M" caption | (b) | Haley's design | Her sidebar buttons and caption |
| R17 | Flag cutoff shown in the short summary (`flag_cutoffs`), change vs previous close (`daily_moves`), both computed in `analysis.py` with tests | (a) | Haley's design, rebuilt in our backend | Her app computed these inside `app.py`; the team rule is that all numbers come from `analysis.py`, and the tests prove the cutoff reproduces every stored flag |
| R18 | Change vs previous close uses **adjusted** close, labelled "(adjusted)" | (a) | own choice | Haley used unadjusted closes; adjusted prevents a stock split from looking like a price move, and matches how the spec measures period change |
| R19 | Kept the fixed 95th-percentile rule only; no "Top 10%" option, no flag recalculation in the browser | (a) | own choice (team decision) | Team decision before Step 3: the spec fixes the rule at 17 flags per company |
| R20 | Explorer's flagged-day table, company cards and the same-day eight-stock bars removed from the explorer | (a) | Haley's design | Her explorer has none of them; the eight-stock comparison returns in Compare (step d) |
| R21 | Compare chart no longer fades seven lines around a "selected" stock | (a) | own choice | That view compares all eight; singling one out was the old dashboard's confusing link to the stock dropdown |
| R22 | Export shortlist button moved from the page header into the shortlist view | (a) | own choice | Same rule as R1: the export sits next to the list it exports |
| R23 | Shorter period labels ("Full range", "2024 (Dec only)", "2026 (Jan–Mar)") | (b) | own choice | The long labels were cut off at 1400 px in our own smoke test |
| R24 | Narrow-screen fix: day context stacks into one column below 1150 px | (a) | own choice | Our own smoke test found the page overflowing to 733 px on a 390-px phone; fixed before committing |
| R25 | Views switch with tabs under the header ("Company explorer", "Compare companies", "Review shortlist (n)"); the sidebar keeps only the brand, dataset dates and the methodology link | step 1 | Haley's design | Her app uses tabs under the header; controls stay inside their chart cards so F1 stays fixed |
| R26 | Source Sans font throughout | step 1 | Haley's design | Her Streamlit app's font |
| R27 | Coloured change pills: green ↑ / red ↓ for the change vs previous close, grey for the dollar range | step 1 | Haley's design | Her `st.metric` deltas |
| R28 | Old section labels ("01 / PRICE MOVEMENT", "02 / …", "COMPARE ALL EIGHT", "YOUR RESEARCH") removed; headings "Selected-day context · …" and "Compare price performance" | step 1 | Haley's design | Her headings |
| R29 | Numbered excerpts (01, 02) from Haley's sentence picker: 2 per news summary, 1 each for MD&A and risks, one "Read full MD&A and risk excerpts" expander, annual 10-K risk context collapsed | step 1 | Haley's design | Replaces our labelled "Selected sentences" boxes |
| R30 | "Source's wording, not a conclusion of this dashboard" label on excerpts with causal wording | step 1 | Run 1 finding (F3) | See F3 above: tag, not skip |
| R31 | The notice's "About the data" button stays visible on narrow screens | step 1 | own choice | Our own check: below 850 px both methodology links were hidden, leaving phone users no way to read the method |
| R32 | "Source records" list in the short summary card (P1, H1, P0, C1, N#, F1, F2 with row IDs and dataset links) | step 2 (c) | Haley's design | Her short summary ends with this list |
| R34 | Price chart shows close with a shaded daily high–low band by default; y-axis titles on both charts | step 3 (e) | Haley's design | Her default "Close + range" view and her axis titles |
| R35 | Focus toggle "Full period" / "Nearby days (±10)" beside the chart-view toggle, with a caption naming the dates shown | step 3 (e) | Haley's design | Her "Focus: Nearby trading days" (10 either side); the control sits in the chart card, as F1 requires |
| R36 | Month-and-day x-axis labels for spans up to 90 trading days | step 3 (e) | own choice | Our own test: the 2026 period (61 days) showed repeated labels "Jan 2026, Jan 2026, Feb 2026…" |
| R33 | "Download analyst brief (Markdown)" with Haley's sections and research-lead questions; numbers taken from `data.js` so they equal the page | step 2 (c) | Haley's design (unused in her app) + own choice | Her app builds the brief but never offers it; the team asked for the download. Checked on 4 days: every number on the page appears in the brief |

## D. Deferred for time (superseded by section E: all four were built in the Step 3 redo)

Parts of Haley's design not built before the Dec 4 deadline, by team decision (time, not disagreement).

| Item | Haley's design | Status |
|---|---|---|
| Monthly price-changes heatmap | Compare tab, below co-flagging | deferred for time |
| Compact company summary (Ticker, Close, Period Δ, Flags, Max %) with CSV export | Compare tab | deferred for time; the existing full summary table stays |
| Candlestick chart view | Explorer chart view | deferred for time |
| Range % as one of Haley's three chart views | Explorer chart view | deferred for time; the existing Close / Daily range % toggle stays |

## E. Step 3 redo: faithful HTML copy of Haley's app (team decision, 2026-12-03)

The team restated the goal: the final site is Haley's dashboard converted to HTML, and the QA skill judges *her*
design in Run 2. So the earlier rebuild (sections C and R25–R36) was replaced. Run 1 fixes that changed her design
were **rolled back** so Run 2 can test them fairly; they are not rejected, and they return only if Run 2 finds the
same problems.

| Item | What happened in the redo | Source | Why |
|---|---|---|---|
| R1, R2 (controls inside the chart card) | Rolled back: controls are in Haley's sidebar, in her order | Haley's design | Team rule: do not pre-apply Run 1 fixes that change her design; Run 2 judges F1 on her layout |
| R3 (Review context lands on the day), R22 (export in shortlist view) | Removed with the shortlist | Haley's design | Her app has no shortlist |
| R4 (first-date news note, F4) | Rolled back | Haley's design | Run 2 will judge it |
| R5 (P1 wording), R6 (P2 labels) | Rolled back to her wording ("Flagged 8 / 8", "Close", "Period Δ") | Haley's design | Run 2 will judge it |
| R7 (calendar days, F5) | Kept | Haley's design | Her wording already says "calendar days" |
| R8–R17, R20, R25–R29, R32, R34–R35 | Kept or redone to match her app exactly (sidebar, tabs, heading, metrics, chart views, nearby days, short summary, source records, news and SEC tabs, numbered excerpts) | Haley's design | Faithful copy |
| R18 (adjusted close for changes) | Kept; captions say "adjusted closes" | own choice (team rule) | All numbers come from `analysis.py`; see `qa/evidence/comparison/round2/differences.md` |
| R19 (fixed Top 5%) | Kept, shown as a fixed "Top 5%" box where her Top 5% / Top 10% menu was | team decision | Allowed difference |
| R30 (source-wording label, F3) | Kept | Run 1 finding (F3) | Allowed difference |
| R33 (analyst brief download) | Kept, under her Source records | Haley's design (unused in her app) + team request | Allowed difference |
| R21, R23, R24, R31, R36 | Superseded: those parts of our layout no longer exist | — | Replaced by her layout |
| Notice band, methodology dialog | Removed; her footer caption and About expander instead | Haley's design | Faithful copy |
| Candlesticks, monthly heatmap, compact company summary, her separate Range % view | **Built** (were "deferred for time" in section D) | Haley's design | Faithful copy includes every part of her app |
| `monthly_changes` and the open price added to `analysis.py` / `data.js`, with tests | New | Haley's design, rebuilt in our backend | Her heatmap and candles computed in her `app.py`; here they come from the tested backend |

## F. Run 2 findings (`qa/run2_after.md`, Haley's dashboard on the live site)

Rule for this round: fix a finding if it can be done without changing Haley's overall design; otherwise give the reason.

| ID | Finding (short) | Agent's proposed fix | What we did | Status | Reason |
|---|---|---|---|---|---|
| R2-F1 | Phone: the sidebar fills the first screen; after changing Company only 47 px of the chart shows (Phase 3 issue on phones) | Make the sidebar collapsible like Streamlit's (a "Controls" toggle), **or** compact it | Compacted it instead of collapsing: on phones the sidebar becomes a two-column grid (Company and Year side by side, Chart view and Focus side by side) and the fixed "Top 5%" box is hidden there because the caption already says it. Chart now starts at 622 px with 222 px on the first screen | **change** | A collapsed sidebar hides the controls, so a user changing the company again could not see control and chart together, which is the Phase 3 problem in another form. Compacting keeps both on the first screen and keeps Haley's sidebar |
| R2-F2 | Compare tab: Chart view and Focus stay active but change nothing there | Disable them on Compare and say they apply to the explorer | Done: both are switched off on the Compare tab with the note "Chart view and Focus apply to the Company explorer tab." | accept | Same layout; the controls now say what they apply to |
| R2-F3 | Co-flagging date dropdown has no visible label | Show the label "Co-flagging date" | Done | accept | One visible word; Haley's app had the same label, only hidden |
| R2-F4 | First date: short news window not explained (Run 1 F4 again) | Add a note when the window starts before 2024-12-01 | Done, using the backend's `news_window_is_partial` | accept | A missing limit, found in both runs |
| R2-F5 | 41 excerpts use causal phrases the label misses ("in the wake of", "spurred by", "weighed on"…) | Add those phrases to the label's list; leave "amid" out | Done exactly as proposed. 372 of 7,770 news excerpts now carry the label; 0 clearly causal ones are unlabelled | accept | "Context, not causation" is the project's core rule |
| R2-F6 | "↑ $28.72" arrow on the dollar range | Drop the arrow | Done | accept | A range has no direction; the arrow could be read as a rise |
| R2-F7 | Monthly heatmap has no colour legend | Add a small legend | Done: "Fall · About 0% · Rise · darker = larger change" | accept | Haley's Plotly heatmap had a colour bar; this restores it |
| R2-F8 | No-flags year: controls greyed out with no reason | Caption explaining it | Done: "No flagged days for NVDA in 2026 · Top 5%. Click the chart to inspect any day." | accept | Explains an empty state in place |
| P1 | "Flagged · 8 / 8" meaning only in the ? help | Rename to "Companies flagged" | Not changed | **reject** | Haley's label, and the meaning is shown twice already: the ? help on the tile and "8 of 8 companies flagged" in the short summary just below. Renaming changes her wording for little gain |
| P2 | "↑ +15.33%" pill doesn't say "vs previous close" | Add "vs prev. close" to the pill | Not changed | **reject** | Same reasoning: the ? help and the short summary ("+15.33% vs previous close") both say it; the pill is Haley's `st.metric` delta |
| P3 | On Compare, Company changes only the outline and co-flagging date | None needed | No change | accept (no change) | The ? help already says Company applies to the explorer and the compare chart has its own picker |
| P4 | Points 2.5 px apart on All years | None needed | No change | accept (no change) | Focus → Nearby days solves it |
| Not tested | Safari not run (Safari's "Allow remote automation" is off) | — | Recorded in the report; the Mac owner can enable it in Safari Settings → Developer | open | Only the owner can change that setting; installing Playwright WebKit needs approval |

## G. Run 3 findings (`qa/run3_final.md`, final run on the live site)

| ID | Finding (short) | Agent's proposed fix | What we did | Status | Reason |
|---|---|---|---|---|---|
| R3-F1 | "?" help icon next to "Flag unusual ranges" squeezed (side effect of the R2-F1 sidebar fix) | Stop the icon shrinking (`flex-shrink: 0`) | Done; checked on the live site after Run 3 (addendum in `qa/run3_final.md`) | accept | Our own regression; a one-line fix that changes nothing else |
| R3-F2 | "Close + range" cut to "Close + rang…" in the half-width Chart view dropdown | Shorter option text or a wider dropdown | Not changed | reject | Haley's app truncates it the same way ("Close + rar"); the full text shows as soon as the menu opens, and widening it would break her two-column sidebar row |
| P1–P4 | As in Run 2 | — | Decisions unchanged (section F) | — | — |
