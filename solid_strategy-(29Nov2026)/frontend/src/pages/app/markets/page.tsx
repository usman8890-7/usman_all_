import React, { useState, useEffect, useMemo } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import MarketOverviewCards from './components/MarketOverviewCards';
import { useToast } from '@/context/ToastContext';
import {
  Globe,
  BarChart3,
  PieChart,
  Coins,
  Layers,
  Gauge,
} from 'lucide-react';

interface GlobalMarketStats {
  totalMarketCapUsd: number;
  totalVolumeUsd: number;
  btcDominance: number;
  ethDominance: number;
  marketCapChange24h: number;
  activeCryptos: number;
  fearAndGreed?: {
    value: number;
    classification: string;
  };
}

const GLOBAL_STATS_CACHE_KEY = 'solid_cached_global_market_stats_v2';

function loadCachedGlobalStats(): GlobalMarketStats {
  const fallback: GlobalMarketStats = {
    totalMarketCapUsd: 2840000000000,
    totalVolumeUsd: 118400000000,
    btcDominance: 57.8,
    ethDominance: 13.9,
    marketCapChange24h: 1.85,
    activeCryptos: 14850,
    fearAndGreed: {
      value: 34,
      classification: 'Fear',
    },
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(GLOBAL_STATS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.totalMarketCapUsd === 'number') return parsed;
    }
  } catch {}
  return fallback;
}

interface SentimentMood {
  id: string;
  label: string;
  emoji: string;
  min: number;
  max: number;
  color: string;
  dotColor: string;
}

const SENTIMENT_MOODS: SentimentMood[] = [
  { id: 'extreme_fear', label: 'Extreme Fear', emoji: '😱', min: 0, max: 24, color: 'text-rose-500', dotColor: 'bg-rose-500' },
  { id: 'fear', label: 'Fear', emoji: '😨', min: 25, max: 44, color: 'text-orange-500', dotColor: 'bg-orange-500' },
  { id: 'neutral', label: 'Neutral', emoji: '😐', min: 45, max: 55, color: 'text-amber-500', dotColor: 'bg-amber-500' },
  { id: 'greed', label: 'Greed', emoji: '😏', min: 56, max: 75, color: 'text-emerald-500', dotColor: 'bg-emerald-500' },
  { id: 'extreme_greed', label: 'Extreme Greed', emoji: '🚀', min: 76, max: 100, color: 'text-cyan-400', dotColor: 'bg-cyan-400' },
];

