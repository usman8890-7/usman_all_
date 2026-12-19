'use client';

import { useState, useEffect } from 'react';
import { universeApi } from '@/lib/api';

interface RankData {
  /** Real CoinMarketCap/CoinLore global rank. Present only for coins with a known rank. */
  cmcRanks: Record<string, number>;
  /**
   * 1-indexed position in the exchange's own market-cap-sorted list.
   * Always present for every coin in the universe — used as a fallback when no CMC rank is known.
   */
  exchangePositions: Record<string, number>;
}

const rankCache: Record<string, RankData> = {};
const cacheTimestamps: Record<string, number> = {};
const listeners: Record<string, (() => void)[]> = {};

const CACHE_DURATION_MS = 60000; // 60 seconds


export function useAbsoluteRanks(exchange?: string, marketType?: string): RankData {
  const [data, setData] = useState<RankData>({ cmcRanks: {}, exchangePositions: {} });

  const ex = (exchange || 'binance').toLowerCase().trim();
  const mt = (marketType || 'futures').toLowerCase().trim();
  const cacheKey = `${ex}_${mt}`;

  useEffect(() => {
    let active = true;

    // Immediately clear stale data from a previous exchange/market so chips
    // don't show wrong rank numbers while the new fetch is in-flight.
    setData({ cmcRanks: {}, exchangePositions: {} });

    const fetchRanks = async () => {
      // 1. If cached and fresh, set immediately
      const now = Date.now();
      if (rankCache[cacheKey] && cacheTimestamps[cacheKey] && (now - cacheTimestamps[cacheKey] < CACHE_DURATION_MS)) {
        if (active) {
          setData(rankCache[cacheKey]);
        }
        return;
      }

      // 2. Fetch if not already fetching
      if (!listeners[cacheKey]) {
        listeners[cacheKey] = [];
        try {
          const { data: apiData } = await universeApi.coins(ex, mt, 'all');
          const cmcRanks: Record<string, number> = {};
          const exchangePositions: Record<string, number> = {};

          if (apiData) {
            // Real CoinMarketCap/CoinLore global ranks (only coins with known rank)
            if (apiData.ranks) {
              Object.entries(apiData.ranks).forEach(([sym, rankVal]) => {
                const rankNum = Number(rankVal);
                if (rankNum && rankNum > 0 && rankNum !== 9999) {
                  cmcRanks[sym] = rankNum;
                }
              });
            }
            // Exchange position fallback (always present for all coins in the universe)
            if (apiData.exchange_positions) {
              Object.entries(apiData.exchange_positions).forEach(([sym, pos]) => {
                exchangePositions[sym] = Number(pos);
              });
            }
          }

          const result: RankData = { cmcRanks, exchangePositions };
          rankCache[cacheKey] = result;
          cacheTimestamps[cacheKey] = Date.now();
        } catch (err) {
          console.warn(`Failed to fetch absolute ranks for ${cacheKey}:`, err);
          rankCache[cacheKey] = { cmcRanks: {}, exchangePositions: {} };
          cacheTimestamps[cacheKey] = Date.now();
        }

        // Notify all concurrent listeners
        const list = listeners[cacheKey];
        delete listeners[cacheKey];
        list.forEach(cb => cb());
      } else {
        // Wait for active fetch to complete
        listeners[cacheKey].push(() => {
          if (active) {
            setData(rankCache[cacheKey] || { cmcRanks: {}, exchangePositions: {} });
          }
        });
      }

      if (rankCache[cacheKey] && active) {
        setData(rankCache[cacheKey]);
      }
    };

    fetchRanks();

    return () => {
      active = false;
    };
  }, [ex, mt, cacheKey]);

  return data;
}
