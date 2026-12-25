from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def test_confirming_stage_does_not_cancel_on_signal_candle_tp_or_sl():
    source = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")

    assert "TP hit during signal candle formation" not in source
    assert "SL hit during signal candle formation" not in source


def test_worker_pending_fill_does_not_market_catchup_from_closed_candle():
    source = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "allow_market_catchup=False" in source
    assert "market_price=None" in source
    assert "market_price=current_price" in source
    assert "proximity_limit_pct" not in source
    assert "distance_pct" not in source


def test_live_only_cooling_period_is_not_used_to_block_valid_entries():
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "Same-candle cooling period active" not in bot_engine
    assert "Same-candle cooling period active" not in worker


def test_worker_imports_limit_notification_used_by_queue_guards():
    source = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "from app.core.notifications import notify_trade_removed, notify_limit_reached" in source


def test_live_exit_reasons_fit_database_column_width():
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")
    sync = (ROOT / "dashboard/backend/app/api/v1/sync.py").read_text(encoding="utf-8")

    assert "NAKED_POSITION_SHUTDOWN" not in worker
    assert "EXCHANGE_CANCELED" not in worker
    assert "EXCHANGE_CANCELED" not in sync
    assert 'EXCHANGE_CANCEL' in worker
    assert 'NAKED_SHUTDOWN' in worker


def test_live_signals_are_blocked_when_existing_trade_is_unprotected():
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "has_unprotected_live_trade(db, bot.id, mode, market_type)" in bot_engine
    assert "has_unprotected_live_trade(db, bot.id, mode, market_type)" in worker


def test_futures_prices_do_not_fall_back_to_generic_spot_cache():
    dashboard = (ROOT / "dashboard/backend/app/api/v1/dashboard.py").read_text(encoding="utf-8")
    exchange_manager = (ROOT / "dashboard/backend/app/core/exchange_manager.py").read_text(encoding="utf-8")

    assert 'if (market_type or "").lower() == "spot":' in dashboard
    assert 'if (market_type or "").lower() == "spot":' in exchange_manager
    assert "fetch_price(self, exchange_id: str, symbol: str, market_type: str = \"futures\")" in exchange_manager


def test_paper_and_live_managed_exits_use_point_in_time_current_price():
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "fetch_backtest_style_exit" not in bot_engine
    assert "fetch_backtest_style_exit" not in worker
    assert "Candle(current_price, candle_high, candle_low, current_price)" in worker
    assert "Candle(current_price, current_price, current_price, current_price)" in bot_engine


def test_download_data_supports_spot_and_futures_market_sources():
    source = (ROOT / "download_data.py").read_text(encoding="utf-8")

    assert "--market" in source
    assert '"spot" if market_type == "spot" else "future"' in source


def test_paper_spot_close_returns_principal_plus_net_result():
    source = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert 'if (trade.market_type or "futures") == "spot":' in source
    assert "bal_row.balance = float(bal_row.balance) + trade_value + remaining_pnl - remaining_fee" in source


def test_live_managed_futures_tp_sl_places_exchange_close_first():
    source = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")

    assert 'exit_reason in ("TP", "SL", "TS", "BE")' in source
    assert "if mode in (\"testnet\", \"live\"):" in source
    assert "continue" in source


def test_pending_fill_starts_after_signal_candle():
    source = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "first_eval_candle_start_seconds + minutes_seconds" in source
    assert "signal_time = sig.signal_ts or sig.created_at" in source
    assert "get_first_evaluation_candle_start(signal_time, _tf)" in source


def test_pending_signals_store_strategy_signal_timestamp():
    models = (ROOT / "dashboard/backend/app/database/models.py").read_text(encoding="utf-8")
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    session = (ROOT / "dashboard/backend/app/database/session.py").read_text(encoding="utf-8")

    assert "signal_ts = Column(DateTime, nullable=True, index=True)" in models
    assert "def normalize_signal_timestamp" in bot_engine
    assert "signal_dt = normalize_signal_timestamp(signal_ts)" in bot_engine
    assert "signal_ts=signal_dt" in bot_engine
    assert "ALTER TABLE pending_signals ADD COLUMN signal_ts" in session


def test_naked_shutdown_fee_uses_bot_settings():
    source = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert 'taker_fee = float(bot_settings.get("taker_fee", 0.001))' in source
    assert "fee = entry * qty * taker_fee * 2" in source


