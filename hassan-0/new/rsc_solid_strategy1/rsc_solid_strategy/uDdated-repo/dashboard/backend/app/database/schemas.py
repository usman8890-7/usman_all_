"""
Pydantic schemas for all API request/response models.
"""
from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator, ConfigDict
from pydantic.alias_generators import to_camel


# ── Settings ──────────────────────────────────────────────────────────────────

class SettingsUpdateRequest(BaseModel):
    exchange: str = "binance"
    api_key: str = ""
    secret: str = ""
    passphrase: str = ""
    mode: str = "paper"   # paper | testnet | live
    market_type: str = "spot"  # spot | futures
    profile_id: str = "default"
    account_name: Optional[str] = "Default"
    delete_account: Optional[str] = None
    switch_to_account: Optional[str] = None


class SettingsResponse(BaseModel):
    exchange: str
    mode: str
    market_type: str
    connected: bool
    has_keys: bool
    has_testnet_keys: bool = False
    has_live_keys: bool = False
    profile_id: str = "default"
    saved_keys_status: Dict[str, Dict[str, bool]] = Field(default_factory=dict)
    active_account: str = "Default"
    accounts: List[str] = Field(default_factory=list)
    account_masks: Dict[str, str] = Field(default_factory=dict)


# ── Bot ───────────────────────────────────────────────────────────────────────

class BotCreateRequest(BaseModel):
    name: str
    exchange: str = "binance"
    symbol: str
    timeframe: str
    mode: str = "paper"
    market_type: str = "spot"
    strategy_settings: Dict[str, Any] = Field(default_factory=dict)

    @field_validator("symbol")
    @classmethod
    def normalize_symbol(cls, v: str) -> str:
        return v.upper().replace("-", "").replace("/", "")

    @field_validator("timeframe")
    @classmethod
    def normalize_tf(cls, v: str) -> str:
        return v.lower().strip()


class BotResponse(BaseModel):
    id: int
    name: str
    exchange: str
    symbol: str
    timeframe: str
    mode: str
    market_type: str
    active: bool
    is_running: bool
    strategy_settings: Dict[str, Any]
    created_at: Optional[str] = None
    profit_usd: float = 0.0
    pnl_usd: float = 0.0
    win_rate_pct: float = 0.0
    bot_type: str = "Paper Trading"
    runtime_seconds: int = 0

    model_config = ConfigDict(from_attributes=True)


# ── Trade ─────────────────────────────────────────────────────────────────────

class TradeResponse(BaseModel):
    id: int
    bot_id: Optional[int] = None
    client_order_id: Optional[str] = None
    order_id: Optional[str] = None
    exchange: str
    symbol: str
    timeframe: Optional[str] = None
    market_type: str
    mode: str
    side: str
    direction: Optional[str] = None
    quantity: float
    filled_quantity: float = 0.0
    leverage: float
    entry_price: float
    stop_loss: float
    take_profit: float
    exit_price: Optional[float] = None
    mark_price: Optional[float] = None
    status: str
    exit_reason: Optional[str] = None
    setup_type: Optional[str] = None
    risk_amount_usd: float
    risk_reward_ratio: float
    actual_rr: Optional[float] = None
    pnl: float
    pnl_pct: float
    fee_paid: float
    net_pnl: float
    opened_at: Optional[str] = None
    closed_at: Optional[str] = None
    unrealized_pnl: Optional[float] = None
    reconciliation_status: Optional[str] = None
    reconciled_at: Optional[str] = None
    # Phase 4C-4: TP/SL Verification
    exchange_tp_order_id: Optional[str] = None
    exchange_sl_order_id: Optional[str] = None
    tp_sl_verified_at: Optional[str] = None
    tp_sl_recovery_count: int = 0

    # Phase 8D.4: Trade Journal
    journal_notes: Optional[str] = None
    emotional_state: Optional[str] = None
    mistake_type: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    trade_rating: Optional[int] = None
    post_review_analysis: Optional[str] = None
    screenshot_url: Optional[str] = None

    # Phase 4C-5: Exchange State Sync
    drift_resolved_at: Optional[str] = None
    drift_reason: Optional[str] = None
    manual_action_detected: Optional[bool] = False
    manual_action_details: Optional[Dict[str, Any]] = None

    model_config = ConfigDict(from_attributes=True)


