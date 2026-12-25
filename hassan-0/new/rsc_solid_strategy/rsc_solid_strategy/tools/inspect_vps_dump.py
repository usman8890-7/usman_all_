import json

with open("/app/data/vps_bots_dump.json", "r", encoding="utf-8") as f:
    data = json.load(f)

items = data if isinstance(data, list) else list(data.values())
print(f"Total bots in JSON dump: {len(items)}\n")

for b in items:
    b_id = b.get("id") or b.get("bot_id")
    name = b.get("name")
    symbol = b.get("symbol")
    mode = b.get("mode")
    market_type = b.get("market_type")
    settings = b.get("strategy_settings") or b.get("settings") or {}
    pairs = settings.get("pairs", [])
    print(f"Bot #{b_id} | Name: '{name}' | Symbol: {symbol} | Mode: {mode} | Market: {market_type} | Multi-Coin Pairs: {len(pairs)}")
    if pairs:
        print(f"   Pairs list: {[p.get('symbol') for p in pairs if isinstance(p, dict)]}")
