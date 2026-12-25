"""
Async SQLAlchemy session factory.
Supports SQLite (aiosqlite) and PostgreSQL (asyncpg) via DATABASE_URL env var.
"""
from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool, StaticPool

from app.config import settings
from app.database.models import Base


# ── Engine creation ───────────────────────────────────────────────────────────
_connect_args: dict = {}
_pool_kwargs: dict = {}

if "sqlite" in settings.DATABASE_URL:
    _connect_args = {"check_same_thread": False, "timeout": 60.0}
    if ":memory:" in settings.DATABASE_URL:
        # In-memory SQLite: must share one connection
        _pool_kwargs["poolclass"] = StaticPool
    else:
        # File-based SQLite: NullPool avoids "QueuePool limit" errors entirely.
        # Each async task gets its own connection and closes it immediately —
        # no pool competition even with 24-coin concurrent backtests.
        _pool_kwargs["poolclass"] = NullPool
else:
    # PostgreSQL / other: use a proper pool with generous limits
    _pool_kwargs.update({
        "pool_size":       15,   # base connections kept open
        "max_overflow":    10,   # extra burst connections allowed
        "pool_timeout":    60,   # seconds to wait before giving up
        "pool_recycle":    300,  # recycle connections every 5 min
        "pool_pre_ping":   True, # verify connection is alive before using
    })

import logging
# Silence SQLAlchemy engine logger to keep terminal clean and low on CPU
logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    connect_args=_connect_args,
    **_pool_kwargs,
)

