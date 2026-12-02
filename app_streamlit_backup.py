from pathlib import Path
import re

import pandas as pd
import plotly.graph_objects as go
import streamlit as st


st.set_page_config(
    page_title="Stock Context",
    page_icon="📈",
    layout="wide",
)

# Colors and compact research-workspace styling.
COLORS = {"price": "#008a78", "flag": "#d7894d", "selected": "#172f39"}
st.markdown("""
<style>
.stApp {background:#f4f7f4; color:#17313d; color-scheme:light;}
.block-container {max-width:1600px; padding:2rem 2.8rem 3rem;}
header[data-testid="stHeader"] {background:transparent;}
[data-testid="stSidebar"] {background:#172e38; min-width:205px; max-width:205px;}
[data-testid="stSidebar"] * {color:#d3e8e8;}
[data-testid="stSidebar"] .stButton button {background:#29434e; color:white; border:0; width:100%; text-align:left;}
h1,h2,h3 {color:#15303c; letter-spacing:-.035em;}
h1 {font-size:1.9rem; padding-bottom:.25rem;}
h3 {font-size:1.05rem;}
[data-testid="stCaptionContainer"] {color:#7d8d95; font-size:.78rem;}
[data-testid="stMetricValue"] {font-size:1.75rem; color:#17313d;}
[data-testid="stMetricLabel"] {font-size:.75rem; color:#7b8e96;}
[data-testid="stVerticalBlockBorderWrapper"] {background:white; border-radius:7px;}
[data-baseweb="select"] > div {background:white; border-color:#d2dddd; border-radius:5px;}
[data-testid="stSelectbox"] label {font-size:.72rem; letter-spacing:.08em;}
[data-testid="stButton"] button, [data-testid="stDownloadButton"] button {border:1px solid #cfdddd; background:white; color:#174957; border-radius:5px; font-size:.78rem;}
[data-baseweb="tab-highlight"] {background:#008a78;}
button[data-baseweb="tab"] {font-size:.8rem;}
[data-testid="stAlert"] {background:#eaf0e6; border:1px solid #d4dfcd; border-radius:5px; font-size:.78rem;}
.brand-label {font-size:.65rem; font-weight:600; letter-spacing:.18em; color:#738893; margin:0 0 .6rem;}
.company-card {border:1px solid #d9e1e1; border-radius:6px; background:white; padding:13px 10px; min-height:104px;}
.company-card.active {border:2px solid #008a78; background:#eef6f1; padding:12px 9px;}
.company-card .ticker {font-size:.7rem; font-weight:700; color:#173b49;}
.company-card .name {font-size:.65rem; color:#819097; margin:4px 0 9px;}
.company-card .price {font-size:1rem; color:#173b49;}
.company-card .count {font-size:.62rem; color:#819097; margin-top:5px;}
.workspace-note {background:#eaf0e6; border:1px solid #d4dfcd; padding:12px 15px; border-radius:5px; color:#617881; font-size:.75rem; margin:1rem 0;}
a {color:#008a78;}
@media(max-width:900px) {.block-container {padding:1.4rem 1rem;} .company-card {padding:8px;}}
</style>
""", unsafe_allow_html=True)

DATA_URL = (
    "https://raw.githubusercontent.com/04Shreya13/"
    "Stock_Movement_Context_Dashboard/main/data/cleaned/"
)

COMPANIES = {
    "AAPL": "Apple",
    "ADBE": "Adobe",
    "AMZN": "Amazon",
    "GOOGL": "Alphabet",
    "META": "Meta",
    "MSFT": "Microsoft",
    "NVDA": "NVIDIA",
    "TSLA": "Tesla",
}


