"""Independent number check for the dashboard-qa skill (Rule 6).

This script recalculates key dashboard numbers straight from the cleaned
data, using plain pandas only. It does NOT import anything from
src/dso576_python, so it is a separate check of the project's own code.

Run from the project root:
    uv run python qa/checks/check_numbers.py
"""
import pandas as pd

prices = pd.read_parquet("data/cleaned/prices.parquet")
context = pd.read_parquet("data/cleaned/price_context.parquet")
prices["date"] = pd.to_datetime(prices["date"]).dt.normalize()
context["date"] = pd.to_datetime(context["date"]).dt.normalize()


# ---------- Check (a): one day's daily range ----------
# Daily range = (high - low) / close, worked out by hand from the raw columns.
def daily_range(symbol, date):
    row = prices[(prices["symbol"] == symbol) & (prices["date"] == pd.Timestamp(date))].iloc[0]
    return (row["high"] - row["low"]) / row["close"], row


print("Check (a): daily range for chosen days")
for symbol, date in [("AAPL", "2025-04-09"), ("TSLA", "2024-12-18"), ("NVDA", "2026-03-31")]:
    value, row = daily_range(symbol, date)
    print(f"  {symbol} {date}: high {row['high']:.2f}, low {row['low']:.2f}, close {row['close']:.2f}"
          f" -> range {value * 100:.2f}%")


# ---------- Check (b): flag count per company ----------
# BUILD_SPEC.md: "a day is flagged when daily_range_pct = (high - low) / close is
# at or above that company's 95th percentile over the full range."
# So each company gets its own cutoff, computed over ALL its days (not one period).
print("\nCheck (b): flagged days per company (95th percentile, linear, >=)")
my_flags = []
for symbol in sorted(prices["symbol"].unique()):
    one = prices[prices["symbol"] == symbol].copy()
    one["my_range"] = (one["high"] - one["low"]) / one["close"]
    cutoff = one["my_range"].quantile(0.95)  # pandas default = linear interpolation
    one["my_flag"] = one["my_range"] >= cutoff
    my_flags.append(one[["symbol", "date", "my_range", "my_flag"]])
    print(f"  {symbol}: {len(one)} trading days, cutoff {cutoff * 100:.2f}%, flagged {one['my_flag'].sum()}")
my_flags = pd.concat(my_flags)
print(f"  Total flagged: {my_flags['my_flag'].sum()}")

# Compare with the stored flags the dashboard is built from
merged = my_flags.merge(context[["symbol", "date", "is_flagged", "daily_range_pct"]], on=["symbol", "date"])
print(f"  Rows compared with price_context: {len(merged)}")
print(f"  Flag disagreements: {(merged['my_flag'] != merged['is_flagged']).sum()}")
print(f"  Largest range difference: {(merged['my_range'] - merged['daily_range_pct']).abs().max()}")


# ---------- Extra: flagged days per company in each period ----------
# The dashboard's period dropdown only filters; it must not change the cutoff.
print("\nFlagged days per company by period (cutoff from the full range)")
my_flags["year"] = my_flags["date"].dt.year
table = my_flags[my_flags["my_flag"]].groupby(["symbol", "year"]).size().unstack(fill_value=0)
print(table.to_string())


# ---------- Extra: how many of the 8 stocks were flagged on a date ----------
print("\nStocks flagged on chosen dates")
for date in ["2025-04-09", "2024-12-18", "2025-08-01"]:
    on_date = my_flags[my_flags["date"] == pd.Timestamp(date)]
    print(f"  {date}: {on_date['my_flag'].sum()} of {len(on_date)}")


# ---------- Extra: change over the full range (adjusted close) ----------
print("\nChange over the full range, first to last adjusted close")
for symbol in sorted(prices["symbol"].unique()):
    one = prices[prices["symbol"] == symbol].sort_values("date")
    change = one["adj_close"].iloc[-1] / one["adj_close"].iloc[0] - 1
    print(f"  {symbol}: {change * 100:+.2f}%  (last close ${one['close'].iloc[-1]:.2f})")
