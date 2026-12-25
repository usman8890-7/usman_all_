import inspect
import pytest


def test_open_orders_snapshot_does_not_pass_invalid_exchange_id_keyword():
    from app.api.v1 import orders

    source = inspect.getsource(orders.get_open_orders)
    assert "ExchangeOrderSnapshot(" in source
    assert "exchange_id=conn_key" not in source


def test_manual_paper_spot_entry_reserves_principal():
    from app.api.v1 import orders

    source = inspect.getsource(orders.place_order)
    assert 'if is_immediate_fill and market_type == "spot"' in source
    assert "UserEnvironmentBalance.user_id == effective_user.id" in source
    assert "bal_row.balance = max(0.0, float(bal_row.balance) - trade_value)" in source


def test_manual_spot_sell_is_rejected_before_order_creation():
    from app.api.v1 import orders

    source = inspect.getsource(orders.place_order)
    guard = source.split('if market_type == "spot" and side == "SELL":', 1)[1]
    guard = guard.split("if (", 1)[0]
    assert "Spot market is long-only" in guard
    assert "HTTP_400_BAD_REQUEST" in guard


def test_live_non_binance_spot_with_protection_is_blocked_before_entry():
    from app.api.v1 import orders
    from app.core import bot_engine

    manual_source = inspect.getsource(orders.place_order)
    assert 'mode in ("testnet", "live")' in manual_source
    assert 'market_type == "spot"' in manual_source
    assert 'exchange != "binance"' in manual_source
    assert "blocked to avoid unprotected live positions" in manual_source

    bot_source = inspect.getsource(bot_engine.BotRunner._execute_trade)
    assert 'market_type == "spot" and exchange.lower() != "binance"' in bot_source
    assert "native TP/SL OCO protection is only implemented for Binance spot" in bot_source


def test_live_entry_minimum_order_retry_is_limited_to_minimum_size_errors():
    from app.core import bot_engine

    source = inspect.getsource(bot_engine.BotRunner._execute_trade)
    assert "_is_minimum_order_size_error(first_order_err)" in source
    retry_block = source.split("_is_minimum_order_size_error(first_order_err)", 1)[1]
    retry_block = retry_block.split("# Order placed successfully", 1)[0]
    assert "minimum_order_amount" in retry_block
    assert "_place_entry_order(min_pos_size)" in retry_block
    assert "trade.quantity = pos_size" in retry_block


def test_minimum_order_amount_uses_notional_and_step_size():
    from app.core.exchange_manager import ExchangeManager

    class FakeExchange:
        markets = None

        def load_markets(self):
            self.markets = {"TWT/USDT:USDT": {}}

        def market(self, symbol):
            assert symbol == "TWT/USDT:USDT"
            return {
                "limits": {"amount": {"min": 0.1, "max": 1000000}},
                "info": {
                    "filters": [
                        {"filterType": "LOT_SIZE", "minQty": "0.1", "stepSize": "0.1"},
                        {"filterType": "MIN_NOTIONAL", "notional": "5"},
                    ]
                },
            }

        def amount_to_precision(self, symbol, amount):
            return f"{float(amount):.1f}"

    manager = ExchangeManager()
    manager._get_auth_exchange = lambda exchange_id: FakeExchange()

    assert manager.minimum_order_amount("binance:u_1:testnet:futures", "TWTUSDT", 0.32610, "futures") == 15.4


def test_manual_live_entries_require_full_tp_sl_before_exchange_order():
    from app.api.v1 import orders

    source = inspect.getsource(orders.place_order)
    guard = source.split('if mode in ("testnet", "live"):', 1)[1]
    guard = guard.split("#", 1)[0]
    assert "if not (take_profit and stop_loss):" in guard
    assert "require both take_profit and stop_loss" in guard
    assert "exchange_manager.create_order" not in guard


def test_manual_live_price_fetch_fails_closed_instead_of_zero_risk_fallback():
    from app.api.v1 import orders

    source = inspect.getsource(orders.place_order)
    price_block = source.split("except Exception as price_err:", 1)[1]
    price_block = price_block.split("current_price = price or stop_price or 0.0", 1)[0]
    assert 'if mode in ("testnet", "live"):' in price_block
    assert "Exchange price fetch failed" in price_block


def test_manual_risk_limits_count_pending_orders_and_requested_market_type():
    from app.api.v1 import orders

    source = inspect.getsource(orders._enforce_risk_limits)
    assert 'Trade.status.in_(["OPEN", "PENDING_ENTRY", "PLACING"])' in source
    assert "Trade.mode == mode" in source
    assert "Trade.market_type == market_type" in source
    assert "get_user_balance(db, user.id, mode, market_type)" in source
    assert "settings.market_type" not in source