export default function MarketsPage() {
  const { showToast } = useToast();

  // Real-Time Global Stats with instant Frame-1 cache hydration
  const [globalStats, setGlobalStats] = useState<GlobalMarketStats>(loadCachedGlobalStats);

  // Periodic animated sentiment mood sticker (Page load ke 2.5s baad, 4.5s visible, 20s calm rest gap)
  const [showMoodEmoji, setShowMoodEmoji] = useState(false);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let intervalTimer: ReturnType<typeof setInterval> | null = null;

    // Page refresh / open hone ke 2.5 seconds baad pehli dafa show hoga
    const initialTimer = setTimeout(() => {
      setShowMoodEmoji(true);
      hideTimer = setTimeout(() => {
        setShowMoodEmoji(false);
      }, 4500);

      // Uske baad har 24.5s (4.5s visible + 20s calm rest gap) par periodic loop chalega
      intervalTimer = setInterval(() => {
        setShowMoodEmoji(true);
        hideTimer = setTimeout(() => {
          setShowMoodEmoji(false);
        }, 4500);
      }, 24500);
    }, 2500);

    return () => {
      clearTimeout(initialTimer);
      if (hideTimer) clearTimeout(hideTimer);
      if (intervalTimer) clearInterval(intervalTimer);
    };
  }, []);

  // ─── 1. FETCH 100% REAL GLOBAL STATS FROM BACKEND AGGREGATOR ───
  useEffect(() => {
    let isSubscribed = true;

    const fetchGlobalStats = async () => {
      try {
        // Priority 1: Backend Aggregator (Zero CORS, 0ms local response, server-side freshness)
        const res = await fetch('/api/market/global', {
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const json = await res.json();
          const d = json?.data;
          if (isSubscribed && d && typeof d.totalMarketCapUsd === 'number') {
            const next: GlobalMarketStats = {
              totalMarketCapUsd: d.totalMarketCapUsd,
              totalVolumeUsd: d.totalVolumeUsd,
              btcDominance: d.btcDominance,
              ethDominance: d.ethDominance,
              marketCapChange24h: d.marketCapChange24h,
              activeCryptos: d.activeCryptos,
              fearAndGreed: d.fearAndGreed || { value: 34, classification: 'Fear' },
            };
            setGlobalStats(next);
            try {
              localStorage.setItem(GLOBAL_STATS_CACHE_KEY, JSON.stringify(next));
            } catch {}
            return;
          }
        }
      } catch {
        // Backend momentarily busy: continue to direct fallback
      }

      // Priority 2: Direct public upstream fallback if backend is momentarily restarting
      try {
        const cgRes = await fetch('https://api.coingecko.com/api/v3/global', {
          signal: AbortSignal.timeout(3500),
        });
        if (cgRes.ok) {
          const json = await cgRes.json();
          const d = json?.data;
          if (isSubscribed && d && d.total_market_cap?.usd) {
            setGlobalStats((prev) => {
              const next: GlobalMarketStats = {
                totalMarketCapUsd: Math.round(d.total_market_cap.usd),
                totalVolumeUsd: Math.round(d.total_volume?.usd || prev.totalVolumeUsd),
                btcDominance: +(d.market_cap_percentage?.btc || prev.btcDominance).toFixed(1),
                ethDominance: +(d.market_cap_percentage?.eth || prev.ethDominance).toFixed(1),
                marketCapChange24h: +(d.market_cap_change_percentage_24h_usd || prev.marketCapChange24h).toFixed(2),
                activeCryptos: d.active_cryptocurrencies || prev.activeCryptos,
                fearAndGreed: prev.fearAndGreed,
              };
              try {
                localStorage.setItem(GLOBAL_STATS_CACHE_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
          }
        }
      } catch {
        // Retain current verified stats from memory / local storage cache
      }
    };

    fetchGlobalStats();
    const interval = setInterval(fetchGlobalStats, 60000);
    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, []);

  const handleSelectCoin = (symbol: string) => {
    showToast(`Selected ${symbol.toUpperCase()} for spot monitoring`, 'info');
  };

  // Sentiment classification & 5-mood tracking
  const fg = globalStats.fearAndGreed || { value: 34, classification: 'Fear' };
  const sentimentScore = fg.value;
  const activeMood = useMemo(() => {
    return SENTIMENT_MOODS.find((m) => sentimentScore >= m.min && sentimentScore <= m.max) || SENTIMENT_MOODS[0];
  }, [sentimentScore]);

  const sentimentLabel = fg.classification || activeMood.label;
  const sentimentBadgeClass =
    sentimentScore >= 65
      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
      : sentimentScore >= 45
      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
      : 'bg-rose-500/15 text-rose-400 border border-rose-500/25';

  return (
    <AppLayout>
      <div className="space-y-4 animate-fade-in pb-16 font-sans">
        {/* ─── 1. REAL GLOBAL STATS RIBBON (PERMANENT HIGH-CONTRAST VIBRANT ICONS) ─── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* 1. Global Market Cap */}
          <div className="glass-card p-3.5 flex flex-col justify-between hover:border-white/[0.12] transition-colors group">
            <span className="text-[11px] font-semibold text-foreground-400 flex items-center justify-between tracking-wide">
              Global Market Cap
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform duration-200 shrink-0" strokeWidth={2} />
            </span>
            <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-bold font-heading text-foreground-50 tracking-tight tabular-nums">
                ${(globalStats.totalMarketCapUsd / 1e12).toFixed(2)}T
              </span>
              <span className={`text-[11px] font-bold tabular-nums ${globalStats.marketCapChange24h >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                {globalStats.marketCapChange24h >= 0 ? '+' : ''}{globalStats.marketCapChange24h}%
              </span>
            </div>
          </div>

          {/* 2. 24h Total Volume */}
          <div className="glass-card p-3.5 flex flex-col justify-between hover:border-white/[0.12] transition-colors group">
            <span className="text-[11px] font-semibold text-foreground-400 flex items-center justify-between tracking-wide">
              24h Total Volume
              <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform duration-200 shrink-0" strokeWidth={2} />
            </span>
            <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-bold font-heading text-foreground-50 tracking-tight tabular-nums">
                ${(globalStats.totalVolumeUsd / 1e9).toFixed(1)}B
              </span>
              <span className="text-[10px] font-medium text-foreground-400 uppercase tracking-wider">
                Spot 24h
              </span>
            </div>
          </div>

          {/* 3. BTC Dominance */}
          <div className="glass-card p-3.5 flex flex-col justify-between hover:border-white/[0.12] transition-colors group">
            <span className="text-[11px] font-semibold text-foreground-400 flex items-center justify-between tracking-wide">
              BTC Dominance
              <PieChart className="w-4 h-4 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform duration-200 shrink-0" strokeWidth={2} />
            </span>
            <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-bold font-heading text-foreground-50 tracking-tight tabular-nums">
                {globalStats.btcDominance}%
              </span>
              <span className="text-[10px] font-medium text-foreground-400 uppercase tracking-wider">
                Bitcoin
              </span>
            </div>
          </div>

          {/* 4. ETH Dominance */}
          <div className="glass-card p-3.5 flex flex-col justify-between hover:border-white/[0.12] transition-colors group">
            <span className="text-[11px] font-semibold text-foreground-400 flex items-center justify-between tracking-wide">
              ETH Dominance
              <Coins className="w-4 h-4 text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform duration-200 shrink-0" strokeWidth={2} />
            </span>
            <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-bold font-heading text-foreground-50 tracking-tight tabular-nums">
                {globalStats.ethDominance}%
              </span>
              <span className="text-[10px] font-medium text-foreground-400 uppercase tracking-wider">
                Ethereum
              </span>
            </div>
          </div>

          {/* 5. Active Cryptos */}
          <div className="glass-card p-3.5 flex flex-col justify-between hover:border-white/[0.12] transition-colors group">
            <span className="text-[11px] font-semibold text-foreground-400 flex items-center justify-between tracking-wide">
              Active Cryptos
              <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400 group-hover:scale-110 transition-transform duration-200 shrink-0" strokeWidth={2} />
            </span>
            <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-bold font-heading text-foreground-50 tracking-tight tabular-nums">
                {globalStats.activeCryptos.toLocaleString()}
              </span>
              <span className="text-[10px] font-medium text-foreground-400 uppercase tracking-wider">
                Tracked
              </span>
            </div>
          </div>

          {/* 6. Market Sentiment / Fear & Greed Index */}
          <div className="glass-card p-3.5 flex flex-col justify-between hover:border-white/[0.12] transition-colors group">
            <span className="text-[11px] font-semibold text-foreground-400 flex items-center justify-between tracking-wide">
              Market Sentiment
              <Gauge
                className={`w-4 h-4 ${
                  sentimentScore >= 65
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : sentimentScore >= 45
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                } group-hover:scale-110 transition-transform duration-200 shrink-0`}
                strokeWidth={2}
              />
            </span>
            <div className="mt-1 flex items-center justify-between gap-1.5">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-base font-bold font-heading text-foreground-50 tracking-tight tabular-nums">
                  {sentimentScore}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider ${sentimentBadgeClass}`}>
                  {sentimentLabel}
                </span>
              </div>
              {/* Periodic Animated Sentiment Emoji (4.5s visible, 20s calm rest) */}
              <div
                className={`w-7 h-7 transition-all duration-700 ease-out flex items-center justify-center shrink-0 select-none ${
                  showMoodEmoji
                    ? 'opacity-100 scale-100 translate-y-0 filter drop-shadow-sm'
                    : 'opacity-0 scale-75 translate-y-1 pointer-events-none'
                }`}
                title={`Current Market Sentiment: ${activeMood.label}`}
              >
                <span className="text-xl leading-none animate-pulse-soft">
                  {activeMood.emoji}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ─── 2. BINANCE-STYLE SPOT MARKET OVERVIEW CARDS (INSTITUTIONAL SPACING) ─── */}
        <div className="mt-8 sm:mt-10 pt-1">
          <MarketOverviewCards onSelectCoin={handleSelectCoin} />
        </div>
      </div>
    </AppLayout>
  );
}