class ClosePositionRequest(BaseModel):
    trade_id: int
    close_price: Optional[float] = None   # None = use current market price
    quantity: Optional[float] = None      # None = close full position
    force: Optional[bool] = False


class CloseAllPositionsRequest(BaseModel):
    mode: str = "all"  # "paper" | "testnet" | "live" | "all"
    direction: Optional[str] = None
    force: Optional[bool] = False


class ModifyPositionRequest(BaseModel):
    trade_id: int
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None


class ScaleInRequest(BaseModel):
    trade_id: int
    quantity: float
    price: Optional[float] = None


class ReversePositionRequest(BaseModel):
    trade_id: int


class BreakevenRequest(BaseModel):
    trade_id: int
    fee_buffer: bool = False


class MarginLeverageRequest(BaseModel):
    trade_id: int
    leverage: int
    margin_mode: str


class UpdateNotesRequest(BaseModel):
    trade_id: int
    notes: str


class UpdateJournalRequest(BaseModel):
    trade_id: int
    journal_notes: Optional[str] = None
    emotional_state: Optional[str] = None
    mistake_type: Optional[str] = None
    tags: Optional[List[str]] = None
    trade_rating: Optional[int] = None
    post_review_analysis: Optional[str] = None
    screenshot_url: Optional[str] = None


class UpdateJournalResponse(BaseModel):
    status: str = "success"
    trade_id: int
    journal_notes: Optional[str] = None
    emotional_state: Optional[str] = None
    mistake_type: Optional[str] = None
    tags: List[str] = []
    trade_rating: Optional[int] = None
    post_review_analysis: Optional[str] = None
    screenshot_url: Optional[str] = None


# ── Position (live view) ──────────────────────────────────────────────────────

class PositionResponse(BaseModel):
    id: int
    pair: str
    side: str          # LONG | SHORT
    direction: str
    size: float
    leverage: float
    entry_price: float
    stop_loss: float
    take_profit: float
    mark_price: float
    unrealized_pnl: float
    unrealized_rr: float = 0.0
    unrealized_pnl_pct: float
    risk_reward: float
    status: str
    mode: str
    market_type: str
    opened_at: Optional[str] = None
    bot_id: Optional[int] = None
    bot_name: Optional[str] = None
    timeframe: Optional[str] = None
    strategy_id: Optional[str] = None
    strategy_name: Optional[str] = None
    trade_source: Dict[str, Any] = Field(default_factory=dict)
    reconciliation_status: Optional[str] = None
    reconciled_at: Optional[str] = None
    # Phase 4C-4: TP/SL Verification
    exchange_tp_order_id: Optional[str] = None
    exchange_sl_order_id: Optional[str] = None
    tp_sl_verified_at: Optional[str] = None
    tp_sl_recovery_count: int = 0
    # Phase 8D.3: Advanced Position Management
    funding_rate: float = 0.0
    adl_risk: int = 1
    notes: Optional[str] = None


class OrphanPositionResponse(BaseModel):
    id: int
    exchange: str
    symbol: str
    side: str
    size: float
    entry_price: float
    leverage: float
    mode: str
    market_type: str
    detected_at: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class OrphanResolveRequest(BaseModel):
    id: int
    action: str  # close | adopt
    bot_id: Optional[int] = None


class ProtectionVerifyRequest(BaseModel):
    trade_id: int


class ProtectionRecoverRequest(BaseModel):
    trade_id: int
    recover_tp: bool = True
    recover_sl: bool = True


# ── Dashboard ─────────────────────────────────────────────────────────────────

class ModeSummaryResponse(BaseModel):
    mode: str
    label: str
    running_pnl_usd: float = 0.0
    running_pnl_rr: float = 0.0
    realized_pnl_usd: float = 0.0
    total_account: float = 0.0
    open_positions: int = 0
    long_positions: int = 0
    short_positions: int = 0
    running_bots: int = 0
    total_bots: int = 0
    win_trades: int = 0
    loss_trades: int = 0
    win_rate: float = 0.0
    avg_risk_reward: float = 0.0
    exposure_usd: float = 0.0
    exposure_pct: float = 0.0
    last_trade_pnl: Optional[float] = None
    last_trade_symbol: Optional[str] = None
    last_trade_status: Optional[str] = None
    market_types: List[str] = Field(default_factory=list)


