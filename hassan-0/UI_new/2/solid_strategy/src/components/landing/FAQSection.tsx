import { useState } from 'react';

const faqs = [
  {
    q: 'Do I need coding experience to use Solid Strategy?',
    a: 'Absolutely not. Solid Strategy is designed for traders, not developers. Our Visual Builder lets you create strategies with drag-and-drop, and our AI Builder lets you describe your idea in plain language — no coding required at all.',
    icon: 'ri-code-s-slash-line',
    colorVar: '--primary-500',
  },
  {
    q: 'Is my money safe? Do you hold my funds?',
    a: 'Your funds always stay on your exchange. Solid Strategy connects via read-only or trade-only API keys — we can never withdraw your funds. All API keys are encrypted with AES-256 encryption and stored in isolated, SOC2-certified infrastructure.',
    icon: 'ri-shield-check-line',
    colorVar: '--accent-500',
  },
  {
    q: 'Which exchanges are supported?',
    a: 'We currently support Binance, Bybit, OKX, KuCoin, Kraken, Coinbase Advanced, Gate.io, and MEXC. More exchanges are being added regularly based on user requests and community voting.',
    icon: 'ri-exchange-line',
    colorVar: '--secondary-500',
  },
  {
    q: 'What is paper trading and why should I use it?',
    a: 'Paper trading simulates real trading with live market prices but uses virtual money ($10,000 by default). It\'s the safest way to validate your strategies before risking real capital. We recommend at least 2 weeks of paper trading before going live.',
    icon: 'ri-test-tube-line',
    colorVar: '--accent-500',
  },
  {
    q: 'How accurate is the AI strategy builder?',
    a: 'Solid Strategy AI is trained on millions of historical patterns and generates strategies with full backtest transparency. However, past performance never guarantees future results. Always backtest thoroughly and paper trade before deploying with real capital.',
    icon: 'ri-brain-line',
    colorVar: '--primary-500',
  },
  {
    q: 'Can I cancel my subscription anytime?',
    a: 'Yes, cancel anytime with zero friction. Monthly plans end at the billing period close. Annual plans receive a prorated refund within 30 days of purchase. Your bots continue running until the end of the paid period.',
    icon: 'ri-calendar-close-line',
    colorVar: '--danger-500',
  },
  {
    q: 'Is there a free plan?',
    a: 'Yes! The free Starter plan includes 1 active bot, paper trading, 3 strategies, and basic backtesting. Perfect for learning the platform and validating strategies before upgrading to live trading.',
    icon: 'ri-gift-line',
    colorVar: '--accent-500',
  },
];

function FAQItem({ faq, isOpen, onToggle }: { faq: typeof faqs[0]; isOpen: boolean; onToggle: () => void }) {
  return (
    <div
      className="rounded-2xl overflow-hidden transition-all duration-300"
      style={{
        background: isOpen
          ? `linear-gradient(135deg, oklch(var(${faq.colorVar}) / 0.05), oklch(var(${faq.colorVar}) / 0.02))`
          : 'oklch(var(--background-100))',
        border: isOpen
          ? `1px solid oklch(var(${faq.colorVar}) / 0.2)`
          : '1px solid oklch(var(--background-200) / 0.5)',
      }}
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 px-5 py-4 text-left cursor-pointer"
      >
        <div
          className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: isOpen ? `oklch(var(${faq.colorVar}) / 0.1)` : 'oklch(var(--background-200) / 0.3)',
            border: `1px solid ${isOpen ? `oklch(var(${faq.colorVar}) / 0.2)` : 'transparent'}`,
          }}
        >
          <i className={`${faq.icon} text-base`} style={{ color: isOpen ? `oklch(var(${faq.colorVar}))` : 'oklch(var(--foreground-400))' }} />
        </div>
        <span
          className="text-base md:text-lg font-semibold pr-4 flex-1 text-left"
          style={{ color: isOpen ? `oklch(var(${faq.colorVar}))` : 'oklch(var(--foreground-50))' }}
        >
          {faq.q}
        </span>
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          style={{
            background: isOpen ? `oklch(var(${faq.colorVar}) / 0.1)` : 'oklch(var(--background-200) / 0.3)',
            border: '1px solid oklch(var(--background-200) / 0.3)',
          }}
        >
          <i
            className={`text-xs transition-transform duration-300 ${isOpen ? 'ri-subtract-line' : 'ri-add-line'}`}
            style={{ color: isOpen ? `oklch(var(${faq.colorVar}))` : 'oklch(var(--foreground-400))' }}
          />
        </div>
      </button>

      <div
        style={{
          maxHeight: isOpen ? '300px' : '0',
          overflow: 'hidden',
          transition: 'max-height 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div className="px-5 pb-5 pl-[3.5rem] md:pl-[4.5rem]">
          <p className="text-base leading-relaxed" style={{ color: 'oklch(var(--foreground-300))' }}>{faq.a}</p>
        </div>
      </div>
    </div>
  );
}

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="relative py-20 md:py-28"
      style={{
        background: 'oklch(var(--background-100))',
        borderTop: '1px solid oklch(var(--background-200) / 0.4)',
      }}
    >
      <div className="max-w-[960px] mx-auto px-6 md:px-12 lg:px-16">
        {/* Header */}
        <div className="text-center mb-14 md:mb-16">
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold mb-7"
            style={{
              background: 'oklch(var(--primary-500) / 0.08)',
              border: '1px solid oklch(var(--primary-500) / 0.2)',
              color: 'oklch(var(--primary-500))',
            }}
          >
            <i className="ri-question-line text-base" />
            FAQ
          </div>
          <h2
            className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-4"
            style={{ color: 'oklch(var(--foreground-50))' }}
          >
            Frequently Asked
            <br />
            <span className="gradient-text-primary">Questions</span>
          </h2>
          <p className="text-base md:text-lg" style={{ color: 'oklch(var(--foreground-400))' }}>
            Can&apos;t find the answer? Our support team typically responds in under 2 hours.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <FAQItem
              key={i}
              faq={faq}
              isOpen={openIndex === i}
              onToggle={() => setOpenIndex(openIndex === i ? null : i)}
            />
          ))}
        </div>

        {/* Support CTA */}
        <div
          className="mt-10 p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.5)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--primary-500) / 0.1)' }}>
              <i className="ri-customer-service-2-line text-base" style={{ color: 'oklch(var(--primary-500))' }} />
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: 'oklch(var(--foreground-50))' }}>Still have questions?</div>
              <div className="text-xs" style={{ color: 'oklch(var(--foreground-400))' }}>Our support team is available 24/7</div>
            </div>
          </div>
          <a
            href="mailto:support@solidstrategy.ai"
            className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-200 whitespace-nowrap"
            style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200) / 0.5)', color: 'oklch(var(--foreground-50))' }}
          >
            <i className="ri-mail-line text-base" style={{ color: 'oklch(var(--primary-500))' }} />
            Contact Support
          </a>
        </div>
      </div>
    </section>
  );
}