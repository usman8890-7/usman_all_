import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Scope of Quantitative Backtesting Engine' },
  { id: 'sec-2', title: '2. Historical Data Sourcing, Resolution & Integrity' },
  { id: 'sec-3', title: '3. Order Book Depth, Slippage & Fee Models' },
  { id: 'sec-4', title: '4. Overfitting, Curve-Fitting & Lookahead Bias Risks' },
  { id: 'sec-5', title: '5. Theoretical vs Live Real-Time Execution Divergence' },
  { id: 'sec-6', title: '6. GPU Compute Allocation & Subscription Concurrency Limits' },
  { id: 'sec-7', title: '7. Statutory CFTC Rule 4.41 Hypothetical Disclaimer' },
  { id: 'sec-8', title: '8. Backtest Engine Support & Data Engineering Contact' },
];

export default function BacktestLimitsPage() {
  return (
    <LegalLayout
      title="Backtest Engine Limits"
      subtitle="Exhaustive legal disclosures regarding historical market data modeling, order book slippage simulations, exchange fee schedules, computational node limits, and statutory hypothetical performance notices."
      lastUpdated="August 1, 2026"
      readTime="12 min"
      icon="ri-line-chart-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs text-foreground-300 leading-relaxed uppercase tracking-wider font-semibold">
        Statutory CFTC Rule 4.41 Notice — Hypothetical backtest simulations are modeled on past market data and do not represent guaranteed future live trading profitability.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Scope of Quantitative Backtesting Engine" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The Solid Strategy backtesting engine enables quantitative traders, algorithmic developers, and retail subscribers to test, evaluate, and refine trading strategies against up to 5 years of historical OHLCV candlestick data, tick-level order book snapshots, and technical indicator feeds across major cryptocurrency pairs.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          The engine simulates trade execution, tracks equity curves, calculates performance metrics (such as Sharpe ratio, Sortino ratio, max drawdown, win rate, and profit factor), and provides deep statistical insights prior to live deployment.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Historical Data Sourcing, Resolution &amp; Integrity" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Historical market data used in backtesting simulations is aggregated directly from primary cryptocurrency exchange archives (such as Binance, Bybit, OKX, and Coinbase). Data resolutions range from 1-second tick updates to 1-day candles.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          While Solid Strategy performs continuous data cleaning and gap filling, historical archives may occasionally reflect third-party exchange downtime, temporary WebSocket disconnects, or extreme flash crash price anomalies inherent to crypto markets.
        </p>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Order Book Depth, Slippage &amp; Fee Models" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Backtest simulations incorporate configurable exchange maker/taker fee structures and dynamic order book slippage models. Users can customize slippage estimates based on estimated trade sizes relative to average daily volume.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          However, static backtesting models cannot fully reproduce unexpected order book liquidity drains, spread widening during news releases, or order queue displacement during volatile market events.
        </p>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Overfitting, Curve-Fitting &amp; Lookahead Bias Risks" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Traders are strongly cautioned against "overfitting" or "curve-fitting" strategy parameters—excessively tuning indicator thresholds to fit past price movements. Strategies that are over-optimized to past data frequently suffer catastrophic performance degradation when deployed to live markets.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          We encourage subscribers to validate strategies using out-of-sample forward testing, walk-forward analysis, and Monte Carlo simulations built into the Solid Strategy Elite suite.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Theoretical vs Live Real-Time Execution Divergence" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Discrepancies between backtest simulation results and real-time live trading outcomes are natural and expected. Divergence may stem from:
        </p>
        <div className="space-y-4 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Network Latency Variance:</strong> Millisecond delays between signal generation and exchange execution confirmation.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Exchange Rate Limits:</strong> Temporary API queue throttling under extreme order dispatch load.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Liquidity &amp; Partial Fills:</strong> Large order sizes suffering partial fills on live exchange order books.</Li>
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="GPU Compute Allocation &amp; Subscription Concurrency Limits" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Backtesting calculations are processed across cloud GPU/CPU clusters. Computation speed and historical data depth depend on your account plan tier (Free, Pro, Elite). Elite subscribers receive priority GPU node allocation for rapid multi-year tick processing.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Statutory CFTC Rule 4.41 Hypothetical Disclaimer" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4 font-mono text-[11px] bg-background-100/40 p-4 rounded-xl border border-background-200/30">
          HYPOTHETICAL OR SIMULATED PERFORMANCE RESULTS HAVE CERTAIN INHERENT LIMITATIONS. UNLIKE AN ACTUAL PERFORMANCE RECORD, SIMULATED RESULTS DO NOT REPRESENT ACTUAL TRADING. ALSO, SINCE THE TRADES HAVE NOT ACTUALLY BEEN EXECUTED, THE RESULTS MAY HAVE UNDER- OR OVER-COMPENSATED FOR THE IMPACT, IF ANY, OF CERTAIN MARKET FACTORS, SUCH AS LACK OF LIQUIDITY. NO REPRESENTATION IS BEING MADE THAT ANY ACCOUNT WILL OR IS LIKELY TO ACHIEVE PROFITS OR LOSSES SIMILAR TO THOSE SHOWN.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Backtest Engine Support &amp; Data Engineering Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For technical inquiries regarding historical data archives, backtesting node parameters, or data cleaning methodology, contact:
        </p>
        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm font-heading">Solid Strategy Quantitative Data &amp; Backtesting Department</p>
          <a href="mailto:quant-data@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors block text-sm">quant-data@solid-strategy.com</a>
        </div>
      </section>
    </LegalLayout>
  );
}
