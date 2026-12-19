import pandas as pd
from reversal_engine.data import normalize_ohlcv
from reversal_engine.strategy import ReversalStrategy

def test_body_columns():
    df=pd.DataFrame({'open':[1,2],'high':[3,4],'low':[.5,1.5],'close':[2,3],'volume':[1,2]})
    x=normalize_ohlcv(df); assert x.body_high.tolist()==[2,3]; assert x.body_low.tolist()==[1,2]

def test_unlimited_condition_registration():
    cfg={'patterns':{'double_bottom':{'enabled':True,'conditions':['DB_001','DB_999']},'triple_bottom':{'enabled':False},'falling_wedge':{'enabled':False},'inverted_head_shoulders':{'enabled':False},'bullish_pennant':{'enabled':False}},'conditions':{'DB_001':{},'DB_999':{}}}
    # unknown DB IDs are not silently executed; strategy remains constructible.
    s=ReversalStrategy(cfg); assert len(s.conditions)>=1

def test_refined_structure_pullback_and_bos():
    from reversal_engine.structure import detect_and_classify_structure
    # Synthetic uptrend:
    # Candles 0-3: Initial anchor (Low at 0: 95, Close: 97, High at 2: 105)
    # Candle 4: Higher High (High: 110, Low: 104, Close: 109)
    # Candle 5: Pullback start (Close 105 < prev_low 106, High 108 <= prev_high 110)
    # Candle 6: Pullback low (Low 102, Close 103 — well above Anchor Low 97)
    # Candle 7: Rally (High 108, Close 107)
    # Candle 8: BOS breakout (Close 112 > 109, High 114 > 110)
    # Candle 9: Extension
    data = {
        'open': [96,  100, 103, 104, 105, 107, 105, 103, 108, 112],
        'high': [98,  104, 105, 106, 110, 108, 104, 108, 114, 115],
        'low':  [95,  99,  102, 103, 106, 104, 102, 102, 107, 110],
        'close':[97,  103, 104, 105, 109, 105, 103, 107, 112, 114],
    }
    df = pd.DataFrame(data)
    swings = detect_and_classify_structure(df)
    labels = [s.label for s in swings]
    assert 'L' in labels
    assert 'H' in labels or 'HH' in labels
    assert 'HL' in labels  # Candle 6 locked as confirmed HL on Candle 8 BOS!

def test_dual_sweep_invalidation():
    from reversal_engine.structure import detect_and_classify_structure
    # Sequence with a single giant candle that breaks H (110) with close 112,
    # BUT sweeps lower wick below pullback low (102 -> low is 100):
    data = {
        'open': [96,  100, 103, 104, 105, 107, 105, 103, 105, 112],
        'high': [98,  104, 105, 106, 110, 108, 104, 108, 114, 115],
        'low':  [95,  99,  102, 103, 106, 104, 102, 102,  99, 110], # Candle 8 sweeps below 102!
        'close':[97,  103, 104, 105, 109, 105, 103, 107, 112, 114],
    }
    df = pd.DataFrame(data)
    swings = detect_and_classify_structure(df)
    labels = [s.label for s in swings]
    # Intermediate HL should be invalidated by dual-sweep candle 8!
    assert 'HL' not in labels

def test_pullback_wick_and_expansion_filters():
    from reversal_engine.structure import detect_and_classify_structure
    # Sequence where candle 5 sweeps wick below prev_low but closes above (wick touch only):
    data = {
        'open': [96,  100, 103, 104, 105, 108],
        'high': [98,  104, 105, 106, 110, 109],
        'low':  [95,  99,  102, 103, 106, 102], # Swept below 106
        'close':[97,  103, 104, 105, 109, 107], # BUT closed at 107 > 106 (Wick touch only)
    }
    df = pd.DataFrame(data)
    swings = detect_and_classify_structure(df)
    labels = [s.label for s in swings]
    # No pullback started -> No confirmed H/HH added because pullback never initiated!
    assert 'HL' not in labels

