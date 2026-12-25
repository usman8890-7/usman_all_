import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import time

import ccxt
import pandas as pd


def get_pairs_and_days():
    if len(sys.argv) < 3:
        print("Usage: python download_data.py [--clean] [--market spot|futures] <SYMBOL> <TIMEFRAME> [DAYS] or python download_data.py [--clean] [--market spot|futures] <SYM1> <SYM2> ... <TIMEFRAME> [DAYS]")
        sys.exit(1)
        
    args_list = [arg for arg in sys.argv[1:] if arg != "--clean"]
    market_type = "futures"
    if "--market" in args_list:
        idx = args_list.index("--market")
        try:
            market_type = args_list[idx + 1].lower()
        except IndexError:
            print("Error: --market requires 'spot' or 'futures'.")
            sys.exit(1)
        args_list = args_list[:idx] + args_list[idx + 2:]
    if market_type not in ("spot", "futures"):
        print("Error: --market must be 'spot' or 'futures'.")
        sys.exit(1)
    
    # Check if last argument is an integer representing days
    try:
        days = int(args_list[-1])
        pairs_args = args_list[:-1]
    except ValueError:
        days = 30
        pairs_args = args_list

    valid_timeframes = {
        "1m", "3m", "5m", "15m", "30m",
        "1h", "2h", "4h", "6h", "8h", "12h",
        "1d", "3d", "1w", "1M"
    }

    # Unified timeframe format:
    # python download_data.py BTCUSDT ETHUSDT XRPUSDT 15m 30
    if (
        len(pairs_args) >= 2
        and pairs_args[-1] in valid_timeframes
        and not any(arg in valid_timeframes for arg in pairs_args[:-1])
    ):
        timeframe = pairs_args[-1]
        symbols = pairs_args[:-1]
        if not symbols:
            print("Error: At least one symbol is required before the timeframe.")
            sys.exit(1)
        return [(sym, timeframe) for sym in symbols], days, market_type

    # Pair format:
    # python download_data.py BTCUSDT 15m ETHUSDT 1h 30
    if len(pairs_args) % 2 != 0:
        print("Error: Invalid number of arguments. Use symbols followed by one timeframe, or symbol/timeframe pairs.")
        sys.exit(1)
        
    pairs = []
    for idx in range(0, len(pairs_args), 2):
        sym = pairs_args[idx]
        tf = pairs_args[idx+1]
        pairs.append((sym, tf))
        
    return pairs, days, market_type


def normalize_symbol(symbol: str) -> str:
    value = symbol.strip().upper()
    if "/" not in value:
        if value.endswith("USDT"):
            value = f"{value[:-4]}/USDT"
        elif value.endswith("BTC"):
            value = f"{value[:-3]}/BTC"
    return value


def clean_backtest_files(raw_dir: Path):
    raw_dir.mkdir(parents=True, exist_ok=True)
    for path in raw_dir.glob("*_backtest.csv"):
        try:
            path.unlink()
            print(f"Deleted old backtest file: {path.name}")
        except OSError:
            print(f"Could not delete {path}")


def fetch_ohlcv_data(symbol: str, timeframe: str, days: int = 4, market_type: str = "futures"):
    exchange = ccxt.binance({
        "enableRateLimit": True,
        "options": {"defaultType": "spot" if market_type == "spot" else "future"}
    })

    exchange.load_markets()

    if market_type == "futures" and not symbol.endswith(":USDT"):
        if f"{symbol}:USDT" in exchange.symbols:
            symbol = f"{symbol}:USDT"
        elif symbol not in exchange.symbols:
            raise ValueError(f"Symbol '{symbol}' not available on Binance {market_type}.")
    elif symbol not in exchange.symbols:
        if f"{symbol}:USDT" in exchange.symbols:
            symbol = f"{symbol}:USDT"
        else:
            raise ValueError(f"Symbol '{symbol}' not available on Binance {market_type}.")

    if timeframe not in exchange.timeframes:
        raise ValueError(f"Timeframe '{timeframe}' is not valid for Binance.")

    since = exchange.parse8601(
        (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%S")
    )

    all_bars = []

    while True:
        bars = exchange.fetch_ohlcv(
            symbol,
            timeframe=timeframe,
            since=since,
            limit=1000
        )

        if not bars:
            break

        all_bars.extend(bars)
        print(f"Fetched candles: {len(all_bars)}")

        since = bars[-1][0] + 1
        current_time = exchange.milliseconds()

        if since >= current_time:
            break

        time.sleep(exchange.rateLimit / 1000)

    if not all_bars:
        raise RuntimeError("No OHLCV data returned from Binance for the requested symbol/timeframe.")

    return all_bars


def save_raw_csv(all_bars, output_path: Path):
    df = pd.DataFrame(
        all_bars,
        columns=["timestamp", "open", "high", "low", "close", "volume"]
    )
    df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms")
    df.drop_duplicates(subset=["timestamp"], inplace=True)
    if str(output_path).endswith(".pkl"):
        df.to_pickle(output_path)
    else:
        df.to_csv(output_path, index=False)
    return df


def main():
    try:
        pairs, days, market_type = get_pairs_and_days()
    except SystemExit:
        return

    raw_dir = Path("data/raw")
    raw_dir.mkdir(parents=True, exist_ok=True)

    if "--clean" in sys.argv:
        clean_backtest_files(raw_dir)

    for symbol_raw, timeframe in pairs:
        symbol = normalize_symbol(symbol_raw)
        timeframe = timeframe.lower()

        output_name = f"{symbol.replace('/','')}_{timeframe}_backtest.pkl"
        output_path = raw_dir / output_name

        print(f"\n" + "="*60)
        print(f" FETCHING DATA FOR: {symbol} ({timeframe}, {market_type}) - {days} Days ")
        print("="*60)

        try:
            all_bars = fetch_ohlcv_data(symbol, timeframe, days=days, market_type=market_type)
            df = save_raw_csv(all_bars, output_path)
            print(df.head(2))
            print(f"{output_name} saved successfully in {raw_dir}")
        except Exception as exc:
            print(f"Error downloading {symbol}: {exc}")


if __name__ == "__main__":
    main()
