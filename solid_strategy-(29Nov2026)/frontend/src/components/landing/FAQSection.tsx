import { useState } from 'react';
import { Link } from 'react-router-dom';

const faqs = [
  {
    q: 'Do I need coding experience to use Solid Strategy?',
    a: 'Not at all. Our AI Strategy Builder lets you describe strategies in plain English, and our Visual Strategy Builder uses drag-and-drop blocks. Both methods generate production-ready trading bots without writing a single line of code.',
    delay: '0s',
  },
  {
    q: 'Is my exchange API key safe?',
    a: 'Absolutely. We use AES-256 encryption for all API keys, and you can set read-only permissions for added safety. Keys are stored in isolated, encrypted vaults. We never share or expose your credentials to anyone.',
    delay: '0.05s',
  },
  {
    q: 'Which exchanges do you support?',
    a: 'We currently support Binance, Bybit, OKX, KuCoin, Coinbase Advanced, Kraken, and Bitget. More exchanges are being added regularly based on community demand.',
    delay: '0.1s',
  },
  {
    q: 'Can I backtest strategies before going live?',
    a: 'Yes — and we highly recommend it. Our backtesting engine supports up to 5+ years of historical tick-level data with realistic fees, slippage, and order execution simulation. Paper trading is also available for live market testing without risk.',
    delay: '0.15s',
  },
  {
    q: 'How does the AI Strategy Builder work?',
    a: 'Simply describe your trading idea in natural language (e.g., "Buy BTC when RSI is below 30 and MACD crosses, with 2% risk and 8% profit target"). Our AI parses your intent, builds the strategy, backtests it against historical data, and suggests optimizations — all within seconds.',
    delay: '0.2s',
  },
  {
    q: 'What happens if my bot has an error during live trading?',
    a: 'Our platform has built-in fail-safes. If an error occurs, the bot automatically pauses and sends you an instant alert via email, SMS, or push notification. You can review the issue and restart or modify the bot from your dashboard.',
    delay: '0.25s',
  },
  {
    q: 'Can I cancel my subscription anytime?',
    a: 'Yes, you can cancel anytime with no penalties. Your bots will continue running until the end of your billing period. Pro-rated refunds are available within the first 7 days of a new subscription.',
    delay: '0.3s',
  },
  {
    q: 'Do you offer team or enterprise plans?',
    a: 'Yes! Our Enterprise plan includes team collaboration, role-based access control, shared strategies, dedicated support, custom AI model training, and white-label options. Contact our sales team for a custom quote.',
    delay: '0.35s',
  },
];

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="relative py-20 md:py-28 border-t border-background-200/30">
      <div className="max-w-[800px] mx-auto px-6 md:px-10 lg:px-14">
        <div className="text-center mb-14">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-accent-500/10 border border-accent-500/20 text-xs font-medium text-accent-400 mb-4 whitespace-nowrap">
            FAQ
          </span>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1]">
            Frequently Asked
            <br />
            <span className="bg-gradient-to-r from-primary-400 to-accent-400 bg-clip-text text-transparent">
              Questions
            </span>
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, i) => {
            const isOpen = openIndex === i;
            return (
              <div
                key={faq.q}
                className="rounded-2xl border border-background-200/40 bg-background-100/40 overflow-hidden transition-all animate-slide-up"
                style={{ animationDelay: faq.delay }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-left cursor-pointer group"
                >
                  <span className="text-sm font-semibold text-foreground-200 font-heading pr-4 group-hover:text-foreground-100 transition-colors">
                    {faq.q}
                  </span>
                  <i
                    className={`text-sm text-foreground-500 transition-transform flex-shrink-0 ${
                      isOpen ? 'ri-subtract-line' : 'ri-add-line'
                    }`}
                  />
                </button>
                <div
                  className={`px-5 overflow-hidden transition-all duration-300 ${
                    isOpen ? 'max-h-[300px] pb-5' : 'max-h-0'
                  }`}
                >
                  <p className="text-sm text-foreground-500 leading-relaxed">
                    {faq.a}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Support CTA */}
        <div className="mt-10 p-5 rounded-3xl bg-background-100/50 border border-background-200/40 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center shrink-0">
              <i className="ri-customer-service-2-line text-lg text-primary-400" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground-100 font-heading">Still have questions?</div>
              <div className="text-xs text-foreground-500 mt-0.5">Our support team is available 24/7</div>
            </div>
          </div>
          <Link
            to="/company/contact"
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary-500 text-white font-semibold text-xs md:text-sm hover:bg-primary-600 shadow-md shadow-primary-500/20 transition-all cursor-pointer whitespace-nowrap active:scale-98"
          >
            <i className="ri-mail-send-line text-sm text-white" />
            Contact Support
          </Link>
        </div>
      </div>
    </section>
  );
}