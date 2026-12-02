from pathlib import Path
import re
import os
from html import escape

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

st.set_page_config(page_title="Stock Context", page_icon="📈", layout="wide")

DATA_URL = (
    "https://raw.githubusercontent.com/04Shreya13/"
    "Stock_Movement_Context_Dashboard/main/data/cleaned/"
)
COMPANIES = {
    "AAPL": "Apple", "ADBE": "Adobe", "AMZN": "Amazon",
    "GOOGL": "Alphabet", "META": "Meta", "MSFT": "Microsoft",
    "NVDA": "NVIDIA", "TSLA": "Tesla",
}


@st.cache_data(ttl=86400)
def load_data():
    tables = []
    for name in ("prices", "news", "filings"):
        folder = Path(os.environ.get("STOCK_CONTEXT_DATA_DIR", Path(__file__).resolve().parent / "data" / "cleaned"))
        local = folder / f"{name}.parquet"
        table = pd.read_parquet(local if local.exists() else DATA_URL + f"{name}.parquet")
        table["date"] = pd.to_datetime(table["date"]).dt.normalize()
        tables.append(table.sort_values(["symbol", "date"]).reset_index(drop=True))
    return tables


def summarize(text, count=3):
    """Select complete source sentences; do not generate new factual claims."""
    text = str(text or "")
    candidates = []
    for paragraph in re.split(r"\n\s*\n", text):
        paragraph = re.sub(r"\s+", " ", paragraph).strip()
        for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z])", paragraph):
            sentence = sentence.lstrip("-• ")
            if not 12 <= len(sentence.split()) <= 65:
                continue
            if not sentence.endswith((".", "!", "?")):
                continue
            if re.search(r"forward.looking|following table|incorporated by reference|read in conjunction|no obligation", sentence, re.I):
                continue
            score = len(re.findall(r"revenue|sales|margin|cash|demand|tariff|risk|growth|regulat|earnings|shares|stock", sentence, re.I))
            score += 2 * bool(re.search(r"increased|decreased|announced|raised|repurchased|rallied|declined", sentence, re.I))
            score += bool(re.search(r"\$|billion|million|\d%", sentence))
            score -= 3 * bool(re.search(r"historically|seasonal holiday", sentence, re.I))
            candidates.append((score, sentence))
    chosen, seen = [], []
    for _, sentence in sorted(candidates, key=lambda item: -item[0]):
        words = set(re.findall(r"[a-z]{4,}", sentence.lower()))
        if any(len(words & old) / max(1, len(words | old)) > 0.45 for old in seen):
            continue
        chosen.append(sentence)
        seen.append(words)
        if len(chosen) == count:
            break
    return chosen


def show_summary(text, count=3):
    points = summarize(text, count)
    if not points:
        st.caption("No concise excerpt found. Read the full source text below.")
    for index, point in enumerate(points, 1):
        st.markdown(f'<div class="takeaway"><span>{index:02d}</span><p>{escape(point)}</p></div>', unsafe_allow_html=True)


def show_source_text(text):
    st.markdown(f'<div class="source-text">{escape(analyst_text(text))}</div>', unsafe_allow_html=True)



