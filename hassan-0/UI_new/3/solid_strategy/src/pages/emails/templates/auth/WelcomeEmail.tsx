import { Link } from 'react-router-dom';
import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function WelcomeEmail() {
  return (
    <EmailWrapper
      title="Welcome to Solid Strategy!"
      subtitle="Your AI-powered crypto trading journey starts now"
      preview="Welcome to Solid Strategy! Start Your Trading Journey"
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          Hey there, trader!
        </p>
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          Welcome to Solid Strategy — the most advanced AI-powered algorithmic crypto trading platform. You've just unlocked access to enterprise-grade trading tools trusted by 10,000+ traders worldwide.
        </p>

        {/* Quick Start Steps */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-100))' }}>
            Your Quick-Start Checklist
          </h3>

          {[
            { step: '01', title: 'Connect Your Exchange', desc: 'Link Binance, Bybit, OKX, or any supported exchange via API keys', icon: 'ri-plug-line', done: false },
            { step: '02', title: 'Explore AI Strategy Builder', desc: 'Create your first trading bot without writing a single line of code', icon: 'ri-robot-2-line', done: false },
            { step: '03', title: 'Run a Backtest', desc: 'Test your strategy against historical data before deploying real capital', icon: 'ri-history-line', done: false },
            { step: '04', title: 'Deploy Your First Bot', desc: 'Go live with paper trading first, then switch to real trading when ready', icon: 'ri-rocket-2-line', done: false },
          ].map((item) => (
            <div
              key={item.step}
              className="flex items-start gap-4 p-3.5 rounded-xl transition-all duration-200"
              style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: 'oklch(var(--primary-500) / 0.12)', border: '1px solid oklch(var(--primary-500) / 0.2)' }}
              >
                <span className="text-xs font-bold" style={{ color: 'oklch(var(--primary-400))' }}>{item.step}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <i className={`${item.icon} text-xs`} style={{ color: 'oklch(var(--foreground-400))' }} />
                  <p className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-100))' }}>{item.title}</p>
                </div>
                <p className="text-[10px] mt-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center">
          <Link
            to="/app/dashboard"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white transition-all duration-200"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Go to Dashboard
            <i className="ri-arrow-right-line" />
          </Link>
        </div>

        {/* Resources */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Documentation', icon: 'ri-book-open-line' },
            { label: 'Video Tutorials', icon: 'ri-play-circle-line' },
            { label: 'Community Forum', icon: 'ri-discord-line' },
            { label: 'API Reference', icon: 'ri-code-line' },
          ].map((res) => (
            <a
              key={res.label}
              href="#"
              className="flex items-center gap-2.5 p-3 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer"
              style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)', color: 'oklch(var(--foreground-400))' }}
            >
              <i className={`${res.icon} text-sm`} style={{ color: 'oklch(var(--primary-400))' }} />
              {res.label}
            </a>
          ))}
        </div>

        <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
          If you have any questions, just reply to this email — our team is here to help you succeed. Happy trading!
        </p>
      </div>
    </EmailWrapper>
  );
}