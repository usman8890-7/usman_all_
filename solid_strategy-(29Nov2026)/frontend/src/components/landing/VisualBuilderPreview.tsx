import { Link } from 'react-router-dom';

export default function VisualBuilderPreview() {
  return (
    <>
      {/* Visual Strategy Builder Section */}
      <section className="relative py-20 md:py-28">
        <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
          <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
            <div className="flex-1 text-center lg:text-left">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-xs font-medium text-primary-400 mb-4 whitespace-nowrap">
                Visual Strategy Builder
              </span>
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1]">
                Build Strategies
                <br />
                <span className="bg-gradient-to-r from-primary-400 to-primary-500 bg-clip-text text-transparent">
                  Without Code
                </span>
              </h2>
              <p className="mt-4 text-base md:text-lg text-foreground-400 max-w-[620px] leading-relaxed">
                Drag and drop conditions, set risk parameters, and define exit rules. Our visual strategy builder makes algorithmic trading accessible to everyone — no programming required.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 justify-center lg:justify-start">
                <span className="px-3 py-1.5 rounded-lg bg-background-100 border border-background-200/40 text-xs text-foreground-400 whitespace-nowrap">
                  Visual Blocks
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-background-100 border border-background-200/40 text-xs text-foreground-400 whitespace-nowrap">
                  AI Assisted
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-background-100 border border-background-200/40 text-xs text-foreground-400 whitespace-nowrap">
                  50+ Indicators
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-background-100 border border-background-200/40 text-xs text-foreground-400 whitespace-nowrap">
                  Instant Validation
                </span>
              </div>
            </div>

            <div className="flex-1 w-full max-w-[520px]">
              <div
                className="rounded-3xl border border-background-200/40 bg-background-100/60 p-6 space-y-5 animate-scale-in"
                style={{ animationDelay: '0.15s' }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-primary-500/15 flex items-center justify-center">
                      <i className="ri-puzzle-line text-primary-400" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground-200 font-heading whitespace-nowrap">
                        BTC Scalper v2
                      </div>
                      <div className="text-[11px] text-foreground-600">Draft · Last edit 2 min ago</div>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-accent-500" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-foreground-500 uppercase tracking-wider mb-2 block">
                    IF
                  </span>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl border bg-primary-500/10 border-primary-500/20 text-primary-400">
                      <i className="ri-pulse-line text-sm" />
                      <span className="text-sm font-medium">RSI &lt; 30</span>
                      <span className="ml-auto text-[10px] font-bold text-foreground-600 uppercase">AND</span>
                    </div>
                    <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl border bg-accent-500/10 border-accent-500/20 text-accent-400">
                      <i className="ri-exchange-line text-sm" />
                      <span className="text-sm font-medium">MACD Cross</span>
                      <span className="ml-auto text-[10px] font-bold text-foreground-600 uppercase">AND</span>
                    </div>
                    <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl border bg-secondary-500/10 border-secondary-500/20 text-secondary-400">
                      <i className="ri-bar-chart-line text-sm" />
                      <span className="text-sm font-medium">Volume &gt; 2x Avg</span>
                    </div>
                  </div>
                </div>
                <div className="flex justify-center">
                  <div className="w-px h-6 bg-gradient-to-b from-primary-500/50 to-accent-500/50" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-foreground-500 uppercase tracking-wider mb-2 block">
                    THEN
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap bg-accent-500 hover:bg-accent-600 text-white">
                      BUY
                    </span>
                    <span className="px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap bg-background-200/50 border border-background-300/30 text-foreground-300">
                      Risk 2%
                    </span>
                    <span className="px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap bg-background-200/50 border border-background-300/30 text-accent-400">
                      TP +8%
                    </span>
                    <span className="px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap bg-background-200/50 border border-background-300/30 text-red-400">
                      SL -3%
                    </span>
                    <span className="px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap bg-background-200/50 border border-background-300/30 text-primary-400">
                      Trailing: ON
                    </span>
                  </div>
                </div>
                <div className="pt-2">
                  <Link
                    to="/auth/register"
                    className="w-full flex items-center justify-center py-2.5 rounded-full bg-primary-500 hover:bg-primary-600 text-sm font-semibold text-white transition-all cursor-pointer whitespace-nowrap shadow-[0_0_20px_rgba(79,124,255,0.2)] hover:shadow-[0_0_30px_rgba(79,124,255,0.35)]"
                  >
                    Deploy Strategy<i className="ri-arrow-right-line ml-2" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Backtesting Engine Section */}
      <section className="relative py-20 md:py-28 bg-background-100/20">
        <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
          <div className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-16">
            <div className="flex-1 text-center lg:text-left">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-accent-500/10 border border-accent-500/20 text-xs font-medium text-accent-400 mb-4 whitespace-nowrap">
                Backtesting Engine
              </span>
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1]">
                Test Before You
                <br />
                <span className="bg-gradient-to-r from-accent-400 to-accent-500 bg-clip-text text-transparent">
                  Risk Real Money
                </span>
              </h2>
              <p className="mt-4 text-base md:text-lg text-foreground-400 max-w-[620px] leading-relaxed">
                Our high-performance backtesting engine simulates years of market data in seconds. Realistic fees, slippage, and order execution — so your test results match real trading.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 justify-center lg:justify-start">
                <span className="px-3 py-1.5 rounded-lg bg-background-200/50 border border-background-300/20 text-xs text-foreground-400 whitespace-nowrap">
                  5+ Years History
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-background-200/50 border border-background-300/20 text-xs text-foreground-400 whitespace-nowrap">
                  Tick-Level Accuracy
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-background-200/50 border border-background-300/20 text-xs text-foreground-400 whitespace-nowrap">
                  Multi-Pair
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-background-200/50 border border-background-300/20 text-xs text-foreground-400 whitespace-nowrap">
                  Custom Fees
                </span>
              </div>
            </div>

            <div className="flex-1 w-full max-w-[520px]">
              <div
                className="rounded-2xl border border-background-200/40 bg-background-100/60 overflow-hidden animate-scale-in"
                style={{ animationDelay: '0.15s' }}
              >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-background-200/30">
                  <div className="flex items-center gap-2.5">
                    <i className="ri-flask-line text-accent-400" />
                    <span className="text-sm font-semibold text-foreground-200 font-heading whitespace-nowrap">
                      Backtest Results
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-accent-500/10 border border-accent-500/20 text-[10px] font-medium text-accent-400 whitespace-nowrap">
                    Completed
                  </span>
                </div>
                <div className="p-5">
                  <div className="grid grid-cols-3 md:grid-cols-5 gap-3 mb-5">
                    <div className="text-center p-3 rounded-xl bg-background-200/30">
                      <div className="text-sm md:text-base font-bold font-heading text-accent-400">+284.6%</div>
                      <div className="text-[10px] text-foreground-600 mt-1 whitespace-nowrap">Total Return</div>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-background-200/30">
                      <div className="text-sm md:text-base font-bold font-heading text-foreground-200">2.84</div>
                      <div className="text-[10px] text-foreground-600 mt-1 whitespace-nowrap">Sharpe Ratio</div>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-background-200/30">
                      <div className="text-sm md:text-base font-bold font-heading text-accent-400">68.4%</div>
                      <div className="text-[10px] text-foreground-600 mt-1 whitespace-nowrap">Win Rate</div>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-background-200/30">
                      <div className="text-sm md:text-base font-bold font-heading text-red-400">-12.3%</div>
                      <div className="text-[10px] text-foreground-600 mt-1 whitespace-nowrap">Max Drawdown</div>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-background-200/30">
                      <div className="text-sm md:text-base font-bold font-heading text-foreground-200">3.21</div>
                      <div className="text-[10px] text-foreground-600 mt-1 whitespace-nowrap">Profit Factor</div>
                    </div>
                  </div>

                  <div className="h-[100px] rounded-xl bg-background-200/20 p-3 mb-4">
                    <div className="text-[10px] text-foreground-600 mb-2">Equity Curve</div>
                    <svg viewBox="0 0 400 60" className="w-full h-full" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="oklch(var(--accent-500))" stopOpacity="0.15" />
                          <stop offset="100%" stopColor="oklch(var(--accent-500))" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0,55 Q30,50 50,45 T100,40 T140,20 T180,25 T220,15 T260,10 T300,18 T340,8 T380,5 T400,8"
                        fill="none"
                        stroke="oklch(var(--accent-500))"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M0,55 Q30,50 50,45 T100,40 T140,20 T180,25 T220,15 T260,10 T300,18 T340,8 T380,5 T400,8 L400,60 L0,60 Z"
                        fill="url(#equityGrad)"
                      />
                    </svg>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10px] font-semibold text-foreground-500 uppercase tracking-wider px-1">
                      Trade History
                    </div>
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-colors">
                      <span className="text-xs font-medium text-foreground-300 w-20 whitespace-nowrap">BTC/USDT</span>
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$42,350</span>
                      <i className="ri-arrow-right-line text-[10px] text-foreground-600" />
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$43,890</span>
                      <span className="text-xs font-semibold ml-auto whitespace-nowrap text-accent-400">+$1,540</span>
                    </div>
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-colors">
                      <span className="text-xs font-medium text-foreground-300 w-20 whitespace-nowrap">ETH/USDT</span>
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$2,240</span>
                      <i className="ri-arrow-right-line text-[10px] text-foreground-600" />
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$2,180</span>
                      <span className="text-xs font-semibold ml-auto whitespace-nowrap text-red-400">-$60</span>
                    </div>
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-colors">
                      <span className="text-xs font-medium text-foreground-300 w-20 whitespace-nowrap">SOL/USDT</span>
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$98.50</span>
                      <i className="ri-arrow-right-line text-[10px] text-foreground-600" />
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$108.20</span>
                      <span className="text-xs font-semibold ml-auto whitespace-nowrap text-accent-400">+$9.70</span>
                    </div>
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-colors">
                      <span className="text-xs font-medium text-foreground-300 w-20 whitespace-nowrap">AVAX/USDT</span>
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$35.80</span>
                      <i className="ri-arrow-right-line text-[10px] text-foreground-600" />
                      <span className="text-[11px] text-foreground-500 w-16 whitespace-nowrap">$37.15</span>
                      <span className="text-xs font-semibold ml-auto whitespace-nowrap text-accent-400">+$1.35</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}