import { useState, useEffect } from 'react';

export interface HistoricalSentiment {
  yesterday: { value: number; label: string };
  lastWeek: { value: number; label: string };
  lastMonth: { value: number; label: string };
}

export interface MarketSentimentState {
  value: number;
  classification: string;
  label: string;
  subValue: string;
  description: string;
  icon: string;
  trend: 'up' | 'down' | 'neutral';
  loading: boolean;
  history: HistoricalSentiment;
}

function getMoodIcon(val: number, classification: string): string {
  const cls = classification.toLowerCase();
  if (cls.includes('extreme fear') || val <= 25) return 'ri-emotion-unhappy-line';
  if (cls.includes('fear') || val <= 45) return 'ri-emotion-sad-line';
  if (cls.includes('neutral') || val <= 55) return 'ri-emotion-normal-line';
  if (cls.includes('extreme greed') || val > 75) return 'ri-emotion-laugh-line';
  return 'ri-emotion-happy-line';
}

function getMoodTrend(val: number): 'up' | 'down' | 'neutral' {
  if (val > 55) return 'up';
  if (val < 45) return 'down';
  return 'neutral';
}

function getMoodDescription(val: number): string {
  if (val <= 25) return 'Extreme Fear in market. Potential accumulation zone for strategic buyers.';
  if (val <= 45) return 'Market sentiment is fearful. Traders remain cautious amid market volatility.';
  if (val <= 55) return 'Market sentiment is neutral. Balanced buying and selling momentum.';
  if (val <= 75) return 'Market sentiment is bullish (Greed). Strong buying volume across top crypto.';
  return 'Extreme Greed in market. Caution advised as market momentum is near peak.';
}

export function getSentimentColor(val: number): string {
  if (val <= 25) return '#FF4D6D'; // Extreme Fear Red
  if (val <= 45) return '#FF9F1C'; // Fear Orange
  if (val <= 55) return '#FFD166'; // Neutral Yellow
  if (val <= 75) return '#06D6A0'; // Greed Light Green
  return '#00E676'; // Extreme Greed Emerald
}

let cachedSentiment: MarketSentimentState = {
  value: 32,
  classification: 'Fear',
  label: 'Fear',
  subValue: 'Index: 32',
  description: 'Market sentiment is fearful. Traders remain cautious amid market volatility.',
  icon: 'ri-emotion-sad-line',
  trend: 'down',
  loading: false,
  history: {
    yesterday: { value: 32, label: 'Fear' },
    lastWeek: { value: 36, label: 'Fear' },
    lastMonth: { value: 56, label: 'Neutral' },
  },
};

export function useMarketSentiment(): MarketSentimentState {
  const [sentiment, setSentiment] = useState<MarketSentimentState>(cachedSentiment);

  useEffect(() => {
    let isMounted = true;

    async function fetchSentiment() {
      try {
        // 1. Try backend market endpoint (cached and resilient)
        const apiRes = await fetch('/api/market/sentiment').catch(() => null);
        if (apiRes && apiRes.ok) {
          const apiJson = await apiRes.json().catch(() => null);
          const data = apiJson?.data;
          if (data && typeof data.value === 'number' && isMounted) {
            const val = data.value;
            const rawClass = data.classification || 'Fear';
            const icon = getMoodIcon(val, rawClass);
            const trend = getMoodTrend(val);
            const desc = getMoodDescription(val);

            const newState: MarketSentimentState = {
              value: val,
              classification: rawClass,
              label: rawClass,
              subValue: `Index: ${val}`,
              description: desc,
              icon,
              trend,
              loading: false,
              history: {
                yesterday: data.history?.yesterday || { value: val, label: rawClass },
                lastWeek: data.history?.lastWeek || { value: val, label: rawClass },
                lastMonth: data.history?.lastMonth || { value: val, label: rawClass },
              },
            };

            cachedSentiment = newState;
            setSentiment(newState);
            return;
          }
        }
      } catch {
        if (isMounted) {
          setSentiment((prev) => ({ ...prev, loading: false }));
        }
      }
    }

    fetchSentiment();
    const interval = setInterval(fetchSentiment, 45000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return sentiment;
}
