import os
import sys
import time
import socket
import threading
import pytest

# Ensure dashboard/backend is in sys.path
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")
if BACKEND not in sys.path:
    sys.path.insert(0, BACKEND)
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

@pytest.fixture(scope="session", autouse=True)
def run_background_server():
    # Check if server is already running on 8080
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.connect(("127.0.0.1", 8080))
        s.close()
        # Already running, do nothing
        yield
        return
    except Exception:
        pass

    # Start the server in a daemon thread
    import uvicorn
    from app.main import app

    def run_server():
        try:
            uvicorn.run(app, host="127.0.0.1", port=8080, log_level="warning")
        except BaseException as e:
            print(f"Error starting uvicorn: {e}")

    t = threading.Thread(target=run_server, daemon=True)
    t.start()

    # Wait for the server to be responsive
    for _ in range(50):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.connect(("127.0.0.1", 8080))
            s.close()
            break
        except Exception:
            time.sleep(0.1)
    
    yield
