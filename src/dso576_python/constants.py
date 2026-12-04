"""Shared constants: the stock universe and the selectable periods.

Every module that needs the ticker list or the periods imports them from here,
so they are defined once.
"""

# The eight companies, in the order used for tables and controls
COMPANIES = {
    'AAPL': 'Apple', 'ADBE': 'Adobe', 'AMZN': 'Amazon', 'GOOGL': 'Alphabet',
    'META': 'Meta', 'MSFT': 'Microsoft', 'NVDA': 'Nvidia', 'TSLA': 'Tesla',
}

# Calendar years present in the pinned data (2024 is December only, 2026 is January-March)
YEARS = (2024, 2025, 2026)

# The period selector: the full range (the default) plus each year
FULL_RANGE = 'full'
PERIODS = (FULL_RANGE,) + YEARS

# A day is flagged when its daily range is at or above this percentile of the
# company's own full history. cleaning.py keeps its own copy (it runs on its own);
# a test checks the two are equal.
FLAG_QUANTILE = 0.95