# All interface, calculations, and charts live in this one file.
TEAL, NAVY, AMBER = "#16816f", "#142d3b", "#cf8244"
COLORS = [TEAL, "#ce8644", "#5e83b4", "#9c76ae", "#d07183", "#8b984f", "#58a5a5", "#8b8075"]
st.markdown("""<style>
.stApp{background:#f4f6f2;color:#18333f}
[data-testid="stSidebar"]{background:#142d3b}
[data-testid="stSidebar"] h1,[data-testid="stSidebar"] h2,[data-testid="stSidebar"] h3,
[data-testid="stSidebar"] p,[data-testid="stSidebar"] label{color:#e3eeeb}
[data-testid="stSidebar"] [data-testid="stCaptionContainer"] p{color:#9eb6bb}
.block-container{padding-top:2rem;max-width:1550px}
h1,h2,h3{letter-spacing:-.7px;color:#18333f}
.hero{padding:14px 22px;background:linear-gradient(115deg,#142d3b,#20574f);border-radius:18px;color:white;margin-bottom:20px;position:relative;overflow:hidden}
.hero:after{content:'↗';position:absolute;right:36px;top:-40px;font-size:210px;color:#ffffff0b;font-weight:800}
.hero h1{color:white;font-size:24px;line-height:1.12;margin:6px 0 8px;max-width:700px}
.hero p{color:#c3d9d2;margin:0;max-width:75%;font-size:14px}
.kicker{font-size:10px;letter-spacing:2px;font-weight:700;text-transform:uppercase;color:#86c6b1}
.step{font-size:10px;text-transform:uppercase;letter-spacing:1.8px;color:#6c8780;font-weight:700;margin:20px 0 7px}
.brief{background:#e7f0e5;border:1px solid #d1e0ce;border-radius:12px;padding:20px 24px;margin:12px 0 20px}
.brief h3{font-size:22px;margin:8px 0}
.brief p{font-size:13px;line-height:1.7;margin-bottom:0;color:#536e65}
.takeaway{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #e7ede7;align-items:flex-start}
.takeaway span{color:#29836e;background:#e5f1e9;border-radius:5px;padding:4px 7px;font-size:10px}
.takeaway p{font-size:13px;line-height:1.75;margin:0;color:#3d5963}
.topic{display:inline-block;border-radius:20px;background:#ebf1e7;color:#55704e;font-size:10px;padding:4px 9px;margin:0 5px 8px 0}
.news-date{font-size:11px;color:#16816f;font-weight:700;margin:14px 0 3px}
.company-name{font-size:11px;color:#81908b;margin-bottom:8px}
.company-price{font-size:20px;font-weight:650;color:#173844;margin:0}
.company-change{font-size:11px;margin:5px 0 8px}
.story-prompt{border-left:3px solid #cf8244;padding:10px 14px;background:#fbf4e9;font-size:12px;color:#866135;border-radius:0 6px 6px 0}
[data-testid="stMetric"]{background:white;border:1px solid #e1e8df;border-radius:12px;padding:16px 20px}
[data-testid="stMetricLabel"] p{font-size:12px;color:#71857e}
[data-testid="stMetricValue"]{font-size:28px}
[data-testid="stVerticalBlockBorderWrapper"]{border-radius:12px}
.stButton button{border-radius:8px;font-size:12px}
.stButton button[kind="primary"]{background:#16816f;border-color:#16816f;color:white}
[data-testid="stSidebar"] h4{color:#e3eeeb}
[data-testid="stSidebar"] .stButton button p{color:#18333f}
[data-testid="stSidebar"] .stButton button[kind="primary"] p{color:white}
@media(max-width:650px){.hero{padding:24px}.hero h1{font-size:28px}.hero p{max-width:100%}.hero:after{display:none}}

.chart-heading{display:flex;align-items:center;justify-content:space-between;gap:20px;margin:8px 0 6px}
.chart-heading .step{margin:0 0 5px}
.chart-heading h2{font-size:27px;letter-spacing:-.8px;margin:0;padding:0}
.chart-heading h2 span{font-weight:400;color:#7c928a;font-size:21px}
.chart-heading h2 [data-heading-text]{font-weight:700;font-size:inherit;color:#18333f}
.chart-heading h2 [data-heading-text]>span{font-weight:400;font-size:.8em;color:#7c928a}
.selected-day{text-align:right;min-width:150px}
.selected-day strong{display:block;font-size:15px;color:#203e49;margin-bottom:5px}
.selected-day span{display:inline-block;background:#f6eadb;color:#8b5b2d;font-size:10px;border-radius:20px;padding:5px 9px}
.st-key-focus-chart{background:#fff;border-radius:14px}
.st-key-focus-chart [data-testid="stMetric"]{border:none;border-radius:0;padding:6px 12px 0}
.st-key-focus-chart [data-testid="stMetricValue"]{font-size:30px}
@media(max-width:650px){.chart-heading h2{font-size:22px}.chart-heading h2 span{font-size:16px}.selected-day{min-width:125px}.selected-day strong{font-size:13px}.hero{padding:14px 18px}.hero h1{font-size:23px}.st-key-focus-chart [data-testid="stMetricValue"]{font-size:24px}}
@media(max-width:650px){.st-key-focus-chart [data-testid="stHorizontalBlock"]{flex-direction:row;flex-wrap:nowrap;gap:4px}.st-key-focus-chart [data-testid="stHorizontalBlock"]>[data-testid="stColumn"]{min-width:0!important;flex:1 1 0!important;width:calc(33.333% - 4px)!important}.st-key-focus-chart [data-testid="stMetric"]{padding:6px 4px 0}.st-key-focus-chart [data-testid="stMetricValue"]{font-size:22px}.st-key-focus-chart [data-testid="stMetricLabel"] p{font-size:11px}.st-key-focus-chart [data-testid="stMetricDelta"]{font-size:10px}}

/* A compact control rail; overflow stays available on very short screens. */
.block-container{padding-top:3rem!important}
[data-testid="stMainBlockContainer"]{padding-top:3rem!important}
[data-testid="stSidebarUserContent"]{padding:1.1rem 1rem .5rem!important}
[data-testid="stSidebar"] [data-testid="stVerticalBlock"]{gap:.55rem}
[data-testid="stSidebar"] [data-testid="stHorizontalBlock"]{gap:.5rem;flex-wrap:nowrap}
[data-testid="stSidebar"] [data-testid="stHorizontalBlock"]>[data-testid="stColumn"]{min-width:0!important;flex:1 1 0!important}
[data-testid="stSidebar"] label p{font-size:11px;line-height:1.3}
[data-testid="stSidebar"] .stButton button{padding:.35rem .2rem;min-height:34px}
[data-testid="stSidebar"] .stButton button p{font-size:11px;line-height:1.2}
[data-testid="stSidebar"] [data-testid="stCaptionContainer"] p{font-size:10px;line-height:1.4}
.rail-brand{font-size:14px;font-weight:750;letter-spacing:1px;color:#e7f3ed;margin:0 0 8px}
.rail-label{font-size:9px;font-weight:650;letter-spacing:1.3px;color:#adc5bd;margin-top:2px}
.app-heading{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:0 0 3px;padding:0}
.app-heading h1{font-size:22px!important;line-height:1.2!important;letter-spacing:-.6px;margin:0!important;padding:0!important}
.app-heading h1 [data-heading-text]{font-size:inherit;font-weight:700;color:#18333f}
.app-heading>span{font-size:11px;color:#778d84}
@media(max-width:650px){.app-heading{gap:4px}.app-heading h1{font-size:20px!important}.app-heading>span{width:100%;font-size:10px}.block-container,[data-testid="stMainBlockContainer"]{padding-top:3rem!important}}

/* Keep the teal identity while fitting the first chart to the viewport. */
.app-heading{background:linear-gradient(115deg,#142d3b,#20574f);border-radius:10px;padding:9px 16px;margin-bottom:0;color:white;min-height:44px}
.app-heading h1,.app-heading h1 [data-heading-text]{color:#fff!important;font-size:21px!important}
.app-heading>span{color:#c3d9d2;font-size:10px}
.chart-heading{margin:2px 0 0;min-height:40px}
.chart-heading h2{font-size:23px}
.chart-heading h2 [data-heading-text]>span{font-size:.8em}
[data-testid="stLayoutWrapper"]:has(>.st-key-focus-chart){height:clamp(280px,calc(100dvh - 260px),760px)!important;flex:0 0 auto!important;min-height:0!important}
.st-key-focus-chart{height:100%!important;min-height:0!important;overflow:visible!important;gap:.4rem;padding:12px!important}
.st-key-focus-chart [data-testid="stMetric"]{padding:0 6px}
.st-key-focus-chart [data-testid="stMetricValue"]{font-size:26px}
.st-key-focus-chart [data-testid="stMetricLabel"] p{font-size:10px}
.st-key-focus-chart [data-testid="stCaptionContainer"] p{font-size:10px;line-height:1.25;margin:0}
.st-key-focus-chart [data-testid="stPlotlyChart"]{min-height:0!important}
.chart-legend{display:flex;gap:16px;align-items:center;font-size:10px;line-height:16px;margin:0;white-space:nowrap}
.st-key-focus-chart [data-testid="stElementContainer"]:has(.chart-legend){min-height:16px;flex-shrink:0}
@media(max-width:650px){.app-heading{min-height:40px;padding:8px 12px}.app-heading h1,.app-heading h1 [data-heading-text]{font-size:18px!important}.app-heading>span{display:none}.chart-heading{gap:8px;min-height:40px}.chart-heading h2{font-size:20px}.selected-day strong{font-size:12px}.selected-day span{font-size:9px;padding:4px 6px}.st-key-focus-chart{padding:8px!important}.st-key-focus-chart [data-testid="stMetricValue"]{font-size:20px}.st-key-focus-chart [data-testid="stMetric"]{padding:0 3px}.chart-legend{gap:12px;font-size:9px}}
.st-key-coflag-panel [data-testid="stVerticalBlock"],.st-key-summary-panel [data-testid="stVerticalBlock"]{gap:6px!important}
.st-key-coflag-panel h4,.st-key-summary-panel h4{padding:0!important;font-size:17px!important}
.st-key-coflag-panel [data-testid="stCaptionContainer"],.st-key-summary-panel [data-testid="stCaptionContainer"]{font-size:11px!important}
.co-fit{width:100%;max-width:100%;min-width:0;box-sizing:border-box;padding:4px 0;color:#18333f}
.co-fit-row{display:grid;grid-template-columns:43px minmax(20px,1fr) 51px;gap:7px;align-items:center;min-height:28px;font-size:11px}
.co-fit-row>span{white-space:nowrap}.co-value{text-align:right;font-variant-numeric:tabular-nums}
.co-track{height:13px;background:#edf2f3;position:relative;border-radius:3px;min-width:0}
.co-track>b{height:100%;display:block;border-radius:3px}.co-cutoff{position:absolute;top:-3px;height:19px;border-left:2px solid #18333f;transform:translateX(-1px)}
.co-selected{font-weight:700}.co-selected .co-track>b{box-shadow:inset 0 0 0 1.5px #18333f}
.co-fit-legend{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:12px;font-size:10px;line-height:1.5}
.co-fit-legend>span{white-space:nowrap}.co-fit-legend b{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}
.co-fit-table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:11px;font-variant-numeric:tabular-nums}
.co-fit-table th,.co-fit-table td{padding:7px 3px;border-bottom:1px solid #e0e8e5;text-align:right;white-space:nowrap}
.co-fit-table th:first-child{width:22%;text-align:left}.co-fit-table th:last-child,.co-fit-table td:last-child{width:15%}
.co-fit-table thead th{font-size:10px;color:#516b73;font-weight:600}.co-fit-table .co-selected{background:#eaf5f2}
.st-key-day-summary{background:#edf6f3;border-color:#d2e5df!important}
.st-key-day-summary [data-testid="stVerticalBlock"],.st-key-day-sources [data-testid="stVerticalBlock"]{gap:8px!important}
.st-key-day-summary h4,.st-key-day-sources h4{padding:0!important;font-size:17px!important}
.st-key-day-summary p,.st-key-day-sources p{font-size:13px;line-height:1.5}
/* Let excerpt text shrink within flex rows rather than pushing past the card. */
.takeaway{min-width:0;max-width:100%;box-sizing:border-box;gap:9px}
.takeaway>span{flex:0 0 auto}.takeaway>p{flex:1 1 0;min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:normal;white-space:normal}
.st-key-day-summary,.st-key-day-sources{min-width:0!important;max-width:100%;box-sizing:border-box}
.st-key-day-context [data-testid="stColumn"],.st-key-day-context [data-testid="stMarkdownContainer"]{min-width:0!important;max-width:100%}
.st-key-day-context p,.st-key-day-context li,.st-key-day-context h4,.st-key-day-context a{overflow-wrap:anywhere;word-break:normal;white-space:normal}
.st-key-day-context h4{line-height:1.35!important}
.st-key-day-context .topic{max-width:100%;box-sizing:border-box;white-space:normal;overflow-wrap:anywhere}
.st-key-day-context [data-testid="stExpander"] summary{height:auto;min-height:38px}
.st-key-day-context [data-testid="stExpander"] summary p{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important}
.source-text{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-family:inherit;font-size:12px;line-height:1.65;max-width:100%;min-width:0;box-sizing:border-box}
@media(max-width:1100px){
.st-key-day-context [data-testid="stHorizontalBlock"]{flex-direction:column!important;gap:16px!important}
.st-key-day-context [data-testid="stHorizontalBlock"]>[data-testid="stColumn"]{width:100%!important;flex:1 1 auto!important;min-width:0!important}
}
.st-key-day-sources .st-key-sec-content [data-testid="stVerticalBlock"]{gap:14px!important}
.filing-header{margin:12px 0 10px;max-width:100%}
.st-key-day-sources .filing-header h4{margin:0 0 12px!important;padding:0!important;line-height:1.4!important}
.st-key-day-sources .filing-header p{margin:0!important;color:#667f89;font-size:12px;line-height:1.7}
.st-key-day-sources .sec-section-title{font-size:13px!important;line-height:1.5!important;margin:10px 0 0!important;padding:0!important;overflow-wrap:anywhere}
.st-key-sec-content .takeaway{padding:10px 0 14px}
.st-key-sec-content .source-text{line-height:1.75}
</style>""", unsafe_allow_html=True)


