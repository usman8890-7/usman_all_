import { performanceMetrics } from './dashboardData';

function RadialMeter({ label, value, target, color, description, suffix }: {
  label: string;
  value: string;
  target: number;
  color: string;
  description: string;
  suffix?: string;
}) {
  const size = 74;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const numericValue = parseFloat(value.replace(/[^0-9.]/g, ''));
  const isPercentage = value.includes('%');
  const isRisk = label === 'Risk Score';
  const maxVal = isRisk ? 100 : isPercentage ? Math.abs(target * 1.3) : target * 1.3;
  const pct = Math.min(numericValue / maxVal, 1);

  const strokeColors: Record<string, string> = {
    accent: 'oklch(var(--accent-500))',
    primary: 'oklch(var(--primary-500))',
    secondary: 'oklch(var(--secondary-500))',
    danger: 'oklch(var(--danger-400))',
  };
  const sc = strokeColors[color] || strokeColors.accent;

  return (
    <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-background-200/30 hover:bg-background-200/60 transition-all duration-250 group">
      <div className="relative w-[74px] h-[74px] flex-shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="oklch(var(--background-300) / 0.5)" strokeWidth={stroke} />
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none" stroke={sc}
            strokeWidth={stroke}
            strokeDasharray={`${pct * c} ${c}`}
            strokeLinecap="round"
            className="transition-all duration-800 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-bold text-foreground-100 tabular-nums tracking-tight leading-none">{value}{suffix || ''}</span>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-foreground-200 leading-tight">{label}</p>
        <p className="text-[10px] text-foreground-500 mt-0.5 leading-relaxed">{description}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <span className="text-[9px] font-medium text-foreground-500 uppercase tracking-wider">Target</span>
          <span className="text-[9px] font-semibold text-foreground-300">{target}{isRisk || isPercentage ? '' : ''}</span>
        </div>
      </div>
    </div>
  );
}

export default function PerformanceMeters() {
  return (
    <div className="bg-background-100 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground-200">Performance Metrics</h3>
          <p className="text-[10px] text-foreground-500 mt-0.5">Key risk & return indicators</p>
        </div>
        <span className="text-[10px] text-foreground-500 bg-background-200/30 px-2.5 py-1 rounded-lg">Last 30 days</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {performanceMetrics.map((metric) => (
          <RadialMeter
            key={metric.label}
            label={metric.label}
            value={metric.value}
            target={metric.target}
            color={metric.color}
            description={metric.description}
            suffix={metric.suffix}
          />
        ))}
      </div>
    </div>
  );
}