class BalanceResponse(BaseModel):
    connected: bool
    mode: str
    exchange: str
    total_balance: float
    free_balance: float
    used_balance: float
    assets: List[Dict[str, Any]]
    demo_balance: float
    all_balances: Dict[str, Dict[str, float]] = Field(default_factory=dict)
    last_synced_at: Optional[datetime.datetime] = None


class PendingSignalResponse(BaseModel):
    id: int
    bot_id: int
    symbol: str
    market_type: str
    strategy_name: Optional[str] = None
    side: str
    entry_price: float
    stop_loss: float
    take_profit: float
    quantity: float
    risk_amount_usd: float
    risk_reward_ratio: float
    status: str
    expiry: str
    created_at: str

    model_config = ConfigDict(from_attributes=True)


class PrioritizationStats(BaseModel):
    total_signals: int = 0
    executed_signals: int = 0
    pending_signals: int = 0
    expired_signals: int = 0
    cancelled_signals: int = 0
    avg_signal_score: float = 0.0
    queue_length: int = 0
    capital_reserved: float = 0.0
    risk_reserved: float = 0.0
    exposure_pct: float = 0.0
    available_capacity: float = 0.0


class DashboardResponse(BaseModel):
    settings: SettingsResponse
    balance: BalanceResponse
    positions: List[PositionResponse]
    trades: List[TradeResponse]
    bots: List[BotResponse]
    running_pnl_usd: float
    running_pnl_rr: float
    total_open: int
    notifications: List[Dict[str, Any]]
    pending_signals: List[PendingSignalResponse] = Field(default_factory=list)
    prioritization_stats: PrioritizationStats = Field(default_factory=PrioritizationStats)
    mode_summaries: List[ModeSummaryResponse] = Field(default_factory=list)




# ── Backtest ──────────────────────────────────────────────────────────────────

class BacktestRequest(BaseModel):
    symbol: str = "BTCUSDT"
    strategy_id: str = "smc_holy_combo"
    strategy_ids: List[str] = Field(default_factory=lambda: ["smc_holy_combo"])
    timeframe: str = "1h"
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    days: int = Field(default=45, ge=1, le=5000)
    account_size: float = Field(..., gt=0)
    account_loss_limit_usd: Optional[float] = Field(default=None, gt=0)
    loss_limit_pct: Optional[float] = Field(default=None, ge=0, le=100)
    loss_limit_type: str = "combined"
    loss_limit_relative_to_allocated: bool = False
    risk_pct: float = Field(default=1.0, gt=0, le=100)
    direction: str = "both"   # both | long | short
    reward_ratio: float = Field(default=5.3, gt=0, le=20)
    allocation_mode: str = "per_coin"
    compounding_enabled: bool = False
    compounding_frequency: str = "monthly"
    compounding_reinvest_pct: float = Field(default=50.0, ge=0, le=100)
    compounding_custom_days: int = Field(default=15, ge=1)
    compounding_cap: Optional[float] = None
    allocated_size: Optional[float] = None
    max_trades_per_day: int = Field(default=0, ge=0, le=50)  # 0 = unlimited
    max_concurrent: int = Field(default=999, ge=1, le=999)  # max simultaneous open trades per coin
    fixed_trade_size: Optional[float] = None
    allow_market_catchup: bool = True
    market_type: str = "futures"   # spot | futures
    is_multi_coin: bool = False
    exchange: str = "binance"
    maker_fee: float = Field(default=0.001, ge=0)
    taker_fee: float = Field(default=0.001, ge=0)
    # ── Strategy 4 custom parameters ──
    htf_bias_enabled: bool = True
    htf_bias_timeframe: str = "1h"
    sequential_trades_only: bool = False
    direction_lock: bool = False
    allow_pyramiding: bool = False
    min_conditions: int = 3
    # ── Strategy 5 custom parameters ──
    entry_offset: Optional[float] = None
    use_2x_sl_3_2_rr: bool = False
    partial_rr: Optional[float] = None
    partial_pct: float = 50.0

    @field_validator("direction")
    @classmethod
    def validate_direction(cls, v: str) -> str:
        allowed = {"both", "long", "short"}
        v = v.lower().strip()
        if v not in allowed:
            raise ValueError(f"direction must be one of {allowed}")
        return v

    @field_validator("symbol")
    @classmethod
    def normalize_symbol(cls, v: str) -> str:
        s = v.upper().strip().replace("-", "")
        if ":" in s:
            s = s.split(":")[0]
        return s.replace("/", "")

    @model_validator(mode="after")
    def validate_capital_limits(self) -> BacktestRequest:
        if self.allocated_size is not None and self.allocated_size > self.account_size:
            raise ValueError("Allowed Trading Capital cannot exceed Total Capital")
        return self


