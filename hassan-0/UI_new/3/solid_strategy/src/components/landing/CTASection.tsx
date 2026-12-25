import { useRef, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export default function CTASection() {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.15 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      className="relative py-24 md:py-32 overflow-hidden"
      style={{ background: 'oklch(var(--background-50))' }}
    >
      {/* Top accent line */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 h-[1px] w-[80%] max-w-[800px] transition-all duration-1000"
        style={{
          background: visible
            ? 'linear-gradient(90deg, transparent, oklch(var(--primary-500) / 0.3), oklch(var(--accent-500) / 0.3), transparent)'
            : 'linear-gradient(90deg, transparent, transparent, transparent, transparent)',
        }}
      />

      {/* Background ambient orbs */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] rounded-full pointer-events-none transition-opacity duration-1000"
        style={{
          background: 'radial-gradient(ellipse at center, oklch(var(--primary-500) / 0.07), transparent 55%, oklch(var(--accent-500) / 0.03))',
          filter: 'blur(100px)',
          opacity: visible ? 1 : 0,
        }}
      />

      {/* Floating dots */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[
          { x: '10%', y: '20%', delay: 0, size: 3 },
          { x: '85%', y: '30%', delay: 1.5, size: 2 },
          { x: '15%', y: '70%', delay: 0.8, size: 4 },
          { x: '90%', y: '75%', delay: 2.2, size: 2.5 },
          { x: '60%', y: '15%', delay: 3, size: 3.5 },
        ].map((dot, i) => (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              left: dot.x,
              top: dot.y,
              width: `${dot.size}px`,
              height: `${dot.size}px`,
              background: `oklch(var(${i % 2 === 0 ? '--primary-500' : '--accent-500'}) / 0.5)`,
              opacity: visible ? 0.6 : 0,
              animation: visible ? `floatLine${(i % 3) + 1} ${4 + i * 0.5}s ease-in-out infinite` : 'none',
              animationDelay: `${dot.delay}s`,
              transition: 'opacity 1s ease',
            }}
          />
        ))}
      </div>

      <div className="relative z-10 max-w-[1000px] mx-auto text-center px-6 md:px-12">
        {/* Badge */}
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.1em] mb-8 transition-all duration-700"
          style={{
            background: 'oklch(var(--primary-500) / 0.08)',
            border: '1px solid oklch(var(--primary-500) / 0.2)',
            color: 'oklch(var(--primary-500))',
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(12px)',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-accent-500 animate-pulse-dot" />
          Start Trading Today
        </div>

        {/* Heading */}
        <h2
          className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-[-0.025em] leading-[1.05] mb-6 transition-all duration-700"
          style={{
            fontFamily: 'var(--font-heading)',
            color: 'oklch(var(--foreground-50))',
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(16px)',
            transitionDelay: '0.1s',
          }}
        >
          Ready to automate
          <br />
          <span className="gradient-text-accent">your trading?</span>
        </h2>

        {/* Subtitle */}
        <p
          className="text-sm md:text-base leading-relaxed mb-10 max-w-[620px] mx-auto transition-all duration-700"
          style={{
            color: 'oklch(var(--foreground-400))',
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(16px)',
            transitionDelay: '0.2s',
          }}
        >
          Join <strong className="text-foreground-300">50,000+ traders</strong> using Solid Strategy to build, backtest, and deploy profitable automated strategies. Start free today — <strong className="text-foreground-300">no credit card required.</strong>
        </p>

        {/* CTAs */}
        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12 transition-all duration-700"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(16px)',
            transitionDelay: '0.3s',
          }}
        >
          <Link
            to="/auth/register"
            className="group w-full sm:w-auto flex items-center justify-center gap-2.5 px-8 py-4 text-sm font-bold rounded-full transition-all duration-300 whitespace-nowrap relative overflow-hidden hover:scale-[1.02]"
            style={{
              background: 'oklch(var(--primary-500))',
              color: '#fff',
            }}
          >
            <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <span className="relative z-10 flex items-center gap-2">
              <i className="ri-rocket-line text-base" />
              Start Free Trial
              <i className="ri-arrow-right-line text-sm group-hover:translate-x-1 transition-transform duration-300" />
            </span>
          </Link>

          <Link
            to="#pricing"
            className="group w-full sm:w-auto flex items-center justify-center gap-2.5 px-7 py-4 text-sm font-medium rounded-full transition-all duration-300 whitespace-nowrap hover:scale-[1.02]"
            style={{
              color: 'oklch(var(--foreground-300))',
              border: '1px solid oklch(var(--background-200) / 0.6)',
              background: 'oklch(var(--background-100) / 0.5)',
            }}
          >
            <i className="ri-headphone-line text-base" />
            View Pricing
          </Link>
        </div>

        {/* Trust Indicators */}
        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-4 md:gap-7 flex-wrap transition-all duration-700"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(12px)',
            transitionDelay: '0.4s',
          }}
        >
          {[
            { icon: 'ri-star-fill', text: '4.9/5 Rating', color: 'oklch(var(--secondary-500))' },
            { icon: 'ri-shield-check-line', text: 'SOC 2 Certified', color: 'oklch(var(--accent-500))' },
            { icon: 'ri-group-line', text: '50K+ Traders', color: 'oklch(var(--primary-500))' },
            { icon: 'ri-time-line', text: 'No Credit Card', color: 'oklch(var(--foreground-400))' },
            { icon: 'ri-refund-2-line', text: '30-Day Refund', color: 'oklch(var(--accent-500))' },
          ].map((item) => (
            <div
              key={item.text}
              className="flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap"
              style={{ color: 'oklch(var(--foreground-500))' }}
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              {item.text}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}