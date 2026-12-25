"""
Application configuration loaded from environment variables.
Supports SQLite (default), PostgreSQL, and optional Redis.
"""
import os
from pathlib import Path
from typing import Any, Optional

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── Application ──────────────────────────────────────────────────────────
    APP_NAME: str = "SMC Trading Dashboard"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = True
    # Set LIGHT_MODE=1 on low-RAM PCs: fewer symbols, slower price updates, no extra load
    LIGHT_MODE: bool = False
    SECRET_KEY: str = "smc-dashboard-secret-change-in-production"

    # ── CORS ─────────────────────────────────────────────────────────────────
    ALLOWED_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3002",
        "http://localhost:3003",
        "http://127.0.0.1:3003",
        "http://localhost:3004",
        "http://127.0.0.1:3004",
        "http://localhost:3005",
        "http://127.0.0.1:3005",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # ── Database ─────────────────────────────────────────────────────────────
    # Set DATABASE_URL to a PostgreSQL DSN to use PostgreSQL:
    #   postgresql+asyncpg://user:pass@localhost:5432/smc_trading
    # Leave blank to use SQLite (default, zero-install).
    DATABASE_URL: str = f"sqlite+aiosqlite:///{BASE_DIR}/smc_trading.db"

    # ── Redis ─────────────────────────────────────────────────────────────────
    # Set REDIS_URL to enable live Redis caching; falls back to in-memory dict.
    REDIS_URL: Optional[str] = None

    # ── Auth / JWT ─────────────────────────────────────────────────────────────
    JWT_ACCESS_EXPIRE_MIN: int = 15
    JWT_REFRESH_EXPIRE_DAYS: int = 30

    # ── WebSocket ─────────────────────────────────────────────────────────────
    WS_PRICE_INTERVAL_MS: int = 500   # Price push interval (milliseconds); use 2000+ in LIGHT_MODE
    WS_DASHBOARD_INTERVAL_S: int = 2  # Full dashboard push interval (seconds)
    WORKER_WAREHOUSE_SYNC_ENABLED: bool = False
    WORKER_WAREHOUSE_SYNC_WORKERS: int = 2
    WORKER_WAREHOUSE_SYNC_SLEEP_S: float = 1.0

    # ── Backtesting ───────────────────────────────────────────────────────────
    BACKTEST_MAX_CANDLES: int = 1500
    MAKER_FEE: float = 0.001   # 0.1%
    TAKER_FEE: float = 0.001   # 0.1%

    # ── Trading defaults ──────────────────────────────────────────────────────
    DEFAULT_EXCHANGE: str = "binance"
    DEFAULT_MODE: str = "paper"  # paper | testnet | live

    # ── Registration Control ──────────────────────────────────────────────────
    REGISTRATION_INVITE_CODE: Optional[str] = None

    # ── Email (SMTP) — for real OTP delivery ─────────────────────────────────
    # Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, use App Password (not real password)
    # Outlook: SMTP_HOST=smtp.office365.com, SMTP_PORT=587
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""          # Your email address (e.g. yourapp@gmail.com)
    SMTP_PASS: str = ""          # Gmail App Password or Outlook password
    EMAIL_FROM_NAME: str = "Solid Strategy"
    PUBLIC_APP_URL: str = "https://solidstrategythemarkethood.site/dashboard"

    # ── Twilio SMS — for phone OTP delivery ──────────────────────────────────
    # Free trial at https://www.twilio.com/try-twilio
    TWILIO_ACCOUNT_SID: str = ""  # From Twilio Console dashboard
    TWILIO_AUTH_TOKEN: str = ""   # From Twilio Console dashboard
    TWILIO_FROM_NUMBER: str = "" # Your Twilio phone number (e.g. +12345678901)

    # ── Social OAuth (Google & Facebook) ─────────────────────────────────────
    GOOGLE_CLIENT_ID: str = ""
    FACEBOOK_APP_ID: str = ""
    FACEBOOK_APP_SECRET: str = ""

    # ── AI API Keys ──────────────────────────────────────────────────────────
    GEMINI_API_KEY: str = ""

    @model_validator(mode="before")
    @classmethod
    def _strip_whitespace(cls, data: Any) -> Any:
        if isinstance(data, dict):
            cleaned = {k: (v.strip() if isinstance(v, str) else v) for k, v in data.items()}
            for key in ("DEBUG", "LIGHT_MODE"):
                value = cleaned.get(key)
                if isinstance(value, str) and value.lower() in {"release", "prod", "production"}:
                    cleaned[key] = False
            return cleaned
        return data

    @model_validator(mode="after")
    def _apply_light_mode_defaults(self) -> "Settings":
        if self.LIGHT_MODE:
            # SCREEN-BLACK FIX: Much slower intervals in light mode
            self.WS_PRICE_INTERVAL_MS = max(self.WS_PRICE_INTERVAL_MS, 5000)  # 5s instead of 0.5s
            self.WS_DASHBOARD_INTERVAL_S = max(self.WS_DASHBOARD_INTERVAL_S, 10)  # 10s instead of 2s
            self.BACKTEST_MAX_CANDLES = min(self.BACKTEST_MAX_CANDLES, 500)  # fewer candles
        return self


settings = Settings()