def prepare_prices(frame, threshold):
    frame = frame.sort_values(["symbol", "date"]).copy()
    frame["range_pct"] = (frame["high"] - frame["low"]) / frame["close"] * 100
    frame["day_change"] = frame.groupby("symbol")["close"].pct_change(fill_method=None) * 100
    frame["range_rank"] = frame.groupby("symbol")["range_pct"].rank(pct=True) * 100
    q = {"Top 5%": .95, "Top 10%": .90}[threshold]
    cutoff = frame.groupby("symbol")["range_pct"].transform(lambda values: values.quantile(q))
    frame["flagged"] = frame["range_pct"] >= cutoff - 1e-10
    return frame


def coflagging_rows(prepared, day, threshold):
    """All dataset companies, with same-day ranges and full-history cutoffs."""
    q = {"Top 5%": .95, "Top 10%": .90}[threshold]
    cutoffs = prepared.groupby("symbol")["range_pct"].quantile(q)
    today = prepared[prepared["date"].eq(pd.Timestamp(day))].set_index("symbol")
    records = []
    for ticker, company in COMPANIES.items():
        present = ticker in today.index
        row = today.loc[ticker] if present else None
        cutoff = cutoffs.get(ticker, float("nan"))
        flagged = present and pd.notna(row["range_pct"]) and row["range_pct"] >= cutoff - 1e-10
        records.append({"Company": company, "Ticker": ticker,
                        "Daily range %": float(row["range_pct"]) if present else float("nan"),
                        "Flag threshold %": float(cutoff),
                        "Status": "Flagged" if flagged else "Below threshold" if present else "No price record",
                        "Close": float(row["close"]) if present else float("nan"),
                        "Close change %": float(row["day_change"]) if present else float("nan")})
    return pd.DataFrame(records)


def coflagging_markup(table, symbol, chart=True):
    """Responsive, accessible chart/table with labels inside the panel."""
    if not chart:
        rows = []
        for item in table.to_dict("records"):
            present = pd.notna(item["Daily range %"])
            status = "Yes" if item["Status"] == "Flagged" else "No" if present else "N/A"
            value = f"{item['Daily range %']:.2f}%" if present else "—"
            cutoff = f"{item['Flag threshold %']:.2f}%" if pd.notna(item["Flag threshold %"]) else "—"
            selected = ' class="co-selected"' if item["Ticker"] == symbol else ""
            rows.append(f'<tr{selected}><th scope="row">{escape(item["Ticker"])}</th><td>{value}</td><td>{cutoff}</td><td>{status}</td></tr>')
        return '<div class="co-fit"><table class="co-fit-table"><thead><tr><th>Stock</th><th>Range</th><th>Cutoff</th><th>Flag</th></tr></thead><tbody>' + ''.join(rows) + '</tbody></table></div>'
    maximum = table[["Daily range %", "Flag threshold %"]].max().max()
    scale = max(float(maximum) * 1.08, 1) if pd.notna(maximum) else 1
    rows = []
    for item in table.to_dict("records"):
        present = pd.notna(item["Daily range %"])
        value = f"{item['Daily range %']:.2f}%" if present else "N/A"
        width = min(100, max(0, item["Daily range %"] / scale * 100)) if present else 0
        cutoff = min(100, max(0, item["Flag threshold %"] / scale * 100)) if pd.notna(item["Flag threshold %"]) else None
        tick = f'<i class="co-cutoff" style="left:{cutoff:.3f}%"></i>' if cutoff is not None and present else ""
        color = "#168b8b" if item["Status"] == "Flagged" else "#b9cdd9"
        selected = " co-selected" if item["Ticker"] == symbol else ""
        cutoff_label = f"{item['Flag threshold %']:.2f}%" if pd.notna(item["Flag threshold %"]) else "unavailable"
        label = escape(f"{item['Ticker']}: range {value}; cutoff {cutoff_label}; {item['Status']}", quote=True)
        rows.append(f'<div class="co-fit-row{selected}" role="img" aria-label="{label}" title="{label}"><span>{escape(item["Ticker"])}</span><div class="co-track"><b style="width:{width:.3f}%;background:{color}"></b>{tick}</div><span class="co-value">{value}</span></div>')
    return '<div class="co-fit">' + ''.join(rows) + '<div class="co-fit-legend"><span><b style="background:#168b8b"></b>Flagged</span><span><b style="background:#b9cdd9"></b>Below cutoff</span><span>┃ Company cutoff</span></div></div>'


def analyst_text(value):
    if value is None or pd.isna(value):
        return ""
    return str(value)


