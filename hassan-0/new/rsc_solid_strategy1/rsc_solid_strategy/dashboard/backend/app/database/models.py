"""
SQLAlchemy ORM models — compatible with SQLite (default) and PostgreSQL.

Original tables (unchanged):
  - settings          : key/value store for API credentials and app config
  - bots              : bot factory configurations
  - trades            : historical trade ledger (open + closed)
  - candle_store      : 1m OHLCV candle storage
  - bot_resume_state  : bot signal state for restart recovery
  - backtest_runs     : stored backtest results for later retrieval

Enterprise tables added (Phase 2):
  - users             : registered users with roles (USER | ADMIN | CEO)
  - refresh_tokens    : JWT refresh token storage (hashed, never raw)
  - user_sessions     : active browser sessions
  - audit_logs        : immutable action audit trail
  - user_env_balances : per-user, per-mode, per-market balance isolation
"""
import datetime

from sqlalchemy import (
    Boolean, Column, DateTime, Float, ForeignKey, Index, Integer,
    JSON, String, Text, func,
)
from sqlalchemy.orm import declarative_base, validates

Base = declarative_base()


# ── ORIGINAL TABLES (DO NOT MODIFY) ──────────────────────────────────────────

class Settings(Base):
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(128), unique=True, nullable=False, index=True)
    value = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


class BotConfig(Base):
    __tablename__ = "bots"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), index=True, nullable=False)
    exchange = Column(String(64), default="binance", nullable=False)
    symbol = Column(String(32), nullable=False)
    timeframe = Column(String(8), nullable=False)
    mode = Column(String(16), default="paper", nullable=False)   # paper | testnet | live
    is_demo = Column(Boolean, default=True, nullable=False)
    active = Column(Boolean, default=False, nullable=False)
    market_type = Column(String(16), default="spot")              # spot | futures
    strategy_settings = Column(JSON, default=dict)
    created_at = Column(DateTime, default=func.now())
    last_heartbeat = Column(DateTime, nullable=True)
    hidden_from_history_at = Column(DateTime, nullable=True)
    # Phase 2: user ownership — nullable for backward compat with existing bots
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    # Phase 4: worker tracking
    arq_job_id = Column(String(128), nullable=True)

    __table_args__ = (
        Index("ix_bots_exchange_symbol", "exchange", "symbol"),
    )


class Trade(Base):
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, index=True)
    bot_id = Column(Integer, nullable=True, index=True)
    client_order_id = Column(String(128), unique=True, index=True, nullable=True)
    order_id = Column(String(128), index=True, nullable=True)
    exchange = Column(String(64), default="binance")
    symbol = Column(String(32), nullable=False, index=True)
    timeframe = Column(String(8), nullable=True)
    market_type = Column(String(16), default="spot")   # spot | futures
    mode = Column(String(16), default="paper")         # paper | testnet | live
    side = Column(String(8), nullable=False)            # BUY | SELL
    direction = Column(String(8), nullable=True)        # LONG | SHORT
    quantity = Column(Float, default=0.0)
    filled_quantity = Column(Float, default=0.0)
    leverage = Column(Float, default=1.0)

    entry_price = Column(Float, nullable=False)
    stop_loss = Column(Float, nullable=False)
    take_profit = Column(Float, nullable=False)
    exit_price = Column(Float, nullable=True)
    mark_price = Column(Float, nullable=True)

    status = Column(String(16), default="OPEN")        # OPEN | WIN | LOSS | CANCELLED
    exit_reason = Column(String(16), nullable=True)    # TP | SL | MANUAL | TIMEOUT
    setup_type = Column(String(64), nullable=True)
    strategy_snapshot = Column(JSON, default=dict)

    risk_amount_usd = Column(Float, default=0.0)
    risk_reward_ratio = Column(Float, default=0.0)
    actual_rr = Column(Float, nullable=True)
    pnl = Column(Float, default=0.0)
    pnl_pct = Column(Float, default=0.0)
    fee_paid = Column(Float, default=0.0)
    net_pnl = Column(Float, default=0.0)

    opened_at = Column(DateTime, default=func.now())
    closed_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)
    journal_notes = Column(Text, nullable=True)
    emotional_state = Column(String(64), nullable=True)
    mistake_type = Column(String(128), nullable=True)
    tags = Column(JSON, default=list)
    trade_rating = Column(Integer, nullable=True)
    post_review_analysis = Column(Text, nullable=True)
    screenshot_url = Column(Text, nullable=True)

    # Phase 2: user ownership — nullable for backward compat
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Phase 4C-3: Position Reconciliation
    reconciliation_status = Column(String(32), nullable=True)  # MATCHED | MISMATCHED | UNTRACKED
    reconciliation_error_count = Column(Integer, default=0, nullable=False)
    reconciled_at = Column(DateTime, nullable=True)

    # Phase 4C-4: TP/SL Verification
    exchange_tp_order_id = Column(String(128), nullable=True)
    exchange_sl_order_id = Column(String(128), nullable=True)
    tp_sl_verified_at = Column(DateTime, nullable=True)
    tp_sl_recovery_count = Column(Integer, default=0, nullable=False)

    # Phase 4C-5: Exchange State Sync
    drift_resolved_at = Column(DateTime, nullable=True)
    drift_reason = Column(String(256), nullable=True)
    manual_action_detected = Column(Boolean, default=False, nullable=True)
    manual_action_details = Column(JSON, nullable=True)

    __table_args__ = (
        Index("ix_trades_symbol_status", "symbol", "status"),
        Index("ix_trades_opened_at", "opened_at"),
        Index("ix_trades_mode", "mode"),
    )