def test_spot_live_entry_attaches_immediate_oco_protection():
    source = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")

    assert "async def _attach_spot_protection" in source
    assert "create_spot_oco_order" in source
    assert "await self._attach_spot_protection(db, trade, conn_key, symbol)" in source


def test_completed_setup_guard_is_mode_and_market_scoped():
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert "Trade.mode == mode" in bot_engine
    assert "Trade.market_type == market_type" in bot_engine
    assert "completed_setup_exists(db, bot.id, symbol, bot.mode, market_type" in bot_engine
    assert "completed_setup_exists(db, bot.id, sig.symbol, bot.mode, sig_market_type" in worker


def test_pending_signal_duplicate_checks_are_market_scoped():
    source = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")

    assert source.count("PendingSignal.market_type == market_type") >= 3


def test_protection_cleanup_keeps_ids_when_cancel_fails():
    source = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")

    assert "failed: set[str] = set()" in source
    assert "failed.add(order_id)" in source
    assert "return not failed" in source
    assert "Unable to cancel existing spot protection orders" in source


def test_live_direct_close_invalidates_dashboard_cache():
    source = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")

    close_log_idx = source.index("Auto-closed trade")
    notify_idx = source.index("await notify_trade_closed", close_log_idx)
    invalidate_idx = source.index("await _invalidate_dashboard_cache(bot.user_id, mode, market_type, profile_id)", close_log_idx)
    assert close_log_idx < invalidate_idx < notify_idx


def test_manual_sync_stale_recovery_is_market_scoped():
    source = (ROOT / "dashboard/backend/app/api/v1/sync.py").read_text(encoding="utf-8")

    stale_idx = source.index("res_stale = await db.execute")
    status_idx = source.index('Trade.status.in_(["PLACING", "PENDING_ENTRY"])', stale_idx)
    market_idx = source.index("Trade.market_type == market_type", stale_idx)
    assert stale_idx < market_idx < status_idx


def test_pending_signals_store_mode_and_worker_rejects_mode_drift():
    models = (ROOT / "dashboard/backend/app/database/models.py").read_text(encoding="utf-8")
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")
    session = (ROOT / "dashboard/backend/app/database/session.py").read_text(encoding="utf-8")

    assert 'mode = Column(String(16), default="paper", nullable=False)' in models
    assert "mode=bot.mode" in bot_engine
    assert "if sig.mode and sig.mode != bot.mode:" in worker
    assert "ALTER TABLE pending_signals ADD COLUMN mode" in session
    assert "SELECT bots.mode FROM bots WHERE bots.id = pending_signals.bot_id" in session


def test_queue_worker_guards_are_mode_and_market_scoped():
    source = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")

    assert 'f"{sig.bot_id}:{mode}:{market_type}:{sig.symbol}:{sig.side}"' in source
    assert 'f"{bot.id}:{mode}:{market_type}:{sig.symbol}:{sig.side}"' in source
    assert source.count("Trade.mode == mode") >= 7
    assert source.count("Trade.market_type == market_type") >= 7


def test_risk_scoring_history_is_mode_and_market_scoped():
    bot_engine = (ROOT / "dashboard/backend/app/core/bot_engine.py").read_text(encoding="utf-8")
    scoring = (ROOT / "dashboard/backend/app/core/prioritization_engine.py").read_text(encoding="utf-8")

    assert "Trade.mode == mode" in bot_engine
    assert "Trade.market_type == market_type" in bot_engine
    assert "Trade.mode == bot.mode" in scoring
    assert "Trade.market_type == market_type" in scoring
    assert "effective_market_type = market_type or bot.market_type or \"futures\"" in scoring


def test_focused_warning_sources_use_non_deprecated_datetime_and_pydantic_configdict():
    schemas = (ROOT / "dashboard/backend/app/database/schemas.py").read_text(encoding="utf-8")
    worker = (ROOT / "dashboard/backend/app/workers/bot_worker.py").read_text(encoding="utf-8")
    scoring = (ROOT / "dashboard/backend/app/core/prioritization_engine.py").read_text(encoding="utf-8")

    assert "class Config:" not in schemas
    assert "model_config = ConfigDict(from_attributes=True)" in schemas
    assert "trade.tp_sl_verified_at = datetime.now(timezone.utc).replace(tzinfo=None)" in worker
    assert "trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)" in worker
    assert "now_utc = datetime.now(timezone.utc).replace(tzinfo=None)" in scoring
