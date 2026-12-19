import urllib.request
import json
import ssl

headers = {'User-Agent': 'Mozilla/5.0'}
ctx = ssl.create_default_context()

def search_coingecko(q):
    try:
        url = f'https://api.coingecko.com/api/v3/search?query={q}'
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=8, context=ctx) as res:
            d = json.loads(res.read().decode())
            coins = d.get('coins', [])
            print(f'=== CoinGecko Search: {q} ===')
            for c in coins[:5]:
                print(f"  {c.get('symbol')}: {c.get('name')} -> {c.get('large')}")
    except Exception as e:
        print(f'CoinGecko search {q} error:', e)

# Also check Bitget tickers to see the full coin name
try:
    url = 'https://api.bitget.com/api/v2/spot/market/tickers'
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=8, context=ctx) as res:
        d = json.loads(res.read().decode())
        tickers = d.get('data', [])
        print('\n=== Bitget Spot Tickers ===')
        for t in tickers:
            sym = t.get('symbol', '').replace('USDT', '')
            if sym in ['RSLS', 'PWT', 'RT1', 'RTI', 'RSCZM', 'MHA']:
                print(f"Bitget ticker: {t.get('symbol')} | price: {t.get('lastPr')} | 24h: {t.get('change24h')}")
except Exception as e:
    print('Bitget tickers error:', e)

for sym in ['RSLS', 'SLS', 'PWT', 'RT1', 'RSCZM', 'SCZM', 'MHA']:
    search_coingecko(sym)