# Load local data if available; otherwise download public project data.
@st.cache_data(ttl=86400)
def load_data():
    tables = []

    for name in ("prices", "news", "filings"):
        local = (
            Path(__file__).resolve().parent
            / "data"
            / "cleaned"
            / f"{name}.parquet"
        )

        source = local if local.exists() else DATA_URL + f"{name}.parquet"
        table = pd.read_parquet(source)
        table["date"] = pd.to_datetime(table["date"]).dt.normalize()

        tables.append(
            table.sort_values(["symbol", "date"]).reset_index(drop=True)
        )

    return tables


# Select short, relevant source sentences without creating new claims.
def summarize(text, count=3):
    candidates = []

    for paragraph in re.split(r"\n\s*\n", str(text or "")):
        paragraph = re.sub(r"\s+", " ", paragraph).strip()

        for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z])", paragraph):
            sentence = sentence.lstrip("-• ")

            if not 12 <= len(sentence.split()) <= 65:
                continue

            if not sentence.endswith((".", "!", "?")):
                continue

            if re.search(
                r"forward.looking|following table|incorporated by reference"
                r"|read in conjunction|no obligation",
                sentence,
                re.I,
            ):
                continue

            score = len(
                re.findall(
                    r"revenue|sales|margin|cash|demand|tariff|risk"
                    r"|growth|regulat|earnings|shares|stock",
                    sentence,
                    re.I,
                )
            )

            score += 2 * bool(
                re.search(
                    r"increased|decreased|announced|raised"
                    r"|repurchased|rallied|declined",
                    sentence,
                    re.I,
                )
            )

            score += bool(
                re.search(r"\$|billion|million|\d%", sentence)
            )

            score -= 3 * bool(
                re.search(
                    r"historically|seasonal holiday",
                    sentence,
                    re.I,
                )
            )

            candidates.append((score, sentence))

    chosen = []
    seen = []

    for _, sentence in sorted(candidates, key=lambda item: -item[0]):
        words = set(re.findall(r"[a-z]{4,}", sentence.lower()))

        duplicate = any(
            len(words & previous)
            / max(1, len(words | previous)) > 0.45
            for previous in seen
        )

        if duplicate:
            continue

        chosen.append(sentence)
        seen.append(words)

        if len(chosen) == count:
            break

    return chosen


def show_summary(text, count=3):
    points = summarize(text, count)

    if not points:
        st.caption("Read the full source text below.")

    for point in points:
        st.write("• " + point)


try:
    with st.spinner("Loading historical prices, news, and filings…"):
        prices, news, filings = load_data()
except Exception as error:
    st.error(
        "Could not load the data. Check your internet connection, "
        "or place the three Parquet files in data/cleaned beside app.py."
    )
    st.exception(error)
    st.stop()


if "shortlist" not in st.session_state:
    st.session_state.shortlist = {}
with st.sidebar:
    st.markdown("### ↗ STOCK CONTEXT")
    st.write("")
    st.caption("RESEARCH WORKSPACE")
    st.markdown('[▣ Movement explorer](#movement-explorer)')
    st.markdown(f"[☆ Review shortlist · {len(st.session_state.shortlist)}](#review-shortlist)")
    st.write("")
    st.caption("Historical dataset")
    st.caption("Dec 2024 – Mar 2026")
    st.markdown("[Data & methodology](#data-methodology)")

heading, export = st.columns([5, 1])
with heading:
    st.markdown('<div class="brand-label">MEGA-8 / MOVEMENT RESEARCH</div>', unsafe_allow_html=True)
    st.title("Every movement has context.")
    st.caption("Explore price fluctuations alongside company news and SEC filings.")
with export:
    st.download_button("↓ Export shortlist", pd.DataFrame(st.session_state.shortlist.values()).to_csv(index=False),
                       "stock-context-shortlist.csv", "text/csv", key="header-export")
st.markdown('<div class="workspace-note"><b>• &nbsp; Historical research workspace</b> · Real records from the team’s cleaned Herculean dataset. News highlights are AI summaries. Context suggests leads for review; it does not establish causation.</div>', unsafe_allow_html=True)

