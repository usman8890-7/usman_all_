export default function MarketSentiment() {
  const value = 72;
  const label = 'Greed';
  const description = 'Market sentiment is bullish. Traders are confident but cautious of overheating.';

  const size = 150;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = Math.PI * radius;

  const getColor = (v: number) => {
    if (v <= 25) return 'oklch(var(--accent-500))';
    if (v <= 45) return 'oklch(var(--secondary-500))';
    if (v <= 55) return 'oklch(var(--foreground-400))';
    if (v <= 75) return 'oklch(var(--primary-500))';
    return 'oklch(var(--danger-500))';
  };

  const pct = value / 100;
  const dash = pct * circumference;
  const arcColor = getColor(value);

  return (
    <div className="bg-background-100 rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground-200">Fear & Greed Index</h3>
        <span className="text-[10px] font-semibold text-foreground-500 bg-background-200/30 px-2.5 py-0.5 rounded-lg">24h</span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center">
        <div className="relative" style={{ width: size, height: size / 2 + 15 }}>
          <svg width={size} height={size / 2 + 15} viewBox={`0 0 ${size} ${size / 2 + 15}`}>
            <path
              d={`M ${strokeWidth / 2} ${size / 2 + 8} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2 + 8}`}
              fill="none"
              stroke="oklch(var(--background-200) / 0.6)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <path
              d={`M ${strokeWidth / 2} ${size / 2 + 8} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size / 2 + 8}`}
              fill="none"
              stroke={arcColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-1">
            <span className="text-[1.65rem] font-bold text-foreground-50 tracking-tight leading-none tabular-nums">{value}</span>
            <span className="text-xs font-semibold mt-0.5" style={{ color: arcColor }}>{label}</span>
          </div>
        </div>

        <p className="text-[11px] text-foreground-500 text-center mt-4 leading-relaxed max-w-[200px]">{description}</p>
      </div>

      <div className="flex items-center justify-between mt-3 pt-3">
        <div className="flex flex-col items-center">
          <span className="text-[9px] text-foreground-600 uppercase tracking-wider">Extreme Fear</span>
          <span className="text-[10px] font-semibold text-accent-400 mt-0.5">0</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-[9px] text-foreground-600 uppercase tracking-wider">Neutral</span>
          <span className="text-[10px] font-semibold text-foreground-400 mt-0.5">50</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-[9px] text-foreground-600 uppercase tracking-wider">Extreme Greed</span>
          <span className="text-[10px] font-semibold text-danger-400 mt-0.5">100</span>
        </div>
      </div>
    </div>
  );
}