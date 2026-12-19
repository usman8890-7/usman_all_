class ExchangeAdapter:
    def fetch_ohlcv(self,symbol,timeframe='1h',limit=500): raise NotImplementedError
    def create_market_buy(self,symbol,amount): raise NotImplementedError
    def create_limit_buy(self,symbol,amount,price): raise NotImplementedError
    def create_stop(self,symbol,amount,price): raise NotImplementedError
class CCXTAdapter(ExchangeAdapter):
    def __init__(self,exchange_id,api_key=None,secret=None,password=None,sandbox=False):
        import ccxt
        ex=getattr(ccxt,exchange_id)({'apiKey':api_key or '','secret':secret or ''})
        if password: ex.password=password
        ex.set_sandbox_mode(sandbox); self.ex=ex
    def fetch_ohlcv(self,symbol,timeframe='1h',limit=500): return self.ex.fetch_ohlcv(symbol,timeframe=timeframe,limit=limit)
    def create_market_buy(self,symbol,amount): return self.ex.create_market_buy_order(symbol,amount)
    def create_limit_buy(self,symbol,amount,price): return self.ex.create_limit_buy_order(symbol,amount,price)
    def create_stop(self,symbol,amount,price): return self.ex.create_order(symbol,'stop_market','sell',amount,None,{'stopPrice':price})
