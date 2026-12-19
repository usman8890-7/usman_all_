# Solid Strategy integration

Import `ReversalStrategy` into the existing Python strategy layer. Feed normalized OHLCV DataFrames and consume `TradeSignal` objects. Keep exchange execution outside the strategy core. A live adapter should translate `EntryType.BREAKOUT_MARKET` or `RETEST_LIMIT` into exchange orders and persist fills/SL/TP updates to the journal.
