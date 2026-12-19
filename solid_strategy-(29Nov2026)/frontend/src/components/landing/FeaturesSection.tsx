const features = [
  {
    icon: 'ri-brain-line',
    title: 'AI Strategy Builder',
    description:
      'Describe your strategy in plain English and let AI generate, optimize, and deploy it automatically. No coding required — just your trading intuition.',
    gradient: 'from-primary-500/20 to-primary-500/5',
    delay: '0s',
  },
  {
    icon: 'ri-flask-line',
    title: 'Advanced Backtesting',
    description:
      'Test strategies against years of historical data with realistic fees, slippage, and market conditions. Validate before risking real capital.',
    gradient: 'from-accent-500/20 to-accent-500/5',
    delay: '0.08s',
  },
  {
    icon: 'ri-robot-2-line',
    title: 'Automated Bot Trading',
    description:
      'Deploy bots that run 24/7 across multiple exchanges. Monitor performance, adjust parameters, and scale your trading operation effortlessly.',
    gradient: 'from-secondary-500/20 to-secondary-500/5',
    delay: '0.16s',
  },
  {
    icon: 'ri-shield-check-line',
    title: 'Risk Management',
    description:
      'Built-in position sizing, stop-loss rules, and risk scoring protect your capital. Set max drawdown limits and never lose more than you planned.',
    gradient: 'from-red-500/20 to-red-500/5',
    delay: '0.24s',
  },
  {
    icon: 'ri-pie-chart-2-line',
    title: 'Portfolio Analytics',
    description:
      'Real-time portfolio tracking with Sharpe ratio, Sortino, drawdown charts, and allocation breakdowns. Know exactly how your strategies perform.',
    gradient: 'from-primary-500/20 to-accent-500/5',
    delay: '0.32s',
  },
  {
    icon: 'ri-shuffle-line',
    title: 'Multi-Exchange Support',
    description:
      'Connect Binance, Bybit, OKX, KuCoin, and more via secure API keys. Trade across exchanges from a single unified dashboard.',
    gradient: 'from-accent-500/20 to-secondary-500/5',
    delay: '0.4s',
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="relative py-20 md:py-28">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
        <div className="text-center mb-14">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-xs font-medium text-primary-400 mb-4 whitespace-nowrap">
            Platform Features
          </span>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1]">
            Everything You Need to
            <br />
            <span className="bg-gradient-to-r from-primary-400 to-accent-400 bg-clip-text text-transparent">
              Trade Like a Pro
            </span>
          </h2>
          <p className="mt-4 text-base md:text-lg text-foreground-400 max-w-[620px] mx-auto leading-relaxed">
            From strategy creation to execution, our platform handles the entire trading workflow so you can focus on what matters — making profitable decisions.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group relative p-6 rounded-2xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 hover:-translate-y-1 animate-slide-up"
              style={{ animationDelay: feature.delay }}
            >
              <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />
              <div className="relative">
                <div className="w-11 h-11 rounded-3xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-4 group-hover:border-primary-500/30 transition-colors">
                  <i className={`${feature.icon} text-xl text-foreground-300 group-hover:text-primary-400 transition-colors`} />
                </div>
                <h3 className="text-base font-semibold text-foreground-100 font-heading mb-2 whitespace-nowrap">
                  {feature.title}
                </h3>
                <p className="text-sm text-foreground-500 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}