class CandleStore(Base):
    """Stores 1m OHLCV candles for live/demo/paper bots (not backtest cache)."""
    __tablename__ = "candle_store"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String(32), nullable=False, index=True)
    timeframe = Column(String(8), nullable=False, default="1m")
    timestamp = Column(DateTime, nullable=False, index=True)
    open = Column(Float, nullable=False)
    high = Column(Float, nullable=False)
    low = Column(Float, nullable=False)
    close = Column(Float, nullable=False)
    volume = Column(Float, nullable=False, default=0.0)
    mode = Column(String(16), default="paper")

    __table_args__ = (
        Index("ix_candle_symbol_tf_ts_mode", "symbol", "timeframe", "timestamp", "mode", unique=True),
    )


class BotResumeState(Base):
    """Persists bot signal state so bots can resume without duplicate trades after restart."""
    __tablename__ = "bot_resume_state"

    id = Column(Integer, primary_key=True, index=True)
    bot_id = Column(Integer, nullable=False, index=True)
    pair_key = Column(String(64), nullable=False)
    last_signal_ts = Column(String(64), nullable=True)
    trades_today = Column(Integer, default=0)
    trade_date = Column(String(16), nullable=True)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("ix_resume_bot_pair", "bot_id", "pair_key", unique=True),
    )


class BacktestRun(Base):
    __tablename__ = "backtest_runs"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String(32), nullable=False)
    timeframe = Column(String(8), nullable=False)
    direction = Column(String(16), default="both")
    market_type = Column(String(16), default="futures")
    date_from = Column(String(32), nullable=True)
    date_to = Column(String(32), nullable=True)
    account_size = Column(Float, default=10000.0)
    risk_pct = Column(Float, default=1.0)
    maker_fee = Column(Float, default=0.001)
    taker_fee = Column(Float, default=0.001)

    total_trades = Column(Integer, default=0)
    winning_trades = Column(Integer, default=0)
    losing_trades = Column(Integer, default=0)
    long_trades = Column(Integer, default=0)
    short_trades = Column(Integer, default=0)
    win_rate = Column(Float, default=0.0)
    profit_factor = Column(Float, default=0.0)
    total_rr_win = Column(Float, default=0.0)
    total_rr_loss = Column(Float, default=0.0)
    net_pnl_rr = Column(Float, default=0.0)
    gross_pnl_usd = Column(Float, default=0.0)
    total_fees_usd = Column(Float, default=0.0)
    net_pnl_usd = Column(Float, default=0.0)
    largest_win_usd = Column(Float, default=0.0)
    largest_loss_usd = Column(Float, default=0.0)

    trades_json = Column(JSON, default=list)
    daily_breakdown_json = Column(JSON, default=dict)
    config_json = Column(JSON, default=dict)

    created_at = Column(DateTime, default=func.now(), index=True)
    # Phase 2: user ownership — nullable for backward compat with existing runs
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    # Phase 5: Sharpe & Sortino ratios
    sharpe_ratio = Column(Float, default=0.0)
    sortino_ratio = Column(Float, default=0.0)


