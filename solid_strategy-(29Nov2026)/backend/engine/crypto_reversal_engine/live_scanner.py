import sys, os, time
from pathlib import Path
import pandas as pd
import numpy as np

if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

src_dir = Path(__file__).parent / "src"
sys.path.insert(0, str(src_dir))

from reversal_engine.strategy import ReversalStrategy
from reversal_engine.confluence import compute_confluence_indicators

SUPER_ALPHA_UNIVERSE = ['STXUSDT', 'JUPUSDT', 'NOTUSDT', 'BNBUSDT', 'BTCUSDT']
TOP10_ALPHA_UNIVERSE = SUPER_ALPHA_UNIVERSE + ['ETHUSDT', 'SUIUSDT', 'RUNEUSDT', 'INJUSDT', 'NEARUSDT']

def run_live_scan(universe_type='super_alpha'):
    try:
        import ccxt
    except ImportError:
        print("Error: ccxt is not installed. Install with: pip install ccxt")
        return
        
    coins = SUPER_ALPHA_UNIVERSE if universe_type == 'super_alpha' else TOP10_ALPHA_UNIVERSE
    
    print("=" * 95)
    print(f"📡 REAL-TIME BINANCE SPOT REVERSAL SCANNER (80%+ CONFLUENCE | 1:2.15 R:R)")
    print(f"Scanning {len(coins)} Institutional Alpha Coins on 1-Hour Timeframe...")
    print("=" * 95, flush=True)
    
    exchange = ccxt.binance({
        'enableRateLimit': True,
        'options': {'defaultType': 'spot'}
    })
    
    # 1. Fetch BTC 1H candles for macro cycle
    btc_dict = {}
    try:
        print("Fetching BTC macro cycle...", end=" ", flush=True)
        btc_ohlcv = exchange.fetch_ohlcv('BTC/USDT', timeframe='1h', limit=150)
        df_btc = pd.DataFrame(btc_ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
        df_btc['timestamp'] = pd.to_datetime(df_btc['timestamp'], unit='ms')
        df_btc = compute_confluence_indicators(df_btc)
        for _, r in df_btc.iterrows():
            ts_str = str(r['timestamp'])[:16]
            btc_dict[ts_str] = {
                'btc_close': float(r['close']),
                'btc_ema50': float(r['ema50']),
                'btc_ema200': float(r['ema200']),
                'is_bullish': float(r['close']) >= float(r['ema50'])
            }
        btc_now = df_btc['close'].iloc[-1]
        btc_ema50 = df_btc['ema50'].iloc[-1]
        cycle_status = "🟢 BULLISH (BTC >= EMA50)" if btc_now >= btc_ema50 else "🔴 CAUTION (BTC < EMA50)"
        print(f"Done! [BTC: ${btc_now:,.1f} | {cycle_status}]\n")
    except Exception as e:
        print(f"Warning: BTC cycle fetch failed: {e}")
        
    strat = ReversalStrategy(confluence_mode=True, min_confluence_score=80.0)
    
    found_signals = []
    
    for idx, sym in enumerate(coins, 1):
        pair = sym.replace('USDT', '/USDT')
        print(f"[{idx:02d}/{len(coins):02d}] Scanning {sym:<10}...", end=" ", flush=True)
        try:
            ohlcv = exchange.fetch_ohlcv(pair, timeframe='1h', limit=200)
            if not ohlcv or len(ohlcv) < 50:
                print("Insufficient data.")
                continue
                
            df = pd.DataFrame(ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
            df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
            df = compute_confluence_indicators(df)
            
            signals, _ = strat.analyze(df, sym, '1h', btc_dict=btc_dict)
            
            curr_price = float(df['close'].iloc[-1])
            
            # Look at signals formed in the recent 48 hours
            recent_signals = [s for s in signals if s.signal_index >= len(df) - 48]
            
            if not recent_signals:
                print(f"Clean (Price: ${curr_price:,.4f}) - No active reversal.")
                continue
                
            print(f"🔥 {len(recent_signals)} ACTIVE SETUP(S) FOUND!")
            for sig in recent_signals:
                i = sig.signal_index
                row = df.iloc[i]
                entry = sig.entry
                sl = sig.stop_loss
                risk = entry - sl
                tp = entry + 2.15 * risk
                
                # Check status
                curr_high = float(df['high'].iloc[i:].max())
                curr_low = float(df['low'].iloc[i:].min())
                
                status = "🟢 ACTIVE (In Trade)"
                if curr_low <= sl:
                    status = "🔴 STOPPED OUT"
                elif curr_high >= tp:
                    status = "🎯 TARGET HIT (+2.15 R WIN!)"
                elif curr_price < entry:
                    status = "⏳ PENDING / RE-ENTRY"
                    
                entry_time = str(row['timestamp'])[:16]
                score = sig.evidence.get('confluence_score', 80.0)
                
                found_signals.append({
                    'symbol': sym,
                    'pattern': sig.pattern,
                    'time': entry_time,
                    'entry': entry,
                    'sl': sl,
                    'tp': tp,
                    'score': score,
                    'status': status,
                    'current': curr_price
                })
                
                print(f"      Pattern: {sig.pattern} ({sig.condition_id}) | Score: {score:.0f}%")
                print(f"      Entry: ${entry:,.4f} | SL: ${sl:,.4f} | TP (1:2.15 RR): ${tp:,.4f}")
                print(f"      Current Price: ${curr_price:,.4f} | Status: {status}")
                print()
                
        except Exception as e:
            print(f"Error: {e}")
            continue
            
    print("=" * 95)
    print(f"SCAN COMPLETED AT {pd.Timestamp.now().strftime('%Y-%m-%d %H:%M:%S UTC')}")
    print(f"Total Active Setups Found: {len(found_signals)}")
    print("=" * 95)

if __name__ == '__main__':
    run_live_scan(universe_type='super_alpha')
