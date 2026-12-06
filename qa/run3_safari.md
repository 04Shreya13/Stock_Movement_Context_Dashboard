# Dashboard QA — Run 3 addendum: Safari

Run 3 (`qa/run3_final.md`) tested Chrome only, because Safari's remote automation was off. This addendum
covers the Safari part of the skill's Tools rule ("Test in both Chrome and Safari/WebKit"), using the same
checks as Run 3.

| | |
|---|---|
| Skill | `dashboard-qa` (`.claude/skills/dashboard-qa/SKILL.md`, version `0158e84`) |
| Date | 2026-12-05 |
| Site tested | Live link: https://04shreya13.github.io/Stock_Movement_Context_Dashboard/ |
| Version | All 7 live files match `origin/main` (`add82d1`) by SHA-256. The app files are unchanged since Run 3 (`add82d1` only edits the README) |
| Browser | Safari 26.5 (macOS 26.5), fresh WebDriver session (no saved data), driven by `qa/checks/browser_safari.mjs` |
| Window sizes | 1400 × 900 and 390 × 844 (page width and height reached exactly) |
| Raw results | `qa/evidence/safari/results.json` and screenshots in `qa/evidence/safari/` |

## Verdict: **PASS — Safari matches Chrome**

- **0 new findings.** Loads in 1.8 s, no sign-in prompt, no page errors.
- **Phase 3 issue: fixed in Safari too.** Company dropdown at 153 px and chart at 364 px on a laptop, both on the
  first screen; the dropdown stays in view while scrolling. On a phone the chart starts at 619 px (Chrome: 622 px).
- **Same results as Chrome Run 3** for 31 groups of checks: all 8 stocks, flag counts for every stock and year
  (17 each over all years), Previous/Widest/Next (15 AAPL 2025 days), chart click, chart views and Focus, first and
  last dates, news and SEC tabs, the Compare tab (controls disabled with their note, empty selection message,
  co-flagging table), the causal-wording check (0 unlabelled excerpts) and labels.
- **Downloads:** the brief and both CSVs are byte-identical to Chrome's.
- No sideways scrolling or cut-off text at either size.

## Differences from Chrome (none are app problems)

| Field | Difference | Why it is not a problem |
|---|---|---|
| Text of the news panel (2 fields) | Chrome's text includes the news-date dropdown's option list; Safari's does not | Browsers read a dropdown's text differently. The news shown after the dropdown is identical |
| 7 other text fields (legend, tables, About, filing) | Line breaks and spaces only | Identical once spacing is ignored |
| Page positions | 1–55 px different | Font rendering; every element is still on the first screen where Chrome had it |

## How this run differs from the Chrome script

- **Downloads** were caught inside the page and their text read there, so nothing was saved to the Downloads folder.
  The page's own download code ran unchanged up to the point of saving.
- **Page errors** were collected from just after load; an error during loading would show as the page never
  finishing, which did not happen.

## What was not tested

- Safari on iPhone or iPad (this run used desktop Safari at phone width, like the Chrome run).
- Safari versions older than 16.4 (March 2023): two scripts use a pattern (regex lookbehind) those versions do not
  support, so the page would not work there.