# ── PHASE 2: ENTERPRISE AUTH TABLES ──────────────────────────────────────────

class User(Base):
    """
    Registered users.
    Roles: USER | ADMIN | CEO
    The first user to sign up automatically gets CEO role.
    """
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(32), unique=True, nullable=True, index=True)   # E.164 format: +12345678901
    username = Column(String(128), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="USER", nullable=False)  # USER | ADMIN | CEO
    is_active = Column(Boolean, default=True, nullable=False)
    is_online = Column(Boolean, default=False, nullable=False)
    last_seen = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    # Phase 3: Email Verification & Reset Password
    email_verified = Column(Boolean, default=False, nullable=False)
    verification_token = Column(String(255), nullable=True)
    reset_token = Column(String(255), nullable=True)
    reset_token_expires = Column(DateTime, nullable=True)

    # Profile Avatar & Crop coordinates
    avatar = Column(Text, nullable=True)
    avatar_x = Column(Float, default=0.0)
    avatar_y = Column(Float, default=0.0)
    avatar_zoom = Column(Float, default=1.0)
    avatar_rotate = Column(Float, default=0.0)
    avatar_brightness = Column(Float, default=1.0)
    avatar_contrast = Column(Float, default=1.0)
    avatar_grayscale = Column(Float, default=0.0)
    avatar_radius = Column(Float, default=50.0)
    avatar_size = Column(Float, default=32.0)
    profile_name_scale = Column(Float, default=100.0)



class Strategy(Base):
    """
    Custom user-created strategies for backtesting and live bots.
    """
    __tablename__ = "custom_strategies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    indicators = Column(JSON, default=dict)
    conditions = Column(JSON, default=dict)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())



class RefreshToken(Base):
    """Hashed refresh tokens. Raw token is NEVER stored."""
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(255), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=func.now())


class UserSession(Base):
    """Active browser sessions."""
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    session_token = Column(String(255), nullable=False, unique=True, index=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(Text, nullable=True)
    device = Column(String(128), nullable=True)
    browser = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=func.now())
    last_active = Column(DateTime, default=func.now(), onupdate=func.now())
    is_active = Column(Boolean, default=True, nullable=False)


class AuditLog(Base):
    """Immutable audit trail. Never updated, only inserted."""
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(128), nullable=False)
    resource = Column(String(128), nullable=True)
    resource_id = Column(String(64), nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=func.now(), index=True)


class UserEnvironmentBalance(Base):
    """
    Isolated balance per user × environment × market type.
    Replaces the single global demo_balance key in Settings.
    """
    __tablename__ = "user_env_balances"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    mode = Column(String(16), nullable=False)         # paper | testnet | live
    market_type = Column(String(16), nullable=False)  # spot | futures
    balance = Column(Float, default=10000.0)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    last_synced_at = Column(DateTime, nullable=True)

    @validates("balance")
    def validate_balance(self, key, value):
        if value is not None:
            return round(float(value), 2)
        return value

    __table_args__ = (
        Index("ix_user_env_bal_unique", "user_id", "mode", "market_type", unique=True),
    )


