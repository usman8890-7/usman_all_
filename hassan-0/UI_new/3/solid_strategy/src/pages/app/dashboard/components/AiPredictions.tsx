import { aiPredictionsData } from './dashboardData';

const signalStyles: Record<string, { text: string; bg: string }> = {
  'Strong Buy': { text: 'text-accent-400', bg: 'bg-accent-500/15' },
  Buy: { text: 'text-accent-300', bg: 'bg-accent-500/10' },
  Sell: { text: 'text-danger-400', bg: 'bg-danger-500/12' },
};

export default function AiPredictions() {
  return (
    <div className="bg-background-100 rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-xl bg-primary-500/12 flex items-center justify-center">
          <i className="ri-brain-line text-primary-400 text-[15px]" />
        </div>
        <h3 className="text-sm font-semibold text-foreground-200">AI Market Prediction</h3>
        <span className="ml-auto text-[10px] font-semibold text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-lg">Pro</span>
      </div>

      <div className="flex-1 space-y-1.5">
        {aiPredictionsData.map((item, index) => {
          const style = signalStyles[item.signal] || signalStyles.Buy;
          return (
            <div
              key={item.id}
              className="flex items-center justify-between py-2.5 px-3 rounded-xl bg-background-200/30 hover:bg-background-200/60 transition-all duration-200 cursor-default"
              style={{ animationDelay: `${index * 50}ms`, animation: 'slideUp 0.35s ease-out both', opacity: 0 }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-background-200/50 flex items-center justify-center flex-shrink-0">
                  <i className={`${item.icon} ${style.text} text-sm`} />
                </div>
                <span className="text-xs font-semibold text-foreground-200">{item.pair}</span>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg ${style.bg} ${style.text}`}>{item.signal}</span>
                <span className="text-[11px] font-bold text-foreground-300 tabular-nums w-8 text-right">{item.confidence}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}