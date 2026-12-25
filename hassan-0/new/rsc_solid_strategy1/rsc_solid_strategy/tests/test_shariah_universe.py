"""
Shariah Compliance & Exchange Universe Integration Test Suite.
Validates the dynamic multi-exchange selector, Shariah-compliance filters,
preset volume rankings, and ticker validation badges.
"""
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8080"

def run_test_step(name, action_fn):
    print(f"[*] Testing {name}...")
    try:
        action_fn()
        print(f"    [x] SUCCESS")
    except Exception as e:
        print(f"    [!] FAILED: {e}")
        raise e

def test_exchanges_list():
    req = urllib.request.Request(f"{BASE_URL}/api/v1/universe/exchanges")
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        exchanges = [e["id"] for e in data["exchanges"]]
        
        # Verify 8 supported exchanges exist
        expected = ["binance", "bybit", "okx", "bitget", "kucoin", "gate", "mexc", "coinbase"]
        for ex in expected:
            assert ex in exchanges, f"Exchange {ex} missing from support list!"
        print(f"    Supported exchanges count: {len(exchanges)}")

def test_shariah_spot_presets():
    # Fetch Top 10 Spot Coins
    req = urllib.request.Request(f"{BASE_URL}/api/v1/universe/coins?exchange=binance&market_type=spot&preset=top_10")
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        symbols = data["symbols"]
        
        assert len(symbols) == 10, "Top 10 preset should return exactly 10 coins"
        # Ensure whitelist coins are present
        assert "BTCUSDT" in symbols or "ETHUSDT" in symbols, "L1 coins missing from whitelist presets"
        # Ensure blacklisted coins are completely excluded
        for sym in ("AAVEUSDT", "COMPUSDT", "MKRUSDT"):
            assert sym not in symbols, f"Non-compliant coin {sym} leaked into Shariah preset!"
        print(f"    Top 10 Spot Presets validated: {symbols}")

def test_ticker_validation():
    # Test Payload
    payload = {
        "symbols": ["BTCUSDT", "AAVEUSDT", "NONEXISTENTUSDT"],
        "exchange": "binance",
        "market_type": "spot"
    }
    
    req = urllib.request.Request(
        f"{BASE_URL}/api/v1/universe/validate",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        results = {r["symbol"]: r for r in data["results"]}
        
        # 1. BTCUSDT (Compliant, available)
        assert results["BTCUSDT"]["status"] in ("green", "yellow"), "BTCUSDT should be available (green/yellow)"
        
        # 2. AAVEUSDT (Non-compliant spot)
        assert results["AAVEUSDT"]["status"] == "red", "AAVEUSDT must be flagged as non-compliant red"
        assert "Excluded: Shariah Non-Compliant" in results["AAVEUSDT"]["message"], "Exclusion message missing"
        
        # 3. NONEXISTENTUSDT (Unlisted)
        assert results["NONEXISTENTUSDT"]["status"] == "red", "Unlisted asset must be flagged as red"
        assert "Not Available" in results["NONEXISTENTUSDT"]["message"], "Listing error message missing"
        
        print(f"    Verification badges status validated:")
        for sym, r in results.items():
            msg_clean = r['message'].encode('ascii', 'ignore').decode('ascii').strip()
            print(f"      - {sym}: {r['status'].upper()} ({msg_clean})")

def main():
    print("=" * 60)
    print("  SHARIAH-COMPLIANT & EXCHANGE UNIVERSE INTEGRATION TEST")
    print("=" * 60)
    
    try:
        run_test_step("CCXT Supported Exchanges List", test_exchanges_list)
        run_test_step("Shariah-Compliant Spot presets", test_shariah_spot_presets)
        run_test_step("Interactive Status Badge Validation Engine", test_ticker_validation)
        
        print()
        print("=" * 60)
        print("  ALL SHARIAH CRYPTO UNIVERSE TESTS PASSED SUCCESSFULLY!")
        print("=" * 60)
    except Exception as e:
        print("\n[!] INTEGRATION SUITE CRITICALLY FAILED.")
        exit(1)

if __name__ == "__main__":
    main()