class PendingSignal(Base):
    """
    Smart Queue System (Section 17): stores strategy signals that cannot be
    executed immediately due to capital, exposure, or risk budget limitations.
    """
    __tablename__ = "pending_signals"

    id = Column(Integer, primary_key=True, index=True)
    bot_id = Column(Integer, ForeignKey("bots.id", ondelete="CASCADE"), nullable=False, index=True)
    symbol = Column(String(32), nullable=False, index=True)
    mode = Column(String(16), default="paper", nullable=False)  # paper | testnet | live
    market_type = Column(String(16), default="spot", nullable=False)  # spot | futures
    strategy_name = Column(String(128), nullable=True)
    side = Column(String(8), nullable=False)  # BUY | SELL
    entry_price = Column(Float, nullable=False)
    stop_loss = Column(Float, nullable=False)
    take_profit = Column(Float, nullable=False)
    quantity = Column(Float, nullable=False)
    risk_amount_usd = Column(Float, default=0.0)
    risk_reward_ratio = Column(Float, default=0.0)
    score = Column(Float, default=0.0, nullable=False)
    status = Column(String(16), default="PENDING", nullable=False, index=True)  # PENDING | CONFIRMING | EXECUTED | EXPIRED | CANCELLED
    expiry = Column(DateTime, nullable=False)
    signal_ts = Column(DateTime, nullable=True, index=True)
    created_at = Column(DateTime, default=func.now(), index=True)


# ── PHASE 6: CLOUD ENVIRONMENT & BACKGROUND PERSISTENCE MODELS ──────────────────

class UserProfileState(Base):
    """
    Consolidated user environment state table.
    Stores all dashboard layouts, watchlists, theme/UI preferences,
    strategy configurations, filter setups, and credentials as rich JSON,
    completely bypassing browser-side storage.
    """
    __tablename__ = "user_profiles_state"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    trading_bot_configs = Column(JSON, default=dict)
    backtesting_configs = Column(JSON, default=dict)
    strategy_parameters = Column(JSON, default=dict)
    risk_settings = Column(JSON, default=dict)
    filters = Column(JSON, default=dict)
    exchange_selections = Column(JSON, default=dict)
    ai_settings = Column(JSON, default=dict)
    dashboard_preferences = Column(JSON, default=dict)
    last_used_settings = Column(JSON, default=dict)
    ui_preferences = Column(JSON, default=dict)
    watchlists = Column(JSON, default=list)
    notifications_settings = Column(JSON, default=dict)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


class BackgroundJob(Base):
    """
    Decoupled executing backtesting/trading jobs running on worker threads.
    Stores complete state progress, logs, and events, allowing re-attachment from any device.
    """
    __tablename__ = "background_jobs"

    id = Column(String(128), primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    lane = Column(String(32), nullable=False)  # futures | spot
    type = Column(String(32), nullable=False)  # backtest_single | backtest_multi
    status = Column(String(20), default="PENDING", nullable=False, index=True)  # PENDING | RUNNING | COMPLETED | FAILED | ABORTED
    progress = Column(Float, default=0.0, nullable=False)
    config_json = Column(JSON, default=dict)
    results_json = Column(JSON, default=dict)
    error_message = Column(Text, nullable=True)
    events_json = Column(JSON, default=list)  # Streamed events lists for progress replays
    created_at = Column(DateTime, default=func.now(), index=True)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())
    completed_at = Column(DateTime, nullable=True)


class NotificationHistory(Base):
    """Permanent server-side system notifications audit logs."""
    __tablename__ = "notification_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=func.now(), index=True)


class SessionHistory(Base):
    """Tracks authentication sessions logs (logins & logouts)."""
    __tablename__ = "session_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    action = Column(String(50), nullable=False)  # LOGIN | LOGOUT | EXPIRED
    session_token = Column(String(255), nullable=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now(), index=True)


class HalalCoinRegistry(Base):
    """
    Shariah-compliant/Halal Spot Coin registry.
    Stores classification tags and exclusions for Shariah screening parameters.
    """
    __tablename__ = "halal_coin_registry"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String(32), unique=True, nullable=False, index=True) # e.g. "BTC", "ETH"
    is_halal = Column(Boolean, default=True, nullable=False, index=True)
    classification = Column(String(128), nullable=True) # e.g. "Layer 1", "AI", "Payment"
    exclusion_reason = Column(Text, nullable=True) # e.g. "Lending Protocol", "Interest/Yield derivative"
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


