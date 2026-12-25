"""
Uvicorn launcher for SMC Trading Dashboard backend.
Run: python run.py
Or:  uvicorn app.main:app --reload --port 8000
"""
import uvicorn
import warnings
import os

# Suppress all annoying warnings (deprecation, user warnings, cryptography, pydantic) globally to keep terminal clean
warnings.filterwarnings("ignore")

if __name__ == "__main__":
    reload_enabled = os.getenv("RSC_BACKEND_RELOAD", "0").lower() in ("1", "true", "yes")

    # PERMANENT FIX: Only watch the app/ folder for changes.
    # Excluding strategy/, data/, backtest/ prevents unnecessary restarts
    # when strategy Python files are modified — those are loaded at import time only.
    reload_excludes = [
        "*.pyc",
        "__pycache__",
        "*.db",
        "*.sqlite",
        "*.log",
        "*.csv",
    ] if reload_enabled else None

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8080,
        reload=reload_enabled,
        reload_dirs=["app"] if reload_enabled else None,  # ONLY watch app/ folder
        reload_excludes=reload_excludes,
        log_level="warning",  # less log spam = less CPU
        access_log=False,     # access log off = lighter
        timeout_graceful_shutdown=3,  # Fast clean shutdown on reload
    )
