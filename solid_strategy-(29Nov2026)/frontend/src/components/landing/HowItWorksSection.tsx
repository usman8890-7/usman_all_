const stepsData = [
  {
    step: '01',
    icon: 'ri-plug-line',
    title: 'Connect Your Exchange',
    description:
      'Link your exchange accounts via secure API keys. We support Binance, Bybit, OKX, KuCoin, and more with read-only or trading permissions.',
    delay: '0s',
    reverse: false,
  },
  {
    step: '02',
    icon: 'ri-lightbulb-line',
    title: 'Create or Choose a Strategy',
    description:
      'Use our AI Strategy Builder to describe your approach in plain language, or pick from 500+ pre-built strategies in the marketplace.',
    delay: '0.1s',
    reverse: true,
  },
  {
    step: '03',
    icon: 'ri-flask-line',
    title: 'Backtest & Optimize',
    description:
      'Run comprehensive backtests across years of historical data. The AI automatically optimizes parameters for maximum risk-adjusted returns.',
    delay: '0.2s',
    reverse: false,
  },
  {
    step: '04',
    icon: 'ri-file-copy-2-line',
    title: 'Paper Trade First',
    description:
      'Test your strategy in a simulated environment with real market data. Validate performance before risking a single dollar of real capital.',
    delay: '0.3s',
    reverse: true,
  },
  {
    step: '05',
    icon: 'ri-rocket-line',
    title: 'Deploy Live & Monitor',
    description:
      'Deploy with one click. Your bot runs 24/7 while you monitor performance, receive alerts, and adjust parameters from anywhere.',
    delay: '0.4s',
    reverse: false,
  },
];

export default function HowItWorksSection() {
  return (
    <section id="workflow" className="relative py-20 md:py-28">
      <div className="absolute inset-0 bg-gradient-to-b from-background-50 via-background-100/30 to-background-50 pointer-events-none" />
      <div className="relative max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
        <div className="text-center mb-16">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-accent-500/10 border border-accent-500/20 text-xs font-medium text-accent-400 mb-4 whitespace-nowrap">
            How It Works
          </span>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1]">
            From Idea to Live Trading
            <br />
            <span className="bg-gradient-to-r from-foreground-400 to-foreground-200 bg-clip-text text-transparent">
              In 5 Simple Steps
            </span>
          </h2>
          <p className="mt-4 text-base md:text-lg text-foreground-400 max-w-[620px] mx-auto leading-relaxed">
            No complex setup. No coding. Just connect, create, test, and deploy. Our platform handles the heavy lifting.
          </p>
        </div>

        <div className="relative">
          <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-primary-500/30 via-accent-500/20 to-transparent -translate-x-1/2" />
          <div className="space-y-8 lg:space-y-12">
            {stepsData.map((step) => (
              <div
                key={step.step}
                className={`flex flex-col lg:flex-row items-center gap-6 lg:gap-12 ${
                  step.reverse ? 'lg:flex-row-reverse' : ''
                } animate-slide-up`}
                style={{ animationDelay: step.delay }}
              >
                <div className="lg:w-1/2 flex lg:justify-end justify-center">
                  <div className={step.reverse ? 'lg:pl-16 relative' : 'lg:pr-16 relative'}>
                    <div className="relative z-10 w-20 h-20 rounded-2xl bg-background-100 border border-background-200/50 flex items-center justify-center group hover:border-primary-500/30 transition-colors">
                      <div className="text-center">
                        <div className="text-lg font-bold text-foreground-50 font-heading">
                          {step.step}
                        </div>
                        <i className={`${step.icon} text-xl text-primary-400`} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="lg:w-1/2">
                  <div className={step.reverse ? 'lg:pr-16' : 'lg:pl-16'}>
                    <div className="p-6 rounded-2xl border border-background-200/30 bg-background-100/40 hover:border-primary-500/15 transition-all">
                      <h3 className="text-lg font-semibold text-foreground-100 font-heading mb-2 whitespace-nowrap">
                        {step.title}
                      </h3>
                      <p className="text-sm text-foreground-500 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}