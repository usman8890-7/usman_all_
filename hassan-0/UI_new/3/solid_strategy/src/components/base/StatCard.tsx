interface StatCardProps {
  label: string;
  value: string;
  change?: string;
  trend?: 'up' | 'down' | 'neutral';
  icon: string;
  accent?: 'primary' | 'accent' | 'secondary' | 'danger';
}

const accentStyles: Record<string, { bg: string; iconBg: string; text: string }> = {
  primary: { bg: 'bg-primary-500/10', iconBg: 'bg-primary-500/20', text: 'text-primary-400' },
  accent: { bg: 'bg-accent-500/10', iconBg: 'bg-accent-500/20', text: 'text-accent-400' },
  secondary: { bg: 'bg-secondary-500/10', iconBg: 'bg-secondary-500/20', text: 'text-secondary-400' },
  danger: { bg: 'bg-danger-500/10', iconBg: 'bg-danger-500/20', text: 'text-danger-400' },
};

export default function StatCard({ label, value, change, trend, icon, accent = 'primary' }: StatCardProps) {
  const styles = accentStyles[accent];

  return (
    <div className="glass-card p-5 flex items-start justify-between group hover:bg-background-200/40 transition-all duration-300">
      <div className="flex-1 min-w-0">
        <p className="text-xs text-foreground-500 mb-2">{label}</p>
        <p className="text-xl md:text-2xl font-bold text-foreground-50 tracking-tight mb-1">{value}</p>
        {change && (
          <p className={`text-xs font-medium flex items-center gap-1 ${
            trend === 'up' ? 'stat-trend-up' : trend === 'down' ? 'stat-trend-down' : 'text-foreground-500'
          }`}>
            <i className={`${trend === 'up' ? 'ri-arrow-up-line' : trend === 'down' ? 'ri-arrow-down-line' : 'ri-subtract-line'} text-xs`} />
            {change}
          </p>
        )}
      </div>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${styles.iconBg}`}>
        <i className={`${icon} ${styles.text} text-lg`} />
      </div>
    </div>
  );
}