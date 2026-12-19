import { useState } from 'react';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Link } from 'react-router-dom';

const DOC_CATEGORIES = [
  {
    category: '1. Platform Essentials & Quickstart',
    icon: 'ri-rocket-line',
    items: [
      {
        id: 'quickstart',
        title: 'Platform Quickstart Guide',
        desc: 'Connect your exchange API key, set up your first AI strategy, and run backtests in under 5 minutes.',
        content: `
### Overview
Solid Strategy allows quantitative traders and retail investors to build, backtest, and automate algorithmic trading bots across major cryptocurrency exchanges without writing a single line of code.

### Step 1: Account Setup & Security
1. Register your account at Solid Strategy.
2. Enable Two-Factor Authentication (2FA) via Google Authenticator or YubiKey in Account Settings.
3. Configure your preferred base currency (USD, EUR, USDT) and default risk tolerances.

### Step 2: Exchange API Key Creation
1. Log into your host exchange dashboard (Binance, Bybit, OKX, KuCoin, Kraken, or Coinbase).
2. Navigate to **API Management** and click **Create New API Key**.
3. Enable **Read Information** and **Enable Spot/Futures Trading** permissions.
4. **CRITICAL:** Do NOT enable Withdrawal, Transfer, or Sub-account management permissions. Solid Strategy automatically rejects keys with withdrawal rights.
5. Copy your API Key and API Secret into Solid Strategy under **Account > API Bridges**.

### Step 3: Natural Language Strategy Formulation
1. Open the **AI Strategy Builder**.
2. Type your strategy rules in plain natural language.
3. Click **Compile Strategy**. Our parser translates your instructions into deterministic visual nodes and executable JSON schemas within seconds.
        `,
      },
      {
        id: 'api-setup',
        title: 'Exchange API Setup & Permission Scopes',
        desc: 'Step-by-step guides for Binance, Bybit, OKX, KuCoin, Kraken, and Coinbase API permissions.',
        content: `
### Exchange API Configuration Matrix
Solid Strategy communicates directly with exchange matching engines via REST and WebSocket endpoints.

#### Binance API Configuration
- **Permissions Required:** Enable Reading, Enable Spot & Margin Trading, Enable Futures.
- **IP Access Restriction:** Unrestricted or bind to Solid Strategy's static egress IP pool (\`18.176.0.0/16\`).
- **Security:** Secret key is encrypted at rest using Hardware Security Modules (AES-256-GCM).

#### Bybit V5 Unified API
- **Account Type:** Unified Trading Account (UTA).
- **Permissions:** Read-Write, Orders, Positions, Trade.
- **Withdrawal Scope:** Strictly DISABLED.

#### OKX V5 API
- **Passphrase:** Enter your API Passphrase during key creation.
- **Permissions:** Read, Trade.
        `,
      },
      {
        id: 'security-basics',
        title: 'Zero-Withdrawal Hardware Vault Architecture',
        desc: 'Understanding hardware vault key storage, PBKDF2 stretching, and restricted API trading scopes.',
        content: `
### Bank-Grade Key Protection
Your exchange API keys are stored in an isolated Hardware Security Module (HSM) encrypted with AES-256-GCM. 

- **Envelope Encryption:** Secrets are encrypted using per-user PBKDF2 key derivation functions.
- **Ephemeral Processing:** Decryption occurs strictly in isolated enclave RAM during sub-15ms order payload signing cycles.
- **Zero Withdrawal Authority:** Because withdrawal permissions are revoked at the exchange level, asset exfiltration is cryptographically impossible.
        `,
      },
    ],
  },
  {
    category: '2. AI Strategy Builder Compiler',
    icon: 'ri-cpu-line',
    items: [
      {
        id: 'prompt-syntax',
        title: 'Natural Language Prompting Best Practices',
        desc: 'Best practices for writing precise strategy prompts, indicator thresholds, and multi-timeframe rules.',
        content: `
### Structuring Effective Prompts
To achieve optimal translation accuracy from natural language into quantitative execution nodes, structure your prompts using clear conditional statements:

\`\`\`text
[Entry Condition] + [Indicator Threshold] + [Timeframe] + [Exit Rule] + [Risk Management]
\`\`\`

#### Recommended Prompt Examples:
- **Trend Following:** *"Enter LONG when 50-period EMA crosses above 200-period EMA on 1-hour chart and 14-period RSI is above 50. Exit when RSI crosses below 45 or 3% stop-loss is triggered."*
- **Mean Reversion:** *"Buy BTC-USDT on 15m candle close when lower Bollinger Band is breached and 14-RSI < 25. Take profit at middle SMA band, stop-loss 1.5%."*
- **Breakout Volatility:** *"Trigger BUY order when 24h high volume breakout occurs above 20-period Donchian Channel with ATR multiplier trailing stop of 2.0x."*
        `,
      },
      {
        id: 'visual-nodes',
        title: 'Visual Node Canvas & Parameter Inspector',
        desc: 'Understanding entry rules, exit triggers, trailing stop-losses, and risk management nodes.',
        content: `
### Visual Node Hierarchy
The compiler breaks down your prompt into modular visual node blocks:

1. **Market Data Trigger Node:** Monitors price ticks, order book depth, and candle closes.
2. **Indicator Calculation Node:** Computes mathematical metrics (RSI, MACD, EMA, ATR, Supertrend).
3. **Condition Evaluator Node:** Tests boolean logic (AND, OR, CROSSOVER, THRESHOLD).
4. **Order Execution Node:** Formulates limit/market orders, position sizing, and leverage.
5. **Risk & Safety Node:** Manages stop-loss, take-profit, trailing stops, and daily drawdown caps.
        `,
      },
    ],
  },
  {
    category: '3. Backtesting & Live Execution',
    icon: 'ri-line-chart-line',
    items: [
      {
        id: 'backtest-engine',
        title: 'Historical Backtest Engine & Slippage Models',
        desc: 'Simulating performance across 5+ years of tick candlestick archives with maker/taker fee tiers.',
        content: `
### Backtesting Physics & Parameters
Our backtest engine evaluates strategies against historical exchange archives using real order book depth.

- **Fee Modeling:** Select exact exchange fee tiers (e.g. 0.02% Maker / 0.05% Taker).
- **Dynamic Slippage:** Models market depth liquidity impact for orders exceeding top-of-book volume.
- **Monte Carlo Analysis:** Runs 1,000 randomized trade order variations to evaluate drawdown probabilities.
        `,
      },
      {
        id: 'bot-deployment',
        title: 'Live Bot Deployment & Circuit Breakers',
        desc: 'Deploying live automated bots, setting max drawdown caps, and automated safety pause triggers.',
        content: `
### Safety Circuit Breakers
Live bot execution includes automated protection triggers:

- **Gateway Failover:** Auto-pauses if exchange returns 5 consecutive HTTP 5xx errors.
- **Max Drawdown Cap:** Immediately closes positions if user-defined daily loss limit is hit.
- **Emergency Kill-Switch:** Single dashboard button cancels all open orders instantly.
        `,
      },
    ],
  },
  {
    category: '4. Strategy Marketplace',
    icon: 'ri-store-3-line',
    items: [
      {
        id: 'marketplace-creators',
        title: 'Marketplace: Creator Onboarding Guide',
        desc: 'List, price, and monetize your compiled trading strategies for a global audience of algo traders.',
        content: `
### Becoming a Strategy Creator

The Solid Strategy Marketplace (launching Q3 2026) allows quantitative traders to monetize their compiled strategies by listing them for purchase. Here is how to list your first strategy:

#### Step 1: Compile & Backtest Your Strategy
1. Open the **AI Strategy Builder** and compile your strategy.
2. Run a full historical backtest against 3+ years of data.
3. Ensure your strategy has at minimum: Sharpe Ratio > 1.0, Max Drawdown < 30%, and 500+ historical trades for statistical significance.

#### Step 2: Activate Creator Account
1. Navigate to **Marketplace > Creator Dashboard**.
2. Complete identity verification (required for payment processing).
3. Set up your payout method (bank transfer or stablecoin settlement).

#### Step 3: Create Your Listing
1. Select the strategy you want to list.
2. Write a clear title and description covering the strategy logic, target markets, and risk profile.
3. Set your pricing: Monthly subscription or one-time lifetime license.
4. Submit for performance audit — our system verifies your live execution metrics before publishing.

#### IP Protection
Buyers receive a **licensed executable copy** of your strategy. Your underlying prompts, node schemas, and compiled logic are never exposed to buyers.
        `,
      },
      {
        id: 'marketplace-buyers',
        title: 'Marketplace: Buyer Evaluation Guide',
        desc: 'How to evaluate strategy listings, interpret performance metrics, and deploy licensed strategies.',
        content: `
### Evaluating Marketplace Strategy Listings

Before purchasing a strategy license, evaluate these key metrics displayed on every listing:

#### Core Performance Metrics
- **Sharpe Ratio:** Measure of risk-adjusted return. Values above 1.5 are considered good; above 2.0 is excellent.
- **CAGR (Compound Annual Growth Rate):** Annualized return percentage. Evaluate in context of drawdown.
- **Maximum Drawdown:** Largest peak-to-trough equity decline. Lower is better.
- **Win Rate:** Percentage of profitable trades. High win rate with poor risk-reward ratio can still be unprofitable.
- **Profit Factor:** Total gross profit divided by total gross loss. Above 1.5 is generally positive.

#### Audit Verification
All performance metrics on the Marketplace are sourced from **verified live execution data** — not simulated or self-reported figures. The Marketplace audit badge confirms platform-verified statistics.

#### License Types
- **Monthly License:** Renewable monthly subscription. Cancel anytime.
- **Lifetime License:** One-time payment for permanent access to the strategy.

#### Deploying a Licensed Strategy
After purchase, navigate to **Bots > New Bot**, select **From Marketplace License**, choose your licensed strategy, and configure your exchange API key and position sizing.
        `,
      },
    ],
  },
  {
    category: '5. Shariah & Halal Trading',
    icon: 'ri-scales-3-line',
    items: [
      {
        id: 'shariah-overview',
        title: 'Shariah Compliance Overview & Platform Status',
        desc: 'Understanding our Shariah roadmap, current status, and what Muslim traders should know.',
        content: `
### Solid Strategy & Shariah Compliance

**Current Status:** Solid Strategy is NOT yet a Shariah-certified platform. Achieving 100% Shariah certification is our long-term mission goal (2028+). Muslim traders are strongly advised to consult their own qualified Islamic finance scholars before using any trading service.

### What We Are Building
- **Zero Interest Charges:** Solid Strategy charges no swap rates or overnight interest ourselves. Our software platform has no interest-based charges.
- **Shariah Stock Screening (2027):** Automated AAOIFI and DJIM standard screening for equity portfolios.
- **Halal Forex (2027):** Rolling spot Forex partnerships with Shariah-certified brokers (zero overnight interest/swap).
- **Shariah Supervisory Board (Planned):** Formation of an independent scholarly board to formally certify platform products.

### For Muslim Traders Today
If you wish to trade using Solid Strategy while observing Islamic finance principles:
1. Use Binance or Bybit **Islamic accounts** (swap-free accounts) to avoid overnight interest charges.
2. Avoid leveraged futures positions where applicable under your scholarly opinion.
3. Focus on spot market trading for assets your scholar considers permissible.
4. Consult your Islamic finance scholar about the permissibility of algorithmic trading in your specific context.

> **Disclaimer:** This documentation is educational information only and does not constitute a Shariah ruling or fatwa. Always consult a qualified Islamic finance scholar.
        `,
      },
      {
        id: 'shariah-screening',
        title: 'Halal Stock Screening: AAOIFI & DJIM Standards',
        desc: 'Understanding how our upcoming automated Shariah screening engine evaluates stocks.',
        content: `
### AAOIFI & DJIM Shariah Screening Methodology (Coming 2027)

Our upcoming Shariah Stock Screening Engine will evaluate equity stocks against two primary standards:

#### AAOIFI Standard Financial Ratio Filters
- **Debt-to-Assets Ratio:** Must be below 33% — companies with high debt are screened out.
- **Non-Halal Revenue Percentage:** Revenue from forbidden sources (alcohol, pork, tobacco, weapons, conventional banking, adult entertainment) must be below 5%.
- **Interest Income:** Interest received as a percentage of total revenue must be below 5%.
- **Liquid Assets Rule:** Cash + receivables must not exceed 67% of total assets (to ensure trading in tangible assets).

#### DJIM Standard
Similar to AAOIFI with slight variations in threshold percentages. Our engine will support both standards with user-selectable screening methodology.

#### Forbidden Sectors (Always Excluded)
- Conventional Banking & Finance
- Alcohol & Tobacco
- Pork Products
- Adult Entertainment
- Weapons & Defense Contractors (certain categories)
- Gambling & Casinos

#### Permissible Sectors (Generally)
- Technology (subject to financial ratio tests)
- Healthcare
- Telecommunications
- Consumer Goods (halal products)
- Energy (excluding specific instruments)
        `,
      },
    ],
  },
  {
    category: '6. Global Markets (2027)',
    icon: 'ri-global-line',
    items: [
      {
        id: 'global-stocks',
        title: 'Global Stock Market Integration Roadmap',
        desc: 'Which exchanges are being connected, when, and how automated stock trading will work.',
        content: `
### Global Stock Market Integration (Q2–Q4 2027)

Solid Strategy's 2027 roadmap includes automated trading bot support for global equity markets through regulated broker API integrations:

#### Phase 1: Major US & EU Markets (Q2 2027)
- **NYSE & NASDAQ** via Interactive Brokers (IBKR) and Alpaca Markets APIs
- **LSE (London Stock Exchange)** via Saxo Bank API
- **Euronext** (Paris, Amsterdam, Brussels) via Saxo Bank

#### Phase 2: GCC & South Asian Markets (Q3–Q4 2027)
- **Tadawul (Saudi Arabia)** — primary GCC equity market, strong halal stock selection
- **PSX (Pakistan Stock Exchange)** — home market for many of our users
- **NSE & BSE (India)** — one of Asia's largest equity markets
- **DFM & ADX (UAE)** — Dubai and Abu Dhabi financial markets

#### Phase 3: Asia-Pacific (2028)
- **TSX (Canada)**, **ASX (Australia)**, **SGX (Singapore)**, **HKEX (Hong Kong)**, **TSE (Japan)**

### Universal Broker Connector
Our standardized broker adapter layer will support: Interactive Brokers (IBKR TWS API), Alpaca Markets (US equities & crypto), Saxo Bank (global multi-asset), and TD Ameritrade/Schwab.

### Strategy Compatibility
All existing AI-built strategies will be extendable to stock markets. The compiler will support stock-specific indicators, fundamental data integration, and sector/screening filters.
        `,
      },
      {
        id: 'halal-forex',
        title: 'Halal Forex Trading Architecture (Coming 2027)',
        desc: 'How rolling spot Forex without futures or overnight interest will work on Solid Strategy.',
        content: `
### Halal Forex: Rolling Spot Currency Trading (Q3–Q4 2027)

Our halal Forex service is designed around **rolling spot contracts** (T+2 physical settlement basis) — which many Islamic finance scholars consider more permissible than futures-based Forex because:
1. No futures contract — orders settle within 2 business days (T+2)
2. No overnight swap/interest — partnering with Islamic swap-free Forex brokers
3. No leveraged derivatives — trading within available capital only

### What We Are Building
- **Shariah-Certified Forex Broker Integrations:** Partnering with FCA/DFSA regulated brokers offering certified Islamic account structures with zero overnight interest
- **Supported Currency Pairs:** Major pairs (USD/EUR, USD/GBP, USD/JPY), GCC pairs (USD/SAR, USD/AED), and emerging market pairs
- **Automated Bot Support:** Full AI Strategy Builder and backtest compatibility for Forex strategies
- **Shariah Pair Screener:** Automatically flags currency pairs involving jurisdictions with interest-based monetary systems that some scholars consider problematic

> **Important:** Rolling spot Forex permissibility varies by scholarly opinion. Consult your Islamic finance advisor before engaging in Forex trading of any kind.
        `,
      },
    ],
  },
];

