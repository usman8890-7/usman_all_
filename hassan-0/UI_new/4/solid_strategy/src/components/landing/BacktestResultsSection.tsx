import { useRef, useEffect, useState } from 'react';

const backtestMetrics = [
  { label: 'Total Return', value: '+284.6%', isAccent: true },
  { label: 'Sharpe Ratio', value: '2.84', isAccent: false },
  { label: 'Win Rate', value: '68.4%', isAccent: true },
  { label: 'Max Drawdown', value: '-12.3%', isDanger: true },
  { label: 'Profit Factor', value: '3.21', isAccent: false },
];

const tradeHistory = [
  { pair: 'BTC/USDT', side: 'BUY', pnl: '+$1,420', isAccent: true },
  { pair: 'ETH/USDT', side: 'BUY', pnl: '+$890', isAccent: true },
  { pair: 'SOL/USDT', side: 'SELL', pnl: '-$340', isDanger: true },
  { pair: 'BNB/USDT', side: 'BUY', pnl: '+$620', isAccent: true },
  { pair: 'AVAX/USDT', side: 'BUY', pnl: '+$510', isAccent: true },
];

const featureTags = ['5+ Years History', 'Tick-Level Accuracy', 'Multi-Pair', 'Custom Fees'];

const chartPoints = [20, 35, 28, 45, 38, 52, 48, 60, 55, 68, 62, 75, 70, 82, 78, 88, 85, 92, 88, 95, 92, 98, 96, 100];

function MiniChart() {
  const w = 380;
  const h = 110;
  const max = Math.max(...chartPoints);
  const min = Math.min(...chartPoints);
  const range = max - min || 1;
  const step = w / (chartPoints.length - 1);
  const coords = chartPoints.map((p, i) => ({ x: i * step, y: h - ((p - min) / range) * (h - 12) - 6 }));
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = `${line} L${w},${h} L0,${h} Z`;

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="overflow-visible">
      <defs>
        <linearGradient id="bt-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(var(--accent-500) / 0.22)" />
          <stop offset="100%" stopColor="oklch(var(--accent-500) / 0)" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#bt-grad)" />
      <path d={line} fill="none" stroke="oklch(var(--accent-500))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function BacktestResultsSection() {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={ref} className="relative py-20 md:py-28" style={{ background: 'oklch(var(--background-50))' }}>
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16">
        <div className="flex flex-col lg:flex-row items-center gap-16 md:gap-20 lg:gap-24">
          {/* LEFT — Backtest Mockup */}
          <div
            className="flex-1 w-full max-w-[380px] sm:max-w-[480px] md:max-w-[600px] lg:max-w-[680px]"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? 'translateY(0)' : 'translateY(24px)',
              transition: 'opacity 0.6s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <div
              className="rounded-3xl overflow-hidden shadow-2xl"
              style={{
                background: 'oklch(var(--background-100))',
                border: '1px solid oklch(var(--background-200) / 0.5)',
                boxShadow: '0 0 60px rgba(0,0,0,0.15)',
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between px-5 py-4"
                style={{ borderBottom: '1px solid oklch(var(--background-200) / 0.4)' }}
              >
                <div className="flex items-center gap-2">
                  <i className="ri-bar-chart-box-line text-base" style={{ color: 'oklch(var(--accent-500))' }} />
                  <span className="text-sm font-semibold truncate" style={{ color: 'oklch(var(--foreground-50))' }}>Backtest Results</span>
                </div>
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold flex-shrink-0"
                  style={{ background: 'oklch(var(--accent-500) / 0.12)', color: 'oklch(var(--accent-500))' }}
                >
                  Completed
                </span>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 px-5 py-4">
                {backtestMetrics.map((m) => (
                  <div key={m.label} className="text-center px-1">
                    <div
                      className="text-sm md:text-base font-bold"
                      style={{
                        color: m.isAccent ? 'oklch(var(--accent-500))' : m.isDanger ? 'oklch(var(--danger-500))' : 'oklch(var(--foreground-50))',
                      }}
                    >
                      {m.value}
                    </div>
                    <div className="text-[9px] mt-1" style={{ color: 'oklch(var(--foreground-400))' }}>{m.label}</div>
                  </div>
                ))}
              </div>

              {/* Chart */}
              <div className="px-5 pb-3 h-[90px] md:h-[110px]">
                <MiniChart />
              </div>

              {/* Trade history header */}
              <div
                className="grid grid-cols-3 px-5 py-2.5 text-[10px] font-semibold uppercase"
                style={{ color: 'oklch(var(--foreground-400))', borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}
              >
                <span>Pair</span>
                <span>Side</span>
                <span className="text-right">P&amp;L</span>
              </div>

              {/* Trade rows */}
              {tradeHistory.map((row) => (
                <div
                  key={row.pair}
                  className="grid grid-cols-3 px-5 py-3 text-xs"
                  style={{ borderTop: '1px solid oklch(var(--background-200) / 0.2)' }}
                >
                  <span style={{ color: 'oklch(var(--foreground-50))', fontWeight: 500 }}>{row.pair}</span>
                  <span
                    style={{
                      color: row.side === 'BUY' ? 'oklch(var(--accent-500))' : 'oklch(var(--danger-500))',
                      fontWeight: 600,
                    }}
                  >
                    {row.side}
                  </span>
                  <span
                    className="text-right font-semibold"
                    style={{
                      color: row.isAccent ? 'oklch(var(--accent-500))' : row.isDanger ? 'oklch(var(--danger-500))' : 'oklch(var(--foreground-50))',
                    }}
                  >
                    {row.pnl}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — Text */}
          <div
            className="flex-1 text-center lg:text-left"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? 'translateY(0)' : 'translateY(24px)',
              transition: 'opacity 0.6s ease 0.15s, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.15s',
            }}
          >
            <div
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold mb-7"
              style={{
                background: 'oklch(var(--accent-500) / 0.08)',
                border: '1px solid oklch(var(--accent-500) / 0.2)',
                color: 'oklch(var(--accent-500))',
              }}
            >
              <i className="ri-test-tube-line text-base" />
              Backtesting Showcase
            </div>

            <h2
              className="text-4xl md:text-5xl font-bold tracking-tight mb-4"
              style={{ color: 'oklch(var(--foreground-50))', lineHeight: 1.1 }}
            >
              Test Before You
              <br />
              <span className="gradient-text-accent">Risk Real Money</span>
            </h2>

            <p
              className="text-base md:text-lg leading-relaxed mb-8 max-w-[520px] mx-auto lg:mx-0"
              style={{ color: 'oklch(var(--foreground-400))' }}
            >
              Our high-performance backtesting engine simulates years of
              market data in seconds. Realistic fees, slippage, and order
              execution — so your test results match real trading.
            </p>

            <div className="flex flex-wrap items-center gap-2 justify-center lg:justify-start">
              {featureTags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap"
                  style={{
                    background: 'oklch(var(--background-200) / 0.4)',
                    color: 'oklch(var(--foreground-300))',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}