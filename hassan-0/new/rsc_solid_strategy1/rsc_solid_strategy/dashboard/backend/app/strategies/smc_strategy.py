"""Re-export terminal SMC strategy (single source: project root strategy.py)."""
from app.strategies.terminal_bridge import Config, SMCAnalyzer, SMCStrategy

__all__ = ["SMCStrategy", "SMCAnalyzer", "Config"]
