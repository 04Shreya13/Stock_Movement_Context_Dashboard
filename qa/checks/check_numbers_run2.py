"""Independent check of the numbers added in Haley's design (dashboard-qa Run 2).

Recalculates from data/cleaned/ with plain pandas only. It does NOT import
anything from src/dso576_python, so it checks the project's code from outside.
Prints the values the dashboard should show, for comparison in the report.

Run from the project root:
    uv run python qa/checks/check_numbers_run2.py
"""
import pandas as pd

prices = pd.read_parquet("data/cleaned/prices.parquet")
prices["date"] = pd.to_datetime(prices["date"]).dt.normalize()
prices = prices.sort_values(["symbol", "date"]).reset_index(drop=True)
prices["range"] = (prices["high"] - prices["low"]) / prices["close"]


def row(symbol, date):
    return prices[(prices["symbol"] == symbol) & (prices["date"] == pd.Timestamp(date))].iloc[0]


# 1. Change vs previous close, worked by hand from adjusted closes
print("Change vs previous close (adjusted close)")
for symbol, date in [("AAPL", "2025-04-09"), ("AAPL", "2025-04-10"), ("TSLA", "2024-12-18"), ("NVDA", "2026-01-02")]:
    one = prices[prices["symbol"] == symbol].reset_index(drop=True)
    i = one.index[one["date"] == pd.Timestamp(date)][0]
    change = one.loc[i, "adj_close"] / one.loc[i - 1, "adj_close"] - 1
    print(f"  {symbol} {date}: close ${one.loc[i, 'close']:.2f}, change {change * 100:+.2f}%, "
          f"range {one.loc[i, 'range'] * 100:.2f}%, high-low ${one.loc[i, 'high'] - one.loc[i, 'low']:.2f}")

# 2. Flag cutoff: each company's 95th-percentile daily range over the full history
print("\nFlag cutoff per company (95th percentile, linear)")
cutoffs = prices.groupby("symbol")["range"].quantile(0.95)
for symbol, value in cutoffs.items():
    print(f"  {symbol}: {value * 100:.2f}%")

# 3. Stocks flagged on a date, and each stock's range that day (co-flagging chart)
flags = prices["range"] >= prices["symbol"].map(cutoffs)
prices["flag"] = flags
print("\nCo-flagging on 2025-04-09")
day = prices[prices["date"] == pd.Timestamp("2025-04-09")]
print(f"  {int(day['flag'].sum())}/{len(day)} flagged")
for _, r in day.iterrows():
    print(f"  {r['symbol']}: range {r['range'] * 100:.2f}%, cutoff {cutoffs[r['symbol']] * 100:.2f}%, "
          f"{'Flagged' if r['flag'] else 'Below threshold'}")

# 4. Flagged days per company in 2025 (sidebar caption "Flagged day N of M")
print("\nFlagged days in 2025:", prices[prices["flag"] & (prices["date"].dt.year == 2025)].groupby("symbol").size().to_dict())

# 5. Period change in 2025 and last close (company summary)
print("\nCompany summary, 2025 (first to last adjusted close)")
year = prices[prices["date"].dt.year == 2025]
for symbol, one in year.groupby("symbol"):
    change = one["adj_close"].iloc[-1] / one["adj_close"].iloc[0] - 1
    print(f"  {symbol}: close ${one['close'].iloc[-1]:.2f}, period {change * 100:+.2f}%, "
          f"flags {int(one['flag'].sum())}, max {one['range'].max() * 100:.2f}%")

# 6. Monthly change: first to last adjusted close within each month
print("\nMonthly change (first to last adjusted close in the month)")
for symbol, month in [("AAPL", "2025-04"), ("TSLA", "2025-09"), ("NVDA", "2025-05"), ("GOOGL", "2025-02")]:
    one = prices[(prices["symbol"] == symbol) & (prices["date"].dt.strftime("%Y-%m") == month)]
    change = one["adj_close"].iloc[-1] / one["adj_close"].iloc[0] - 1
    print(f"  {symbol} {month}: {change * 100:+.1f}%")

# 7. Indexed price: TSLA in 2025, last day vs first day = 100
tsla = year[year["symbol"] == "TSLA"]
print(f"\nTSLA 2025 indexed price on its last day: {tsla['adj_close'].iloc[-1] / tsla['adj_close'].iloc[0] * 100:.2f}")