class MultiBacktestRequest(BaseModel):
    symbols: List[str] = Field(default_factory=lambda: ["BTCUSDT", "ETHUSDT"])
    strategy_id: str = "smc_holy_combo"
    strategy_ids: List[str] = Field(default_factory=lambda: ["smc_holy_combo"])
    timeframe: str = "1h"
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    days: int = Field(default=45, ge=1, le=5000)
    account_size: float = Field(..., gt=0)
    account_loss_limit_usd: Optional[float] = Field(default=None, gt=0)
    loss_limit_pct: Optional[float] = Field(default=None, ge=0, le=100)
    loss_limit_type: str = "combined"
    loss_limit_relative_to_allocated: bool = False
    risk_pct: float = Field(default=1.0, gt=0, le=100)
    direction: str = "both"
    reward_ratio: float = Field(default=5.3, gt=0, le=20)
    allocation_mode: str = "per_coin"
    compounding_enabled: bool = False
    compounding_frequency: str = "monthly"
    compounding_reinvest_pct: float = Field(default=50.0, ge=0, le=100)
    compounding_custom_days: int = Field(default=15, ge=1)
    compounding_cap: Optional[float] = None
    allocated_size: Optional[float] = None
    max_trades_per_day: int = Field(default=0, ge=0, le=50)  # 0 = unlimited
    max_concurrent: int = Field(default=999, ge=1, le=999)
    fixed_trade_size: Optional[float] = None
    allow_market_catchup: bool = True
    market_type: str = "futures"
    exchange: str = "binance"
    maker_fee: float = Field(default=0.001, ge=0)
    taker_fee: float = Field(default=0.001, ge=0)
    # ── Strategy 4 custom parameters ──
    htf_bias_enabled: bool = True
    htf_bias_timeframe: str = "1h"
    sequential_trades_only: bool = False
    direction_lock: bool = False
    allow_pyramiding: bool = False
    min_conditions: int = 3
    # ── Strategy 5 custom parameters ──
    entry_offset: Optional[float] = None
    use_2x_sl_3_2_rr: bool = False
    partial_rr: Optional[float] = None
    partial_pct: float = 50.0

    @field_validator("symbols")
    @classmethod
    def normalize_symbols(cls, v: List[str]) -> List[str]:
        out: List[str] = []
        for sym in v:
            s = sym.upper().strip().replace("-", "")
            if ":" in s:
                s = s.split(":")[0]
            key = s.replace("/", "")
            if key and key not in out:
                out.append(key)
        return out

    @model_validator(mode="after")
    def validate_capital_limits(self) -> MultiBacktestRequest:
        if self.allocated_size is not None and self.allocated_size > self.account_size:
            raise ValueError("Allowed Trading Capital cannot exceed Total Capital")
        return self


class PairBacktestResult(BaseModel):
    symbol: str
    result: "BacktestResponse"


class MultiBacktestResponse(BaseModel):
    pairs: List[PairBacktestResult]
    combined: "BacktestResponse"
    errors: List[str] = Field(default_factory=list)


class DailyPnl(BaseModel):
    date: str
    pnl_usd: float
    trades: int
    wins: int
    losses: int


class BacktestTradeResult(BaseModel):
    entry_date: str
    exit_date: str
    symbol: str
    side: str
    direction: str = ""
    entry_price: float
    exit_price: float
    stop_loss: float
    take_profit: float
    quantity: float
    pnl_usd: float
    fee_paid: float
    net_pnl_usd: float
    actual_rr: float
    status: str
    exit_reason: str
    setup_type: str
    duration: str = ""
    duration_minutes: int = 0
    stop_loss_pct: float = 0.0
    take_profit_pct: float = 0.0


