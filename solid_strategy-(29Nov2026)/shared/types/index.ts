// Global Shared Types for Solid Strategy SaaS Platform

export type UserRole = 'trader' | 'fund_manager' | 'admin';

export type PlanId = 'free' | 'pro' | 'enterprise';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  planId: PlanId;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type BotStatus = 'active' | 'paused' | 'stopped' | 'error';
export type TradingMode = 'paper' | 'live';

export interface TradingBot {
  id: string;
  userId: string;
  name: string;
  strategyId: string;
  pair: string; // e.g. BTC/USDT
  exchange: string; // e.g. Binance
  mode: TradingMode;
  status: BotStatus;
  allocatedCapital: number;
  totalProfit: number;
  winRate: number;
  totalTrades: number;
  createdAt: string;
  updatedAt: string;
}

export interface TradingStrategy {
  id: string;
  userId: string;
  title: string;
  description: string;
  indicators: string[];
  riskRewardRatio: number;
  timeframe: string;
  winRateEstimate: number;
  isPublic: boolean;
  codeSnippet?: string;
  createdAt: string;
}

export interface TradeOrder {
  id: string;
  botId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'STOP_LOSS' | 'TAKE_PROFIT';
  price: number;
  amount: number;
  status: 'PENDING' | 'FILLED' | 'CANCELLED';
  timestamp: string;
}

export interface ExchangeApiKey {
  id: string;
  userId: string;
  exchangeName: 'binance' | 'bybit' | 'okx' | 'bitget' | 'kucoin' | 'kraken';
  apiKeyMasked: string;
  isVerified: boolean;
  createdAt: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  timestamp: string;
}
