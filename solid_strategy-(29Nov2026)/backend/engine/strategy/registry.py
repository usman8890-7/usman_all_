"""
Strategy Registry — Dual Governance Reversal Engine (Scenario 2)
Exclusively powers the platform with Apex 200 EMA Reclaim and Wyckoff Base Accumulation.
All legacy conflicting strategies (Mean Reversion, Liquidity Sweep, etc.) have been permanently purged.
"""
import importlib
import sys
from pathlib import Path
from strategy.base import BaseStrategy

STRATEGY_DIR = Path(__file__).parent.resolve()

ACTIVE_STRATEGIES = [
    "apex_200_ema_reclaim"
]

_registry = {}


def discover_strategies():
    """
    Loads all active strategies from their subdirectories.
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


def get_strategy(name: str = "dual_governance_scenario_2") -> BaseStrategy:
    """
    Return a fresh instance of the canonical Dual Governance Reversal strategy.
    Always safely maps any strategy request to the canonical apex_200_ema_reclaim engine.
    """
    target = "apex_200_ema_reclaim"
    if target not in _registry:
        discover_strategies()

    if target in _registry:
        return _registry[target].__class__()
    
    raise KeyError(f"Canonical strategy '{target}' could not be initialized.")


def get_all_strategies() -> dict:
    """Returns all discovered strategy instances."""
    return _registry
