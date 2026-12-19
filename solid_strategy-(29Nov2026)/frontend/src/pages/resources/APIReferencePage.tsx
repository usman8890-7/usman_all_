import { useState } from 'react';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Link } from 'react-router-dom';

const API_ENDPOINTS = [
  {
    category: 'Market Data & Tickers',
    endpoints: [
      {
        method: 'GET',
        path: '/v1/market/tickers',
        title: 'Fetch Real-Time Tickers',
        desc: 'Returns current order book top-of-book bid/ask prices, 24h volume aggregates, and exchange status for supported trading pairs.',
        params: ['symbol (string, required e.g. BTC-USDT)', 'exchange (string, optional e.g. binance)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "symbol": "BTC-USDT",\n    "bid": 98450.25,\n    "ask": 98451.10,\n    "volume24h": 41250.84,\n    "updatedAt": 1786036800000\n  }\n}`,
      },
      {
        method: 'GET',
        path: '/v1/market/klines',
        title: 'Fetch Historical Candlestick OHLCV',
        desc: 'Retrieves verified historical OHLCV candlestick archives for backtesting calculation engines.',
        params: ['symbol (string)', 'interval (1m, 5m, 15m, 1h, 1d)', 'limit (int, max 1000)'],
        response: `{\n  "code": "OK",\n  "data": [\n    [1786033200, 98100.0, 98550.0, 97950.0, 98450.0, 1420.5]\n  ]\n}`,
      },
      {
        method: 'GET',
        path: '/v1/market/orderbook',
        title: 'Fetch Level 2 Order Book Depth',
        desc: 'Returns real-time Level 2 order book depth for bid/ask price levels. Used for slippage modeling in live execution and backtesting physics.',
        params: ['symbol (string, required)', 'exchange (string, required)', 'depth (int, max 50)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "bids": [[98450.0, 1.24], [98449.5, 3.80]],\n    "asks": [[98451.0, 0.95], [98451.5, 2.10]],\n    "timestamp": 1786036800000\n  }\n}`,
      },
    ],
  },
  {
    category: 'AI Compiler & Strategy Engine',
    endpoints: [
      {
        method: 'POST',
        path: '/v1/strategy/compile',
        title: 'Compile Natural Language Prompt',
        desc: 'Translates plain text strategy prompts into deterministic visual block nodes and executable JSON schemas. Supports 50+ indicators and multi-timeframe conditions.',
        params: ['prompt (string, required)', 'timeframe (string)', 'maxSlippage (float)', 'riskModel (string: kelly | fixed | atr)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "strategyId": "str_9941a82f",\n    "nodesCount": 6,\n    "compilerVersion": "v4.2-quant",\n    "isExecutable": true,\n    "indicators": ["RSI", "EMA_50", "EMA_200", "ATR"]\n  }\n}`,
      },
      {
        method: 'POST',
        path: '/v1/backtest/run',
        title: 'Execute Backtesting Simulation',
        desc: 'Dispatches GPU backtest calculation across multi-year tick data archives. Supports Monte Carlo simulation with N randomized order variations.',
        params: ['strategyId (string)', 'startDate (ISO)', 'endDate (ISO)', 'feeTier (float)', 'monteCarloRuns (int, max 1000)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "jobId": "bt_771829",\n    "status": "PROCESSING",\n    "estimatedDurationMs": 1800,\n    "monteCarloRuns": 1000\n  }\n}`,
      },
      {
        method: 'GET',
        path: '/v1/backtest/{jobId}/results',
        title: 'Fetch Backtest Results',
        desc: 'Retrieves completed backtest results including Sharpe ratio, CAGR, max drawdown, total trades, win rate, and Monte Carlo percentile paths.',
        params: ['jobId (string, required)', 'format (json | csv)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "sharpeRatio": 2.41,\n    "cagr": 0.184,\n    "maxDrawdown": -0.112,\n    "totalTrades": 847,\n    "winRate": 0.563,\n    "profitFactor": 1.89\n  }\n}`,
      },
    ],
  },
  {
    category: 'Bot Execution & Safety Circuits',
    endpoints: [
      {
        method: 'POST',
        path: '/v1/bots/deploy',
        title: 'Deploy Automated Bot Node',
        desc: 'Instantiates live automated trading bot linked to connected exchange API bridge with safety circuit configuration.',
        params: ['strategyId (string)', 'apiKeyId (string)', 'leverageCap (int)', 'maxDailyDrawdownPct (float)', 'positionSizePct (float)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "botId": "bot_318491",\n    "status": "RUNNING",\n    "wsBridgeConnected": true,\n    "safetyCircuitActive": true\n  }\n}`,
      },
      {
        method: 'POST',
        path: '/v1/bots/killswitch',
        title: 'Emergency Master Kill-Switch',
        desc: 'Instantly cancels all open orders across connected exchange accounts and halts bot node dispatch. Scope can target all bots or a specific botId.',
        params: ['scope ("ALL" | botId)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "cancelledOrdersCount": 14,\n    "pausedBotsCount": 3,\n    "timestamp": 1786036800000\n  }\n}`,
      },
      {
        method: 'GET',
        path: '/v1/bots/{botId}/status',
        title: 'Get Bot Execution Status',
        desc: 'Returns real-time bot status including active positions, open orders, daily P&L, drawdown level, and circuit breaker state.',
        params: ['botId (string, required)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "botId": "bot_318491",\n    "status": "RUNNING",\n    "openPositions": 2,\n    "dailyPnlPct": 0.023,\n    "drawdownFromPeak": -0.018,\n    "circuitBreaker": "NOMINAL"\n  }\n}`,
      },
    ],
  },
  {
    category: 'Strategy Marketplace API',
    endpoints: [
      {
        method: 'GET',
        path: '/v1/marketplace/listings',
        title: 'Browse Marketplace Strategy Listings',
        desc: 'Returns paginated list of publicly available strategy listings with performance metrics, pricing, and creator ratings.',
        params: ['page (int)', 'limit (int, max 50)', 'sortBy (sharpe | cagr | drawdown | newest)', 'category (string)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "listings": [{\n      "listingId": "mkt_88211a",\n      "title": "EMA Crossover Momentum Pro",\n      "sharpeRatio": 2.1,\n      "cagr": 0.22,\n      "maxDrawdown": -0.09,\n      "priceUSD": 99.0,\n      "licenseType": "monthly"\n    }]\n  }\n}`,
      },
      {
        method: 'POST',
        path: '/v1/marketplace/listings',
        title: 'Create Marketplace Strategy Listing',
        desc: 'List a compiled strategy on the Marketplace for purchase. Strategy performance is automatically audited from verified live execution history.',
        params: ['strategyId (string)', 'title (string)', 'description (string)', 'priceUSD (float)', 'licenseType (monthly | lifetime)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "listingId": "mkt_99213b",\n    "status": "PENDING_AUDIT",\n    "auditEstimateHours": 24\n  }\n}`,
      },
      {
        method: 'POST',
        path: '/v1/marketplace/purchase',
        title: 'Purchase Strategy License',
        desc: 'Purchases a license for a Marketplace strategy. Returns a licensed executable strategy ID that can be deployed as a bot.',
        params: ['listingId (string)', 'billingToken (string)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "licenseId": "lic_771ab2",\n    "licensedStrategyId": "str_licensed_9941a82f",\n    "expiresAt": "2027-08-07T00:00:00Z"\n  }\n}`,
      },
    ],
  },
  {
    category: 'Strategy Code Export',
    endpoints: [
      {
        method: 'POST',
        path: '/v1/strategy/export/pinescript',
        title: 'Export to Pine Script v5',
        desc: 'Generates production-ready TradingView Pine Script v5 code from a compiled strategy schema. Output includes indicator definitions, entry/exit logic, and alert conditions.',
        params: ['strategyId (string)', 'version ("v5" | "v4")', 'includeAlerts (boolean)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "exportId": "exp_pine_441ab",\n    "linesOfCode": 187,\n    "downloadUrl": "/exports/exp_pine_441ab.pine",\n    "expiresIn": 3600\n  }\n}`,
      },
      {
        method: 'POST',
        path: '/v1/strategy/export/python',
        title: 'Export to Python Algo Bot Package',
        desc: 'Generates a structured Python algo bot package from a compiled strategy. Includes main.py, backtesting scripts, live execution loop, config.yaml, requirements.txt, and broker API connector.',
        params: ['strategyId (string)', 'exchange (string)', 'includeBacktest (boolean)', 'brokerLib ("ccxt" | "alpaca" | "ibkr")'],
        response: `{\n  "code": "OK",\n  "data": {\n    "exportId": "exp_py_882ac",\n    "filesCount": 7,\n    "downloadUrl": "/exports/exp_py_882ac.zip",\n    "expiresIn": 3600\n  }\n}`,
      },
    ],
  },
  {
    category: 'Shariah Screening (Coming 2027)',
    endpoints: [
      {
        method: 'GET',
        path: '/v1/shariah/screen/{ticker}',
        title: 'Screen Stock for Shariah Compliance',
        desc: 'Evaluates a stock ticker against AAOIFI and DJIM Shariah screening standards. Returns compliance status, financial ratios, sector classification, and screening outcome.',
        params: ['ticker (string, required, e.g. AAPL)', 'standard ("AAOIFI" | "DJIM" | "BOTH")', 'exchange (string)'],
        response: `{\n  "code": "OK",\n  "data": {\n    "ticker": "AAPL",\n    "isCompliant": true,\n    "debtToAssets": 0.28,\n    "nonHalalRevenuePct": 0.01,\n    "sector": "Technology",\n    "sectorPermissible": true,\n    "screeningStandard": "AAOIFI"\n  }\n}`,
      },
    ],
  },
];

export default function APIReferencePage() {
  const [selectedEndpoint, setSelectedEndpoint] = useState(API_ENDPOINTS[0].endpoints[0]);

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
              <Link to="/resources/docs" className="hover:text-foreground-100 transition-colors">Resources</Link>
              <span>/</span>
              <span className="text-foreground-100 font-semibold">API Reference</span>
            </div>
            <Link to="/resources/docs" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              Documentation <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>

        {/* Hero */}
        <section className="relative border-b border-background-200/40 py-14 px-6 md:px-12 lg:px-16 bg-background-100/30">
          <div className="max-w-[1440px] mx-auto">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold mb-4 bg-primary-500/10 text-primary-400 border border-primary-500/20">
                <i className="ri-code-s-slash-line text-xs" />
                Developer REST &amp; WebSocket API v1.0
              </span>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading leading-tight mb-3">
                API Reference Manual
              </h1>
              <p className="text-base text-foreground-400 leading-relaxed">
                Institutional REST and WebSocket API endpoints for strategy compilation, backtesting execution, webhook triggers, and safety circuit control.
              </p>
            </div>
          </div>
        </section>

        {/* Main Grid */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar Navigation */}
            <div className="space-y-6 lg:border-r border-background-200/40 pr-6">
              {API_ENDPOINTS.map((cat) => (
                <div key={cat.category} className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground-400 pb-2 border-b border-background-200/40">
                    {cat.category}
                  </h3>
                  <ul className="space-y-1">
                    {cat.endpoints.map((ep) => (
                      <li key={ep.path}>
                        <button
                          onClick={() => setSelectedEndpoint(ep)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer flex items-center justify-between gap-2 ${
                            selectedEndpoint.path === ep.path
                              ? 'bg-primary-500/10 text-primary-400 font-semibold border border-primary-500/20'
                              : 'text-foreground-400 hover:text-foreground-100 hover:bg-background-100/50'
                          }`}
                        >
                          <span className="truncate">{ep.title}</span>
                          <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${ep.method === 'GET' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-primary-500/10 text-primary-400'}`}>
                            {ep.method}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Endpoint Inspector */}
            <div className="lg:col-span-3 space-y-6">
              <div className="p-8 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-6 shadow-2xl">
                <div className="flex items-center gap-3 pb-4 border-b border-background-200/40">
                  <span className={`px-3 py-1 rounded-lg text-xs font-mono font-bold ${selectedEndpoint.method === 'GET' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-primary-500/10 text-primary-400 border border-primary-500/20'}`}>
                    {selectedEndpoint.method}
                  </span>
                  <span className="text-base font-mono font-bold text-foreground-50">{selectedEndpoint.path}</span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-foreground-50 font-heading mb-2">{selectedEndpoint.title}</h3>
                  <p className="text-xs text-foreground-400 leading-relaxed">{selectedEndpoint.desc}</p>
                </div>

                {/* Parameters */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground-300">Request Parameters</h4>
                  <ul className="space-y-1">
                    {selectedEndpoint.params.map((p, idx) => (
                      <li key={idx} className="text-xs font-mono text-foreground-400 bg-background-200/30 p-2.5 rounded-xl border border-background-200/40 flex items-center gap-2">
                        <i className="ri-arrow-right-s-fill text-primary-400" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Response Code Block */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground-300">Sample JSON Response (200 OK)</h4>
                  <pre className="p-4 rounded-xl bg-black/60 border border-background-200/50 font-mono text-xs text-emerald-400 overflow-x-auto">
                    {selectedEndpoint.response}
                  </pre>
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