company_filter, year_filter, threshold_filter, explanation = st.columns([2, 2, 2, 1])
with company_filter:
    symbol = st.selectbox("Company", list(COMPANIES),
                          format_func=lambda s: f"{COMPANIES[s]} ({s})", key="company")
with year_filter:
    years = sorted(prices["date"].dt.year.unique().tolist(), reverse=True)
    default_year = 1 + years.index(2025) if 2025 in years else 0
    year = st.selectbox("Year", ["All years"] + years, index=default_year)
with threshold_filter:
    threshold = st.selectbox("Unusual range", ["Top 5%", "Top 10%", "All trading days"])
with explanation:
    st.caption("Range = (high − low) ÷ close")
    st.caption("Threshold uses each company’s full history")
st.divider()

# Calculate unusually wide daily ranges.
prices = prices.copy()

prices["range_pct"] = (
    (prices["high"] - prices["low"]) / prices["close"] * 100
)

quantile = {
    "Top 5%": 0.95,
    "Top 10%": 0.90,
}.get(threshold)

if quantile is None:
    prices["flagged"] = True
else:
    cutoffs = prices.groupby("symbol")["range_pct"].transform(
        lambda values: values.quantile(quantile)
    )
    prices["flagged"] = prices["range_pct"] >= cutoffs - 1e-10

coflags = prices.groupby("date")["flagged"].sum()

rows = prices[prices["symbol"].eq(symbol)].copy()

if year != "All years":
    rows = rows[rows["date"].dt.year.eq(year)]

if rows.empty:
    st.warning("No price records for this company and year.")
    st.stop()

flags = rows[rows["flagged"]].sort_values(
    "range_pct",
    ascending=False,
)


# Compact overview cards across all eight companies.
period_prices = prices if year == "All years" else prices.loc[prices["date"].dt.year.eq(year)]
for col, (ticker, company) in zip(st.columns(8), COMPANIES.items()):
    stock = period_prices.loc[period_prices["symbol"].eq(ticker)]
    with col:
        if not stock.empty:
            active = " active" if ticker == symbol else ""
            st.markdown(f'<div class="company-card{active}"><div class="ticker">{ticker}</div><div class="name">{company}</div><div class="price">${stock.iloc[-1]["close"]:,.2f}</div><div class="count">{int(stock["flagged"].sum())} flagged days</div></div>', unsafe_allow_html=True)

st.write("")
st.markdown('<div id="movement-explorer" class="brand-label">01 / PRICE MOVEMENT</div>', unsafe_allow_html=True)
title_col, coverage_col = st.columns([2, 1])
with title_col:
    st.subheader(f"{COMPANIES[symbol]} · {symbol}")
with coverage_col:
    st.caption(f"{rows['date'].min():%b %d, %Y} – {rows['date'].max():%b %d, %Y} · {len(rows)} trading days")

# Preserve date selection across reruns, with a fresh default for each filter set.
options = rows["date"].sort_values(ascending=False).tolist()
day_key = f"day-{symbol}-{year}-{threshold}"
chart_panel = st.container(border=True)
with chart_panel:
    metric_col, range_col, peer_col, date_col = st.columns([1.1, 1, 1, 2])
    with date_col:
        day = st.selectbox("Inspect a trading day", options, format_func=lambda d: d.strftime("%b %d, %Y"), key=day_key)
        chart_mode = st.radio("Chart measure", ["Close price", "Daily range %"], horizontal=True, label_visibility="collapsed")
    selected = rows.loc[rows["date"].eq(day)].iloc[0]
    metric_col.metric("Selected day close", f"${selected['close']:,.2f}")
    metric_col.caption(f"{day:%b %d, %Y}")
    range_col.metric("Daily range", f"{selected['range_pct']:.2f}%")
    peer_col.metric("Companies flagged that day", f"{int(coflags.loc[day])} / 8")
value_column = "close" if chart_mode == "Close price" else "range_pct"

# Interactive price chart
fig = go.Figure()