def analyst_evidence(text, pattern):
    """Return a short complete source sentence containing the topic."""
    candidates = []
    for paragraph in re.split(r"\n\s*\n", analyst_text(text)):
        paragraph = re.sub(r"\s+", " ", paragraph).strip()
        protected = paragraph.replace("U.S.", "U<DOT>S<DOT>").replace("U.K.", "U<DOT>K<DOT>")
        for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z])", protected):
            sentence = sentence.replace("<DOT>", ".")
            sentence = sentence.lstrip("-• ")
            if (8 <= len(sentence.split()) <= 65
                    and sentence.endswith((".", "!", "?"))
                    and re.search(pattern, sentence, re.I)
                    and not re.search(r"forward.looking|following table|incorporated by reference", sentence, re.I)):
                score = len(re.findall(pattern, sentence, re.I))
                score += 2 * bool(re.search(r"\d|\$|€|billion|million", sentence))
                score += 2 * bool(re.search(r"announc|raised|lowered|increased|decreased|pause|launched|changed", sentence, re.I))
                score -= 4 * bool(re.search(r"the collection of|across the articles|key themes|the narrative", sentence, re.I))
                candidates.append((score, sentence))
    return max(candidates, key=lambda item: item[0])[1] if candidates else ""


def build_analyst_brief(price_data, news_data, filing_data, symbol, day, threshold):
    """Build a retrospective research brief with auditable record references."""
    day = pd.Timestamp(day).normalize()
    prepared = prepare_prices(price_data, threshold)
    history = prepared[prepared["symbol"].eq(symbol)].sort_values("date")
    matches = history[history["date"].eq(day)]
    if matches.empty:
        raise ValueError("The selected company has no price record for this day.")
    price = matches.iloc[-1]
    previous_rows = history[history["date"].lt(day)]
    previous = None if previous_rows.empty else previous_rows.iloc[-1]
    same_day = prepared[prepared["date"].eq(day)]
    peer_flags = same_day[same_day["flagged"]]["symbol"].tolist()
    sources = []

    def source(ref, kind, table, date_value, record_id, field):
        item = {"ref": ref, "kind": kind,
                "date": pd.Timestamp(date_value).strftime("%Y-%m-%d"),
                "record_id": str(record_id), "field": field,
                "url": "https://github.com/04Shreya13/Stock_Movement_Context_Dashboard/blob/main/data/cleaned/" + table + ".parquet"}
        sources.append(item)
        return ref

    source("P1", "Selected price", "prices", day, price.get("id", "unavailable"), "open, high, low, close")
    sources.append({"ref": "H1", "kind": "Company price history used for the percentile threshold",
                    "date": f"{history['date'].min():%Y-%m-%d} to {history['date'].max():%Y-%m-%d}",
                    "record_id": f"all {len(history)} available rows for {symbol}",
                    "field": "high, low, close; normalized daily ranges",
                    "url": "https://github.com/04Shreya13/Stock_Movement_Context_Dashboard/blob/main/data/cleaned/prices.parquet"})
    if previous is not None:
        source("P0", "Previous available close", "prices", previous["date"], previous.get("id", "unavailable"), "close")
    source("C1", "Same-day peer prices", "prices", day,
           ", ".join(str(v) for v in same_day.get("id", same_day.index)), "same-day ranges and close changes")

    window = news_data[news_data["symbol"].eq(symbol)
                       & news_data["date"].between(day - pd.Timedelta(days=7), day)].sort_values("date", ascending=False)
    news_items = []
    for _, row in window.head(2).iterrows():
        ref = f"N{len(news_items)+1}"
        text = analyst_text(row.get("highlights"))
        points = summarize(text, 1)
        low_info_value = row.get("highlights_low_info", False)
        low_info = False if pd.isna(low_info_value) else bool(low_info_value)
        source(ref, "AI-written news summary", "news", row["date"], row.get("id", "unavailable"), "highlights")
        news_items.append({"ref": ref, "date": row["date"].strftime("%Y-%m-%d"),
                           "excerpt": points[0] if points else "", "text": text, "low_info": low_info})

    available = filing_data[filing_data["symbol"].eq(symbol) & filing_data["date"].le(day)].sort_values("date")
    filing = None
    annual = None
    if not available.empty:
        row = available.iloc[-1]
        source("F1", analyst_text(row["document_type"]) + " filing", "filings", row["date"], row.get("id", "unavailable"), "mda_content, risk_content")
        mda, risk = analyst_text(row.get("mda_content")), analyst_text(row.get("risk_content"))
        mda_points, risk_points = summarize(mda, 1), summarize(risk, 1)
        filing = {"ref": "F1", "type": analyst_text(row["document_type"]),
                  "date": row["date"].strftime("%Y-%m-%d"), "age_days": int((day-row["date"]).days),
                  "mda": mda_points[0] if mda_points else "", "risk": risk_points[0] if risk_points else "",
                  "text": mda + "\n\n" + risk}
        refers = row.get("risk_refers_to_10k", False)
        if row["document_type"] == "10-Q" and not pd.isna(refers) and bool(refers):
            annual_rows = available[available["document_type"].eq("10-K")]
            if not annual_rows.empty:
                annual_row = annual_rows.iloc[-1]
                source("F2", "Latest available annual risk context", "filings", annual_row["date"], annual_row.get("id", "unavailable"), "risk_content")
                annual_text = analyst_text(annual_row.get("risk_content"))
                annual_points = summarize(annual_text, 1)
                annual = {"ref": "F2", "date": annual_row["date"].strftime("%Y-%m-%d"),
                          "risk": annual_points[0] if annual_points else "", "text": annual_text}

    themes = [
        ("Trade & tariffs", r"tariff|trade policy|import|export restriction",
         "Was there a new trade-policy announcement before the price move, and how does it relate to the company's disclosed exposure?"),
        ("Earnings & guidance", r"earnings (?:release|report|results|beat|miss)|quarterly results|financial results|revenue (?:grew|increased|decreased|guidance)|(?:raised|lowered|updated|revised) (?:its )?guidance",
         "Was this a newly released earnings or guidance update, rather than a recap of older results? Verify the original release and its time."),
        ("AI & product developments", r"artificial intelligence|\bAI\b|chip|Blackwell|product launch",
         "Did the product or AI-related development precede the move, and did it add information beyond earlier disclosures?"),
        ("Regulation & litigation", r"regulat|antitrust|litigation|lawsuit",
         "Was a new regulatory or legal action announced, or was the reporting describing a previously disclosed risk?"),
        ("Supply chain & demand", r"supply chain|manufactur|demand|consumer spending",
         "Did fresh supply or demand information change the outlook relative to what management had already disclosed?"),
    ]
    leads = []
    for topic, pattern, question in themes:
        for item in news_items:
            if item["low_info"]:
                continue
            evidence = analyst_evidence(item["text"], pattern)
            if not evidence:
                continue
            filing_evidence, filing_ref = "", ""
            for context in [filing, annual]:
                if context:
                    filing_evidence = analyst_evidence(context["text"], pattern)
                    if filing_evidence:
                        filing_ref = context["ref"]
                        break
            leads.append({"topic": topic, "question": question,
                          "news_ref": item["ref"], "news_evidence": evidence,
                          "filing_ref": filing_ref, "filing_evidence": filing_evidence,
                          "status": "Unverified research lead"})
            break
        if len(leads) == 2:
            break

    follow_up = ["Verify the original reporting, event date, and publication time; the dataset summary date is not a publication timestamp."]
    if len(peer_flags) >= 4:
        follow_up.append(f"{len(peer_flags)} of {len(same_day)} dataset companies were flagged. Check index, sector, and macro news before attributing the move to this company.")
    else:
        follow_up.append("Check index, sector, and macro moves too; few co-flags do not establish a company-specific cause.")
    if filing and filing["age_days"] == 0:
        follow_up.append("Check the same-day filing's release time; it may have been published after trading.")
    elif filing:
        follow_up.append(f"Treat the {filing['age_days']}-day-old filing as background exposure, and check for a new announcement nearer the move.")
    else:
        follow_up.append("No filing on or before this date is available here. Obtain contemporaneous disclosures before drawing a connection.")

    cutoff = float(history["range_pct"].quantile({"Top 5%": .95, "Top 10%": .90}[threshold]))
    return {"symbol": symbol, "date": day.strftime("%Y-%m-%d"), "threshold": threshold,
            "price": {"close": float(price["close"]), "high": float(price["high"]), "low": float(price["low"]),
                      "range_pct": float(price["range_pct"]), "change_pct": None if pd.isna(price["day_change"]) else float(price["day_change"]),
                      "percentile": float(price["range_rank"]), "cutoff_pct": cutoff, "flagged": bool(price["flagged"])},
            "peers": {"flagged": peer_flags, "available": len(same_day)},
            "news_count": len(window), "same_day_news": bool(window["date"].eq(day).any()), "news": news_items,
            "filing": filing, "annual": annual, "leads": leads, "follow_up": follow_up, "sources": sources}


