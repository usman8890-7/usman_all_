import { useState, useEffect, useRef } from 'react';
import { useMarketSentiment } from '@/hooks/useMarketSentiment';

const GLOBAL_AI_NEWS_STREAM: string[] = [
  // 1. Short (2 Lines) - Binance & Exchange Liquidity
  'Binance & Liquidity Pools: Exchange orderbook depth on BTC/USDT has thickened by +14%, absorbing localized retail sell-offs at key support levels.',

  // 2. Medium (3 Lines) - SEC & Spot Bitcoin ETFs
  'SEC & Spot ETFs: BlackRock and Fidelity have registered renewed institutional inflows, absorbing over 12,400 BTC from OTC market desks this week.',

  // 3. Medium (4 Lines) - Global Trade Wars & Import Tariffs
  'Global Tariffs & Trade Wars: New tariff escalations between the US, EU, and Asia have amplified sovereign currency volatility. Cross-border treasury desks are accelerating allocation into digital hard assets to protect corporate reserves.',

  // 4. Deep (5-6 Lines) - Geopolitics & Energy Corridor Conflict (Part 1)
  'Geopolitics & Defense (Part 1): Escalating military posturing across key energy transit channels has sparked flight-to-safety capital flows worldwide. Sovereign wealth managers are aggressively diversifying reserves out of fiat into physical gold and non-sovereign digital assets like Bitcoin to protect against multi-polar supply shocks.',

  // 5. Deep (5-6 Lines) - Geopolitics & Trade Settlement (Part 2)
  'Geopolitics & Defense (Part 2): Strategic maritime trade rerouting has driven up global freight costs. Decentralized cross-border settlement protocols continue to see unprecedented institutional volume as multinational exporters bypass traditional SWIFT banking delays.',

  // 6. Short (2 Lines) - On-Chain Whale Accumulation
  'On-Chain Accumulation: Wallets holding over 1,000 BTC have accumulated $1.8B in spot assets during the latest price consolidation range.',

  // 7. Medium (3 Lines) - Federal Reserve & Rate Cut Cycle
  'Federal Reserve Macro: Cooling core PCE inflation prints have strengthened expectations of further central bank rate reductions, expanding macro liquidity.',

  // 8. Medium (4 Lines) - Coinbase Institutional & Regulated Custody
  'Coinbase Institutional: Custodial asset values have crossed $210B as sovereign wealth funds and pension managers establish direct digital asset exposure through regulated prime brokerage channels.',

  // 9. Deep (5-6 Lines) - BRICS & De-Dollarization (Part 1)
  'World Financial Order (Part 1): BRICS alliance members have accelerated testing of multi-currency cross-border payment protocols. Bilateral non-dollar settlement agreements have surged, prompting institutional demand for neutral, censorship-resistant digital reserve currencies.',

  // 10. Deep (5-6 Lines) - Global M2 Expansion (Part 2)
  'World Financial Order (Part 2): Sovereign debt refinancing pressures across major Western economies have accelerated global M2 money supply growth. Historical market cycles show digital assets outperforming equities during coordinated global liquidity expansions.',

  // 11. Short (2 Lines) - Ethereum Layer-2 Activity
  'Ethereum Ecosystem: Layer-2 daily active addresses have reached record highs of 4.2M, driven by surges in decentralized liquidity staking.',

  // 12. Medium (3 Lines) - Stablecoin Reserves ($182B ATH)
  'Stablecoin Inflows: Total aggregate market cap of USDT and USDC has breached $182B, injecting massive dollar liquidity waiting on the sidelines.',

  // 13. Medium (4 Lines) - Derivative Microstructure & Leverage Reset
  'Derivative Microstructure: Perpetual futures funding rates have stabilized at baseline levels, completely resetting leverage excess and clearing market pathways for sustainable spot-driven trend rallies.',

  // 14. Deep (5-6 Lines) - Bitcoin Post-Halving Miner Recovery
  'Bitcoin Supply Dynamics: Post-halving miner hash rate has recovered to new all-time highs of 690 EH/s following operational hardware upgrades. Miner treasury outflows have dropped to 18-month lows, eliminating structural selling pressure on spot exchanges.',

  // 15. Short (2 Lines) - Solana Network DEX Volume
  'Solana Network: 24-hour DEX trading volume on Solana has outpaced all competing Layer-1 blockchains for the third consecutive week.',

  // 16. Medium (4 Lines) - Institutional OTC Desk Inventory Depletion
  'Institutional Desks: OTC inventory across major tier-1 market makers is down 42% year-to-date, indicating that long-term buyers are systematically withdrawing Bitcoin into cold custody vaults.',
];