class ExchangeMetadata(Base):
    """
    Caches dynamic 24h ticker metadata (volume, open interest, liquidity) per exchange/lane
    to dynamically rank assets for universes.
    """
    __tablename__ = "exchange_metadata"

    id = Column(Integer, primary_key=True, index=True)
    exchange = Column(String(64), nullable=False, index=True) # e.g. "bybit", "okx"
    market_type = Column(String(16), nullable=False, index=True) # e.g. "spot", "futures"
    symbol = Column(String(32), nullable=False, index=True) # e.g. "BTCUSDT"
    volume_24h = Column(Float, default=0.0, nullable=False)
    open_interest = Column(Float, default=0.0, nullable=False)
    liquidity_score = Column(Float, default=0.0, nullable=False)
    global_rank = Column(Integer, default=9999, nullable=True)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("ix_exchange_metadata_unique", "exchange", "market_type", "symbol", unique=True),
    )


class RolePermission(Base):
    """
    Dynamic permissions map per user role.
    Controlled strictly by the CEO (Founder).
    """
    __tablename__ = "role_permissions"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(String(50), unique=True, nullable=False, index=True)  # ADMIN, MANAGER, VISITOR, etc.
    can_view_dashboard = Column(Boolean, default=True, nullable=False)
    can_run_backtest = Column(Boolean, default=True, nullable=False)
    can_spot_backtest = Column(Boolean, default=True, nullable=False)
    can_access_admin = Column(Boolean, default=True, nullable=False)
    can_manage_bots = Column(Boolean, default=True, nullable=False)
    can_modify_settings = Column(Boolean, default=True, nullable=False)
    can_manage_users = Column(Boolean, default=True, nullable=False)
    can_configure_permissions = Column(Boolean, default=False, nullable=False)


class CandleSyncerConfig(Base):
    """
    Background candle data warehouse configurations.
    Allows Admins to configure and toggle background sync tasks on a per-exchange basis.
    """
    __tablename__ = "candle_syncer_configs"

    id = Column(Integer, primary_key=True, index=True)
    exchange = Column(String(64), nullable=False, unique=True)              # binance, bybit, okx, etc.
    is_active = Column(Boolean, default=False, nullable=False)
    sync_interval_mins = Column(Integer, default=60, nullable=False)
    market_types = Column(JSON, default=list)                               # ["spot", "futures"]
    timeframes = Column(JSON, default=list)                                 # ["15m", "1h", "4h", "1d"]
    date_from = Column(String(32), nullable=True)                           # ISO Date: "2026-05-01"
    date_to = Column(String(32), nullable=True)                             # ISO Date or empty for "now"
    symbols_mode = Column(String(16), default="all", nullable=False)        # "all" or "custom"
    custom_symbols = Column(JSON, default=list)                             # ["BTCUSDT", "ETHUSDT"]
    last_sync_at = Column(DateTime, nullable=True)
    progress_info = Column(JSON, default=dict)                             # {"current": "", "completed": 0, "total": 0, "status": "idle"}


class UserWallet(Base):
    __tablename__ = "user_wallets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(128), nullable=False)
    address = Column(String(128), nullable=False, index=True)
    wallet_type = Column(String(32), default="vault")  # vault | hot | yield
    chain = Column(String(32), default="ethereum")
    balance_usd = Column(Float, default=0.0)
    created_at = Column(DateTime, default=func.now())


class WalletTransaction(Base):
    __tablename__ = "wallet_transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    wallet_id = Column(Integer, ForeignKey("user_wallets.id", ondelete="SET NULL"), nullable=True, index=True)
    tx_hash = Column(String(128), nullable=True, index=True)
    type = Column(String(32), nullable=False)  # Deposit | Withdraw | Rebalance
    asset = Column(String(32), nullable=False)
    amount = Column(Float, default=0.0)
    status = Column(String(32), default="Confirmed")  # Confirmed | Pending | Failed
    timestamp = Column(DateTime, default=func.now(), index=True)