def analyst_markdown(brief):
    """Plain Markdown export with record IDs and dataset links."""
    p = brief["price"]
    change = "No previous close is available." if p["change_pct"] is None else f"Close change: {p['change_pct']:+.2f}% versus the previous available close. [P1] [P0]"
    lines = [f"# Stock Movement Analyst — {brief['symbol']} · {brief['date']}",
             "", "Calculated facts and selected historical dataset excerpts. Research leads are unverified; no causal conclusions are established.",
             "", "## What moved", f"- Close: ${p['close']:,.2f}; high: ${p['high']:,.2f}; low: ${p['low']:,.2f}. [P1]",
             f"- Intraday range: {p['range_pct']:.2f}%. {change}",
             f"- {brief['threshold']} cutoff: {p['cutoff_pct']:.2f}%. Selected day {'meets' if p['flagged'] else 'does not meet'} the threshold. Percentiles use the company's full available history before year filtering, so this is a retrospective screen. [H1]",
             f"- {len(brief['peers']['flagged'])}/{brief['peers']['available']} companies flagged that day: {', '.join(brief['peers']['flagged']) or 'none'}. [C1]",
             "", "## What was reported — source excerpts"]
    if not brief["news"]:
        lines.append("No news summaries are available in the selected-day-plus-prior-seven-calendar-day window.")
    elif not brief["same_day_news"]:
        lines.append("No same-day summary is available; these are earlier dataset summaries.")
    for item in brief["news"]:
        lines += [f"- Dataset summary {item['date']} [{item['ref']}]:", "> " + (item["excerpt"] or "No concise source excerpt is available.")]
    lines += ["", "## What management disclosed — background excerpts"]
    f = brief["filing"]
    if f:
        lines += [f"{f['type']} dated {f['date']} ({f['age_days']} calendar days before the selection). [F1]"]
        for label, text in [("MD&A", f["mda"]), ("Risks", f["risk"])]:
            lines += [f"{label}:", "> " + (text or "No concise excerpt available.")]
        if brief["annual"]:
            a = brief["annual"]
            lines += [f"Latest available annual risk context, {a['date']}. [F2]", "> " + (a["risk"] or "No concise annual risk excerpt available.")]
    else:
        lines.append("No filing on or before the selection is available.")
    lines += ["", "## Research leads — unverified"]
    if not brief["leads"]:
        lines.append("Insufficient concise news evidence to identify a topical lead. Review the full records.")
    for lead in brief["leads"]:
        refs = f"[{lead['news_ref']}]" + (f" [{lead['filing_ref']}]" if lead["filing_ref"] else "")
        lines += [f"### {lead['topic']}", lead["question"] + " " + refs,
                  "News evidence:", "> " + lead["news_evidence"]]
        if lead["filing_evidence"]:
            lines += ["Related filing evidence:", "> " + lead["filing_evidence"]]
    lines += ["", "## What to verify next"] + ["- " + item for item in brief["follow_up"]]
    lines += ["", "## Sources & limits",
              "Source links point to dataset tables, not original news articles or complete SEC documents. Each reference identifies the date, row ID, and fields. The brief samples at most two of the available daily news summaries. AI-written summaries may contain errors; news dates are aggregation dates, filing times are unknown, and benchmark/macro coverage is incomplete. No external verification was performed."]
    for item in brief["sources"]:
        lines.append(f"- **{item['ref']}** · {item['kind']} · {item['date']} · row {item['record_id']} · {item['field']} · [Dataset table]({item['url']})")
    lines += [f"[{item['ref']}]: {item['url']}" for item in brief["sources"]]
    lines += ["", "Data: The Fin AI / Herculean, CC BY 4.0, via the team's cleaned tables. This is historical research, not a prediction or investment recommendation."]
    return "\n\n".join(lines)



def period_rows(frame, year):
    return frame if year == "All years" else frame[frame["date"].dt.year.eq(year)]


def choose_day(value):
    st.session_state.active_day = str(value)[:10]


def choose_flagged_day():
    value = st.session_state.get("flagged_picker")
    if value is not None:
        choose_day(value)


def flagged_neighbors(flagged_dates, active_day):
    """Previous and next flagged dates in calendar order; never wrap."""
    previous = [value for value in flagged_dates if value < active_day]
    following = [value for value in flagged_dates if value > active_day]
    return (previous[-1] if previous else None,
            following[0] if following else None)


def choose_company(value):
    st.session_state.company = value


def select_chart(plot_key):
    points = st.session_state.get(plot_key, {}).get("selection", {}).get("points", [])
    if points:
        value = points[-1].get("customdata")
        if value:
            choose_day(value[0] if isinstance(value, (list, tuple)) else value)


def select_row(table_key, days):
    selected = st.session_state.get(table_key, {}).get("selection", {}).get("rows", [])
    if selected and selected[0] < len(days):
        choose_day(days[selected[0]])


def style_chart(fig, height=350):
    fig.update_layout(template="plotly_white", height=height, paper_bgcolor="rgba(0,0,0,0)",
                      plot_bgcolor="rgba(0,0,0,0)", font={"family": "Arial", "color": NAVY},
                      margin={"l": 12, "r": 12, "t": 18, "b": 12},
                      legend={"orientation": "h", "y": 1.12, "x": 0}, hovermode="x unified")
    fig.update_xaxes(showgrid=False)
    fig.update_yaxes(gridcolor="#e2e9e1", zeroline=False)
    return fig


def topics(text):
    labels = {"Trade & tariffs": r"tariff|trade policy", "Earnings": r"earnings|quarterly results",
              "AI & technology": r"artificial intelligence|\bAI\b|chip|Blackwell",
              "Regulation": r"regulat|antitrust|litigation", "Supply chain": r"supply chain|manufactur",
              "Demand": r"demand|consumer spending"}
    return [label for label, pattern in labels.items() if re.search(pattern, text, re.I)][:4]