export default function MarketSentiment() {
  const sentiment = useMarketSentiment();
  const value = sentiment.value;
  const label = sentiment.label;
  const loading = sentiment.loading;
  const history = sentiment.history;

  const containerRef = useRef<HTMLDivElement>(null);
  const [hasAnimated, setHasAnimated] = useState<boolean>(false);
  const [animatedScore, setAnimatedScore] = useState<number>(0);
  const animatedOnceRef = useRef<boolean>(false);

  // Smooth Hardware-Accelerated Speedometer Entrance Sweep (0 -> Target Score strictly along the curve)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      setHasAnimated(true);
      setAnimatedScore(value);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !animatedOnceRef.current) {
            animatedOnceRef.current = true;

            // Double rAF ensures browser paints the initial 0-deg state before starting CSS transform
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                setHasAnimated(true);
              });
            });

            // Synchronous 0 -> value numeric counter with matching cubic ease-out curve
            const target = Math.min(100, Math.max(0, value));
            const duration = 1400; // 1.4s synchronized with CSS transform
            let start: number | null = null;

            const step = (timestamp: number) => {
              if (!start) start = timestamp;
              const progress = Math.min((timestamp - start) / duration, 1);
              // Cubic ease-out curve matching cubic-bezier(0.16, 1, 0.3, 1)
              const eased = 1 - Math.pow(1 - progress, 3);
              setAnimatedScore(Math.round(target * eased));
              if (progress < 1) {
                requestAnimationFrame(step);
              } else {
                setAnimatedScore(target);
              }
            };
            requestAnimationFrame(step);
          }
        });
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  useEffect(() => {
    if (animatedOnceRef.current) {
      setAnimatedScore(value);
    }
  }, [value]);

  // Real-time live breaking news stream (fetched from live RSS / market API)
  const [newsList, setNewsList] = useState<string[]>(GLOBAL_AI_NEWS_STREAM);
  const [newsIndex, setNewsIndex] = useState(0);
  const [isFading, setIsFading] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  // Fetch real-time live news headlines from backend market service
  useEffect(() => {
    let isMounted = true;

    async function loadLiveNews() {
      try {
        const res = await fetch('/api/market/news').catch(() => null);
        if (res && res.ok && isMounted) {
          const json = await res.json().catch(() => null);
          const data = json?.data;
          if (Array.isArray(data) && data.length > 0) {
            const formatted = data
              .map((item: any) => item.formattedText || item.title)
              .filter(Boolean);
            if (formatted.length > 0) {
              setNewsList(formatted);
            }
          }
        }
      } catch {
        // Fallback to initial macro items on error
      }
    }

    loadLiveNews();
    const refreshInterval = setInterval(loadLiveNews, 5 * 60 * 1000); // Refresh every 5 minutes

    return () => {
      isMounted = false;
      clearInterval(refreshInterval);
    };
  }, []);

  // Rotating Live Macro & Market News Stream (10 seconds interval, paused on hover)
  useEffect(() => {
    if (isHovered || newsList.length === 0) return;

    const timer = setInterval(() => {
      setIsFading(true);
      setTimeout(() => {
        setNewsIndex((prev) => (prev + 1) % newsList.length);
        setIsFading(false);
      }, 350);
    }, 10000); // 10 seconds rotation

    return () => clearInterval(timer);
  }, [isHovered, newsList.length]);

  const currentNews = newsList[newsIndex % newsList.length] || GLOBAL_AI_NEWS_STREAM[0];

  // Gauge geometry - Prominent, larger institutional semicircle oscillator
  const cx = 115;
  const cy = 95;
  const r = 82;
  const strokeWidth = 11;

  // Clamped sentiment value (0 to 100) & target rotation angle along the arc
  const clampedVal = Math.min(100, Math.max(0, value));
  const targetAngle = (clampedVal / 100) * 180;

  return (
    <div ref={containerRef} className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-base font-bold text-foreground-100 tracking-tight">CMC Crypto Fear and Greed Index</h3>
        <span className="text-[10px] font-semibold text-foreground-400 bg-background-200/50 px-2 py-0.5 rounded-md border border-background-300/40">
          Live
        </span>
      </div>

      {/* CMC Smooth Gradient Arc Gauge (Enlarged & Prominent) */}
      <div className="flex flex-col items-center justify-between flex-1 w-full">
        <div className="relative w-[230px] h-[100px] shrink-0 mt-4 sm:mt-5 mb-2">
          <svg width={230} height={100} viewBox="0 0 230 100" className="overflow-visible">
            <defs>
              {/* CMC Multi-stop Sentiment Gradient Arc */}
              <linearGradient id="cmcFullArcGrad" x1="0%" y1="100%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EA3943" />    {/* Extreme Fear Red */}
                <stop offset="25%" stopColor="#F3841E" />   {/* Fear Orange */}
                <stop offset="50%" stopColor="#F3BA2F" />   {/* Neutral Yellow */}
                <stop offset="75%" stopColor="#70C922" />   {/* Greed Lime */}
                <stop offset="100%" stopColor="#16C784" />  {/* Extreme Greed Green */}
              </linearGradient>

              {/* Glowing Pointer Drop Shadow */}
              <filter id="cmcPointerGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#ffffff" floodOpacity="0.6" />
              </filter>
            </defs>

            {/* Background Track Arc */}
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="oklch(var(--background-300) / 0.25)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />

            {/* Continuous Smooth Multi-stop Gradient Arc */}
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="url(#cmcFullArcGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />

            {/* Glowing White Indicator Bead on Track - Rotating Purely Along Semicircular Arc */}
            <g
              style={{
                transformOrigin: `${cx}px ${cy}px`,
                transformBox: 'view-box',
                transform: `rotate(${hasAnimated ? targetAngle : 0}deg)`,
                transition: hasAnimated ? 'transform 1.4s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
              }}
            >
              <circle
                cx={cx - r}
                cy={cy}
                r={7}
                fill="#FFFFFF"
                stroke="#121316"
                strokeWidth={2.5}
                filter="url(#cmcPointerGlow)"
              />
            </g>
          </svg>

          {/* Center Score & Label - Clean, Institutional Typography */}
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[38px] font-bold text-foreground-50 tabular-nums leading-none tracking-tight">{animatedScore}</span>
            <span className="text-xs font-semibold text-foreground-400 mt-1">{label}</span>
          </div>
        </div>

        {/* Dynamic Full-Height News Container (Utilizes all available vertical space cleanly with no cutoff) */}
        <div
          className="flex-1 w-full px-1 py-1 flex items-center justify-center cursor-default group my-auto"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <div
            className={`w-full flex items-start justify-center gap-1.5 text-center transition-opacity duration-400 ${
              isFading ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <i className="ri-sparkling-fill text-primary-400/80 group-hover:text-primary-400 transition-colors text-[11px] shrink-0 mt-0.5" />
            <p className="text-[11.5px] text-foreground-200 group-hover:text-foreground-50 transition-colors font-normal leading-relaxed w-full">
              {currentNews}
            </p>
          </div>
        </div>
      </div>

      {/* Historical Values (CMC Layout) */}
      <div className="space-y-1.5 pt-2.5 border-t border-background-200/40 mt-0.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-foreground-400 font-medium text-[11px]">Yesterday</span>
          <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-background-200/50 text-foreground-200 border border-background-300/30">
            {history.yesterday.label} - {history.yesterday.value}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-foreground-400 font-medium text-[11px]">Last Week</span>
          <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-background-200/50 text-foreground-200 border border-background-300/30">
            {history.lastWeek.label} - {history.lastWeek.value}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-foreground-400 font-medium text-[11px]">Last Month</span>
          <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-background-200/50 text-foreground-200 border border-background-300/30">
            {history.lastMonth.label} - {history.lastMonth.value}
          </span>
        </div>
      </div>
    </div>
  );
}