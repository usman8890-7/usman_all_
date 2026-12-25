from pathlib import Path
import sys
from datetime import datetime, timezone

from data.loader import load_csv
from backtest.engine import run_backtest
from backtest.metrics import report
from config.settings import ACCOUNT_BALANCE
from download_data import fetch_ohlcv_data, normalize_symbol, save_raw_csv


def calculate_download_days(start_date=None):
    if not start_date:
        return 30

    try:
        start_dt = datetime.fromisoformat(start_date).replace(tzinfo=timezone.utc)
    except ValueError:
        return 30

    now_dt = datetime.now(timezone.utc)
    if start_dt >= now_dt:
        return 1

    return max(1, (now_dt - start_dt).days + 2)


def ensure_backtest_file(raw_dir: Path, symbol: str, timeframe: str, start_date=None):
    clean_symbol = symbol.strip().upper().replace("/", "")
    file_name = f"{clean_symbol}_{timeframe}_backtest.pkl"
    file_path = raw_dir / file_name

    if file_path.exists():
        return file_path

    csv_file_name = f"{clean_symbol}_{timeframe}_backtest.csv"
    csv_file_path = raw_dir / csv_file_name
    if csv_file_path.exists():
        return csv_file_path

    raw_dir.mkdir(parents=True, exist_ok=True)
    days = calculate_download_days(start_date)
    normalized_symbol = normalize_symbol(symbol)

    print(
        f"Data file '{file_name}' not found. Downloading {normalized_symbol} "
        f"{timeframe} candles from Binance Futures ({days} days)..."
    )

    try:
        all_bars = fetch_ohlcv_data(normalized_symbol, timeframe, days=days)
        save_raw_csv(all_bars, file_path)
        print(f"{file_name} saved successfully in {raw_dir}")
        return file_path
    except Exception as exc:
        print(f"Error: Could not download {normalized_symbol} {timeframe}: {exc}")
        return None


def find_latest_backtest_file(raw_dir: Path) -> Path:
    backtest_files = sorted(
        raw_dir.glob('*_backtest.pkl'),
        key=lambda path: path.stat().st_mtime,
        reverse=True
    )
    if not backtest_files:
        backtest_files = sorted(
            raw_dir.glob('*_backtest.csv'),
            key=lambda path: path.stat().st_mtime,
            reverse=True
        )

    if not backtest_files:
        raise FileNotFoundError(
            'No backtest PKL or CSV file found in data/raw/. '
            'Run download_data.py first with SYMBOL and TIMEFRAME.'
        )

    if len(backtest_files) > 1:
        print('Warning: multiple backtest files found. Using the most recently modified file.')

    return backtest_files[0]


def get_backtest_files_to_run(raw_dir: Path, default_timeframe=None, start_date=None):
    args_list = sys.argv[1:]
    
    # Default behavior: run latest file if no arguments are provided
    if not args_list:
        try:
            return [find_latest_backtest_file(raw_dir)]
        except FileNotFoundError as exc:
            print(exc)
            return []
            
    files_to_run = []
    
    # If a single timeframe was passed using --timeframe
    if default_timeframe:
        for symbol in args_list:
            file_path = ensure_backtest_file(raw_dir, symbol, default_timeframe, start_date=start_date)
            if not file_path:
                continue
            files_to_run.append(file_path)
        return files_to_run
        
    # Check if they provided pairs (Symbol, Timeframe)
    if len(args_list) % 2 != 0:
        print("Error: Invalid number of arguments. Please use '--timeframe' option or match each symbol with a corresponding timeframe.")
        return []
        
    for idx in range(0, len(args_list), 2):
        symbol = args_list[idx].strip().upper()
        timeframe = args_list[idx+1].strip().lower()
        
        file_path = ensure_backtest_file(raw_dir, symbol, timeframe, start_date=start_date)
        if not file_path:
            continue
            
        files_to_run.append(file_path)
        
    return files_to_run


