# Crypto Reversal Engine v0.3.0

A modular spot-market reversal research engine designed around body-to-body market structure (HH/HL/LH/LL), pattern-specific condition modules, independent execution plans, backtesting, paper trading, and optional CCXT exchange connectivity.

## Core rule
Within a pattern, conditions are **OR-combined**. If ANY ONE enabled condition returns a valid trigger, one signal is emitted. There is no score/confidence system. Each condition owns its own entry type, stop policy, target RR and evidence.

## Add unlimited conditions
Create modules under the pattern folder, e.g.:
`src/reversal_engine/patterns/double_bottom/conditions/db_007.py`
then register the condition ID in `config/rules.yaml`. Keep the condition self-contained: formation -> trigger -> entry -> SL -> TP -> invalidation.

The same strategy core is used by the backtester and live scanner. Live execution is deliberately an adapter boundary: paper trading can run without keys; live execution requires explicit exchange credentials and independent validation.

## Run
```bash
python -m venv .venv
.venv\\Scripts\\activate  # Windows
pip install -r requirements.txt
python examples/run_demo.py
uvicorn reversal_engine.api:app --app-dir src --reload
```

## Important
The included non-double-bottom patterns are extensible starter detectors, not claims of a profitable or production-validated pattern definition. Replace their generic conditions with your exact 6-12+ market conditions before live capital use. Backtest, out-of-sample, walk-forward and paper trade first.