class BacktestResponse(BaseModel):
    symbol: str
    timeframe: str
    direction: str
    date_from: str
    date_to: str
    account_size: float
    risk_pct: float
    reward_ratio: float = 5.2
    max_trades_per_day: int = 0  # 0 = unlimited
    sharpe_ratio: float = 0.0
    sortino_ratio: float = 0.0

    # Core stats
    total_trades: int
    winning_trades: int
    losing_trades: int
    long_trades: int
    short_trades: int
    win_rate: float
    profit_factor: float
    gross_profit_usd: float = 0.0
    gross_loss_usd: float = 0.0
    total_rr_win: float
    total_rr_loss: float
    net_pnl_rr: float
    gross_pnl_usd: float
    total_fees_usd: float
    net_pnl_usd: float
    largest_win_usd: float
    largest_loss_usd: float
    avg_win_usd: float
    avg_loss_usd: float
    max_drawdown_usd: float
    max_drawdown_pct: float

    daily_breakdown: List[DailyPnl]
    trades: List[BacktestTradeResult]
    run_id: Optional[int] = None
    is_short_history: bool = False

    # Pre-computed month metrics — survive localStorage (trades stripped in multi-coin)
    streak: int = 0                  # max consecutive profitable months
    profitable_months: int = 0       # total profitable months count
    total_months: int = 0            # total months in backtest range


    # Advanced Capital/Risk Metrics
    allocated_size: Optional[float] = None
    allocation_mode: Optional[str] = None
    total_account_capital: Optional[float] = None
    allowed_trading_capital: Optional[float] = None
    reserve_capital: Optional[float] = None
    risk_amount_per_trade: Optional[float] = None
    roi_on_allowed_capital: Optional[float] = None
    roi_on_total_capital: Optional[float] = None
    config: Optional[Dict[str, Any]] = None


# ── Role Permissions ──────────────────────────────────────────────────────────

class RolePermissionUpdateRequest(BaseModel):
    role: str
    can_view_dashboard: bool
    can_run_backtest: bool
    can_spot_backtest: bool
    can_access_admin: bool
    can_manage_bots: bool
    can_modify_settings: bool
    can_manage_users: bool


class RolePermissionResponse(BaseModel):
    id: int
    role: str
    can_view_dashboard: bool
    can_run_backtest: bool
    can_spot_backtest: bool
    can_access_admin: bool
    can_manage_bots: bool
    can_modify_settings: bool
    can_manage_users: bool
    can_configure_permissions: bool

    model_config = ConfigDict(from_attributes=True)


# ── Portfolio (Phase 3) ───────────────────────────────────────────────────────

class UserWalletCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    address: str = Field(..., min_length=1, max_length=128)
    wallet_type: str = "vault"  # vault | hot | yield
    chain: str = "ethereum"


class UserWalletResponse(BaseModel):
    id: int
    name: str
    address: str
    wallet_type: str
    chain: str
    balance_usd: float
    created_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class WalletTransactionResponse(BaseModel):
    id: int
    wallet_id: Optional[int] = None
    tx_hash: Optional[str] = None
    type: str
    asset: str
    amount: float
    status: str
    timestamp: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class VaultDistributionResponse(BaseModel):
    name: str
    balance: float
    pct: float
    color: str


class ExchangeOrderSnapshotResponse(BaseModel):
    id: int
    exchange: str
    mode: str
    symbol: str
    order_id: str
    client_order_id: Optional[str] = None
    side: str
    price: Optional[float] = None
    amount: Optional[float] = None
    filled: Optional[float] = None
    remaining: Optional[float] = None
    status: Optional[str] = None
    type: Optional[str] = None
    average: Optional[float] = None
    fee: Optional[str] = None
    timestamp: Optional[datetime.datetime] = None
    last_synced_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class ExchangePositionSnapshotResponse(BaseModel):
    id: int
    exchange: str
    mode: str
    symbol: str
    side: str
    size: float
    entry_price: float
    unrealized_pnl: Optional[float] = None
    leverage: float
    last_synced_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class ExchangeBalanceSnapshotResponse(BaseModel):
    id: int
    exchange: str
    mode: str
    currency: str
    total: float
    free: float
    used: float
    last_synced_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class SyncStatusResponse(BaseModel):
    balance_synced_at: Optional[datetime.datetime] = None
    position_synced_at: Optional[datetime.datetime] = None
    order_synced_at: Optional[datetime.datetime] = None
    exchange_truth_override: bool