def main():
    raw_dir = Path('data/raw')
    
    # Check for start/end date arguments
    start_date = None
    if '--start-date' in sys.argv:
        try:
            idx = sys.argv.index('--start-date')
            start_date = sys.argv[idx + 1].strip()
            sys.argv.pop(idx + 1)
            sys.argv.pop(idx)
        except Exception as e:
            print(f"Error parsing --start-date: {e}")
            return

    end_date = None
    if '--end-date' in sys.argv:
        try:
            idx = sys.argv.index('--end-date')
            end_date = sys.argv[idx + 1].strip()
            sys.argv.pop(idx + 1)
            sys.argv.pop(idx)
        except Exception as e:
            print(f"Error parsing --end-date: {e}")
            return

    # Check for unified timeframe argument
    timeframe = None
    if '--timeframe' in sys.argv:
        try:
            idx = sys.argv.index('--timeframe')
            timeframe = sys.argv[idx + 1].strip().lower()
            sys.argv.pop(idx + 1)
            sys.argv.pop(idx)
        except Exception as e:
            print(f"Error parsing --timeframe: {e}")
            return

    # Check for reward-ratio argument
    reward_ratio_str = None
    reward_ratio = None
    if '--reward-ratio' in sys.argv:
        try:
            idx = sys.argv.index('--reward-ratio')
            reward_ratio_str = sys.argv[idx + 1].strip().lower()
            sys.argv.pop(idx + 1)
            sys.argv.pop(idx)
        except Exception as e:
            print(f"Error parsing --reward-ratio: {e}")
            return
    elif '--rr' in sys.argv:
        try:
            idx = sys.argv.index('--rr')
            reward_ratio_str = sys.argv[idx + 1].strip().lower()
            sys.argv.pop(idx + 1)
            sys.argv.pop(idx)
        except Exception as e:
            print(f"Error parsing --rr: {e}")
            return

    if reward_ratio_str is not None:
        if reward_ratio_str != 'none':
            try:
                reward_ratio = float(reward_ratio_str)
            except ValueError:
                print(f"Error: Invalid reward ratio value '{reward_ratio_str}'")
                return

    # Check if they specified strategies via CLI
    selected_strategies = None
    if '--strategies' in sys.argv:
        try:
            idx = sys.argv.index('--strategies')
            strat_arg = sys.argv[idx + 1].strip().lower()
            
            # Remove them from sys.argv so get_backtest_files_to_run doesn't fail
            sys.argv.pop(idx + 1)
            sys.argv.pop(idx)
            
            from strategy.registry import get_strategy, get_all_strategies
            
            selected_strategies = []
            for s in strat_arg.split(","):
                s = s.strip()
                if s in ('1', '2', 'smc_holy_combo', 'liquidity_sweep_reversal', '4', 'smc_multi_confirmation'):
                    selected_strategies.append(get_strategy('liquidity_sweep_reversal'))
                elif s in ('3', 'mean_reversion'):
                    selected_strategies.append(get_strategy('mean_reversion'))
                elif s == 'all':
                    selected_strategies = [get_strategy('liquidity_sweep_reversal'), get_strategy('mean_reversion')]
                    break
        except Exception as e:
            print(f"Error parsing --strategies argument: {e}")
            return

    files_to_run = get_backtest_files_to_run(raw_dir, default_timeframe=timeframe, start_date=start_date)
    
    if not files_to_run:
        return
        
    for backtest_file in files_to_run:
        print("\n" + "="*80)
        print(f" RUNNING BACKTEST FOR: {backtest_file.name.split('_')[0]} ({backtest_file.name.split('_')[1]}) ".center(80, "="))
        print("="*80)
        
        # Extract pair name (e.g., BTCUSDT_15m_backtest.csv -> BTCUSDT)
        pair_name = backtest_file.name.split('_')[0]

        df_1h = load_csv(backtest_file)
        
        # Filter DataFrame by start and end dates
        import pandas as pd
        if start_date:
            try:
                start_dt = pd.to_datetime(start_date)
                df_1h = df_1h[df_1h['timestamp'] >= start_dt].reset_index(drop=True)
            except Exception as e:
                print(f"Error filtering start date: {e}")
                return
        if end_date:
            try:
                end_dt = pd.to_datetime(end_date)
                df_1h = df_1h[df_1h['timestamp'] <= end_dt].reset_index(drop=True)
            except Exception as e:
                print(f"Error filtering end date: {e}")
                return
                
        if len(df_1h) < 15:
            print(f"Warning: Not enough data candles ({len(df_1h)}) in the filtered range to run backtest for {pair_name} (minimum 15 candles required).")
            continue

        trades, equity = run_backtest(df_1h, ACCOUNT_BALANCE, pair=pair_name, strategies=selected_strategies, reward_ratio=reward_ratio)
        report(trades, equity)


if __name__ == '__main__':
    main()