try:
    with st.spinner("Preparing your research workspace…"):
        raw_prices, news, filings = load_data()
except Exception as error:
    st.error("Couldn't load the project data. Connect to the internet, or place prices.parquet, news.parquet, and filings.parquet in data/cleaned beside app.py.")
    with st.expander("Error details"):
        st.exception(error)
    st.stop()

with st.sidebar:
    st.markdown('<div class="rail-brand">↗ STOCK CONTEXT</div>', unsafe_allow_html=True)
    symbol = st.selectbox("Company", list(COMPANIES), key="company", format_func=lambda s: f"{COMPANIES[s]} · {s}", help="Applies to Company explorer. Select multiple stocks inside Compare companies.")
    years = sorted(raw_prices["date"].dt.year.unique().tolist(), reverse=True)
    year_col, threshold_col = st.columns(2)
    with year_col:
        year = st.selectbox("Year", ["All years"] + years, key="filter_year", index=1 + years.index(2025) if 2025 in years else 0)
    with threshold_col:
        threshold = st.selectbox("Flag unusual ranges", ["Top 5%", "Top 10%"], key="range_threshold", help="Each company's largest normalized daily ranges, measured over its full available history.")

prices = prepare_prices(raw_prices, threshold)
period = period_rows(prices, year)
rows = period[period["symbol"].eq(symbol)].copy()
if rows.empty:
    st.info("No records for this selection. Try another year.")
    st.stop()
history = prices[prices["symbol"].eq(symbol)]
flags = rows[rows["flagged"]].sort_values("range_pct", ascending=False)
context = (symbol, str(year), threshold)
dates = rows["date"].dt.strftime("%Y-%m-%d").tolist()
if st.session_state.get("context") != context:
    st.session_state.context = context
    choose_day((flags if not flags.empty else rows).iloc[0]["date"])
if st.session_state.get("active_day") not in dates:
    choose_day(rows.iloc[0]["date"])

st.markdown('<div class="app-heading"><h1>Stock Context</h1><span>Historical · Price movements · news · SEC filings</span></div>', unsafe_allow_html=True)

if st.session_state.get("main_tabs") not in ["Company explorer", "Compare companies"]:
    st.session_state.main_tabs = "Company explorer"
explorer, comparison = st.tabs(["Company explorer", "Compare companies"], key="main_tabs", on_change="rerun")

