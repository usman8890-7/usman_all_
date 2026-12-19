// Shared Validation Schemas using simple interface & TypeScript definitions
export interface CreateBotPayload {
  name: string;
  strategyId: string;
  pair: string;
  exchange: string;
  mode: 'paper' | 'live';
  allocatedCapital: number;
}

export interface CreateStrategyPayload {
  title: string;
  description: string;
  indicators: string[];
  riskRewardRatio: number;
  timeframe: string;
  isPublic?: boolean;
}

export interface AddExchangeKeyPayload {
  exchangeName: string;
  apiKey: string;
  apiSecret: string;
  passphrase?: string;
}

export interface PromptAiPayload {
  prompt: string;
  timeframe?: string;
  riskTolerance?: 'low' | 'medium' | 'high';
}