export default function DocumentationPage() {
  const [selectedId, setSelectedId] = useState('quickstart');

  const allItems = DOC_CATEGORIES.flatMap((c) => c.items);
  const currentItem = allItems.find((i) => i.id === selectedId) || allItems[0];

  return (
    <div className="min-h-screen flex flex-col bg-background-50 text-foreground-100 font-body selection:bg-primary-500/30 transition-colors duration-300">
      <LandingNavbar />

      <div className="pt-20 flex-1">
        {/* Top Legal Hub Nav Bar */}
        <div className="border-b border-background-200/40 bg-background-100/50 py-3 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-foreground-400">
              <Link to="/" className="hover:text-foreground-100 transition-colors">Home</Link>
              <span>/</span>
              <span className="text-foreground-100 font-semibold">Documentation</span>
            </div>
            <Link to="/resources/api-reference" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              API Reference <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>

        {/* Hero */}
        <section className="relative border-b border-background-200/40 py-14 px-6 md:px-12 lg:px-16 bg-background-100/30">
          <div className="max-w-[1440px] mx-auto">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold mb-4 bg-primary-500/10 text-primary-400 border border-primary-500/20">
                <i className="ri-book-open-line text-xs" />
                Developer &amp; Trader Knowledge Base
              </span>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading leading-tight mb-3">
                Solid Strategy Documentation
              </h1>
              <p className="text-base text-foreground-400 leading-relaxed">
                Complete technical guides for natural language strategy formulation, visual node compilation, historical backtesting, and non-custodial bot execution.
              </p>
            </div>
          </div>
        </section>

        {/* Main Grid */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar Navigation */}
            <div className="space-y-6 lg:border-r border-background-200/40 pr-6">
              {DOC_CATEGORIES.map((cat) => (
                <div key={cat.category} className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground-400 flex items-center gap-1.5 pb-2 border-b border-background-200/40">
                    <i className={`${cat.icon} text-primary-400`} />
                    {cat.category}
                  </h3>
                  <ul className="space-y-1">
                    {cat.items.map((item) => (
                      <li key={item.id}>
                        <button
                          onClick={() => setSelectedId(item.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer ${
                            selectedId === item.id
                              ? 'bg-primary-500/10 text-primary-400 font-semibold border border-primary-500/20 shadow-xs'
                              : 'text-foreground-400 hover:text-foreground-100 hover:bg-background-100/50'
                          }`}
                        >
                          {item.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Document Reader Pane */}
            <div className="lg:col-span-3 space-y-6">
              <div className="p-8 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-6 shadow-2xl">
                <div className="border-b border-background-200/40 pb-6">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-background-200/60 text-foreground-300 border border-background-200 uppercase tracking-wider mb-3 inline-block">
                    Official Guide
                  </span>
                  <h2 className="text-3xl font-bold text-foreground-50 font-heading">
                    {currentItem.title}
                  </h2>
                  <p className="text-sm text-foreground-400 mt-2">
                    {currentItem.desc}
                  </p>
                </div>

                {/* Article Body */}
                <div className="prose prose-invert max-w-none text-sm text-foreground-300 leading-relaxed space-y-4 font-body">
                  {currentItem.content.trim().split('\n\n').map((paragraph, idx) => {
                    if (paragraph.startsWith('### ')) {
                      return <h3 key={idx} className="text-xl font-bold text-foreground-50 font-heading pt-4 border-t border-background-200/30">{paragraph.replace('### ', '')}</h3>;
                    }
                    if (paragraph.startsWith('#### ')) {
                      return <h4 key={idx} className="text-base font-semibold text-foreground-100 font-heading pt-2">{paragraph.replace('#### ', '')}</h4>;
                    }
                    if (paragraph.startsWith('- ')) {
                      return (
                        <ul key={idx} className="space-y-2 my-2">
                          {paragraph.split('\n').map((line, lIdx) => (
                            <li key={lIdx} className="flex items-start gap-2 text-xs text-foreground-400">
                              <i className="ri-checkbox-circle-fill text-primary-400 text-sm shrink-0 mt-0.5" />
                              <span>{line.replace('- ', '')}</span>
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    if (paragraph.startsWith('1. ')) {
                      return (
                        <ol key={idx} className="space-y-2 my-2">
                          {paragraph.split('\n').map((line, lIdx) => (
                            <li key={lIdx} className="flex items-start gap-2.5 text-xs text-foreground-400">
                              <span className="w-5 h-5 rounded-full bg-primary-500/10 text-primary-400 font-mono font-bold text-[10px] flex items-center justify-center shrink-0">{lIdx + 1}</span>
                              <span>{line.replace(/^\d+\.\s*/, '')}</span>
                            </li>
                          ))}
                        </ol>
                      );
                    }
                    return <p key={idx} className="text-xs text-foreground-400 leading-relaxed">{paragraph}</p>;
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
