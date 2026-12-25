import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { plans, paymentMethods } from './data';
import ComparisonTable from './components/ComparisonTable';
import FAQ from './components/FAQ';

function formatPrice(price: number): string {
  return price === Math.floor(price) ? String(price) : price.toFixed(2);
}

export default function SubscriptionPage() {
  const [annual, setAnnual] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hoveredPlan, setHoveredPlan] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.03 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-[1400px] mx-auto">
        <section ref={sectionRef} className="py-6 md:py-10">
          {/* === HEADER === */}
          <div className="text-center mb-10 md:mb-14">
            <div
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.12em] mb-6"
              style={{
                background: 'oklch(var(--secondary-500) / 0.08)',
                border: '1px solid oklch(var(--secondary-500) / 0.18)',
                color: 'oklch(var(--secondary-500))',
              }}
            >
              <i className="ri-price-tag-3-line text-xs" />
              Transparent Pricing
            </div>

            <h1
              className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-[-0.025em] leading-[1.05] mb-4"
              style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}
            >
              Choose your
              <br />
              <span
                className="gradient-text-primary"
                style={{
                  background: 'linear-gradient(135deg, oklch(var(--primary-500)), oklch(var(--accent-500)))',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                perfect plan
              </span>
            </h1>

            <p
              className="text-sm md:text-base leading-relaxed mb-8 max-w-[520px] mx-auto"
              style={{ color: 'oklch(var(--foreground-400))' }}
            >
              Start with a free plan and scale as your trading operation grows.
              No hidden fees, no surprises — just transparent, predictable pricing.
            </p>

            {/* Billing Toggle */}
            <div
              className="inline-flex items-center gap-3 px-3 py-1.5 rounded-2xl"
              style={{
                background: 'oklch(var(--background-100))',
                border: '1px solid oklch(var(--background-200) / 0.5)',
              }}
            >
              <button
                onClick={() => setAnnual(false)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  !annual ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-300'
                }`}
                style={!annual ? {} : { background: 'transparent' }}
              >
                Monthly
              </button>
              <button
                onClick={() => setAnnual(true)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-2 ${
                  annual ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-300'
                }`}
                style={annual ? {} : { background: 'transparent' }}
              >
                Annual
                <span
                  className="px-1.5 py-0.5 rounded-md text-[9px] font-bold whitespace-nowrap"
                  style={{
                    background: annual ? 'oklch(var(--accent-500) / 0.25)' : 'oklch(var(--accent-500) / 0.12)',
                    color: annual ? '#fff' : 'oklch(var(--accent-500))',
                  }}
                >
                  40% OFF
                </span>
              </button>
            </div>
          </div>

          {/* === PLAN CARDS === */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5">
            {plans.map((plan, i) => {
              const isHovered = hoveredPlan === plan.id;
              const isHighlight = plan.highlight;
              const price = annual ? plan.price.annual : plan.price.monthly;

              return (
                <div
                  key={plan.id}
                  onMouseEnter={() => setHoveredPlan(plan.id)}
                  onMouseLeave={() => setHoveredPlan(null)}
                  className="relative rounded-2xl p-5 md:p-6 flex flex-col cursor-default transition-all duration-400"
                  style={{
                    opacity: visible ? 1 : 0,
                    transform: visible ? (isHovered ? 'translateY(-4px)' : 'translateY(0)') : 'translateY(24px)',
                    transition: `opacity 0.5s ease ${i * 0.07 + 0.1}s, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.3s ease, box-shadow 0.3s ease`,
                    background: isHovered
                      ? 'oklch(var(--background-100))'
                      : 'oklch(var(--background-50))',
                    border: isHighlight
                      ? '1.5px solid oklch(var(--primary-500) / 0.4)'
                      : isHovered
                        ? '1.5px solid oklch(var(--primary-500) / 0.25)'
                        : '1.5px solid oklch(var(--background-200) / 0.35)',
                    boxShadow: isHovered
                      ? '0 4px 32px oklch(var(--primary-500) / 0.06)'
                      : 'none',
                  }}
                >
                  {/* Top accent line */}
                  <div
                    className="absolute top-0 left-0 right-0 h-[2px] rounded-t-2xl transition-opacity duration-400"
                    style={{
                      background: isHighlight
                        ? 'linear-gradient(90deg, oklch(var(--primary-500)), oklch(var(--accent-500)))'
                        : 'linear-gradient(90deg, oklch(var(--primary-500) / 0.4), oklch(var(--accent-500) / 0.2))',
                      opacity: isHovered || isHighlight ? 1 : 0,
                    }}
                  />

                  {plan.badge && (
                    <div
                      className="absolute -top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.08em] whitespace-nowrap flex items-center gap-1.5"
                      style={{
                        background: isHighlight
                          ? 'oklch(var(--primary-500))'
                          : 'oklch(var(--accent-500))',
                        color: '#fff',
                      }}
                    >
                      {isHighlight && <i className="ri-vip-crown-fill text-[11px]" />}
                      {plan.badge}
                    </div>
                  )}

                  {/* Plan Name + Tagline */}
                  <div className="mb-4">
                    <h3
                      className="text-sm font-bold uppercase tracking-[0.06em] mb-1"
                      style={{ color: isHovered ? 'oklch(var(--primary-500))' : 'oklch(var(--foreground-300))' }}
                    >
                      {plan.name}
                    </h3>
                    <p className="text-[11px]" style={{ color: 'oklch(var(--foreground-500))' }}>
                      {plan.tagline}
                    </p>
                  </div>

                  {/* Price */}
                  <div className="flex items-baseline gap-1 mb-1">
                    <span
                      className="text-3xl md:text-4xl font-bold tracking-[-0.03em] leading-none"
                      style={{ color: 'oklch(var(--foreground-50))' }}
                    >
                      ${formatPrice(price)}
                    </span>
                    {plan.price.monthly > 0 && (
                      <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
                        /month
                      </span>
                    )}
                  </div>
                  {annual && plan.price.monthly > 0 && (
                    <p className="text-[10px] mb-4" style={{ color: 'oklch(var(--foreground-500))' }}>
                      Billed annually (${(price * 12).toFixed(2)}/yr)
                    </p>
                  )}
                  {plan.price.monthly === 0 && <div className="mb-4" />}

                  {/* CTA */}
                  {plan.id === 'free' ? (
                    <Link
                      to="/auth/register"
                      className="block w-full text-center py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 mb-5 whitespace-nowrap border border-background-200/60 text-foreground-300 hover:text-foreground-50 hover:border-primary-500/40 hover:bg-primary-500/5"
                      style={{ background: 'transparent' }}
                    >
                      {plan.cta}
                    </Link>
                  ) : plan.id === 'enterprise' ? (
                    <a
                      href="mailto:sales@defibotx.ai?subject=Enterprise Plan Inquiry"
                      className="block w-full text-center py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 mb-5 whitespace-nowrap bg-accent-500/10 text-accent-400 hover:bg-accent-500/20 border border-accent-500/20"
                    >
                      {plan.cta}
                    </a>
                  ) : (
                    <Link
                      to={`/app/checkout?plan=${plan.id}&cycle=${annual ? 'annual' : 'monthly'}`}
                      className={`block w-full text-center py-2.5 rounded-xl text-xs font-semibold transition-all duration-250 mb-5 whitespace-nowrap ${
                        isHighlight
                          ? 'bg-primary-500 text-white hover:bg-primary-600'
                          : 'border border-background-200/60 text-foreground-300 hover:text-foreground-50 hover:border-primary-500/40 hover:bg-primary-500/5'
                      }`}
                      style={isHighlight ? {} : { background: 'transparent' }}
                    >
                      {plan.cta}
                    </Link>
                  )}

                  {/* Features */}
                  <div className="space-y-2 flex-1">
                    {plan.features.map((f) => (
                      <div key={f} className="flex items-start gap-2 text-[12px]">
                        <div
                          className="w-4 h-4 rounded-full flex items-center justify-center mt-px shrink-0"
                          style={{ background: 'oklch(var(--accent-500) / 0.1)' }}
                        >
                          <i className="ri-check-line text-[8px]" style={{ color: 'oklch(var(--accent-500))' }} />
                        </div>
                        <span style={{ color: 'oklch(var(--foreground-300))', lineHeight: 1.4 }}>{f}</span>
                      </div>
                    ))}
                    {plan.missing?.map((f) => (
                      <div key={f} className="flex items-start gap-2 text-[12px] opacity-35">
                        <div
                          className="w-4 h-4 rounded-full flex items-center justify-center mt-px shrink-0"
                          style={{ background: 'oklch(var(--background-200) / 0.3)' }}
                        >
                          <i className="ri-close-line text-[8px]" style={{ color: 'oklch(var(--foreground-500))' }} />
                        </div>
                        <span style={{ color: 'oklch(var(--foreground-500))', lineHeight: 1.4 }}>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* === PAYMENT METHODS === */}
          <div
            className="mt-12 md:mt-16 rounded-2xl p-6 md:p-8"
            style={{
              background: 'oklch(var(--background-100))',
              border: '1px solid oklch(var(--background-200) / 0.4)',
            }}
          >
            <div className="text-center mb-6">
              <h3
                className="text-sm font-semibold text-foreground-200 mb-1"
              >
                Accepted Payment Methods
              </h3>
              <p className="text-xs text-foreground-500">
                Secure payments powered by Stripe. All transactions are encrypted and PCI-compliant.
              </p>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {paymentMethods.map((method) => (
                <div
                  key={method.name}
                  className="flex flex-col items-center gap-2 p-3 rounded-xl transition-all duration-200 hover:bg-background-200/30"
                  style={{
                    background: 'oklch(var(--background-200) / 0.15)',
                  }}
                >
                  <div className="w-8 h-8 flex items-center justify-center">
                    <i className={`${method.icon} text-lg text-foreground-300`} />
                  </div>
                  <span className="text-[10px] font-medium text-foreground-400 whitespace-nowrap">
                    {method.name}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8 mt-6 text-[11px] text-foreground-500">
              <div className="flex items-center gap-1.5">
                <i className="ri-shield-check-line text-sm text-accent-500" />
                PCI DSS Level 1 Compliant
              </div>
              <span className="hidden sm:block text-foreground-700">|</span>
              <div className="flex items-center gap-1.5">
                <i className="ri-lock-line text-sm text-accent-500" />
                256-bit SSL Encryption
              </div>
              <span className="hidden sm:block text-foreground-700">|</span>
              <div className="flex items-center gap-1.5">
                <i className="ri-secure-payment-line text-sm text-accent-500" />
                3D Secure Authentication
              </div>
            </div>
          </div>

          {/* === COMPARISON TABLE === */}
          <ComparisonTable />

          {/* === FAQ === */}
          <FAQ />

          {/* === TRUST BAR === */}
          <div className="mt-14 md:mt-20 pb-6 flex flex-col sm:flex-row items-center justify-center gap-4 md:gap-8 text-[11px] text-foreground-500">
            <div className="flex items-center gap-1.5">
              <i className="ri-shield-check-line text-sm text-accent-500" />
              30-day money-back guarantee
            </div>
            <span className="hidden sm:block text-foreground-700">|</span>
            <div className="flex items-center gap-1.5">
              <i className="ri-arrow-go-back-line text-sm text-accent-500" />
              Cancel anytime
            </div>
            <span className="hidden sm:block text-foreground-700">|</span>
            <div className="flex items-center gap-1.5">
              <i className="ri-customer-service-2-line text-sm text-accent-500" />
              24/7 Support
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}