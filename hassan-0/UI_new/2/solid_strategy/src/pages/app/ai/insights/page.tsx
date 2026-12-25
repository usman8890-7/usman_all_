import AppLayout from '@/components/feature/AppLayout';

const insights = [
  { id: 1, type: 'Bullish', title: 'BTC Showing Accumulation Pattern', summary: 'On-chain data shows large wallet accumulation over the past 7 days. Historically, this pattern has preceded 15–40% price increases within 30 days.', confidence: 87, impact: 'High', time: '1h ago', tags: ['BTC', 'On-chain', 'Macro'] },
  { id: 2, type: 'Bearish', title: 'ETH Gas Fees Declining — Lower Activity', summary: 'Network gas fees have dropped 42% this week, suggesting lower DeFi and NFT activity. This may indicate reduced demand pressure in the short term.', confidence: 72, impact: 'Medium', time: '3h ago', tags: ['ETH', 'Network', 'DeFi'] },
  { id: 3, type: 'Neutral', title: 'BTC Derivatives Show Mixed Sentiment', summary: 'Futures funding rates have normalized after last week\'s spike. OI is at all-time highs, suggesting large positioning but unclear direction.', confidence: 61, impact: 'Medium', time: '5h ago', tags: ['BTC', 'Derivatives', 'Sentiment'] },
  { id: 4, type: 'Bullish', title: 'XRP Whale Activity Spiking', summary: 'Whale wallet transfers over $1M have increased 340% in the last 48 hours. Historically correlates with upcoming exchange listings or major news.', confidence: 79, impact: 'High', time: '8h ago', tags: ['XRP', 'Whale', 'On-chain'] },
  { id: 5, type: 'Alert', title: 'Market Correlation Unusually High', summary: 'Cross-asset correlation among top 10 cryptocurrencies has reached 0.92, the highest in 6 months. This reduces portfolio diversification effectiveness.', confidence: 95, impact: 'High', time: '12h ago', tags: ['Portfolio', 'Risk', 'Correlation'] },
];

const typeColors: Record<string, { bg: string; text: string; icon: string }> = {
  Bullish: { bg: 'bg-accent-500/15', text: 'text-accent-400', icon: 'ri-arrow-up-circle-line' },
  Bearish: { bg: 'bg-danger-500/15', text: 'text-danger-400', icon: 'ri-arrow-down-circle-line' },
  Neutral: { bg: 'bg-foreground-600/20', text: 'text-foreground-400', icon: 'ri-circle-line' },
  Alert: { bg: 'bg-secondary-500/15', text: 'text-secondary-400', icon: 'ri-alert-line' },
};

export default function InsightsPage() {
  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">AI Insights</h1>
            <p className="text-sm text-foreground-500 mt-0.5">AI-generated market intelligence</p>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-accent-400 bg-accent-500/10 px-3 py-1.5 rounded-xl">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />Updated 1h ago
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Bullish Signals', value: '2', color: 'text-accent-400' },
            { label: 'Bearish Signals', value: '1', color: 'text-danger-400' },
            { label: 'Neutral', value: '1', color: 'text-foreground-400' },
            { label: 'Risk Alerts', value: '1', color: 'text-secondary-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {insights.map((ins) => {
            const style = typeColors[ins.type];
            return (
              <div key={ins.id} className="glass-card p-5 hover:bg-background-200/40 transition-all">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${style.bg}`}>
                    <i className={`${style.icon} ${style.text} text-lg`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${style.bg} ${style.text}`}>{ins.type}</span>
                          <span className="text-[11px] text-foreground-500">{ins.time}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-foreground-100">{ins.title}</h3>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-lg font-bold text-foreground-50">{ins.confidence}%</p>
                        <p className="text-[10px] text-foreground-500">Confidence</p>
                      </div>
                    </div>

                    <div className="h-1 rounded-full bg-background-200 overflow-hidden mb-3">
                      <div className="h-full rounded-full" style={{ width: `${ins.confidence}%`, backgroundColor: ins.confidence >= 80 ? '#00E676' : ins.confidence >= 65 ? '#4F7CFF' : '#FFC107' }} />
                    </div>

                    <p className="text-xs text-foreground-400 leading-relaxed mb-3">{ins.summary}</p>

                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap gap-1">
                        {ins.tags.map((tag) => (
                          <span key={tag} className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{tag}</span>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-medium ${ins.impact === 'High' ? 'text-danger-400' : 'text-secondary-400'}`}>{ins.impact} Impact</span>
                        <button className="text-xs text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap">View Details →</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}