"""
Strategy Registry — discovers and loads the 2 active strategies.

Active Strategies:
  1. liquidity_sweep_reversal  (Strategy #1)
  2. mean_reversion            (Strategy #2)
"""
import importlib
import sys
from pathlib import Path
from strategy.base import BaseStrategy

STRATEGY_DIR = Path(__file__).parent.resolve()

# Only these 2 strategy IDs are active. Any reference to old strategies
# (smc_holy_combo, smc_multi_confirmation, strategy_3, strategy_4) is invalid.
ACTIVE_STRATEGIES = ["liquidity_sweep_reversal", "mean_reversion"]

_registry = {}


def discover_strategies():
    """
    Loads only the 2 active strategies from their subdirectories.
    Each directory must contain a strategy.py with a class inheriting BaseStrategy.
    """
    global _registry
    _registry.clear()

    for strat_name in ACTIVE_STRATEGIES:
        subdir = STRATEGY_DIR / strat_name
        strategy_file = subdir / "strategy.py"
        if not strategy_file.exists():
            print(f"[REGISTRY] Warning: Strategy folder '{strat_name}' not found at {subdir}")
            continue

        module_name = f"strategy.{strat_name}.strategy"
        try:
            # Force fresh import (avoid stale cache)
            if module_name in sys.modules:
                del sys.modules[module_name]
            module = importlib.import_module(module_name)

            for name in dir(module):
                obj = getattr(module, name)
                if isinstance(obj, type) and issubclass(obj, BaseStrategy) and obj is not BaseStrategy:
                    instance = obj()
                    _registry[instance.name] = instance
                    break
        except Exception as e:
            print(f"[REGISTRY] Error loading strategy '{strat_name}': {e}")


# Run discovery on import
discover_strategies()


def get_strategy(name: str) -> BaseStrategy:
    """
    Return a fresh instance of the named strategy.
    Raises KeyError if strategy is not in the active registry.
    """
    _ALIASES = {
        "1":                        "liquidity_sweep_reversal",
        "strategy_1":               "liquidity_sweep_reversal",
        "liquidity_sweep_reversal": "liquidity_sweep_reversal",
        "2":                        "mean_reversion",
        "strategy_2":               "mean_reversion",
        "mean_reversion":           "mean_reversion",
    }
    resolved = _ALIASES.get(str(name).lower(), name)

    if resolved not in _registry:
        discover_strategies()
    if resolved not in _registry:
        raise KeyError(
            f"Strategy '{name}' (resolved: '{resolved}') not found. "
            f"Available: {list(_registry.keys())}"
        )
    # Return a fresh instance each time (avoid shared state between bots)
    return _registry[resolved].__class__()


def get_all_strategies() -> dict:
    """Returns all discovered strategy instances."""
    return _registry
