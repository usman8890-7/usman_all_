from strategy.base import BaseStrategy
from strategy.model import generate_signal as smc_generate_signal

class SMCHolyComboStrategy(BaseStrategy):
    def generate_signal(self, df, i, risk_amount, reward_ratio=None):
        """
        Executes the locked approved SMC Holy Combo strategy.
        Guarantees 100% preservation of the original verified code.
        """
        return smc_generate_signal(df, i, risk_amount, reward_ratio)

    @property
    def name(self) -> str:
        return "smc_holy_combo"
