"""
System Persistence & Verification Test Suite.
Validates the server-side environment states, incremental autosaves,
and background job management endpoints programmatically.
"""
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8080"
TEST_PROFILE_ID = "verification_test_profile_999"

def run_test_step(name, action_fn):
    print(f"[*] Testing {name}...")
    try:
        action_fn()
        print(f"    [x] SUCCESS")
    except Exception as e:
        print(f"    [!] FAILED: {e}")
        raise e

def test_get_initial_profile_state():
    req = urllib.request.Request(
        f"{BASE_URL}/api/v1/profile/state",
        headers={"X-Profile-Id": TEST_PROFILE_ID}
    )
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        
        # Verify schema layout
        assert data["authenticated"] is False, "Default profile state should be guest unauthenticated"
        assert data["profile_id"] == TEST_PROFILE_ID, "Profile ID mismatch"
        assert "state" in data, "State body missing"
        assert isinstance(data["state"]["ui_preferences"], dict), "UI preferences should be a dictionary"
        assert isinstance(data["state"]["watchlists"], list), "Watchlists should be a list"
        print(f"    Initial state loaded: {data['state']}")

def test_save_profile_state():
    test_state = {
        "state": {
            "ui_preferences": {"theme": "cyberpunk-glass", "compact_mode": True},
            "watchlists": ["BTCUSDT", "ETHUSDT", "SOLUSDT"],
            "risk_settings": {"max_risk_pct": 2.5, "default_leverage": 10.0}
        }
    }
    
    req = urllib.request.Request(
        f"{BASE_URL}/api/v1/profile/state",
        data=json.dumps(test_state).encode("utf-8"),
        headers={
            "X-Profile-Id": TEST_PROFILE_ID,
            "Content-Type": "application/json"
        },
        method="POST"
    )
    
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        assert data["status"] == "saved", f"Unexpected save response: {data}"

def test_retrieve_and_verify_saved_state():
    req = urllib.request.Request(
        f"{BASE_URL}/api/v1/profile/state",
        headers={"X-Profile-Id": TEST_PROFILE_ID}
    )
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        
        # Verify persistence of saved parameters
        state = data["state"]
        assert state["ui_preferences"]["theme"] == "cyberpunk-glass", "Theme not persisted"
        assert state["ui_preferences"]["compact_mode"] is True, "Compact mode preference not persisted"
        assert "SOLUSDT" in state["watchlists"], "Watchlist items not persisted"
        assert state["risk_settings"]["max_risk_pct"] == 2.5, "Risk settings not persisted"
        print(f"    Verified saved state matches exactly: {state}")

def test_get_active_jobs():
    req = urllib.request.Request(
        f"{BASE_URL}/api/v1/backtest/active",
        headers={"X-Profile-Id": TEST_PROFILE_ID}
    )
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        assert "active" in data, "Active state flag missing"
        assert data["active"] is False, "No active job should be executing yet"
        print("    Verified zero initial active background jobs")

def main():
    print("=" * 60)
    print("  PERSISTENT USER PROFILE & BACKGROUND JOB VERIFICATION TEST")
    print("=" * 60)
    
    try:
        run_test_step("Initial Profile State Retrieval", test_get_initial_profile_state)
        run_test_step("Incremental Cloud Autosave", test_save_profile_state)
        run_test_step("Deep State Persistence Verification", test_retrieve_and_verify_saved_state)
        run_test_step("Stale/Active Job Discovery Registry", test_get_active_jobs)
        
        print()
        print("=" * 60)
        print("  ALL PERSISTENCE VERIFICATION TESTS PASSED SUCCESSFULLY!")
        print("=" * 60)
    except Exception as e:
        print("\n[!] VERIFICATION SUITE CRITICALLY FAILED.")
        exit(1)

if __name__ == "__main__":
    main()