# ── Advanced Order Type Constants ────────────────────────────────────────────
VALID_ORDER_TYPES = ("market", "limit", "stop_market", "stop_limit", "trailing_stop")
VALID_SIDES = ("BUY", "SELL")
VALID_MARKET_TYPES = ("spot", "futures")


class ManualOrderRequest(BaseModel):
    symbol: str = Field(..., description="Trading pair symbol, e.g., 'BTCUSDT'")
    side: str = Field(..., description="BUY or SELL")
    order_type: str = Field("market", description="market | limit | stop_market | stop_limit | trailing_stop")
    quantity: float = Field(..., gt=0.0, description="Order size in base currency")
    price: Optional[float] = Field(None, description="Required if order_type is 'limit' or 'stop_limit'")
    stop_price: Optional[float] = Field(None, description="Trigger price for stop_market / stop_limit orders")
    trailing_offset: Optional[float] = Field(None, gt=0.0, description="Trailing offset % for trailing_stop orders")
    take_profit: Optional[float] = Field(None, gt=0.0, description="Take profit price — creates protection order after fill")
    stop_loss: Optional[float] = Field(None, gt=0.0, description="Stop loss price — creates protection order after fill")
    leverage: int = Field(1, ge=1, le=125, description="Leverage multiplier (futures only)")
    margin_mode: str = Field("cross", description="cross or isolated (futures only)")
    market_type: str = Field("futures", description="spot or futures")

    @field_validator("side")
    @classmethod
    def validate_side(cls, v: str) -> str:
        v_upper = v.upper()
        if v_upper not in VALID_SIDES:
            raise ValueError("Side must be 'BUY' or 'SELL'")
        return v_upper

    @field_validator("order_type")
    @classmethod
    def validate_order_type(cls, v: str) -> str:
        v_lower = v.lower()
        if v_lower not in VALID_ORDER_TYPES:
            raise ValueError(f"Order type must be one of: {', '.join(VALID_ORDER_TYPES)}")
        return v_lower

    @field_validator("market_type")
    @classmethod
    def validate_market_type(cls, v: str) -> str:
        v_lower = v.lower()
        if v_lower not in VALID_MARKET_TYPES:
            raise ValueError("Market type must be 'spot' or 'futures'")
        return v_lower

    @model_validator(mode="after")
    def validate_advanced_order_fields(self) -> "ManualOrderRequest":
        if self.order_type == "limit" and self.price is None:
            raise ValueError("Price is required for limit orders")
        if self.order_type in ("stop_market", "stop_limit") and self.stop_price is None:
            raise ValueError("stop_price is required for stop_market and stop_limit orders")
        if self.order_type == "stop_limit" and self.price is None:
            raise ValueError("price (limit price) is required for stop_limit orders")
        if self.order_type == "trailing_stop" and self.trailing_offset is None:
            raise ValueError("trailing_offset (%) is required for trailing_stop orders")
        if self.order_type == "trailing_stop" and self.market_type != "futures":
            raise ValueError("Trailing Stop is only supported on futures markets")
        return self


class ManualOrderResponse(BaseModel):
    status: str = Field(..., description="'placed' or 'pending'")
    trade_id: int = Field(..., description="The ID of the generated Trade in the database")
    order_id: Optional[str] = Field(None, description="The exchange order ID (None for Paper trading)")
    client_order_id: Optional[str] = None
    symbol: str
    side: str
    quantity: float
    price: Optional[float] = None
    order_type: str
    tp_order_id: Optional[str] = Field(None, description="Exchange TP protection order ID")
    sl_order_id: Optional[str] = Field(None, description="Exchange SL protection order ID")
    protection_status: str = Field("unprotected", description="protected | partial | unprotected")


class CancelOrderRequest(BaseModel):
    order_id: str = Field(..., description="Exchange order ID to cancel")
    symbol: str = Field(..., description="Symbol of the order")


class CancelOrderResponse(BaseModel):
    status: str = Field("cancelled")
    order_id: str
    symbol: str


