from .exchange import CCXTAdapter
class LiveRunner:
    def __init__(self,adapter,strategy): self.adapter=adapter; self.strategy=strategy
    def scan(self,symbol,timeframe='1h',limit=500):
        import pandas as pd
        raw=self.adapter.fetch_ohlcv(symbol,timeframe,limit)
        df=pd.DataFrame(raw,columns=['timestamp','open','high','low','close','volume']); df.index=pd.to_datetime(df.timestamp,unit='ms',utc=True)
        return self.strategy.analyze(df,symbol,timeframe)[0]
