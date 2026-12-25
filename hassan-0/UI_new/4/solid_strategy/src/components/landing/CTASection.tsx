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
    >
      {/* Top accent line */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 h-[1px] w-[80%] max-w-[960px] transition-all duration-1000"
        style={{
          background: visible
            ? 'linear-gradient(90deg, transparent, oklch(var(--primary-500) / 0.3), oklch(var(--accent-500) / 0.3), transparent)'
            : 'linear-gradient(90deg, transparent, transparent, transparent, transparent)',
        }}
      />

      {/* Background ambient orbs */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[500px] rounded-full pointer-events-none transition-opacity duration-1000"
        style={{
          background: 'radial-gradient(ellipse at center, oklch(var(--primary-500) / 0.08), transparent 55%, oklch(var(--accent-500) / 0.04))',
          filter: 'blur(100px)',
          opacity: visible ? 1 : 0,
        }}
      />

      <div className="relative z-10 max-w-[960px] mx-auto text-center px-6 md:px-10 lg:px-14">
        {/* Badge */}
        <span className="inline-block px-4 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-xs font-semibold text-primary-400 mb-6 whitespace-nowrap">
          Start Trading Today
        </span>

        {/* Heading */}
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight mb-6 leading-[1.1]">
          Ready to automate
          <br />
          <span className="gradient-text-accent">
            your trading?
          </span>
        </h2>

        {/* Subtitle */}
        <p className="mt-4 mb-10 text-base md:text-lg text-foreground-400 max-w-[620px] mx-auto leading-relaxed">
          Join <strong className="text-foreground-200">50,000+ traders</strong> using Solid Strategy to build, backtest, and deploy profitable automated strategies. Start free today — <strong className="text-foreground-200">no credit card required.</strong>
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
          <Link
            to="/auth/register"
            className="w-full sm:w-auto px-9 py-4 rounded-full bg-primary-500 text-base font-semibold text-white hover:bg-primary-600 transition-all cursor-pointer whitespace-nowrap shadow-[0_0_40px_rgba(79,124,255,0.25)] hover:shadow-[0_0_50px_rgba(79,124,255,0.4)] flex items-center justify-center active:scale-98"
          >
            Start Free Trial<i className="ri-arrow-right-line ml-2" />
          </Link>

          <Link
            to="#pricing"
            className="w-full sm:w-auto px-9 py-4 rounded-full bg-background-100/80 backdrop-blur-sm border border-background-200/60 text-base font-medium text-foreground-300 hover:text-foreground-100 hover:border-background-300 transition-all cursor-pointer whitespace-nowrap active:scale-98"
          >
            View Pricing
          </Link>
        </div>

        {/* Trust Indicators */}
        <div className="flex flex-wrap items-center justify-center gap-5 md:gap-8">
          <div className="flex items-center gap-2 text-xs md:text-sm text-foreground-400 whitespace-nowrap">
            <i className="ri-star-fill text-xs text-secondary-500" />
            4.9/5 Rating
          </div>
          <div className="flex items-center gap-2 text-xs md:text-sm text-foreground-400 whitespace-nowrap">
            <i className="ri-shield-check-line text-sm text-accent-500" />
            SOC 2 Certified
          </div>
          <div className="flex items-center gap-2 text-xs md:text-sm text-foreground-400 whitespace-nowrap">
            <i className="ri-group-line text-sm text-primary-400" />
            50K+ Traders
          </div>
          <div className="flex items-center gap-2 text-xs md:text-sm text-foreground-400 whitespace-nowrap">
            <i className="ri-checkbox-circle-fill text-sm text-accent-500" />
            No Credit Card
          </div>
        </div>
      </div>
    </section>
  );
}