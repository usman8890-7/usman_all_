from dashboard.backend.app.core.bot_engine import resolve_risk_base_capital
from dashboard.backend.app.core.risk_calculator import RiskParameters, calculate_position_size


def test_demo_1000_balance_one_percent_risks_10_usd():
    risk_base = resolve_risk_base_capital(
        {"account_size": 1000, "risk_pct": 1.0},
        fallback_account_size=100,
    )
    sizing = calculate_position_size(
        RiskParameters(
            account_size=risk_base,
            risk_pct=1.0,
            entry_price=100.0,
            stop_loss=95.0,
            take_profit=115.0,
        )
    )

    assert sizing.risk_amount_usd == 10.0
    assert sizing.quantity == 2.0
    assert sizing.trade_value_usd == 200.0


def test_allocated_size_is_used_before_total_account_for_bot_sizing():
    assert resolve_risk_base_capital(
        {"account_size": 1000, "allocated_size": 250},
        fallback_account_size=100,
    ) == 250.0


def test_fund_allocation_is_used_when_allocated_size_missing():
    assert resolve_risk_base_capital(
        {"account_size": 1000, "fund_allocation": "400"},
        fallback_account_size=100,
    ) == 400.0


def test_fund_allocation_wins_over_stale_allocated_size():
    assert resolve_risk_base_capital(
        {
            "account_size": 100,
            "allocated_size": 100,
            "fund_allocation": 1000,
            "allowed_trading_capital": 100,
        },
        fallback_account_size=100,
    ) == 1000.0
