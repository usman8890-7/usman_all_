from backtest.execution_rules import Candle, decide_pending_fill


def test_pending_fill_rejects_same_candle_tp_for_long():
    decision = decide_pending_fill(
        Candle(open=100.0, high=112.0, low=99.0, close=105.0),
        entry=100.0,
        sl=95.0,
        tp=110.0,
        size=1.0,
        side="long",
        allow_market_catchup=False,
    )

    assert not decision.should_open
    assert decision.reason == "same_candle_tp"


def test_pending_fill_rejects_same_candle_tp_for_short():
    decision = decide_pending_fill(
        Candle(open=100.0, high=101.0, low=88.0, close=95.0),
        entry=100.0,
        sl=105.0,
        tp=90.0,
        size=1.0,
        side="short",
        allow_market_catchup=False,
    )

    assert not decision.should_open
    assert decision.reason == "same_candle_tp"


def test_pending_fill_allows_point_in_time_limit_touch_without_tp_or_sl():
    decision = decide_pending_fill(
        Candle(open=100.0, high=100.0, low=100.0, close=100.0),
        entry=100.0,
        sl=95.0,
        tp=110.0,
        size=1.0,
        side="long",
        allow_market_catchup=False,
    )

    assert decision.should_open
    assert decision.fill_type == "limit"
    assert decision.reason == "limit_fill"


def test_pending_fill_allows_long_limit_cross_without_sl():
    decision = decide_pending_fill(
        Candle(open=98.0, high=100.0, low=98.0, close=98.0),
        entry=100.0,
        sl=95.0,
        tp=110.0,
        size=1.0,
        side="long",
        allow_market_catchup=False,
    )

    assert decision.should_open
    assert decision.reason == "limit_fill"


def test_pending_fill_allows_short_limit_cross_without_sl():
    decision = decide_pending_fill(
        Candle(open=102.0, high=102.0, low=100.0, close=102.0),
        entry=100.0,
        sl=105.0,
        tp=90.0,
        size=1.0,
        side="short",
        allow_market_catchup=False,
    )

    assert decision.should_open
    assert decision.reason == "limit_fill"


def test_market_catchup_requires_price_within_point_one_percent():
    decision = decide_pending_fill(
        Candle(open=100.2, high=100.2, low=100.2, close=100.2),
        entry=100.0,
        sl=95.0,
        tp=115.0,
        size=2.0,
        side="long",
        allow_market_catchup=True,
        market_price=100.2,
        risk_amount=10.0,
        reward_ratio=3.0,
    )

    assert decision.should_open is False
    assert decision.reason == "market_catchup_outside_tolerance"
