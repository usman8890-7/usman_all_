"""
Bot Worker Entry Point.
Run this as a SEPARATE process alongside uvicorn:

  python run_worker.py

This process:
  - Manages all bot lifecycles independently of the web server
  - Auto-resumes all active bots on startup
  - Continues running even when users log out of the dashboard
  - Performs graceful shutdown on Ctrl+C or SIGTERM
  - Hot-reloads automatically when code changes are detected in local development
"""
import os
import sys
import time
import threading
import warnings

# Suppress all annoying warnings (deprecation, user warnings, cryptography, pydantic) globally to keep terminal clean
warnings.filterwarnings("ignore")

# Add the backend directory to Python path
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


def start_watcher():
    """Lightweight, zero-dependency background thread that watches for Python file changes and restarts the worker."""
    def watch_loop():
        watch_dir = BACKEND_DIR

        def get_mtimes():
            mtimes = {}
            for root, dirs, files in os.walk(watch_dir):
                # Skip virtual environments, git configs, data caches, and logs
                if any(x in root for x in ("venv", ".venv", ".git", "__pycache__", "data", "cache")):
                    continue
                for f in files:
                    if f.endswith(".py"):
                        path = os.path.join(root, f)
                        try:
                            mtimes[path] = os.path.getmtime(path)
                        except OSError:
                            pass
            return mtimes

        initial_mtimes = get_mtimes()
        while True:
            time.sleep(1.5)
            current_mtimes = get_mtimes()

            changed = False
            if len(current_mtimes) != len(initial_mtimes):
                changed = True
            else:
                for path, mtime in current_mtimes.items():
                    if path not in initial_mtimes or initial_mtimes[path] != mtime:
                        changed = True
                        break

            if changed:
                print("\n" + "=" * 80)
                print("[Worker Hot-Reload] Code change detected. Restarting Bot Worker process...")
                print("=" * 80 + "\n")
                
                # Perform clean exec replacement of the current process
                try:
                    os.execv(sys.executable, [sys.executable] + sys.argv)
                except Exception:
                    # Safe fallback in case execv fails on certain system configurations
                    os.system(f'"{sys.executable}" ' + " ".join(sys.argv))
                    sys.exit(0)

    t = threading.Thread(target=watch_loop, daemon=True)
    t.start()


# Now we can import from app/
from app.workers.bot_worker import main

if __name__ == "__main__":
    start_watcher()
    main()
