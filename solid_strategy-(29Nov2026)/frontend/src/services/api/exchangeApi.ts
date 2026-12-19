import { apiClient } from './apiClient';

export interface ExchangeKeyData {
  id: string;
  exchangeName: string;
  apiKeyMasked: string;
  isVerified: boolean;
  createdAt: string;
}

export interface LiveExchangeBalance {
  asset: string;
  name?: string;
  category?: 'stablecoins' | 'majors' | 'altcoins';
  free: number;
  locked: number;
  total: number;
  price: number;
  change24h?: number;
  usdValue: number;
}

export interface LiveBalanceResponse {
  success: boolean;
  exchange: string;
  isDemo?: boolean;
  isRealCredentialsVerified?: boolean;
  accountType?: 'SPOT' | 'FUTURES';
  balances: LiveExchangeBalance[];
  openOrders?: any[];
  recentTrades?: any[];
  totalUsd: number;
  error?: string;
}

export type PortfolioHistoryPeriod = '1D' | '1W' | '1M' | '1Y' | 'All';

export interface PortfolioHistoryPoint {
  time: number;
  value: number;
  pnlUsd?: number;
  pnlPct?: number;
  btcPct?: number;
  btcValue?: number;
}

export interface PortfolioDailyBar {
  time: number;
  label: string;
  pnlUsd: number;
  pnlPct: number;
  value: number;
  isProfit: boolean;
  cumPnlUsd?: number;
  cumPnlPct?: number;
}

export interface AccountPerformanceStats {
  totalFills: number;
  buyFills: number;
  sellFills: number;
  tradedPairs: number;
  totalVolumeUsd: number;
  totalFeesUsd: number;
  realizedPnlUsd: number;
  realizedCostBasisUsd: number;
  realizedPnlPct: number;
  closedTrades: number;
  wins: number;
  losses: number;
  winRate: number | null;
  grossProfitUsd: number;
  grossLossUsd: number;
  profitFactor: number | null;
  unrealizedPnlUsd: number;
  openCostBasisUsd: number;
  unrealizedPnlPct: number;
  unmatchedSells: number;
  firstTradeAt: number | null;
  lastTradeAt: number | null;
}

export interface PortfolioHistoryResponse {
  success: boolean;
  exchange: string;
  isDemo: boolean;
  accountUid?: string;
  period: PortfolioHistoryPeriod;
  interval: string;
  points: PortfolioHistoryPoint[];
  dailyBars?: PortfolioDailyBar[];
  hasTradeHistory: boolean;
  inceptionAt: number | null;
  startValue: number;
  endValue: number;
  changeUsd: number;
  changePct: number;
  btcChangePct?: number;
  btcAlphaPct?: number;
  maxDrawdownPct: number;
  peakValue: number;
  winDays?: number;
  lossDays?: number;
  stats: AccountPerformanceStats;
  generatedAt: number;
  error?: string;
}

export interface PlaceOrderPayload {
  symbol: string;
  pair?: string;
  side?: 'BUY' | 'SELL';
  type?: 'MARKET' | 'LIMIT';
  price?: number;
  quantity?: number;
  quoteAmount: number;
  quoteAsset: string;
  targetPrice?: number;
  stopLossPrice?: number;
  exchange?: string;
  isDemo?: boolean;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
  connectionId?: string;
  vaultScopeKey?: string;
  signalId?: string;
}

export interface PlaceOrderResponse {
  success: boolean;
  status: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN';
  orderId: string;
  ocoId?: string;
  ocoAttached?: boolean;
  ocoWarning?: string;
  symbol: string;
  pair: string;
  side: string;
  orderType: string;
  execPrice: number;
  origQty?: number;
  executedQty: number;
  netQty?: number;
  fillPct?: number;
  allocatedUsdt: number;
  quoteAsset: string;
  tpPrice?: number;
  slPrice?: number;
  placedAt: number;
  filledAt?: number;
  isLiveExchange?: boolean;
  isDemo?: boolean;
  scopeKey?: string;
  message?: string;
  error?: string;
}