with explorer:
    biggest_range = rows.loc[rows["range_pct"].idxmax()]

    with st.sidebar:
        flagged_calendar = flags.sort_values("date")
        flagged_dates = flagged_calendar["date"].dt.strftime("%Y-%m-%d").tolist()
        flagged_ranges = dict(zip(flagged_dates, flagged_calendar["range_pct"]))
        active_flag = st.session_state.active_day if st.session_state.active_day in flagged_ranges else None
        st.session_state.flagged_picker = active_flag
        st.selectbox("Flagged day", flagged_dates, key="flagged_picker", index=None,
                     format_func=lambda value: f"{pd.Timestamp(value):%b %d, %Y} · {flagged_ranges[value]:.2f}% range",
                     placeholder="Choose a flagged day" if flagged_dates else "No flagged days in this period",
                     disabled=not flagged_dates, on_change=choose_flagged_day,
                     help="Only days meeting this company's selected threshold, in date order. The percentage is (high − low) ÷ close.")
        prev_flag, next_flag = flagged_neighbors(flagged_dates, st.session_state.active_day)
        prev_col, range_col, next_col = st.columns(3)
        prev_col.button("← Previous", key="previous_flag", on_click=choose_day,
                        args=(prev_flag,), disabled=prev_flag is None, width="stretch",
                        help="Go to the previous flagged day.")
        range_col.button("Widest", on_click=choose_day, args=(biggest_range["date"],),
                         disabled=not flagged_dates, width="stretch", help="Jump to the flagged day with the widest normalized range.")
        next_col.button("Next →", key="next_flag", on_click=choose_day,
                        args=(next_flag,), disabled=next_flag is None, width="stretch",
                        help="Go to the next flagged day.")
        if active_flag is not None:
            st.caption(f"Flagged day {flagged_dates.index(active_flag) + 1} of {len(flagged_dates)} · {threshold}")
        elif flagged_dates:
            st.caption(f"{len(flagged_dates)} flagged days available. Current chart day is not flagged.")
        view_col, focus_col = st.columns(2)
        with view_col:
            chart_mode = st.selectbox("Chart view", ["Close + daily range", "Candlesticks", "Daily range %"], format_func=lambda value: {"Close + daily range": "Close + range", "Candlesticks": "Candles", "Daily range %": "Range %"}[value])
        with focus_col:
            chart_window = st.selectbox("Focus", ["Selected period", "Nearby trading days"], format_func=lambda value: {"Selected period": "Full period", "Nearby trading days": "Nearby days"}[value])
        st.caption(f"Historical · {raw_prices['date'].min():%b %Y}–{raw_prices['date'].max():%b %Y}")
    day_string = st.session_state.active_day
    day = pd.Timestamp(day_string)
    selected = rows.loc[rows["date"].eq(day)].iloc[0]
    peers = prices[prices["date"].eq(day) & prices["flagged"]]["symbol"].tolist()
    co = len(peers)
    delta = selected["day_change"]
    nearby = news[news["symbol"].eq(symbol) & news["date"].between(day - pd.Timedelta(days=7), day)].sort_values("date", ascending=False)
    available = filings[filings["symbol"].eq(symbol) & filings["date"].le(day)]
    filing = None if available.empty else available.iloc[-1]
    percentile = float(selected["range_rank"])
    price_fact = f"{symbol} closed {delta:+.2f}% versus the previous available trading day." if pd.notna(delta) else "No previous trading-day close is available for this record."
    shared = f"{co} of 8 stocks met their own {threshold.lower()} threshold on this day."

    flag_label = f"Unusual range · {threshold}" if bool(selected["flagged"]) else "Below flag threshold"
    st.markdown(f'<div class="chart-heading"><div><h2>{COMPANIES[symbol]} <span>· {symbol}</span></h2></div><div class="selected-day"><strong>{day:%b %d, %Y}</strong><span>{flag_label}</span></div></div>', unsafe_allow_html=True)
    with st.container(height=500, border=True, key="focus-chart"):
        m1, m2, m3 = st.columns(3)
        m1.metric("Closing price", f"${selected['close']:,.2f}", f"{delta:+.2f}%" if pd.notna(delta) else None, help="Selected-day close. The percentage change compares it with the previous available trading-day close.")
        m2.metric("Daily range", f"{selected['range_pct']:.2f}%", f"${selected['high']-selected['low']:.2f}", delta_color="off", help="Intraday high minus low, divided by close. The dollar figure is high minus low.")
        m3.metric("Flagged", f"{co} / 8", help="Companies meeting their own selected range threshold on this day.")
        chart_rows = rows
        if chart_window == "Nearby trading days":
            loc = rows["date"].tolist().index(day)
            chart_rows = rows.iloc[max(0, loc-10):loc+11]
        x = chart_rows["date"]
        custom = [[d.strftime("%Y-%m-%d")] for d in x]
        y = chart_rows["range_pct"] if chart_mode == "Daily range %" else chart_rows["close"]
        fig = go.Figure()
        if chart_mode == "Candlesticks":
            fig.add_trace(go.Candlestick(x=x, open=chart_rows["open"], high=chart_rows["high"], low=chart_rows["low"], close=chart_rows["close"], name="OHLC", increasing_line_color=TEAL, decreasing_line_color="#bd6671"))
        else:
            if chart_mode == "Close + daily range":
                fig.add_trace(go.Scatter(x=x, y=chart_rows["high"], line={"width": 0}, showlegend=False, hoverinfo="skip"))
                fig.add_trace(go.Scatter(x=x, y=chart_rows["low"], fill="tonexty", fillcolor="rgba(22,129,111,.09)", line={"width": 0}, name="High–low band", hoverinfo="skip"))
            fig.add_trace(go.Scatter(x=x, y=y, customdata=custom, mode="lines+markers", marker={"size": 4}, name="Range %" if chart_mode == "Daily range %" else "Close", line={"color": TEAL, "width": 2}, hovertemplate="%{x|%b %d, %Y}<br>%{y:.2f}<extra></extra>"))
        marked = chart_rows[chart_rows["flagged"]]
        metric = "range_pct" if chart_mode == "Daily range %" else "close"
        fig.add_trace(go.Scatter(x=marked["date"], y=marked[metric], customdata=[[d.strftime("%Y-%m-%d"), float(r)] for d, r in zip(marked["date"], marked["range_pct"])], mode="markers", name="Flagged day", marker={"color": AMBER, "size": 11, "line": {"color": "white", "width": 1}}, hovertemplate="Flagged: %{x|%b %d, %Y}<br>Range: %{customdata[1]:.2f}%<extra></extra>"))
        fig.add_trace(go.Scatter(x=[day], y=[selected[metric]], customdata=[[day_string]], mode="markers", name="Your selection", marker={"color": NAVY, "size": 13, "line": {"color": "white", "width": 2}}))
        fig.add_vline(x=day.timestamp()*1000, line_dash="dot", line_color="#7c9790")
        fig.update_layout(clickmode="event+select", dragmode="pan", xaxis_rangeslider_visible=False, yaxis_title="Daily range (%)" if metric == "range_pct" else "Unadjusted price (USD)")
        style_chart(fig, 320)
        fig.update_layout(height=None, autosize=True, showlegend=False, margin={"l": 8, "r": 8, "t": 8, "b": 28})
        fig.update_xaxes(tickfont={"size": 10}, tickformat="%b %y", nticks=5, automargin=True)
        fig.update_yaxes(tickfont={"size": 10}, nticks=4, automargin=True)
        series_name = "Range %" if metric == "range_pct" else "Close"
        st.markdown(f'<div class="chart-legend" title="Click a point for its news and filings. Shading shows the daily high–low range."><span style="color:#16816f">━ {series_name}</span><span style="color:#cf8244">● Flagged</span><span style="color:#142d3b">● Selected</span></div>', unsafe_allow_html=True)
        plot_key = f"price-{symbol}-{year}-{threshold}-{chart_mode}-{chart_window}"
        st.plotly_chart(fig, width="stretch", height="stretch", theme=None, key=plot_key, on_select=lambda: select_chart(plot_key), selection_mode="points")

    st.subheader(f"Selected-day context · {day:%b %d, %Y}")
    with st.container(key="day-context"):
        summary_side, source_side = st.columns([1, 1.6], gap="medium")
        with summary_side:
            with st.container(border=True, key="day-summary"):
                st.markdown("#### Short summary")
                brief = build_analyst_brief(prices, news, filings, symbol, day, threshold)
                change_text = "No prior close available" if pd.isna(delta) else f"{delta:+.2f}% vs previous close"
                st.markdown("**Price move**")
                st.write(f"${selected['close']:,.2f} close · {change_text}. Intraday range: {selected['range_pct']:.2f}%.")
                st.markdown("**Shared movement**")
                st.write(f"{co} of {brief['peers']['available']} companies flagged. {symbol}'s {threshold} range cutoff is {brief['price']['cutoff_pct']:.2f}%.")
                if brief["news"]:
                    item = brief["news"][0]
                    st.markdown(f"**News context · {item['date']}**")
                    st.write(item["excerpt"] or "No concise excerpt available.")
                else:
                    st.caption("No news in the selected day and prior seven days.")
                if brief["filing"]:
                    item = brief["filing"]
                    st.caption(f"Latest filing: {item['type']} · {item['date']} · {item['age_days']} days old.")
                else:
                    st.caption("No filing on or before this date.")
                st.caption("Dataset excerpts require verification. Shared flags do not establish a common cause.")
                with st.expander("Source records"):
                    for source in brief["sources"]:
                        st.markdown(f"**{source['ref']}** · {source['kind']} · {source['date']} · row {source['record_id']} · [Dataset table]({source['url']})")
        with source_side:
            with st.container(border=True, key="day-sources"):
                st.markdown("#### News & SEC filings")
                nt, ft = st.tabs(["Company news", "SEC filing"])
                with nt:
                    st.caption("Selected day + prior seven calendar days. AI-written dataset summaries; verify original reporting.")
                    if nearby.empty:
                        st.info("No news records in this window.")
                    else:
                        news_dates = nearby["date"].dt.strftime("%Y-%m-%d").drop_duplicates().tolist()
                        news_day = st.selectbox("News summary date", news_dates, key=f"news-date-{symbol}-{day_string}",
                                                format_func=lambda value: f"{pd.Timestamp(value):%b %d, %Y}")
                        st.caption("Selected trading day" if news_day == day_string else "Earlier news in the selected window")
                        for _, item in nearby[nearby["date"].eq(pd.Timestamp(news_day))].iterrows():
                            text = analyst_text(item.get("highlights"))
                            badges = topics(text)
                            if badges:
                                st.markdown("".join(f'<span class="topic">{escape(t)}</span>' for t in badges), unsafe_allow_html=True)
                            show_summary(text, 2)
                            with st.expander("Read full dataset text"):
                                show_source_text(text)
                with ft:
                    with st.container(key="sec-content"):
                        if filing is None:
                            st.info("No filing on or before this day is available.")
                        else:
                            age = (day - filing["date"]).days
                            st.markdown(
                                f'<div class="filing-header"><h4>{escape(str(filing["document_type"]))} · {filing["date"]:%b %d, %Y}</h4>'
                                f'<p>Filed {age} calendar days before this trading day. Background context; same-day release times are unknown.</p></div>',
                                unsafe_allow_html=True,
                            )
                            if age == 0:
                                st.warning("Same-day filing: its release time relative to trading is unknown.")
                            st.markdown('<h5 class="sec-section-title">Performance & financial position</h5>', unsafe_allow_html=True)
                            show_summary(filing["mda_content"], 1)
                            st.markdown('<h5 class="sec-section-title">Risks management reported</h5>', unsafe_allow_html=True)
                            show_summary(filing["risk_content"], 1)
                            with st.expander("Read full MD&A and risk excerpts"):
                                st.markdown("**MD&A excerpt**")
                                show_source_text(filing["mda_content"])
                                st.divider()
                                st.markdown("**Risk excerpt**")
                                show_source_text(filing["risk_content"])
                            if bool(filing.get("risk_refers_to_10k", False)):
                                annual = available[available["document_type"].eq("10-K")]
                                st.caption("The quarterly risk section refers to an annual report.")
                                if not annual.empty:
                                    report = annual.iloc[-1]
                                    with st.expander(f"Annual risk context · {report['date']:%b %d, %Y}"):
                                        st.markdown("**Annual risk summary**")
                                        show_summary(report["risk_content"], 2)
                                        with st.expander("Read full annual risk excerpt"):
                                            show_source_text(report["risk_content"])
                                else:
                                    st.info("No earlier 10-K is available in this dataset.")