def test_exchange_truth_override_has_no_unreachable_close_after_continue():
    from app.workers import bot_worker

    source = inspect.getsource(bot_worker.run_exchange_state_sync_loop)
    missing_position_block = source.split("Position temporarily missing on exchange sync", 1)[1]
    missing_position_block = missing_position_block.split("await db.commit()", 1)[0]
    assert "continue" in missing_position_block
    assert "Exchange Truth Override: Safe-closed orphaned DB trade" not in missing_position_block


def test_manual_paper_spot_close_releases_principal_plus_pnl():
    from app.api.v1 import positions

    helper_source = inspect.getsource(positions._adjust_cached_balance_after_manual_close)
    close_source = inspect.getsource(positions.close_position)

    assert "released_principal" in helper_source
    assert 'if mode == "paper" and market_type == "spot":' in helper_source
    assert "adjustment += float(released_principal)" in helper_source
    assert "released_principal=trade_value" in close_source


@pytest.mark.asyncio
async def test_live_protection_status_requires_real_exchange_order_ids():
    from app.api.v1 import orders
    from app.database.models import Trade

    live_trade_without_orders = Trade(mode="live", take_profit=1.2, stop_loss=0.8)
    assert await orders._compute_protection_status(live_trade_without_orders) == "unprotected"

    live_trade_with_orders = Trade(
        mode="testnet",
        take_profit=1.2,
        stop_loss=0.8,
        exchange_tp_order_id="tp_1",
        exchange_sl_order_id="sl_1",
    )
    assert await orders._compute_protection_status(live_trade_with_orders) == "protected"

    paper_trade = Trade(mode="paper", take_profit=1.2, stop_loss=0.8)
    assert await orders._compute_protection_status(paper_trade) == "protected"


def test_spot_oco_failure_does_not_fall_back_to_unlinked_manual_triggers():
    from app.api.v1 import orders
    from app.workers import bot_worker

    manual_source = inspect.getsource(orders._place_protection_orders_live)
    spot_block = manual_source.split('if market_type == "spot" and take_profit and stop_loss:', 1)[1]
    spot_block = spot_block.split("if take_profit is not None and take_profit > 0:", 1)[0]
    assert "return \"failed\", None, \"failed\", None" in spot_block
    assert "create_trigger_order" not in spot_block

    worker_source = inspect.getsource(bot_worker.verify_tp_sl_protection)
    oco_failure_block = worker_source.split("Spot OCO recovery unavailable", 1)[1]
    oco_failure_block = oco_failure_block.split("if not recovery_succeeded_tp", 1)[0]
    assert "continue" in oco_failure_block


def test_naked_position_emergency_close_uses_trade_market_type():
    from app.workers import bot_worker

    source = inspect.getsource(bot_worker.verify_tp_sl_protection)
    assert 'emergency_params["positionSide"] = pos_side' in source
    assert 'market_type == "futures" and exchange.lower() == "binance"' in source
    assert '"futures",\n                            lev,' not in source
    assert "UserEnvironmentBalance.market_type == market_type" in source
    assert "await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)" in source


def test_reconciliation_uses_scoped_connection_key_for_exchange_access():
    from app.workers import bot_worker

    source = inspect.getsource(bot_worker.process_position_reconciliation)
    assert 'key = (bot.user_id, bot.exchange, bot.mode, bot.market_type or "futures")' in source
    assert 'if market_type != "futures":' in source
    assert "Trade.market_type == market_type" in source
    assert "fetch_price(conn_key, trade.symbol, market_type)" in source
    assert "get_exchange(conn_key)" in source
    assert 'fetch_price(exchange, trade.symbol, "futures")' not in source
    assert "get_exchange(exchange)" not in source


def test_manual_protection_verify_resolves_connection_key_before_fetch():
    from app.api.v1 import positions

    source = inspect.getsource(positions.verify_protection)
    before_fetch = source.split("fetch_open_trigger_orders(conn_key, symbol)", 1)[0]
    assert "await _ensure_trade_connection(db, trade)" in before_fetch


def test_live_open_orders_refresh_does_not_require_symbol_filter():
    from app.api.v1 import orders

    source = inspect.getsource(orders.get_open_orders)
    assert "if exchange_manager.is_connected(conn_key):" in source
    assert "if exchange_manager.is_connected(conn_key) and symbol" not in source
    assert "fetch_orders(conn_key, symbol, limit=20)" in source


def test_audited_live_modules_do_not_use_deprecated_utc_constructors():
    from app.api.v1 import orders, positions
    from app.core import universe_engine
    from app.workers import bot_worker

    combined = "\n".join(
        inspect.getsource(module)
        for module in (orders, positions, universe_engine, bot_worker)
    )
    assert "datetime.utcnow(" not in combined
    assert "datetime.utcfromtimestamp(" not in combined
