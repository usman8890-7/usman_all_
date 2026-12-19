# Architecture

Pipeline: OHLCV -> body engine -> confirmed swings -> HH/HL/LH/LL -> regime -> pattern conditions -> OR gate -> one signal -> condition-owned execution plan -> journal/backtest/live adapter.

Conditions are independent plugins. Each condition may define its own entry type, stop reference, target policy, and confirmation trigger. The OR gate means any one valid condition can emit a trade. Duplicate matches at the same event are deduplicated.