export interface ClosePositionPayload {
  orderId?: string;
  ocoId?: string;
  symbol: string;
  pair?: string;
  quantity?: number;
  allocatedUsdt?: number;
  execPrice?: number;
  exchange?: string;
  isDemo?: boolean;
  targetQuoteAsset?: string;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
  connectionId?: string;
  vaultScopeKey?: string;
  signalId?: string;
}

export interface ClosePositionResponse {
  success: boolean;
  status: 'CLOSED';
  orderId?: string;
  symbol: string;
  pair: string;
  exitPrice: number;
  realizedPnl: number;
  realizedPnlPct: number;
  closedAt: number;
  message?: string;
  error?: string;
}

export interface UpdateTpSlPayload {
  orderId?: string;
  ocoId?: string;
  symbol: string;
  pair?: string;
  quantity?: number;
  targetPrice: number;
  stopLossPrice: number;
  exchange?: string;
  isDemo?: boolean;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
  connectionId?: string;
  vaultScopeKey?: string;
}

export interface UpdateTpSlResponse {
  success: boolean;
  orderId?: string;
  ocoId?: string;
  tpPrice?: number;
  slPrice?: number;
  message?: string;
  error?: string;
}

export interface CancelOrderPayload {
  orderId: string;
  symbol: string;
  pair?: string;
  exchange?: string;
  isDemo?: boolean;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
  connectionId?: string;
  vaultScopeKey?: string;
}

export interface SyncOrderItemInput {
  signalId?: string;
  orderId: string;
  ocoId?: string;
  symbol: string;
  pair?: string;
  quoteAsset?: string;
  orderType?: 'MARKET' | 'LIMIT';
  status: 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED';
  execPrice: number;
  origQty?: number;
  quantity: number;
  allocatedUsdt: number;
  tpPrice?: number;
  slPrice?: number;
  placedAt?: number;
}

export interface SyncedOrderItemResult {
  signalId?: string;
  orderId: string;
  ocoId?: string;
  ocoAttached?: boolean;
  ocoWarning?: string;
  symbol: string;
  pair: string;
  status: 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED' | 'CLOSED';
  execPrice: number;
  origQty: number;
  executedQty: number;
  fillPct: number;
  allocatedUsdt: number;
  justFilled?: boolean;
  justCancelled?: boolean;
  justClosedOnExchange?: boolean;
  exitPrice?: number;
  exitReason?: 'TP_HIT' | 'SL_HIT' | 'MANUAL_EXCHANGE_EXIT';
  realizedPnl?: number;
  realizedPnlPct?: number;
}

export interface SyncOrdersPayload {
  orders: SyncOrderItemInput[];
  exchange?: string;
  isDemo?: boolean;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
  connectionId?: string;
  vaultScopeKey?: string;
}

export interface SyncOrdersResponse {
  success: boolean;
  orders: SyncedOrderItemResult[];
  error?: string;
}

export interface ConvertCandidateItem {
  asset: string;
  free: number;
  locked: number;
  total: number;
  priceUsd: number;
  valueUsd: number;
  pair: string | null;
  quoteAsset: string | null;
  pairPrice: number;
  sellQty: number;
  sellQtyStr: string;
  notional: number;
  minNotional: number;
  minQty: number;
  convertible: boolean;
  reasonCode?: 'NO_MARKET' | 'BELOW_MIN_NOTIONAL' | 'BELOW_MIN_QTY' | 'NO_BALANCE' | 'NO_PRICE' | 'EXCHANGE_REJECTED';
  reason?: string;
}

export interface ConvertPreviewResponse {
  success: boolean;
  exchange: string;
  isDemo?: boolean;
  targetQuote: 'USDT' | 'USDC';
  stableBalances: Record<string, { free: number; locked: number; total: number }>;
  totalUsd: number;
  assets: ConvertCandidateItem[];
  convertibleUsd: number;
  dustUsd: number;
  updatedAt: number;
  error?: string;
}

