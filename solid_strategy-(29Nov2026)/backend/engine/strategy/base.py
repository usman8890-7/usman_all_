class BaseStrategy:
    def generate_signal(self, df, i, risk_amount, reward_ratio=None):
        """
        Generate a trade signal.
        Must return (entry, sl, tp, size) or None.
        """
        raise NotImplementedError("Strategies must implement generate_signal!")

    @property
    def name(self) -> str:
        """
        Return the string identifier of this strategy (e.g. 'smc_holy_combo').
        """
        raise NotImplementedError("Strategies must implement a unique name!")
        
    @property
    def display_name(self) -> str:
        """
        Return a beautiful human-readable name for logging and reports.
        """
        return self.name.replace("_", " ").title()
