# app/middleware/rate_limit.py
# Rate‑limit middleware using slowapi (https://slowapi.readthedocs.io/)

from fastapi import FastAPI
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.middleware import SlowAPIMiddleware

# Global limiter: 5 requests per minute per IP
limiter = Limiter(key_func=get_remote_address, default_limits=["5/minute"])

def init_rate_limit(app: FastAPI) -> None:
    """Initialize rate‑limit for the FastAPI app.

    This attaches the ``limiter`` instance to ``app.state`` so it can be accessed
    elsewhere if needed, registers the *429 Too Many Requests* exception handler,
    and installs the ``SlowAPIMiddleware`` which enforces the default limits
    globally.
    """
    app.state.limiter = limiter
    app.add_exception_handler(429, _rate_limit_exceeded_handler)
    app.add_middleware(SlowAPIMiddleware)