fig.add_trace(
    go.Scatter(
        x=rows["date"],
        y=rows[value_column],
        name=chart_mode,
        fill="tozeroy", fillcolor="rgba(0,138,120,0.07)",
        line={"color": COLORS["price"], "width": 1.8},
    )
)

fig.add_trace(
    go.Scatter(
        x=flags["date"],
        y=flags[value_column],
        mode="markers",
        name="Flagged day",
        marker={"color": COLORS["flag"], "size": 8, "line": {"color": "white", "width": 1}},
    )
)

fig.add_trace(
    go.Scatter(
        x=[day],
        y=[selected[value_column]],
        mode="markers",
        name="Selected day",
        marker={"color": COLORS["selected"], "size": 9, "symbol": "circle", "line": {"color": "white", "width": 2}},
    )
)

fig.update_layout(
    template="plotly_white",
    height=300,
    paper_bgcolor="rgba(0,0,0,0)",
    plot_bgcolor="#ffffff",
    font={"color": "#7c9198", "family": "Arial, sans-serif", "size": 11},
    hovermode="x unified",
    yaxis_title="Closing price (USD)" if chart_mode == "Close price" else "Daily range (%)",
    margin={"l": 20, "r": 20, "t": 20, "b": 20},
    legend={"orientation": "h", "y": 1.12, "x": 0},
)
fig.update_xaxes(gridcolor="#edf0f7", showline=False)
fig.update_yaxes(gridcolor="#edf0f7", zeroline=False)

fig.add_vline(x=day.timestamp() * 1000, line_dash="dot", line_color="#92aaa9", line_width=1)
fig.update_yaxes(rangemode="normal")
plot_min, plot_max = rows[value_column].min(), rows[value_column].max()
plot_padding = max((plot_max - plot_min) * 0.15, 1)
fig.update_yaxes(range=[max(0, plot_min - plot_padding), plot_max + plot_padding])
with chart_panel:
    st.plotly_chart(fig, width="stretch")
    st.caption("Choose a trading day above to inspect its context. Hover over the chart for prices and dates.")


st.divider()
left, right = st.columns([1, 1.65], gap="large")

with left, st.container(border=True):
    st.markdown('<div class="brand-label">02 / FIND A MOVEMENT</div>', unsafe_allow_html=True)
    st.subheader("Days to investigate")
    st.caption("Largest daily range first")

    if flags.empty:
        st.info(
            "No flagged days in this year. "
            "Choose another year or widen the threshold."
        )

    table = flags[
        ["date", "close", "high", "low", "range_pct"]
    ].copy()

    table["date"] = table["date"].dt.strftime("%Y-%m-%d")

    st.dataframe(
        table.round(2),
        height=420,
        column_config={"date": "Date", "close": st.column_config.NumberColumn("Close", format="$%.2f"), "high": "High", "low": "Low", "range_pct": st.column_config.NumberColumn("Range %", format="%.2f%%")},
        hide_index=True,
        width="stretch",
    )