class OrphanExchangePosition(Base):
    __tablename__ = "orphan_exchange_positions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exchange = Column(String(64), nullable=False)
    symbol = Column(String(32), nullable=False, index=True)
    side = Column(String(16), nullable=False)  # LONG | SHORT
    size = Column(Float, nullable=False)
    entry_price = Column(Float, nullable=False)
    leverage = Column(Float, default=1.0)
    mode = Column(String(16), nullable=False)  # testnet | live
    market_type = Column(String(16), default="futures")
    detected_at = Column(DateTime, default=func.now())


class ExchangeOrderSnapshot(Base):
    __tablename__ = "exchange_order_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exchange = Column(String(64), nullable=False)
    mode = Column(String(16), nullable=False)
    symbol = Column(String(32), nullable=False, index=True)
    order_id = Column(String(128), nullable=False, index=True)
    client_order_id = Column(String(128), nullable=True, index=True)
    side = Column(String(16), nullable=False)
    price = Column(Float, nullable=True)
    amount = Column(Float, nullable=True)
    filled = Column(Float, nullable=True)
    remaining = Column(Float, nullable=True)
    status = Column(String(32), nullable=True)
    type = Column(String(32), nullable=True)
    average = Column(Float, nullable=True)
    fee = Column(String(256), nullable=True)
    timestamp = Column(DateTime, nullable=True)
    last_synced_at = Column(DateTime, default=func.now())

    __table_args__ = (
        Index("ix_ex_order_snap_unique", "user_id", "exchange", "mode", "order_id", unique=True),
    )


class ExchangePositionSnapshot(Base):
    __tablename__ = "exchange_position_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exchange = Column(String(64), nullable=False)
    mode = Column(String(16), nullable=False)
    symbol = Column(String(32), nullable=False, index=True)
    side = Column(String(16), nullable=False)
    size = Column(Float, nullable=False)
    entry_price = Column(Float, nullable=False)
    unrealized_pnl = Column(Float, nullable=True)
    leverage = Column(Float, default=1.0)
    raw = Column(JSON, nullable=True)
    last_synced_at = Column(DateTime, default=func.now())

    __table_args__ = (
        Index("ix_ex_pos_snap_unique", "user_id", "exchange", "mode", "symbol", "side", unique=True),
    )


class ExchangeBalanceSnapshot(Base):
    __tablename__ = "exchange_balance_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exchange = Column(String(64), nullable=False)
    mode = Column(String(16), nullable=False)
    currency = Column(String(16), nullable=False, index=True)
    total = Column(Float, nullable=False)
    free = Column(Float, nullable=False)
    used = Column(Float, nullable=False)
    last_synced_at = Column(DateTime, default=func.now())

    __table_args__ = (
        Index("ix_ex_bal_snap_unique", "user_id", "exchange", "mode", "currency", unique=True),
    )


class StrategyPreset(Base):
    __tablename__ = "strategy_presets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    strategy_name = Column(String(128), nullable=False)
    config_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=func.now())


class OptimizationJob(Base):
    __tablename__ = "optimization_jobs"

    id = Column(String(128), primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(20), default="PENDING", nullable=False, index=True)
    progress = Column(Float, default=0.0, nullable=False)
    strategy_id = Column(String(128), nullable=False)
    symbol = Column(String(32), nullable=False)
    timeframe = Column(String(8), nullable=False)
    date_from = Column(String(32), nullable=True)
    date_to = Column(String(32), nullable=True)
    days = Column(Integer, nullable=True)
    param_grid = Column(JSON, default=dict)
    best_config = Column(JSON, default=dict)
    best_metrics = Column(JSON, default=dict)
    results_json = Column(JSON, default=list)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now(), index=True)
    completed_at = Column(DateTime, nullable=True)


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String(32), nullable=False, index=True)
    condition = Column(String(64), nullable=False)
    value = Column(Float, nullable=False)
    secondary_value = Column(Float, nullable=True)
    priority = Column(String(32), default="medium")
    delivery = Column(JSON, default=list) # e.g. ["in_app", "sound"]
    status = Column(String(32), default="active") # active, triggered, paused, expired
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    triggered_at = Column(DateTime, nullable=True)
    triggered_price = Column(Float, nullable=True)
    expires_at = Column(DateTime, nullable=True)
    recurring = Column(Boolean, default=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cooldown_minutes = Column(Integer, default=5)
    trigger_count = Column(Integer, default=0)
    last_triggered_at = Column(DateTime, nullable=True)


class AlertHistory(Base):
    __tablename__ = "alert_histories"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alerts.id", ondelete="SET NULL"), nullable=True, index=True)
    message = Column(Text, nullable=False)
    symbol = Column(String(32), nullable=False, index=True)
    price = Column(Float, nullable=False)
    trigger_price = Column(Float, nullable=True)
    trigger_value = Column(Float, nullable=True)
    condition_type = Column(String(64), nullable=True)
    timestamp = Column(DateTime, default=func.now())
    priority = Column(String(32), default="medium")
    execution_latency_ms = Column(Float, default=0.0)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)


