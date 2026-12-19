# Antigravity Development Contract

When adding/improving a condition:
- Never replace the OR architecture with scoring.
- Never silently alter an existing condition; add a version or module.
- Keep Entry/SL/TP owned by the condition.
- Preserve body-to-body HH/HL/LH/LL as primary structure.
- Wicks may be used only where the condition explicitly permits them.
- Add tests and historical examples for every new rule.
- Run backtest + out-of-sample + walk-forward before paper trading.
- Do not auto-promote learned changes to live trading.
- Record condition IDs, rule version, evidence, entry, SL, TP and outcome.
