import numpy as np,pandas as pd,yaml
from reversal_engine.strategy import ReversalStrategy
from reversal_engine.backtest import Backtester
from reversal_engine.learning import summarize

def demo_data(n=800):
    rng=np.random.default_rng(7); close=100*np.exp(np.cumsum(rng.normal(0,0.006,n))); close[-80:]+=np.linspace(0,18,80)
    open_=np.r_[close[0],close[:-1]]; high=np.maximum(open_,close)*(1+rng.uniform(0,.004,n)); low=np.minimum(open_,close)*(1-rng.uniform(0,.004,n)); vol=rng.uniform(100,500,n)
    return pd.DataFrame({'open':open_,'high':high,'low':low,'close':close,'volume':vol},index=pd.date_range('2024-01-01',periods=n,freq='h'))
if __name__=='__main__':
    cfg=yaml.safe_load(open('config/rules.yaml'))
    s=ReversalStrategy(cfg); df=demo_data(); trades=Backtester(s).run(df,'DEMO/USDT','1h'); print('signals/trades:',len(trades)); print(summarize(trades))
