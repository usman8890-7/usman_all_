import importlib
import sys
from pathlib import Path
from strategy.base import BaseStrategy

STRATEGY_DIR = Path(__file__).parent.resolve()
_registry = {}

def discover_strategies():
    """
    Dynamically scans the strategy/ folder for subdirectories containing a strategy.py file.
    Automatically imports the modules and registers classes inheriting from BaseStrategy.
    """
    global _registry
    _registry.clear()
    
    # Iterate through all subdirectories under strategy/
    for subdir in STRATEGY_DIR.iterdir():
        if subdir.is_dir() and not subdir.name.startswith("__") and subdir.name != "pycache":
            strategy_file = subdir / "strategy.py"
            if strategy_file.exists():
                module_name = f"strategy.{subdir.name}.strategy"
                try:
                    # Dynamically import the strategy module
                    # Ensure strategy package is reloadable
                    if module_name in sys.modules:
                        del sys.modules[module_name]
                        
                    module = importlib.import_module(module_name)
                    
                    # Search for a class inheriting from BaseStrategy
                    for name in dir(module):
                        obj = getattr(module, name)
                        if isinstance(obj, type) and issubclass(obj, BaseStrategy) and obj is not BaseStrategy:
                            instantiated = obj()
                            _registry[instantiated.name] = instantiated
                except Exception as e:
                    print(f"[REGISTRY] Warning: Could not dynamically import plugin '{subdir.name}': {e}")

# Perform initial automatic discovery
discover_strategies()

def get_strategy(name: str) -> BaseStrategy:
    """
    Get a single strategy instance by its name.
    """
    if name not in _registry:
        # Re-run discovery just in case a new strategy was added at runtime
        discover_strategies()
    if name not in _registry:
        raise KeyError(f"Strategy '{name}' not found in registry! Available strategies: {list(_registry.keys())}")
    return _registry[name].__class__()

def get_all_strategies():
    """
    Returns the dictionary of all discovered strategies.
    """
    return _registry
