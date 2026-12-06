# Stock Movement Context Dashboard

DSO 576, USC Marshall. When one of eight large stocks has an unusually wide trading day, this dashboard shows what else was happening around it, so an analyst knows where to look first.

| | |
|---|---|
| **Live app** (no sign-in needed) | https://04shreya13.github.io/Stock_Movement_Context_Dashboard/ |
| **Demo video** | https://drive.google.com/file/d/1t9KzCqnLhxCVOaLc2iwOwmvrsqJ7zMAl/view?usp=drive_link |
| **Repository** | https://github.com/04Shreya13/Stock_Movement_Context_Dashboard |
| **Response Letter** | https://docs.google.com/document/d/1R8f1d424bf7eB7YpDDupFBl53ZPDWNyzGX6JMdU-JRo/edit?usp=sharing |

> This tool shows context, not causation. It does not explain why a stock moved, predict prices, or give investment advice.

## Intended user and decision
An **investor-relations analyst** at a large investment firm has to explain unusual stock moves before speaking with investors.

| The analyst selects | The dashboard shows | The analyst decides |
|---|---|---|
| A company, year and flagged day (sidebar, or Previous / Widest / Next, or a chart click) | The stock's price chart, the day's close, change, range and how many of the eight stocks were flagged | Which day to review |
| (the selected day) | A short summary with source records, nearby news and the latest SEC filing | Whether the move looks company-specific or shared, and what to read |
| A news date or the SEC filing tab | Numbered excerpts and the full text | Which evidence to verify |
| Compare companies | Indexed prices, each stock's range against its cutoff on a date, a period summary, monthly changes (CSV exports) | Whether a move was shared, and which stock deserves a closer look |
| Download analyst brief | A Markdown brief of the day's facts, excerpts, unverified research leads and sources | What goes forward for human follow-up |

**Key measure:** daily range = (high − low) ÷ close, as a percentage of the closing price. A day is flagged when its range is in that company's top 5%.

## Video Demonstration
Final demo video (Phase 5):
https://drive.google.com/file/d/1t9KzCqnLhxCVOaLc2iwOwmvrsqJ7zMAl/view?usp=sharing

Earlier Phase 3 demo (previous version of the app):
https://drive.google.com/file/d/1LE_wqrYsOmughFZQcsRuLhHJUFQ3D0jD/view?usp=sharing

## Run it locally
You only need Python 3. From the project root:

```bash
python3 app.py
```

The site opens at http://127.0.0.1:8501. Press Ctrl+C to stop.

For development, with [uv](https://docs.astral.sh/uv/) installed:

```bash
uv sync
PYTHONPATH=src uv run python -m unittest discover -s tests -v    # run the tests
PYTHONPATH=src uv run python -m dso576_python.export_web         # rebuild web/data.js after a data or backend change
```

## Data scope
- **Source:** [Herculean](https://huggingface.co/datasets/TheFinAI/Herculean) (TheFinAI, CC BY 4.0), pinned to revision `52d3ecb`.
- **Companies:** Apple, Adobe, Amazon, Alphabet, Meta, Microsoft, Nvidia, Tesla.
- **Period:** prices from 2024-12-02 to 2026-03-31 (2024 is December only; 2026 is January to March).
- **Records:** 2,656 daily prices, 3,888 daily news summaries, 73 filings (10-K and 10-Q).
- **No subset or sample is used in the app.** It shows the full cleaned tables, and 136 days are flagged, 17 per company.

## Current limitations
- **It cannot establish causes.** News and filings are shown because they are close in time, not because they explain a move.
- **There is no market index.** The count of stocks flagged on the same day is only a partial check for market-wide moves.
- **Flags look back.** Each cutoff uses a company's full history, including later days, so flags are not a real-time signal.
- **A wide range is not a large return.** The daily range measures the swing within a day and misses overnight gaps.
- **News items are AI-written summaries**, with no publication times or article links, and may contain errors.
- **Filings are excerpts** of the MD&A and risk sections and can be weeks or months old; the app shows their age.
- **Excerpts are picked by keywords.** They are copied sentences, not a summary; sentences with causal wording are labelled as the source's wording.
- **Some 10-Q risk sections only update the 10-K.** Those not labelled "refers to 10-K" can look like a complete risk list.
- **Changes use adjusted closes**; the close, high and low shown are unadjusted.
- **Scope is narrow:** eight very large companies over about 16 months.

## Quality checks
The interface is Haley's redesign rebuilt as static HTML. It was tested with our QA agent skill,
[`.claude/skills/dashboard-qa/SKILL.md`](.claude/skills/dashboard-qa/SKILL.md) (instructions in PORTS form), in three runs:
[Run 1](qa/run1_before.md) on the old dashboard, [Run 2](qa/run2_after.md) on the new one, and the
[final run](qa/run3_final.md), which passed. Every suggestion and what we did with it is in [`qa/decisions.md`](qa/decisions.md).
Independent number checks: [`qa/checks/`](qa/checks/).

## How the project is organized
```
web/                     The dashboard site, published automatically by GitHub Pages
app.py                   Serves web/ on your own computer
src/dso576_python/       Python backend: cleaning, validation, analysis, data export
data/cleaned/            The team's agreed dataset
tests/                   Automated tests
qa/                      QA reports, decisions log, independent checks and evidence
.claude/skills/          The dashboard-qa agent skill
BUILD_SPEC.md            What the dashboard must do
PROGRESS.md              What is done and what is left
AGENTS.md                Standing instructions for coding agents
docs/                    Decision logs, validation report, data reference, Phase 1 proposal
data_cleaning.ipynb      Evidence notebook for the cleaning
sample/, outputs/        Cleaned sample and the cleaning change log
```

Full data dictionary and pipeline details: [`docs/data_and_pipeline.md`](docs/data_and_pipeline.md).

## Team
Grant Wu, Haley Wong, Shreya, Sumin Kang, Victor Teng Wang

<sub>For educational purposes only. Not investment advice.</sub>