with right, st.container(border=True):
    st.markdown('<div class="brand-label">03 / CONNECT THE CONTEXT</div>', unsafe_allow_html=True)
    st.subheader(f"{symbol} · {day:%b %d, %Y}")

    st.write(
        f"High: **${selected['high']:.2f}** · "
        f"Low: **${selected['low']:.2f}** · "
        f"Daily range: **{selected['range_pct']:.2f}%**"
    )

    peers = prices.loc[
        prices["date"].eq(day) & prices["flagged"],
        "symbol",
    ].tolist()

    st.caption(
        f"Companies meeting the threshold that day: "
        f"{int(coflags.loc[day])}/8 · "
        f"{', '.join(peers) or 'None'}"
    )

    news_tab, filing_tab = st.tabs(
        ["Nearby news", "SEC filings"]
    )

    with news_tab:
        st.caption(
            "Selected day and previous seven calendar days. "
            "Takeaways select source sentences automatically."
        )

        nearby = news[
            news["symbol"].eq(symbol)
            & news["date"].between(
                day - pd.Timedelta(days=7),
                day,
            )
        ].sort_values("date", ascending=False)

        if nearby.empty:
            st.info("No news records for this window.")

        for _, item in nearby.iterrows():
            st.markdown(f"**{item['date']:%b %d, %Y}**")

            text = str(item.get("highlights", "") or "")
            show_summary(text)

            with st.expander(
                f"Read full dataset summary · {item['date']:%b %d}"
            ):
                st.text(text)

    with filing_tab:
        available = filings[
            filings["symbol"].eq(symbol)
            & filings["date"].le(day)
        ]

        if available.empty:
            st.info(
                "No filing available on or before the selected date."
            )
        else:
            filing = available.iloc[-1]

            st.write(
                f"**{filing['document_type']} · "
                f"Filed {filing['date']:%b %d, %Y}**"
            )

            st.caption(
                "Extractive highlights from the latest available "
                "filing. Full excerpts remain below."
            )

            if filing["date"] == day:
                st.warning(
                    "Same-day filing: its release time "
                    "relative to trading is unknown."
                )

            sections = [
                ("mda_content", "Performance & financial position"),
                ("risk_content", "Reported risks"),
            ]

            for field, title in sections:
                text = str(filing.get(field, "") or "")

                st.markdown(f"**{title}**")
                show_summary(text)

                with st.expander(
                    f"Read full {title.lower()} excerpt"
                ):
                    st.text(text)

            if bool(filing.get("risk_refers_to_10k", False)):
                annual = available[
                    available["document_type"].eq("10-K")
                ]

                st.caption(
                    "This quarterly risk section refers "
                    "to an annual report."
                )

                if not annual.empty:
                    report = annual.iloc[-1]

                    st.markdown(
                        f"**Annual risk context · "
                        f"{report['date']:%b %d, %Y}**"
                    )

                    show_summary(report["risk_content"])

                    with st.expander(
                        "Read full annual risk excerpt"
                    ):
                        st.text(report["risk_content"])
                else:
                    st.info(
                        "No earlier 10-K is available "
                        "in the dataset."
                    )


# Save and export movements for review.
st.divider()
st.subheader("Review shortlist")
st.caption(
    "Saved for this session. Export a CSV to retain your shortlist."
)

if "shortlist" not in st.session_state:
    st.session_state.shortlist = {}

key = f"{symbol}|{day:%Y-%m-%d}"

if st.button("Save selected day to shortlist"):
    st.session_state.shortlist[key] = {
        "symbol": symbol,
        "date": day.strftime("%Y-%m-%d"),
        "close": round(float(selected["close"]), 2),
        "daily_range_pct": round(
            float(selected["range_pct"]), 2
        ),
    }

if st.session_state.shortlist:
    shortlist = pd.DataFrame(
        st.session_state.shortlist.values()
    )

    st.dataframe(
        shortlist,
        hide_index=True,
        width="stretch",
    )

    st.download_button(
        "Export shortlist CSV",
        shortlist.to_csv(index=False),
        "stock-context-shortlist.csv",
        "text/csv",
    )

    remove = st.selectbox(
        "Remove a saved movement",
        list(st.session_state.shortlist),
    )

    if st.button("Remove selected saved movement"):
        del st.session_state.shortlist[remove]
        st.rerun()
else:
    st.caption("No movements saved yet.")


st.markdown('<div id="data-methodology"></div>', unsafe_allow_html=True)
st.caption(
    "Source: The Fin AI / Herculean (CC BY 4.0), "
    "via the team's cleaned historical tables. "
    "Filing dates can precede the price window. "
    "No live market feed is connected."
)

st.markdown(
    "[Cleaned project data]"
    "(https://github.com/04Shreya13/Stock_Movement_Context_Dashboard)"
    " · [Herculean dataset]"
    "(https://huggingface.co/datasets/TheFinAI/Herculean)"
)