# ── Strategy Preset Schemas ────────────────────────────────────────────────────

class StrategyPresetCreate(BaseModel):
    name: str
    description: Optional[str] = None
    strategy_name: str
    config_json: Dict[str, Any]


class StrategyPresetResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    strategy_name: str
    config_json: Dict[str, Any]
    created_at: str

    model_config = ConfigDict(from_attributes=True)


# ── Optimization Job Schemas ───────────────────────────────────────────────────

class OptimizationJobCreate(BaseModel):
    strategy_id: str
    symbol: str
    timeframe: str
    account_size: float = Field(..., gt=0)
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    days: Optional[int] = None
    param_grid: Dict[str, List[Any]]


class OptimizationJobResponse(BaseModel):
    id: str
    status: str
    progress: float
    strategy_id: str
    symbol: str
    timeframe: str
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    days: Optional[int] = None
    param_grid: Dict[str, Any]
    best_config: Dict[str, Any]
    best_metrics: Dict[str, Any]
    results_json: List[Dict[str, Any]] = Field(default_factory=list)
    error_message: Optional[str] = None
    created_at: str
    completed_at: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ── Alerts, History, Scanner, and Automation Schemas ───────────────────────────

class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True
    )


class AlertCreateRequest(CamelModel):
    symbol: str
    condition: str
    value: float
    secondary_value: Optional[float] = None
    priority: str = "medium"
    delivery: List[str] = Field(default_factory=list)
    note: Optional[str] = None
    expires_at: Optional[str] = None
    recurring: bool = False
    cooldown_minutes: int = 5


class AlertUpdateRequest(CamelModel):
    symbol: Optional[str] = None
    condition: Optional[str] = None
    value: Optional[float] = None
    secondary_value: Optional[float] = None
    priority: Optional[str] = None
    delivery: Optional[List[str]] = None
    status: Optional[str] = None
    note: Optional[str] = None
    expires_at: Optional[str] = None
    recurring: Optional[bool] = None
    cooldown_minutes: Optional[int] = None


class AlertResponse(CamelModel):
    id: int
    symbol: str
    condition: str
    value: float
    secondary_value: Optional[float] = None
    priority: str
    delivery: List[str]
    status: str
    note: Optional[str] = None
    created_at: str
    triggered_at: Optional[str] = None
    triggered_price: Optional[float] = None
    expires_at: Optional[str] = None
    recurring: bool
    cooldown_minutes: int
    trigger_count: int
    last_triggered_at: Optional[str] = None


class AlertHistoryResponse(CamelModel):
    id: int
    alert_id: Optional[int] = None
    message: str
    symbol: str
    price: float
    trigger_price: Optional[float] = None
    trigger_value: Optional[float] = None
    condition_type: Optional[str] = None
    timestamp: str
    priority: str
    execution_latency_ms: float


class AutomationRuleCreateRequest(CamelModel):
    name: str
    trigger: str
    trigger_value: Optional[float] = None
    trigger_symbol: Optional[str] = None
    action: str
    action_target: Optional[str] = None
    cooldown_minutes: int = 5
    note: Optional[str] = None


class AutomationRuleUpdateRequest(CamelModel):
    name: Optional[str] = None
    trigger: Optional[str] = None
    trigger_value: Optional[float] = None
    trigger_symbol: Optional[str] = None
    action: Optional[str] = None
    action_target: Optional[str] = None
    status: Optional[str] = None
    cooldown_minutes: Optional[int] = None
    note: Optional[str] = None


class AutomationRuleResponse(CamelModel):
    id: int
    name: str
    trigger: str
    trigger_value: Optional[float] = None
    trigger_symbol: Optional[str] = None
    action: str
    action_target: Optional[str] = None
    status: str
    cooldown_minutes: int
    trigger_count: int
    last_triggered_at: Optional[str] = None
    last_executed_at: Optional[str] = None
    execution_status: Optional[str] = None
    execution_error: Optional[str] = None
    created_at: str
    note: Optional[str] = None


class ScannerResultResponse(CamelModel):
    id: int
    symbol: str
    signal: str
    strength: float
    price: float
    change24h: float
    volume24h: float
    volume_ratio: float
    signal_type: str
    confidence: float
    scanned_at: str
    tags: List[str]



