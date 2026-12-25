"""Long-only wrapper — uses terminal SMCStrategy with direction=long."""
from app.strategies.terminal_bridge import SMCStrategy

__all__ = ["SMCStrategy"]

# Backward compatibility alias
LongOnlyStrategy = SMCStrategy