class AutomationRule(Base):
    __tablename__ = "automation_rules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    trigger = Column(String(64), nullable=False)
    trigger_value = Column(Float, nullable=True)
    trigger_symbol = Column(String(32), nullable=True)
    action = Column(String(64), nullable=False)
    action_target = Column(String(128), nullable=True) # bot_id or symbol or bot name
    status = Column(String(32), default="active") # active, paused, triggered, error
    cooldown_minutes = Column(Integer, default=5)
    trigger_count = Column(Integer, default=0)
    last_triggered_at = Column(DateTime, nullable=True)
    last_executed_at = Column(DateTime, nullable=True)
    execution_status = Column(String(32), nullable=True)
    execution_error = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    note = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)


class ScannerResult(Base):
    __tablename__ = "scanner_results"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String(32), nullable=False, index=True)
    category = Column(String(32), nullable=False, index=True) # breakout, momentum, reversal, volume, gap, trend
    confidence = Column(Float, default=0.0)
    strength = Column(Float, default=0.0)
    current_price = Column(Float, default=0.0)
    volume_ratio = Column(Float, default=0.0)
    daily_change_pct = Column(Float, default=0.0)
    tags = Column(JSON, default=list)
    detected_at = Column(DateTime, default=func.now())
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)


class SystemMetrics(Base):
    __tablename__ = "system_metrics"

    id = Column(Integer, primary_key=True, index=True)
    cpu_percent = Column(Float, nullable=False)
    ram_percent = Column(Float, nullable=False)
    disk_percent = Column(Float, nullable=False)
    db_latency_ms = Column(Float, nullable=False)
    redis_latency_ms = Column(Float, nullable=False)
    exchange_latency_ms = Column(JSON, default=dict)
    timestamp = Column(DateTime, default=func.now(), index=True, nullable=False)


class KillSwitchState(Base):
    __tablename__ = "kill_switch_state"

    id = Column(Integer, primary_key=True, index=True)
    active = Column(Boolean, default=False, nullable=False)
    activated_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    activated_at = Column(DateTime, nullable=True)
    reason = Column(Text, nullable=True)


class BackupMetadata(Base):
    __tablename__ = "backup_metadata"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), unique=True, nullable=False)
    size_bytes = Column(Integer, nullable=False)
    checksum = Column(String(64), nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=func.now(), index=True, nullable=False)


class SystemErrorLog(Base):
    __tablename__ = "system_error_logs"

    id = Column(Integer, primary_key=True, index=True)
    exception_class = Column(String(128), nullable=False, index=True)
    message = Column(Text, nullable=False)
    stack_trace = Column(Text, nullable=True)
    request_path = Column(String(255), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    resolved = Column(Boolean, default=False, nullable=False, index=True)
    resolved_notes = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=func.now(), index=True, nullable=False)


class SystemIncident(Base):
    __tablename__ = "system_incidents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    severity = Column(String(16), default="WARNING", nullable=False, index=True)
    description = Column(Text, nullable=False)
    assigned_to = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    status = Column(String(32), default="active", nullable=False, index=True) # active | resolved
    resolution_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now(), index=True, nullable=False)
    resolved_at = Column(DateTime, nullable=True)


class NewsletterSubscriber(Base):
    __tablename__ = "newsletter_subscribers"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    subscribed_at = Column(DateTime, default=func.now(), index=True, nullable=False)










