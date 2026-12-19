import { apiClient } from './apiClient';

export interface BotData {
  id: string;
  name: string;
  strategyId: string;
  pair: string;
  exchange: string;
  mode: 'paper' | 'live';
  status: 'active' | 'paused' | 'stopped';
  allocatedCapital: number;
  totalProfit: number;
  winRate: number;
  totalTrades: number;
}

export const botApi = {
  // Fetch all user trading bots
  getAllBots: async () => {
    return apiClient<{ success: boolean; data: BotData[] }>('/bots');
  },

  // Create new trading bot
  createBot: async (payload: {
    name: string;
    strategyId: string;
    pair: string;
    exchange: string;
    mode: 'paper' | 'live';
    allocatedCapital: number;
  }) => {
    return apiClient<{ success: boolean; message: string; data: BotData }>('/bots', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Toggle active/paused state
  toggleBotStatus: async (botId: string) => {
    return apiClient<{ success: boolean; message: string; data: BotData }>(`/bots/${botId}/toggle`, {
      method: 'POST',
    });
  },
};
