import { apiClient } from './apiClient';

export interface AiStrategyResponse {
  id: string;
  title: string;
  description: string;
  indicators: string[];
  riskRewardRatio: number;
  timeframe: string;
  expectedWinRate: number;
  suggestedStopLoss: string;
  suggestedTakeProfit: string;
  generatedCode: string;
}

export const aiApi = {
  // Generate strategy via AI prompt
  generateStrategy: async (prompt: string, timeframe: string = '15m', riskTolerance: string = 'medium') => {
    return apiClient<{ success: boolean; data: AiStrategyResponse }>('/ai/generate-strategy', {
      method: 'POST',
      body: JSON.stringify({ prompt, timeframe, riskTolerance }),
    });
  },
};
