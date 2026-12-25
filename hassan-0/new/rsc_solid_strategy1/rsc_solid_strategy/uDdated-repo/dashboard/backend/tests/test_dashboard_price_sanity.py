from app.api.v1.dashboard import _price_is_implausible, _prices_are_close


def test_price_sanity_flags_xmr_style_stale_mark_price():
    assert _price_is_implausible(118.70, 317.84)


def test_price_sanity_allows_normal_live_price_drift():
    assert not _price_is_implausible(315.25, 317.84)


def test_price_confirmation_accepts_matching_direct_ticker():
    assert _prices_are_close(118.70, 119.10)
    assert not _prices_are_close(118.70, 317.00)
