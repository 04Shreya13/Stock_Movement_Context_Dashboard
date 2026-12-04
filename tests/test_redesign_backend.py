"""Checks for the backend values added for the final redesign.

They use the committed canonical data, so they check the real numbers the
dashboard shows: flag cutoffs, change since the previous close, the dollar
range, flagged dates in calendar order, and the partial news window note.
"""
import unittest

import pandas as pd

from dso576_python.analysis import (daily_moves, flag_cutoffs, flagged_dates_in_order,
                                    flagged_days, monthly_changes, news_window_is_partial)
from dso576_python.constants import COMPANIES, FLAG_QUANTILE, PERIODS
from dso576_python.data_loader import load_cleaned
from dso576_python.export_web import build_web_data


class RedesignBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = load_cleaned()
        cls.web = build_web_data(cls.data)

    def find_day(self, symbol, date):
        for day in self.web['days'][symbol]:
            if day['date'] == date:
                return day
        self.fail(f'{symbol} {date} not found')

    def test_flag_quantile_matches_cleaning(self):
        # cleaning.py keeps its own copy so it can run on its own
        from dso576_python.cleaning import FLAG_QUANTILE as CLEANING_QUANTILE
        self.assertEqual(FLAG_QUANTILE, CLEANING_QUANTILE)

    def test_cutoffs_reproduce_every_stored_flag(self):
        # If the cutoff shown on screen were wrong, some day would disagree here
        cutoffs = flag_cutoffs(self.data['prices']).set_index('symbol')['cutoff']
        context = self.data['price_context']
        recomputed = context['daily_range_pct'] >= context['symbol'].map(cutoffs)
        self.assertEqual(len(context), 2656)
        self.assertTrue((recomputed == context['is_flagged']).all())

    def test_aapl_cutoff_value(self):
        # Worked by hand in the Module 9 audit: 0.043258
        cutoffs = flag_cutoffs(self.data['prices']).set_index('symbol')['cutoff']
        self.assertAlmostEqual(cutoffs['AAPL'], 0.043258, places=6)
        self.assertEqual(list(cutoffs.index), list(COMPANIES))

    def test_close_change_uses_adjusted_close(self):
        prices = self.data['prices']
        aapl = prices.loc[prices['symbol'].eq('AAPL')].sort_values('date').reset_index(drop=True)
        position = aapl.index[aapl['date'].eq(pd.Timestamp('2025-04-09'))][0]
        by_hand = aapl.loc[position, 'adj_close'] / aapl.loc[position - 1, 'adj_close'] - 1
        self.assertAlmostEqual(self.find_day('AAPL', '2025-04-09')['close_change'], by_hand)
        # Apple rose about 15% on 2025-04-09
        self.assertAlmostEqual(by_hand, 0.1533, places=3)

    def test_first_day_has_no_previous_close(self):
        moves = daily_moves(self.data['prices'])
        first_days = moves.sort_values('date').groupby('symbol').head(1)
        self.assertTrue(first_days['close_change'].isna().all())
        self.assertIsNone(self.find_day('AAPL', '2024-12-02')['close_change'])

    def test_range_in_dollars_is_high_minus_low(self):
        day = self.find_day('AAPL', '2025-04-09')
        self.assertAlmostEqual(day['range_dollars'], day['high'] - day['low'])

    def test_flagged_dates_in_calendar_order(self):
        for period in PERIODS:
            for symbol in COMPANIES:
                in_order = self.web['flagged_in_order'][str(period)][symbol]
                ranked = self.web['flagged'][str(period)][symbol]
                self.assertEqual(in_order, sorted(in_order))
                self.assertEqual(sorted(in_order), sorted(ranked))
        dates = flagged_dates_in_order(self.data['price_context'], 'full', 'AAPL')
        self.assertEqual(len(dates), 17)
        self.assertEqual(len(dates), len(flagged_days(self.data['price_context'], 'full', 'AAPL')))

    def test_news_window_partial_only_at_the_start(self):
        news = self.data['news']
        # News data starts 2024-12-01, so windows starting earlier are partial
        self.assertTrue(news_window_is_partial(news, '2024-12-02'))
        self.assertTrue(news_window_is_partial(news, '2024-12-07'))
        self.assertFalse(news_window_is_partial(news, '2024-12-08'))
        self.assertTrue(self.find_day('AAPL', '2024-12-02')['news_window_partial'])
        self.assertFalse(self.find_day('AAPL', '2025-04-09')['news_window_partial'])

    def test_price_id_links_to_the_prices_table(self):
        day = self.find_day('AAPL', '2025-04-09')
        prices = self.data['prices']
        row = prices.loc[prices['id'].eq(day['price_id'])].iloc[0]
        self.assertEqual(row['symbol'], 'AAPL')
        self.assertEqual(row['date'], pd.Timestamp('2025-04-09'))

    def test_monthly_change_first_to_last_close(self):
        # AAPL, April 2025, worked by hand from the adjusted closes
        prices = self.data['prices']
        april = prices.loc[prices['symbol'].eq('AAPL') & prices['date'].dt.strftime('%Y-%m').eq('2025-04')].sort_values('date')
        by_hand = april['adj_close'].iloc[-1] / april['adj_close'].iloc[0] - 1
        changes = monthly_changes(prices)
        value = changes.loc[changes['symbol'].eq('AAPL') & changes['month'].eq('2025-04'), 'change'].iloc[0]
        self.assertAlmostEqual(value, by_hand)

    def test_monthly_table_covers_every_month(self):
        # Dec 2024 to Mar 2026 is 16 months, for all eight stocks, with no gaps
        monthly = self.web['monthly']
        self.assertEqual(len(monthly['months']), 16)
        self.assertEqual(monthly['months'][0], '2024-12')
        self.assertEqual(monthly['months'][-1], '2026-03')
        for symbol in COMPANIES:
            self.assertEqual(len(monthly['change'][symbol]), 16)
            self.assertNotIn(None, monthly['change'][symbol])

    def test_open_price_is_exported(self):
        day = self.find_day('AAPL', '2025-04-09')
        prices = self.data['prices']
        row = prices.loc[prices['id'].eq(day['price_id'])].iloc[0]
        self.assertAlmostEqual(day['open'], row['open'])


if __name__ == '__main__':
    unittest.main()
