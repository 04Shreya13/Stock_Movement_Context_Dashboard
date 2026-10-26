"""Module 9 audit check (Shreya): the 95th-percentile "unusually wide day" flag.

This script recomputes the flag from data/cleaned/prices.parquet WITHOUT
importing anything from src/dso576_python, then compares it with the stored
is_flagged and co_flag_count columns in data/cleaned/price_context.parquet.

Run from the project root:
    uv run python audit/check_flag_threshold.py
"""
import math

import pandas as pd

QUANTILE = 0.95  # the spec's "95th percentile"


def percentile_by_hand(values, q, method):
    """Percentile of a list, computed by sorting (no pandas quantile).

    'linear' is pandas' default: go to position q * (n - 1) in the sorted
    list and interpolate between the two neighbours.
    'lower' / 'higher' take the neighbour below / above that position.
    """
    ordered = sorted(values)
    position = q * (len(ordered) - 1)
    below = math.floor(position)
    above = math.ceil(position)
    if method == "lower":
        return ordered[below]
    if method == "higher":
        return ordered[above]
    # linear: walk part of the way from the lower value to the upper value
    fraction = position - below
    return ordered[below] + fraction * (ordered[above] - ordered[below])


def recompute_flags(prices, method="linear", at_or_above=True):
    """Return a DataFrame of symbol, date, my_range, my_flag."""
    rows = []
    for symbol in sorted(prices["symbol"].unique()):
        stock = prices[prices["symbol"] == symbol]
        # Recompute the daily range from high, low and close ourselves
        ranges = ((stock["high"] - stock["low"]) / stock["close"]).tolist()
        cutoff = percentile_by_hand(ranges, QUANTILE, method)
        for date, value in zip(stock["date"], ranges):
            if at_or_above:
                flag = value >= cutoff
            else:
                flag = value > cutoff
            rows.append({"symbol": symbol, "date": date, "my_range": value, "my_flag": flag})
    return pd.DataFrame(rows)


def trailing_flags(prices, warmup_days=60):
    """Flag a day using ONLY earlier days' ranges (what an analyst could know then).

    The first `warmup_days` days per stock have too little history and are skipped.
    """
    rows = []
    for symbol in sorted(prices["symbol"].unique()):
        stock = prices[prices["symbol"] == symbol].sort_values("date")
        ranges = ((stock["high"] - stock["low"]) / stock["close"]).tolist()
        dates = stock["date"].tolist()
        for i in range(warmup_days, len(ranges)):
            cutoff = percentile_by_hand(ranges[:i], QUANTILE, "linear")
            rows.append({"symbol": symbol, "date": dates[i], "trailing_flag": ranges[i] >= cutoff})
    return pd.DataFrame(rows)


def main():
    prices = pd.read_parquet("data/cleaned/prices.parquet")
    context = pd.read_parquet("data/cleaned/price_context.parquet")

    # --- 1. Small hand case: three real AAPL rows ---------------------------
    print("1) Hand case: daily range = (high - low) / close for three AAPL days")
    aapl = prices[prices["symbol"] == "AAPL"]
    for day in ["2024-12-02", "2025-04-09", "2026-03-31"]:
        row = aapl[aapl["date"] == pd.Timestamp(day)].iloc[0]
        mine = (row["high"] - row["low"]) / row["close"]
        print(f"   {day}: ({row['high']:.2f} - {row['low']:.2f}) / {row['close']:.2f} = {mine:.6f}"
              f"   stored {row['daily_range_pct']:.6f}")

    # --- 2. AAPL threshold by hand -------------------------------------------
    aapl_ranges = ((aapl["high"] - aapl["low"]) / aapl["close"]).tolist()
    n = len(aapl_ranges)
    ordered = sorted(aapl_ranges)
    position = QUANTILE * (n - 1)
    cutoff = percentile_by_hand(aapl_ranges, QUANTILE, "linear")
    print(f"\n2) AAPL threshold: n = {n}, position = 0.95 x {n - 1} = {position:.2f}")
    print(f"   sorted[314] = {ordered[314]:.6f}, sorted[315] = {ordered[315]:.6f}")
    print(f"   threshold = {cutoff:.6f}; days at or above = {sum(v >= cutoff for v in aapl_ranges)} (expected 17)")

    # --- 3. Full independent recompute vs stored flags -----------------------
    mine = recompute_flags(prices)
    merged = context.merge(mine, on=["symbol", "date"], how="outer", indicator=True)
    print("\n3) Independent recompute vs stored price_context")
    print(f"   rows matched on symbol+date: {(merged['_merge'] == 'both').sum()} of {len(context)}")
    print(f"   max |my_range - stored daily_range_pct|: {(merged['my_range'] - merged['daily_range_pct']).abs().max():.2e}")
    print(f"   flag disagreements: {(merged['my_flag'] != merged['is_flagged']).sum()}")
    print("   flagged days per company (mine):",
          mine.groupby("symbol")["my_flag"].sum().astype(int).to_dict())
    print(f"   total flagged (mine): {int(mine['my_flag'].sum())}   stored: {int(context['is_flagged'].sum())}")

    my_co = mine.groupby("date")["my_flag"].sum().rename("my_co_flag")
    merged = merged.merge(my_co, left_on="date", right_index=True)
    print(f"   co_flag_count disagreements: {(merged['my_co_flag'] != merged['co_flag_count']).sum()}")
    print(f"   2025-04-09 co-flag (mine): {int(my_co[pd.Timestamp('2025-04-09')])} of 8")

    # --- 4. Assumption check: percentile method and >= vs > (cleaning.py lines 157 and 159) ---
    print("\n4) Same data, different percentile method / comparison -> flagged days per company")
    for method in ["linear", "lower", "higher"]:
        for at_or_above in [True, False]:
            flags = recompute_flags(prices, method, at_or_above)
            counts = sorted(set(flags.groupby("symbol")["my_flag"].sum().astype(int)))
            sign = ">=" if at_or_above else "> "
            print(f"   method={method:<7} {sign}: per-company counts {counts}, total {int(flags['my_flag'].sum())}")

    # --- 5. Assumption check: the threshold uses the whole sample (look-ahead) ---
    print("\n5) Look-ahead: full-sample threshold vs a trailing threshold (earlier days only)")
    trailing = trailing_flags(prices)
    both = trailing.merge(mine, on=["symbol", "date"])
    stored_flagged = both[both["my_flag"]]
    kept = stored_flagged["trailing_flag"].sum()
    print(f"   days compared (after 60-day warm-up): {len(both)}")
    print(f"   full-sample flags in that window: {len(stored_flagged)}; also flagged by trailing rule: {kept}")
    print(f"   trailing-only flags (not flagged by full sample): {int((both['trailing_flag'] & ~both['my_flag']).sum())}")


if __name__ == "__main__":
    main()
