import { useRef, useEffect, useState } from 'react';

const testimonials = [
  {
    name: 'Alex Chen',
    handle: '@alexm_trader',
    avatar: 'AC',
    avatarColor: '#2563EB',
    role: 'Full-Time Crypto Trader · 3 Years',
    rating: 5,
    content:
      '"Solid Strategy completely transformed my trading. The AI strategy builder generated a RSI-MACD combo that\'s been printing consistently for 8 months straight. Never thought algo trading could be this accessible."',
  },
  {
    name: 'Sarah Mitchell',
    handle: '@priya_quant',
    avatar: 'SM',
    avatarColor: '#10B981',
    role: 'Quantitative Analyst · Hedge Fund',
    rating: 5,
    content:
      '"The Strategy Builder is genuinely impressive — multi-timeframe, realistic slippage modeling, and the Sharpe ratio calculations are spot on. As a quant professional, I was pleasantly surprised."',
  },
  {
    name: 'Ravi Patel',
    handle: '@mwilliams_btc',
    avatar: 'RP',
    avatarColor: '#F59E0B',
    role: 'Retail Investor · 1 Year',
    rating: 5,
    content:
      '"Started with zero coding knowledge. Built my first strategy with the visual builder in 20 minutes. Paper traded for 2 weeks, then went live. The risk management tools saved me when the market crashed."',
  },
  {
    name: 'Maria Gonzalez',
    handle: '@sofiac_defi',
    avatar: 'MG',
    avatarColor: '#EF4444',
    role: 'DeFi Strategist · 2 Years',
    rating: 5,
    content:
      '"The marketplace is a goldmine. Found a copy trading strategy from a top trader and it\'s been absolutely crushing it. The transparency — seeing full backtest history and live performance — builds real trust."',
  },
  {
    name: 'James Walker',
    handle: '@jamalo_trades',
    avatar: 'JW',
    avatarColor: '#8B5CF6',
    role: 'Portfolio Manager · 5 Years',
    rating: 5,
    content:
      '"Managing 7 bots across 3 exchanges simultaneously. The portfolio analytics are institutional grade — drawdown tracking, correlation matrix, everything I need to manage risk professionally."',
  },
  {
    name: 'Yuki Tanaka',
    handle: '@emma_scalper',
    avatar: 'YT',
    avatarColor: '#06B6D4',
    role: 'Day Trader · 4 Years',
    rating: 5,
    content:
      '"The paper trading mode is what convinced me. Ran my strategy for 3 weeks, saw consistent 4.2% monthly returns, then deployed with real capital. The transition was seamless. Love the one-click live deploy."',
  },
];

function TestimonialCard({ t, index }: { t: typeof testimonials[0]; index: number }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="p-6 rounded-2xl flex flex-col gap-4 h-full"
      style={{
        background: 'oklch(var(--background-100))',
        border: '1px solid oklch(var(--background-200) / 0.5)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        transition: `opacity 0.5s ease ${index * 0.08}s, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1) ${index * 0.08}s`,
      }}
    >
      {/* Stars */}
      <div className="flex gap-0.5">
        {Array.from({ length: 5 }, (_, i) => (
          <i
            key={i}
            className={`${i < t.rating ? 'ri-star-fill' : 'ri-star-line'} text-xs`}
            style={{ color: 'oklch(var(--secondary-500))' }}
          />
        ))}
      </div>

      {/* Content */}
      <p
        className="text-sm leading-relaxed flex-1 italic"
        style={{ color: 'oklch(var(--foreground-300))' }}
      >
        {t.content}
      </p>

      {/* Author */}
      <div
        className="flex items-center gap-3 pt-3"
        style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}
      >
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
          style={{ background: t.avatarColor }}
        >
          {t.avatar}
        </div>
        <div>
          <div className="text-sm font-semibold" style={{ color: 'oklch(var(--foreground-50))' }}>
            {t.name}
          </div>
          <div className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>
            {t.role}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TestimonialsSection() {
  return (
    <section
      id="testimonials"
      className="relative py-20 md:py-28"
      style={{ background: 'oklch(var(--background-100) / 0.2)' }}
    >
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
        {/* Header */}
        <div className="text-center mb-12 md:mb-16">
          <span
            className="inline-block px-3.5 py-1.5 rounded-full text-xs font-medium mb-4 whitespace-nowrap"
            style={{
              background: 'oklch(var(--primary-500) / 0.1)',
              border: '1px solid oklch(var(--primary-500) / 0.2)',
              color: 'oklch(var(--primary-400))',
            }}
          >
            Testimonials
          </span>

          <h2
            className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-3 leading-[1.1]"
            style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}
          >
            Trusted by Traders
            <br />
            <span
              style={{
                background: 'linear-gradient(to right, oklch(var(--foreground-300)), oklch(var(--foreground-200)))',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Worldwide
            </span>
          </h2>

          <p
            className="text-sm md:text-base max-w-[480px] mx-auto"
            style={{ color: 'oklch(var(--foreground-500))' }}
          >
            Join thousands of traders who have transformed their trading with Solid Strategy.
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {testimonials.map((t, i) => (
            <TestimonialCard key={t.name} t={t} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}