with comparison:
    
    st.subheader("Compare price performance")
    st.caption("Indexed to 100 at each company's first available close in the selected period. This is price performance, without dividends or corporate-action adjustments.")
    selected_companies = st.multiselect("Companies to compare", list(COMPANIES), default=["AAPL", "MSFT", "NVDA", "TSLA"])
    compare_fig = go.Figure()
    for index, ticker in enumerate(selected_companies):
        sample = period[period["symbol"].eq(ticker)]
        if not sample.empty:
            compare_fig.add_trace(go.Scatter(x=sample["date"], y=sample["close"] / sample.iloc[0]["close"] * 100, name=ticker, line={"color": COLORS[index % len(COLORS)], "width": 2.5}))
    compare_fig.add_hline(y=100, line_dash="dot", line_color="#9aaba3")
    compare_fig.update_layout(yaxis_title="First available close = 100")
    if selected_companies:
        st.plotly_chart(style_chart(compare_fig, 410), width="stretch", theme=None)
    else:
        st.info("Choose at least one company to compare.")
    comparison_dates = sorted(period["date"].dt.strftime("%Y-%m-%d").unique().tolist())
    co_context = (str(year), symbol, day_string)
    if st.session_state.get("co_context") != co_context or st.session_state.get("coflag_day") not in comparison_dates:
        st.session_state.co_context = co_context
        st.session_state.coflag_day = day_string if day_string in comparison_dates else comparison_dates[-1]
    co_day = pd.Timestamp(st.selectbox("Co-flagging date", comparison_dates, key="coflag_day", format_func=lambda d: pd.Timestamp(d).strftime("%b %d, %Y"), label_visibility="collapsed"))
    co_left, summary_right = st.columns(2, gap="medium")
    with co_left:
        with st.container(border=True, key="coflag-panel"):
            coflags = coflagging_rows(prices, co_day, threshold)
            flagged_count = int(coflags["Status"].eq("Flagged").sum())
            available_count = int(coflags["Daily range %"].notna().sum())
            st.markdown("#### Co-flagging")
            st.markdown(f"**{flagged_count}/{available_count} flagged · {co_day:%b %d, %Y}**")
            st.caption(f"{threshold} · Daily range vs company cutoff · {symbol} outlined")
            co_chart, co_table = st.tabs(["Co-flagging chart", "Co-flagging table"])
            with co_chart:
                st.markdown(coflagging_markup(coflags, symbol), unsafe_allow_html=True)
            with co_table:
                st.markdown(coflagging_markup(coflags, symbol, chart=False), unsafe_allow_html=True)
            st.download_button("Export co-flagging table", coflags.to_csv(index=False), f"coflagging-{co_day:%Y-%m-%d}.csv", "text/csv")
            if available_count < len(COMPANIES):
                st.caption(f"{len(COMPANIES) - available_count} companies have no price record for this day and are excluded from the count and chart.")
            st.caption("Range = (high − low) ÷ close. Hover a bar for its cutoff and status. Shared flags do not establish a common cause.")

    with summary_right:
        with st.container(border=True, key="summary-panel"):
            st.markdown("#### Company summary")
            st.caption(f"All eight companies · {year} · {threshold} · Period overview")
            summary_rows = []
            for ticker, company_name in COMPANIES.items():
                sample = period[period["symbol"].eq(ticker)].sort_values("date")
                if not sample.empty:
                    summary_rows.append({"Company": company_name, "Ticker": ticker,
                                         "Last close": float(sample.iloc[-1]["close"]),
                                         "Change over period": float((sample.iloc[-1]["close"] / sample.iloc[0]["close"] - 1) * 100),
                                         "Flagged days": int(sample["flagged"].sum()),
                                         "Largest daily range": float(sample["range_pct"].max()),
                                         "Trading days": len(sample)})
            st.dataframe(pd.DataFrame(summary_rows), hide_index=True, width="stretch", height=275, row_height=29, key="company_summary",
                         column_order=["Ticker", "Last close", "Change over period", "Flagged days", "Largest daily range"],
                         column_config={"Ticker": st.column_config.TextColumn(width=52), "Flagged days": st.column_config.NumberColumn("Flags", width=45), "Last close": st.column_config.NumberColumn("Close", format="$%.2f", width=68),
                                        "Change over period": st.column_config.NumberColumn("Period Δ", format="%+.2f%%", width=68),
                                        "Largest daily range": st.column_config.NumberColumn("Max %", format="%.2f%%", width=66)})
            st.caption("Period Δ uses first/last closes; flags use full history. Download the full table for company names and trading-day counts.")
            st.download_button("Export company summary", pd.DataFrame(summary_rows).to_csv(index=False), "company-summary.csv", "text/csv")


    st.subheader("Monthly price changes")
    monthly = period.assign(month=period["date"].dt.strftime("%Y-%m")).groupby(["symbol", "month"])["close"].agg(["first", "last"])
    monthly["change"] = (monthly["last"] / monthly["first"] - 1) * 100
    matrix = monthly["change"].unstack("month").reindex(list(COMPANIES))
    heat = go.Figure(go.Heatmap(z=matrix.values, x=matrix.columns.tolist(), y=matrix.index.tolist(), colorscale=[[0, "#bf7079"], [.5, "#f5f6ee"], [1, "#228c75"]], zmid=0, texttemplate="%{z:+.1f}%", textfont={"size": 11}, hovertemplate="%{y} · %{x}<br>Within-month price change: %{z:+.2f}%<extra></extra>", colorbar={"title": "%"}))
    heat.update_layout(xaxis={"type": "category"}, yaxis={"autorange": "reversed"})
    st.plotly_chart(style_chart(heat, 370), width="stretch", theme=None)
    st.caption("Each cell compares the first and last available trading-day close within that month. It excludes the move from the previous month's last close; partial months use available records only.")

st.divider()
st.caption("STOCK CONTEXT / Historical research using The Fin AI / Herculean (CC BY 4.0), via the team's cleaned tables. Prices are unadjusted. SEC content is excerpted. No price predictions or investment recommendations.")

with st.expander("About the data & how to use this dashboard"):
    st.markdown("**How to explore**")
    st.write("Choose a company, year, and flagged day in the left panel. Use Previous, Widest, and Next to navigate flagged days, or click a chart point. Read its news and SEC filing below. The short summary and news/SEC sources sit side by side beneath the graph. Compare companies includes the period summary for all eight stocks.")
    st.markdown("**Data & methodology**")
    st.caption("Range = (high − low) ÷ close × 100. Thresholds use each company's full history before year filtering. Close changes use the previous available trading day, including a prior year. Prices are unadjusted OHLC. News is AI-written and may contain errors. Takeaways select source sentences automatically. Filings match on or before the selected day; same-day release times are unknown. Related events and co-flags do not establish causation. Coverage boundaries may be partial. No live market feed is connected.")
    st.markdown("[Dataset · CC BY 4.0](https://huggingface.co/datasets/TheFinAI/Herculean) · [Cleaned source](https://github.com/04Shreya13/Stock_Movement_Context_Dashboard)")
