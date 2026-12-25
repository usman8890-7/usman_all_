# 🚀 RSC Strategy Bot - New Commands Guide

This file contains the simplified backtesting commands. You can specify a single timeframe for all coins using the `--timeframe` parameter, and select the strategies using the `--strategies` parameter.

---

## 📥 1. Download Data Command (Unified Timeframe)
Specify the coins, the timeframe at the end (e.g. `15m` or `1h`), and the number of days of history to fetch (e.g. `30`):
```bash
python download_data.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT 15m 30
```

---

## 📊 2. Run Strategy 1: SMC Holy Combo (`--strategies 1`)
```bash
# 15m Timeframe
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 1

# 1h Timeframe
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 1h --strategies 1
```

---

## ⚡ 3. Run Strategy 2: Liquidity Sweep Reversal (`--strategies 2`)
```bash
# 15m Timeframe
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 2

# 1h Timeframe
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 1h --strategies 2
```

---

## 📈 4. Run Strategy 3: Mean Reversion (`--strategies 3`)
```bash
# 15m Timeframe
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 3

# 1h Timeframe
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 1h --strategies 3
```

---

## 🔀 5. Run Combined / All Strategies (`--strategies all` or `--strategies 1,2,3`)
```bash
# Run all 3 strategies on 15m
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies all

# Run all 3 strategies on 1h
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 1h --strategies all

# Run specific combination (Strategy 2 + 3) on 15m
python main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 2,3
```

---

## 📅 6. Run with Custom Date Filtering
Add `--start-date YYYY-MM-DD` and `--end-date YYYY-MM-DD` to restrict the backtest:
```bash
# Backtest all strategies for a specific range on 15m
python main_backtest.py TRXUSDT --timeframe 1h --strategies 2 --start-date 2026-05-01 --end-date 2026-05-29

# Backtest with start-date only on 1h
python main_backtest.py BTCUSDT ETHUSDT --timeframe 1h --strategies 2 --start-date 2025-06-01
```