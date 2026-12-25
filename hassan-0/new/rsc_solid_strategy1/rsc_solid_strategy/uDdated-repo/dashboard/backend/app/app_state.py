"""App-level singletons accessible across modules without circular imports."""
from app.core.exchange_manager import ExchangeManager
from app.core.bot_engine import BotEngine

exchange_manager = ExchangeManager()
bot_engine = BotEngine(exchange_manager)
