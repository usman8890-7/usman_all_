import { useState } from 'react';
import { metricData } from './dashboardData';

export default function MetricCards() {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
      {metricData.map((metric, idx) => {
        const isUp = metric.trend === 'up';
        const isNeutral = metric.trend === 'neutral';
        const arrowIcon = isUp ? 'ri-arrow-up-line' : isNeutral ? 'ri-subtract-line' : 'ri-arrow-down-line';
        const trendColor = isUp ? 'text-accent-400' : isNeutral ? 'text-foreground-500' : 'text-danger-400';
        const trendBg = isUp ? 'bg-accent-500/10' : isNeutral ? 'bg-background-200/30' : 'bg-danger-500/10';
        const iconColor = isUp ? 'text-accent-400' : isNeutral ? 'text-foreground-400' : 'text-danger-400';

        return (
          <div
            key={metric.id}
            onMouseEnter={() => setHoveredId(metric.id)}
            onMouseLeave={() => setHoveredId(null)}
            className="group relative bg-background-100 rounded-2xl p-4 cursor-default transition-all duration-300"
            style={{
              animationDelay: `${idx * 40}ms`,
              animation: 'slideUp 0.45s ease-out both',
              opacity: 0,
              transform: hoveredId === metric.id ? 'translateY(-4px)' : 'translateY(0)',
              boxShadow: hoveredId === metric.id
                ? `0 8px 32px oklch(var(--primary-500) / 0.08)`
                : 'none',
            }}
          >
            {/* Glass highlight on hover */}
            <div
              className="absolute inset-0 rounded-2xl bg-white/[0.02] transition-opacity duration-300 pointer-events-none"
              style={{ opacity: hoveredId === metric.id ? 1 : 0 }}
            />

            <div className="flex items-center justify-between mb-3 relative z-10">
              <p className="text-[10px] font-semibold text-foreground-500 uppercase tracking-[0.1em]">{metric.label}</p>
              <div
                className={`w-7 h-7 rounded-lg ${trendBg} flex items-center justify-center flex-shrink-0 transition-all duration-300`}
                style={{ transform: hoveredId === metric.id ? 'scale(1.15)' : 'scale(1)' }}
              >
                <i className={`${metric.icon} ${iconColor} text-[13px]`} />
              </div>
            </div>

            <p className="text-[1.45rem] font-bold text-foreground-50 tracking-tight leading-none mb-2 tabular-nums relative z-10">
              {metric.value}
            </p>

            <div className="flex items-center gap-1.5 relative z-10">
              <div className={`w-4 h-4 rounded-full ${trendBg} flex items-center justify-center`}>
                <i className={`${arrowIcon} ${trendColor} text-[9px]`} />
              </div>
              <span className={`text-[11px] font-semibold ${trendColor}`}>{metric.subValue}</span>
            </div>

            {/* Accent dot on hover */}
            <div
              className="absolute top-3 right-3 w-1.5 h-1.5 rounded-full bg-primary-500/40 transition-all duration-300 pointer-events-none"
              style={{ opacity: hoveredId === metric.id ? 1 : 0, transform: hoveredId === metric.id ? 'scale(1)' : 'scale(0)' }}
            />
          </div>
        );
      })}
    </div>
  );
}