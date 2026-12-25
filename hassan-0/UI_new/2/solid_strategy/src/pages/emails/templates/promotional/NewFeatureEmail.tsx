import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function NewFeatureEmail() {
  return (
    <EmailWrapper
      title="Introducing AI Strategy Builder"
      subtitle="Build trading bots without writing a single line of code"
      preview="Introducing AI Strategy Builder — No-Code Trading Automation"
    >
      <div className="space-y-6">
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid oklch(var(--background-200) / 0.4)' }}>
          <div className="h-32 flex items-center justify-center" style={{ background: 'linear-gradient(135deg, oklch(var(--primary-500) / 0.3), oklch(var(--accent-500) / 0.15))' }}>
            <div className="text-center">
              <i className="ri-robot-2-line text-4xl mb-2 block" style={{ color: 'oklch(var(--primary-400))' }} />
              <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full" style={{ background: 'oklch(var(--primary-500) / 0.3)', color: '#fff' }}>New Release</span>
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          We're thrilled to announce the biggest update to Solid Strategy yet — the <strong style={{ color: 'oklch(var(--primary-400))' }}>AI Strategy Builder</strong>. Now you can create, backtest, and deploy trading bots using natural language. Just describe what you want, and our AI builds it for you.
        </p>

        <div className="space-y-2">
          {[
            { icon: 'ri-chat-3-line', title: 'Natural Language Input', desc: 'Describe your strategy in plain English — "Buy BTC when RSI drops below 30 and sell when it crosses 70"' },
            { icon: 'ri-history-line', title: 'Instant Backtesting', desc: 'See 6 months of historical performance in seconds before deploying' },
            { icon: 'ri-shield-check-line', title: 'Risk Assessment', desc: 'AI analyzes risk profile and suggests optimal position sizing' },
            { icon: 'ri-rocket-2-line', title: 'One-Click Deploy', desc: 'Deploy to paper trading or live with a single click' },
          ].map((feat, i) => (
            <div
              key={i}
              className="flex items-start gap-3 p-3 rounded-xl"
              style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--primary-500) / 0.12)' }}>
                <i className={`${feat.icon} text-sm`} style={{ color: 'oklch(var(--primary-400))' }} />
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>{feat.title}</p>
                <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>{feat.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <a
            href="/app/ai/strategy-builder"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Try It Now — Free
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}