export interface ConvertDustPayload {
  assets: string[] | 'ALL';
  targetQuote: 'USDT' | 'USDC';
  exchange?: string;
  isDemo?: boolean;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
}

export interface ConvertDustResponse {
  success: boolean;
  partial?: boolean;
  converted: Array<{
    asset: string;
    pair: string | null;
    quoteAsset?: string | null;
    amount: number;
    receivedQuote: number;
    valueUsd?: number;
    orderId?: string;
    success: boolean;
    reasonCode?: string;
    error?: string;
  }>;
  totalReceived: number;
  targetQuote: string;
  isDemo?: boolean;
  message?: string;
  error?: string;
}

export interface CancelOrderResponse {
  success: boolean;
  status: 'CANCELLED';
  orderId: string;
  message?: string;
  error?: string;
}

export const exchangeApi = {
  // Fetch user connected exchange API keys
  getKeys: async () => {
    return apiClient<{ success: boolean; data: ExchangeKeyData[] }>('/exchange/keys');
  },

  // Save new encrypted exchange API key
  saveKey: async (exchangeName: string, apiKey: string, apiSecret: string) => {
    return apiClient<{ success: boolean; message: string; data: ExchangeKeyData }>('/exchange/keys', {
      method: 'POST',
      body: JSON.stringify({ exchangeName, apiKey, apiSecret }),
    });
  },

  // Fetch real-time live account balances with sub-second accuracy (strict Demo vs Live)
  fetchLiveBalances: async (
    exchange: string,
    apiKey: string,
    secret: string,
    passphrase?: string,
    isDemo?: boolean
  ) => {
    return apiClient<LiveBalanceResponse>('/exchange/balance', {
      method: 'POST',
      body: JSON.stringify({ exchange, apiKey, secret, passphrase, isDemo }),
    });
  },

  // Real account equity curve + account-specific performance statistics
  fetchPortfolioHistory: async (exchange: string, apiKey: string, secret: string, period: PortfolioHistoryPeriod) => {
    return apiClient<PortfolioHistoryResponse>('/exchange/portfolio-history', {
      method: 'POST',
      body: JSON.stringify({ exchange, apiKey, secret, period }),
    });
  },

  // Place Spot Order (Market or Limit) with Automatic TP/SL OCO Attachment
  placeOrder: async (payload: PlaceOrderPayload) => {
    return apiClient<PlaceOrderResponse>('/exchange/order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 1-Click Close Position at Market Price
  closePosition: async (payload: ClosePositionPayload) => {
    return apiClient<ClosePositionResponse>('/exchange/order/close', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Cancel Pending Limit Order
  cancelOrder: async (payload: CancelOrderPayload) => {
    return apiClient<CancelOrderResponse>('/exchange/order/cancel', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Real-Time Exchange Sync of Active Spot Orders
  syncOrders: async (payload: SyncOrdersPayload) => {
    return apiClient<SyncOrdersResponse>('/exchange/order/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },


  // Update Take-Profit and Stop-Loss Orders on Exchange
  updateTpSl: async (payload: UpdateTpSlPayload) => {
    return apiClient<UpdateTpSlResponse>('/exchange/order/update-tpsl', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Preview Convert / Sweep with exact live exchange filters
  getConvertPreview: async (payload: {
    exchange?: string;
    apiKey?: string;
    secret?: string;
    passphrase?: string;
    isDemo?: boolean;
    targetQuote?: 'USDT' | 'USDC';
  }) => {
    return apiClient<ConvertPreviewResponse>('/exchange/order/convert-preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Convert / Sweep Altcoins and Dust into USDT or USDC
  convertToStable: async (payload: ConvertDustPayload) => {
    return apiClient<ConvertDustResponse>('/exchange/order/convert-to-stable', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Fetch real-time open orders from exchange
  getOpenOrders: async (payload: {
    apiKey?: string;
    secret?: string;
    passphrase?: string;
    exchange?: string;
    isDemo?: boolean;
  }) => {
    return apiClient<{ success: boolean; host?: string; isDemo?: boolean; orders: any[] }>('/exchange/open-orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
