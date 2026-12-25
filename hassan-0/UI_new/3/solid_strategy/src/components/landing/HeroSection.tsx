import { Link } from 'react-router-dom';

export default function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      <div className="absolute inset-0">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, oklch(var(--foreground-50)) 1px, transparent 0)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="absolute w-[600px] h-[600px] rounded-full opacity-[0.06] blur-[120px]"
          style={{
            background: 'radial-gradient(circle, oklch(var(--primary-500)), transparent 70%)',
            top: '10%',
            left: '47.9764%',
            transform: 'translate(-50%, -50%) translate(-3.37274px, -4.43076px)',
          }}
        />
        <div
          className="absolute w-[400px] h-[400px] rounded-full opacity-[0.04] blur-[100px]"
          style={{
            background: 'radial-gradient(circle, oklch(var(--accent-500)), transparent 70%)',
            bottom: '10%',
            right: '28.6509%',
            transform: 'translate(2.02364px, 2.65845px)',
          }}
        />
      </div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[20%] left-0 w-full h-px bg-gradient-to-r from-transparent via-primary-500/10 to-transparent" />
        <div className="absolute top-[60%] left-0 w-full h-px bg-gradient-to-r from-transparent via-accent-500/5 to-transparent" />
        <div className="absolute top-[85%] left-0 w-full h-px bg-gradient-to-r from-transparent via-foreground-300/5 to-transparent" />
      </div>
      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14 flex flex-col lg:flex-row items-center gap-12 lg:gap-20 py-20 lg:py-32">
        <div className="flex-1 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 mb-6 animate-fade-in">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-500 animate-pulse" />
            <span className="text-xs font-medium text-primary-400 whitespace-nowrap">
              Next-Gen Crypto Trading
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold font-heading tracking-tight leading-[1.08] animate-slide-up">
            <span style={{ color: '#386AF0' }} className="block">AI-Powered</span>
            <span style={{ color: '#386AF0' }} className="block">Crypto Algo</span>
            <span
              style={{
                background: 'linear-gradient(90deg, #1388D6 0%, #1099C6 50%, #0DA8B5 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                paddingBottom: '8px',
                marginBottom: '-8px',
                paddingRight: '8px',
                marginRight: '-8px',
              }}
              className="block"
            >
              Trading
            </span>
            <span
              style={{
                background: 'linear-gradient(90deg, #0DA8B5 0%, #06BC6E 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                paddingBottom: '8px',
                marginBottom: '-8px',
                paddingRight: '8px',
                marginRight: '-8px',
              }}
              className="block"
            >
              Platform
            </span>
          </h1>
          <p
            className="mt-6 text-base md:text-lg text-foreground-500 max-w-[540px] lg:max-w-none leading-relaxed animate-slide-up"
            style={{ animationDelay: '0.1s' }}
          >
            Build, backtest, and deploy algorithmic crypto trading strategies without writing a single
            line of code. Enterprise-grade AI that analyzes crypto markets, executes trades, and
            optimizes your portfolio — all in one platform.
          </p>
          <div
            className="mt-8 flex flex-col sm:flex-row items-center gap-3 justify-center lg:justify-start animate-slide-up"
            style={{ animationDelay: '0.2s' }}
          >
            <Link
              to="/auth/register"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600 transition-all cursor-pointer whitespace-nowrap shadow-[0_0_40px_rgba(79,124,255,0.2)] hover:shadow-[0_0_60px_rgba(79,124,255,0.35)] flex items-center justify-center active:scale-98"
            >
              Start Trading Free<i className="ri-arrow-right-line ml-2" />
            </Link>
            <button className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-background-100/80 backdrop-blur-sm border border-background-200/60 text-sm font-medium text-foreground-300 hover:text-foreground-100 hover:border-background-300 transition-all cursor-pointer whitespace-nowrap active:scale-98">
              <i className="ri-play-circle-line mr-2" />
              Watch Demo
            </button>
          </div>
          <div
            className="mt-10 flex flex-wrap items-center gap-6 justify-center lg:justify-start animate-slide-up"
            style={{ animationDelay: '0.3s' }}
          >
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                <div className="w-7 h-7 rounded-full bg-background-300 border-2 border-background-50 flex items-center justify-center">
                  <span className="text-[10px] text-foreground-500 font-medium">A</span>
                </div>
                <div className="w-7 h-7 rounded-full bg-background-300 border-2 border-background-50 flex items-center justify-center">
                  <span className="text-[10px] text-foreground-500 font-medium">B</span>
                </div>
                <div className="w-7 h-7 rounded-full bg-background-300 border-2 border-background-50 flex items-center justify-center">
                  <span className="text-[10px] text-foreground-500 font-medium">C</span>
                </div>
                <div className="w-7 h-7 rounded-full bg-background-300 border-2 border-background-50 flex items-center justify-center">
                  <span className="text-[10px] text-foreground-500 font-medium">D</span>
                </div>
              </div>
              <span className="text-xs text-foreground-500 whitespace-nowrap">10,000+ traders</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-star-fill text-xs text-secondary-500" />
              <i className="ri-star-fill text-xs text-secondary-500" />
              <i className="ri-star-fill text-xs text-secondary-500" />
              <i className="ri-star-fill text-xs text-secondary-500" />
              <i className="ri-star-fill text-xs text-secondary-500" />
              <span className="text-xs text-foreground-500 ml-1 whitespace-nowrap">4.9 rating</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-shield-check-line text-sm text-accent-500" />
              <span className="text-xs text-foreground-500 whitespace-nowrap">SOC 2 Certified</span>
            </div>
          </div>
        </div>
        <div
          className="flex-1 w-full max-w-[560px] animate-scale-in"
          style={{ animationDelay: '0.15s' }}
        >
          <div className="relative">
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-primary-500/10 via-transparent to-accent-500/5 blur-2xl" />
            <div className="relative rounded-2xl border border-background-200/50 bg-background-100/80 backdrop-blur-sm overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.3)]">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-background-200/30">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28CA41]" />
                </div>
                <div className="flex-1 mx-4 h-6 rounded-lg bg-background-200/40 flex items-center px-3">
                  <i className="ri-search-line text-[10px] text-foreground-600 mr-2" />
                  <span className="text-[10px] text-foreground-600">Search markets, strategies...</span>
                </div>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-background-200/30 rounded-xl p-3">
                    <div className="text-[10px] text-foreground-600 mb-1 whitespace-nowrap">
                      Portfolio
                    </div>
                    <div className="text-sm font-bold text-foreground-200 font-heading whitespace-nowrap">
                      $284,650
                    </div>
                    <div className="text-[10px] mt-0.5 whitespace-nowrap text-accent-500">
                      +2.4%
                    </div>
                  </div>
                  <div className="bg-background-200/30 rounded-xl p-3">
                    <div className="text-[10px] text-foreground-600 mb-1 whitespace-nowrap">
                      Today's PnL
                    </div>
                    <div className="text-sm font-bold text-foreground-200 font-heading whitespace-nowrap">
                      +$3,240
                    </div>
                    <div className="text-[10px] mt-0.5 whitespace-nowrap text-accent-500">
                      +1.8%
                    </div>
                  </div>
                  <div className="bg-background-200/30 rounded-xl p-3">
                    <div className="text-[10px] text-foreground-600 mb-1 whitespace-nowrap">
                      Running Bots
                    </div>
                    <div className="text-sm font-bold text-foreground-200 font-heading whitespace-nowrap">
                      5 Active
                    </div>
                    <div className="text-[10px] mt-0.5 whitespace-nowrap text-accent-500">
                      All Profitable
                    </div>
                  </div>
                </div>
                <div className="bg-background-200/20 rounded-xl p-4 h-[160px] relative overflow-hidden">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] text-foreground-500">BTC/USDT · 1H</span>
                    <span className="text-xs font-semibold text-accent-500 font-heading">
                      $67,284.50
                    </span>
                  </div>
                  <svg viewBox="0 0 400 100" className="w-full h-[80px]" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="oklch(var(--accent-500))" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="oklch(var(--accent-500))" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0,80 Q20,70 40,60 T80,45 T120,55 T160,35 T200,40 T240,25 T280,30 T320,15 T360,20 T400,10"
                      fill="none"
                      stroke="oklch(var(--accent-500))"
                      strokeWidth="2"
                    />
                    <path
                      d="M0,80 Q20,70 40,60 T80,45 T120,55 T160,35 T200,40 T240,25 T280,30 T320,15 T360,20 T400,10 L400,100 L0,100 Z"
                      fill="url(#chartGrad)"
                    />
                  </svg>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-background-200/30 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-medium text-foreground-300 whitespace-nowrap">
                        ETH Scalper
                      </div>
                      <div className="text-[10px] text-foreground-600 mt-0.5">48 trades</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-500" />
                      <span className="text-xs font-semibold text-accent-500 font-heading">
                        +12.4%
                      </span>
                    </div>
                  </div>
                  <div className="bg-background-200/30 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-medium text-foreground-300 whitespace-nowrap">
                        BTC Grid
                      </div>
                      <div className="text-[10px] text-foreground-600 mt-0.5">126 trades</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-500" />
                      <span className="text-xs font-semibold text-accent-500 font-heading">
                        +8.1%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -top-6 -right-6 w-12 h-12 rounded-xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center animate-pulse">
              <i className="ri-robot-2-line text-primary-400" />
            </div>
            <div
              className="absolute -bottom-4 -left-4 px-3 py-1.5 rounded-lg bg-accent-500/10 border border-accent-500/20 text-[10px] font-medium text-accent-400 whitespace-nowrap animate-slide-up"
              style={{ animationDelay: '0.5s' }}
            >
              <i className="ri-checkbox-circle-fill mr-1 text-accent-500" />
              AI Strategy Deployed
            </div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background-50 to-transparent pointer-events-none" />
    </section>
  );
}