def test_double_bottom_refined_conditions():
    from reversal_engine.models import Swing, Regime
    from reversal_engine.patterns.double_bottom.conditions import DoubleBottomCondition
    # Create 12 candles with ~2% range:
    # B1 at index 2 (Low 1000, Body 1002)
    # Neckline at index 5 (High 1025, Body 1022) -> total_rally = 20 (2% expansion)
    # B2 at index 8 (Low 1010, Body 1012) -> retrace = (1022 - 1012) = 10 (50% dip)
    # Gap: 8 - 2 = 6 (>= 4, U/V shape satisfied)
    # Breakout at index 10: High reaches 1026 >= neck_wick (1025)
    # Stop loss ~1009, entry ~1025 -> (1025 - 1009)/1025 = 1.56% <= 3.5%
    data = {
        'open':  [1010, 1005, 1003, 1005, 1015, 1020, 1018, 1015, 1013, 1017, 1020, 1027],
        'high':  [1012, 1007, 1004, 1008, 1018, 1025, 1020, 1016, 1014, 1020, 1026, 1030],
        'low':   [1004, 1001, 1000, 1003, 1012, 1018, 1014, 1011, 1010, 1015, 1019, 1025],
        'close': [1005, 1002, 1002, 1007, 1016, 1022, 1015, 1013, 1012, 1019, 1024, 1028],
    }
    df = pd.DataFrame(data)
    swings = [
        Swing(index=2, timestamp=None, kind='low', body_price=1002.0, wick_price=1000.0, label='LL'),
        Swing(index=5, timestamp=None, kind='high', body_price=1022.0, wick_price=1025.0, label='LH'),
        Swing(index=8, timestamp=None, kind='low', body_price=1012.0, wick_price=1010.0, label='L')
    ]
    cond = DoubleBottomCondition(cid='DB_001')
    res = cond.evaluate(df, swings, Regime.BEARISH, index=10)
    assert res is not None
    assert res.valid is True
    assert res.entry >= 1025.0 # Neckline touch entry
    assert res.stop_loss < res.entry # SL below B2

def test_double_bottom_giant_dump_invalidation():
    from reversal_engine.models import Swing, Regime
    from reversal_engine.patterns.double_bottom.conditions import DoubleBottomCondition
    # Same sequence but candle 6 is a giant dump candle (open 1020, close 995 < 1002, drop = 25 >= 0.5 * 20):
    data = {
        'open':  [1010, 1005, 1003, 1005, 1015, 1020, 1020, 1000, 1005, 1017, 1020, 1027],
        'high':  [1012, 1007, 1004, 1008, 1018, 1025, 1021, 1005, 1010, 1020, 1026, 1030],
        'low':   [1004, 1001, 1000, 1003, 1012, 1018,  990,  998, 1000, 1015, 1019, 1025],
        'close': [1005, 1002, 1002, 1007, 1016, 1022,  995, 1002, 1008, 1019, 1024, 1028],
    }
    df = pd.DataFrame(data)
    swings = [
        Swing(index=2, timestamp=None, kind='low', body_price=1002.0, wick_price=1000.0, label='LL'),
        Swing(index=5, timestamp=None, kind='high', body_price=1022.0, wick_price=1025.0, label='LH'),
        Swing(index=8, timestamp=None, kind='low', body_price=1008.0, wick_price=1000.0, label='L')
    ]
    cond = DoubleBottomCondition(cid='DB_001')
    res = cond.evaluate(df, swings, Regime.BEARISH, index=10)
    # Giant dump candle 6 must completely invalidate the pattern!
    assert res is None


def test_rsc_jan_2026_institutional_sequence():
    from reversal_engine.structure import detect_and_classify_structure
    from pathlib import Path
    data_path = Path(__file__).resolve().parent.parent.parent / 'data' / 'cache' / 'binance' / 'spot' / '1h' / 'BTCUSDT.pkl'
    if not data_path.exists():
        return
    df = pd.read_pickle(data_path)
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df_jan = df[(df['timestamp'] >= '2026-01-01') & (df['timestamp'] <= '2026-01-31 23:59:59')].reset_index(drop=True)
    
    swings = detect_and_classify_structure(df_jan)
    labels = [s.label for s in swings]
    
    # Assert core swing sequence exists
    assert 'L' in labels or 'LL' in labels
    assert 'HH' in labels
    assert 'HL' in labels
    
    # Check that 04 Jan 10:00 is HH (expansion body pushes higher):
    jan4_hh = [s for s in swings if str(s.timestamp).startswith('2026-01-04') and s.kind == 'high']
    assert len(jan4_hh) == 1
    assert '10:00' in str(jan4_hh[0].timestamp)

    # Check that 12 Jan 10:00 is confirmed HL (deepest body candle):
    jan12_hl = [s for s in swings if str(s.timestamp).startswith('2026-01-12') and s.kind == 'low']
    assert len(jan12_hl) == 1
    assert '10:00' in str(jan12_hl[0].timestamp)
    
    # Check that 14 Jan 20:00 is HH (Seedha ATH, no fake 13 Jan 22:00 HH because no body close below wick):
    jan14_hh = [s for s in swings if str(s.timestamp).startswith('2026-01-14') and s.kind == 'high']
    assert len(jan14_hh) == 1
    assert '20:00' in str(jan14_hh[0].timestamp)

    # Check that 28 Jan 13:00 is confirmed LH (highest body candle):
    jan28_lh = [s for s in swings if str(s.timestamp).startswith('2026-01-28') and s.kind == 'high']
    assert len(jan28_lh) == 1
    assert '13:00' in str(jan28_lh[0].timestamp)

    # Check that 30 Jan 02:00 is confirmed LL (instant body reclaim protects deeper LL):
    jan30_ll = [s for s in swings if str(s.timestamp).startswith('2026-01-30') and s.kind == 'low']
    assert len(jan30_ll) == 1
    assert '02:00' in str(jan30_ll[0].timestamp)