# Optimize SQLite performance with WAL journaling and normal synchronization
if "sqlite" in settings.DATABASE_URL:
    @event.listens_for(engine.sync_engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


async def init_db() -> None:
    """Create all tables on startup (idempotent) and run schema migrations."""
    try:
        async with engine.begin() as conn:
            # Check if old table has 'market_type' column and drop it
            res = await conn.execute(text("PRAGMA table_info(candle_syncer_configs)"))
            cols = [row[1] for row in res.fetchall()]
            if cols and "market_type" in cols:
                await conn.execute(text("DROP TABLE candle_syncer_configs"))
    except Exception:
        pass

    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    except Exception as e:
        logging.getLogger("uvicorn").warning(f"Database initialization metadata creation warning: {e}")

    _migration_log = logging.getLogger("migration")

    async def _safe_alter(conn, sql: str, label: str) -> None:
        """Run an ALTER TABLE migration. Silences 'duplicate column' errors (expected on re-runs).
        Any other error is logged at WARNING level so it is visible in startup logs."""
        try:
            await conn.execute(text(sql))
        except Exception as exc:
            err_str = str(exc).lower()
            # SQLite: "duplicate column name" | PostgreSQL: "column already exists"
            if "duplicate column" not in err_str and "already exists" not in err_str:
                _migration_log.warning("[Migration] %s failed: %s", label, exc)

    # A1. bots.user_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE bots ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL", "bots.user_id")
    except Exception:
        pass

    # A2. bots.arq_job_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE bots ADD COLUMN arq_job_id VARCHAR(128)", "bots.arq_job_id")
    except Exception:
        pass

    # A2b. bots.hidden_from_history_at
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE bots ADD COLUMN hidden_from_history_at TIMESTAMP", "bots.hidden_from_history_at")
    except Exception:
        pass

    # A3. trades.user_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL", "trades.user_id")
    except Exception:
        pass

    # A4. trades.client_order_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN client_order_id VARCHAR(128)", "trades.client_order_id")
            await conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_trades_client_order_id ON trades (client_order_id)"))
    except Exception:
        pass

    # A5. trades.order_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN order_id VARCHAR(128)", "trades.order_id")
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_trades_order_id ON trades (order_id)"))
    except Exception:
        pass

    # A6. trades.filled_quantity
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN filled_quantity FLOAT DEFAULT 0.0", "trades.filled_quantity")
    except Exception:
        pass

    # A7. trades.reconciliation_status
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN reconciliation_status VARCHAR(32)", "trades.reconciliation_status")
    except Exception:
        pass

    # A8. trades.reconciliation_error_count
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN reconciliation_error_count INTEGER DEFAULT 0", "trades.reconciliation_error_count")
    except Exception:
        pass

    # A9. trades.reconciled_at
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN reconciled_at TIMESTAMP", "trades.reconciled_at")
    except Exception:
        pass

    # A10. trades.exchange_tp_order_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN exchange_tp_order_id VARCHAR(128)", "trades.exchange_tp_order_id")
    except Exception:
        pass

    # A11. trades.exchange_sl_order_id
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN exchange_sl_order_id VARCHAR(128)", "trades.exchange_sl_order_id")
    except Exception:
        pass

    # A12. trades.tp_sl_verified_at
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN tp_sl_verified_at TIMESTAMP", "trades.tp_sl_verified_at")
    except Exception:
        pass

    # A12b. trades.strategy_snapshot
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN strategy_snapshot JSON", "trades.strategy_snapshot")
    except Exception:
        pass

    # A13. trades.tp_sl_recovery_count
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN tp_sl_recovery_count INTEGER DEFAULT 0", "trades.tp_sl_recovery_count")
    except Exception:
        pass

    # A14. user_env_balances.last_synced_at
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE user_env_balances ADD COLUMN last_synced_at TIMESTAMP", "user_env_balances.last_synced_at")
    except Exception:
        pass

    # A15. trades.drift_resolved_at
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN drift_resolved_at TIMESTAMP", "trades.drift_resolved_at")
    except Exception:
        pass

    # A16. trades.drift_reason
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN drift_reason VARCHAR(256)", "trades.drift_reason")
    except Exception:
        pass

    # A17. trades.manual_action_detected
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN manual_action_detected BOOLEAN DEFAULT FALSE", "trades.manual_action_detected")
    except Exception:
        pass

    # A18. trades.manual_action_details
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN manual_action_details TEXT", "trades.manual_action_details")
    except Exception:
        pass

    # A19. trades.journal_notes
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN journal_notes TEXT", "trades.journal_notes")
    except Exception:
        pass

    # A20. trades.emotional_state
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN emotional_state VARCHAR(64)", "trades.emotional_state")
    except Exception:
        pass

    # A21. trades.mistake_type
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN mistake_type VARCHAR(128)", "trades.mistake_type")
    except Exception:
        pass

    # A22. trades.tags
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN tags JSON", "trades.tags")
    except Exception:
        pass

    # A23. trades.trade_rating
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN trade_rating INTEGER", "trades.trade_rating")
    except Exception:
        pass

    # A24. trades.post_review_analysis
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN post_review_analysis TEXT", "trades.post_review_analysis")
    except Exception:
        pass

    # A25. trades.screenshot_url
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE trades ADD COLUMN screenshot_url TEXT", "trades.screenshot_url")
    except Exception:
        pass

    # A26. user_sessions.device
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE user_sessions ADD COLUMN device VARCHAR(128)", "user_sessions.device")
    except Exception:
        pass

    # A27. user_sessions.browser
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE user_sessions ADD COLUMN browser VARCHAR(64)", "user_sessions.browser")
    except Exception:
        pass

    # 1. market_type
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE backtest_runs ADD COLUMN market_type VARCHAR(16) DEFAULT 'futures'"))
    except Exception:
        pass

    # 2. user_id
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE backtest_runs ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL"))
    except Exception:
        pass

    # 3. email_verified
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT FALSE"))
    except Exception:
        pass

    # 4. verification_token
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN verification_token VARCHAR(255)"))
    except Exception:
        pass

    # 5. reset_token
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN reset_token VARCHAR(255)"))
    except Exception:
        pass

    # 6. reset_token_expires
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN reset_token_expires TIMESTAMP"))
    except Exception:
        pass

    # 7. sharpe_ratio
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE backtest_runs ADD COLUMN sharpe_ratio FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 8. sortino_ratio
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE backtest_runs ADD COLUMN sortino_ratio FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 9. pending_signals.score
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE pending_signals ADD COLUMN score FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 9b. pending_signals.mode
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE pending_signals ADD COLUMN mode VARCHAR(16)", "pending_signals.mode")
            await conn.execute(
                text(
                    "UPDATE pending_signals "
                    "SET mode = COALESCE((SELECT bots.mode FROM bots WHERE bots.id = pending_signals.bot_id), 'paper') "
                    "WHERE mode IS NULL OR mode = ''"
                )
            )
    except Exception:
        pass

    # 9c. pending_signals.signal_ts
    try:
        async with engine.begin() as conn:
            await _safe_alter(conn, "ALTER TABLE pending_signals ADD COLUMN signal_ts TIMESTAMP", "pending_signals.signal_ts")
    except Exception:
        pass

    # 10. users.avatar
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar TEXT"))
    except Exception:
        pass

    # 11. users.avatar_x
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_x FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 12. users.avatar_y
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_y FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 13. users.avatar_zoom
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_zoom FLOAT DEFAULT 1.0"))
    except Exception:
        pass

    # 14. users.avatar_rotate
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_rotate FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 15. users.avatar_brightness
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_brightness FLOAT DEFAULT 1.0"))
    except Exception:
        pass

    # 16. users.avatar_contrast
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_contrast FLOAT DEFAULT 1.0"))
    except Exception:
        pass

    # 17. users.avatar_grayscale
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_grayscale FLOAT DEFAULT 0.0"))
    except Exception:
        pass

    # 18. users.avatar_radius
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_radius FLOAT DEFAULT 50.0"))
    except Exception:
        pass

    # 19. users.avatar_size
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN avatar_size FLOAT DEFAULT 32.0"))
    except Exception:
        pass


    # 20. users.profile_name_scale
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN profile_name_scale FLOAT DEFAULT 100.0"))
    except Exception:
        pass

    # 21. users.phone
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE users ADD COLUMN phone VARCHAR(32)"))
    except Exception:
        pass

    # 22. exchange_metadata.global_rank
    try:
        async with engine.begin() as conn:
            await conn.execute(text("ALTER TABLE exchange_metadata ADD COLUMN global_rank INTEGER DEFAULT 9999"))
    except Exception:
        pass

    # 23. candle_store unique key must include mode so paper/demo/live candles do not collide.
    try:
        async with engine.begin() as conn:
            await conn.execute(text("DROP INDEX IF EXISTS ix_candle_symbol_tf_ts"))
            await conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_candle_symbol_tf_ts_mode "
                    "ON candle_store (symbol, timeframe, timestamp, mode)"
                )
            )
            # Create extra helper indexes to optimize high coin counts performance
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_trades_status ON trades (status)"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_trades_symbol ON trades (symbol)"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_bots_active ON bots (active)"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_pending_signals_symbol ON pending_signals (symbol)"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_pending_signals_mode_market_status ON pending_signals (mode, market_type, status)"))
    except Exception as exc:
        _migration_log.warning("[Migration] candle_store mode-aware index failed: %s", exc)

    # Seed default CandleSyncerConfig configurations
    try:
        from sqlalchemy import select
        from app.database.models import CandleSyncerConfig
        async with AsyncSessionLocal() as session:
            # Check if configs already exist
            stmt = select(CandleSyncerConfig)
            res = await session.execute(stmt)
            exists = res.scalars().first()
            if not exists:
                exchanges = ["binance", "bybit", "okx", "bitget", "kucoin", "gate", "mexc", "coinbase"]
                configs = []
                for ex in exchanges:
                    # Default market types (Coinbase is spot only)
                    mts = ["spot"] if ex == "coinbase" else ["spot", "futures"]
                    configs.append(
                        CandleSyncerConfig(
                            exchange=ex,
                            is_active=False,
                            sync_interval_mins=60,
                            market_types=mts,
                            timeframes=["15m", "1h", "4h", "1d"],
                            date_from=None,
                            date_to=None,
                            symbols_mode="all",
                            custom_symbols=[],
                            progress_info={"status": "idle", "current": "", "completed": 0, "total": 0}
                        )
                    )
                session.add_all(configs)
                await session.commit()
                logging.getLogger("uvicorn").info(f"Seeded {len(configs)} default CandleSyncerConfig rows successfully.")
    except Exception as seed_err:
        logging.getLogger("uvicorn").warning(f"Failed to seed default CandleSyncerConfig rows: {seed_err}")


async def get_db() -> AsyncSession:
    """FastAPI dependency — yields an async DB session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            # Only commit if we have changes, avoiding transaction locking on read-only queries
            if session.new or session.dirty or session.deleted:
                await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
