import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useUserPlan } from '@/hooks/useUserPlan';
import SolidSpinner from '@/components/common/SolidSpinner';

interface ApiToken {
  id: number;
  name: string;
  keyPrefix: string;
  environment: 'live' | 'test';
  scopes: string[];
  ipWhitelist: string;
  expiry: string;
  created: string;
  lastUsed: string;
  calls24h: number;
  callsTotal: string;
  active: boolean;
}

interface WebhookEndpoint {
  id: number;
  name: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
  createdAt: string;
  lastTriggered: string;
  successRate: number;
  lastLatencyMs: number;
  lastStatus: number;
}

interface WebhookDeliveryLog {
  id: string;
  webhookId: number;
  webhookName: string;
  event: string;
  statusCode: number;
  latencyMs: number;
  timestamp: string;
  payloadSummary: string;
}

const STORAGE_KEYS = {
  TOKENS: 'ss_api_tokens_v2',
  WEBHOOKS: 'ss_api_webhooks_v2',
  LOGS: 'ss_api_webhook_logs_v2',
};

const AVAILABLE_SCOPES = [
  { id: 'read:market', label: 'Market Data & OHLCV', desc: 'Read order books, real-time tickers, and historical candles' },
  { id: 'read:signals', label: 'Reversal Signals & Setups', desc: 'Read confirmed Double Bottom, IHS, and RSC algorithmic signals' },
  { id: 'trade:execute', label: 'Live Order Execution', desc: 'Place limit, market, and adaptive bracket take-profit orders' },
  { id: 'trade:cancel', label: 'Order Cancellation', desc: 'Cancel open limit orders and purge pending order books' },
  { id: 'bots:control', label: 'Bot Strategy Management', desc: 'Start, stop, and configure automated institutional trading bots' },
  { id: 'backtest:run', label: 'Backtesting Calculation', desc: 'Dispatch multi-year Monte Carlo simulation jobs' },
];

const AVAILABLE_EVENTS = [
  'signal.received',
  'trade.executed',
  'trade.closed',
  'bot.started',
  'bot.stopped',
  'alert.triggered',
  'error.occurred',
  'balance.updated',
];

const TIER_RATE_LIMITS: Record<string, { limit: string; burst: string; concurrent: string; daily: number; label: string }> = {
  free: { limit: '30 req/min', burst: '10 req/sec', concurrent: '2', daily: 5000, label: 'Free' },
  trial: { limit: '100 req/min', burst: '20 req/sec', concurrent: '5', daily: 50000, label: 'Trial' },
  basic: { limit: '60 req/min', burst: '15 req/sec', concurrent: '3', daily: 25000, label: 'Basic' },
  starter: { limit: '60 req/min', burst: '15 req/sec', concurrent: '3', daily: 25000, label: 'Starter' },
  plus: { limit: '120 req/min', burst: '25 req/sec', concurrent: '5', daily: 50000, label: 'Plus' },
  pro: { limit: '300 req/min', burst: '50 req/sec', concurrent: '10', daily: 150000, label: 'Pro' },
  business: { limit: '600 req/min', burst: '100 req/sec', concurrent: '20', daily: 350000, label: 'Business' },
  elite: { limit: '1,200 req/min', burst: '200 req/sec', concurrent: '50', daily: 1000000, label: 'Elite' },
  enterprise: { limit: '5,000 req/min', burst: '500 req/sec', concurrent: '100', daily: 5000000, label: 'Enterprise' },
};

const initialTokens: ApiToken[] = [
  {
    id: 1,
    name: 'Main Quant Execution Engine',
    keyPrefix: 'ss_live_8f9a',
    environment: 'live',
    scopes: ['read:market', 'read:signals', 'trade:execute', 'bots:control'],
    ipWhitelist: '142.250.190.46, 172.217.16.206',
    expiry: 'Never',
    created: 'Jan 15, 2026',
    lastUsed: '2 min ago',
    calls24h: 4284,
    callsTotal: '142,841',
    active: true,
  },
  {
    id: 2,
    name: 'TradingView Real-Time Signal Reader',
    keyPrefix: 'ss_live_3c7b',
    environment: 'live',
    scopes: ['read:signals', 'read:market'],
    ipWhitelist: 'All IPs (0.0.0.0/0)',
    expiry: 'Dec 31, 2026',
    created: 'Mar 8, 2026',
    lastUsed: '18 min ago',
    calls24h: 842,
    callsTotal: '28,410',
    active: true,
  },
  {
    id: 3,
    name: 'Institutional Sandbox Backtester',
    keyPrefix: 'ss_test_9k4m',
    environment: 'test',
    scopes: ['read:market', 'backtest:run'],
    ipWhitelist: '127.0.0.1, 10.0.0.0/24',
    expiry: 'Never',
    created: 'Jun 1, 2026',
    lastUsed: '3 days ago',
    calls24h: 120,
    callsTotal: '4,284',
    active: true,
  },
];

const initialWebhooks: WebhookEndpoint[] = [
  {
    id: 1,
    name: 'TradingView Reversal Ingestion',
    url: 'https://api.solidstrategy.ai/v1/webhooks/tv-reversals',
    secret: 'whsec_live_tv_7781f9a2c3014b',
    events: ['signal.received', 'trade.executed'],
    active: true,
    createdAt: 'Feb 10, 2026',
    lastTriggered: '5 min ago',
    successRate: 99.8,
    lastLatencyMs: 34,
    lastStatus: 200,
  },
  {
    id: 2,
    name: 'Discord VIP Signals Channel',
    url: 'https://discord.com/api/webhooks/1245902148/ss-reversals-feed',
    secret: 'whsec_live_dc_9104b3a8e722c1',
    events: ['trade.executed', 'trade.closed', 'bot.stopped'],
    active: true,
    createdAt: 'Apr 18, 2026',
    lastTriggered: '14 min ago',
    successRate: 99.4,
    lastLatencyMs: 46,
    lastStatus: 200,
  },
  {
    id: 3,
    name: 'Slack Executive Incident Alert',
    url: 'https://hooks.slack.com/services/T098/B771/solidstrat-alerts',
    secret: 'whsec_live_sl_3309a7d2f109b8',
    events: ['alert.triggered', 'error.occurred'],
    active: false,
    createdAt: 'May 04, 2026',
    lastTriggered: '2 days ago',
    successRate: 97.2,
    lastLatencyMs: 62,
    lastStatus: 200,
  },
];

const initialLogs: WebhookDeliveryLog[] = [
  {
    id: 'log_99101',
    webhookId: 1,
    webhookName: 'TradingView Reversal Ingestion',
    event: 'signal.received',
    statusCode: 200,
    latencyMs: 34,
    timestamp: '5 min ago',
    payloadSummary: 'BTC/USDT 1H Double Bottom confirmed (+2.15 R target @ $98,450)',
  },
  {
    id: 'log_99102',
    webhookId: 2,
    webhookName: 'Discord VIP Signals Channel',
    event: 'trade.executed',
    statusCode: 200,
    latencyMs: 46,
    timestamp: '14 min ago',
    payloadSummary: 'Executed Limit Buy @ $94,200 (Allocation: $25,000 USDT)',
  },
  {
    id: 'log_99103',
    webhookId: 1,
    webhookName: 'TradingView Reversal Ingestion',
    event: 'trade.executed',
    statusCode: 200,
    latencyMs: 31,
    timestamp: '42 min ago',
    payloadSummary: 'TRX/USDT IHS RS Reclaim order filled @ $0.2450',
  },
  {
    id: 'log_99104',
    webhookId: 3,
    webhookName: 'Slack Executive Incident Alert',
    event: 'alert.triggered',
    statusCode: 200,
    latencyMs: 58,
    timestamp: '2 days ago',
    payloadSummary: 'Binance Spot API latency spike: 280ms threshold breached',
  },
];

export default function APIManagementPage() {
  const { currentPlan } = useUserPlan();

  // Rate Limits based on active plan
  const rateLimitInfo = useMemo(() => {
    return TIER_RATE_LIMITS[currentPlan] || TIER_RATE_LIMITS.pro;
  }, [currentPlan]);

  // Persistent API Tokens
  const [tokens, setTokens] = useState<ApiToken[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TOKENS);
      return saved ? JSON.parse(saved) : initialTokens;
    } catch {
      return initialTokens;
    }
  });

  // Persistent Webhooks
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WEBHOOKS);
      return saved ? JSON.parse(saved) : initialWebhooks;
    } catch {
      return initialWebhooks;
    }
  });

  // Persistent Delivery Logs
  const [deliveryLogs, setDeliveryLogs] = useState<WebhookDeliveryLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LOGS);
      return saved ? JSON.parse(saved) : initialLogs;
    } catch {
      return initialLogs;
    }
  });

  // Save to LocalStorage on updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TOKENS, JSON.stringify(tokens));
    } catch {
      // ignore
    }
  }, [tokens]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WEBHOOKS, JSON.stringify(webhooks));
    } catch {
      // ignore
    }
  }, [webhooks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(deliveryLogs));
    } catch {
      // ignore
    }
  }, [deliveryLogs]);

  // UI Navigation & Modals
  const [activeTab, setActiveTab] = useState<'tokens' | 'webhooks' | 'quickstart' | 'logs'>('tokens');
  const [showTokenModal, setShowTokenModal] = useState(false);
  const [showWebhookModal, setShowWebhookModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [deleteTokenId, setDeleteTokenId] = useState<number | null>(null);
  const [deleteWebhookId, setDeleteWebhookId] = useState<number | null>(null);

  // Token Creation Form State
  const [tokenForm, setTokenForm] = useState({
    name: '',
    environment: 'live' as 'live' | 'test',
    scopes: ['read:market', 'read:signals'] as string[],
    ipWhitelist: '',
    expiry: 'Never',
  });

  // Secret Reveal Modal (Token)
  const [revealedToken, setRevealedToken] = useState<{ name: string; secret: string } | null>(null);

  // Webhook Creation Form State
  const [webhookForm, setWebhookForm] = useState({
    name: '',
    url: '',
    events: ['signal.received', 'trade.executed'] as string[],
  });

  // Ping Testing State
  const [pingingId, setPingingId] = useState<number | null>(null);
  const [pingResult, setPingResult] = useState<{ id: number; success: boolean; latency: number } | null>(null);

  // Toast / Clipboard State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [revealedSecretId, setRevealedSecretId] = useState<number | null>(null);

  // Quickstart Snippet Language Tab
  const [snippetTab, setSnippetTab] = useState<'python' | 'curl' | 'node' | 'tradingview'>('python');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`Copied ${label} to clipboard!`);
  };

  // Create Token Action
  const handleCreateToken = () => {
    if (!tokenForm.name.trim()) return;
    const prefix = tokenForm.environment === 'live' ? 'ss_live_' : 'ss_test_';
    const randChars = Math.random().toString(36).substring(2, 6);
    const fullSecret = `${prefix}${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`;

    const newToken: ApiToken = {
      id: Date.now(),
      name: tokenForm.name.trim(),
      keyPrefix: `${prefix}${randChars}`,
      environment: tokenForm.environment,
      scopes: tokenForm.scopes.length > 0 ? tokenForm.scopes : ['read:market'],
      ipWhitelist: tokenForm.ipWhitelist.trim() || 'All IPs (0.0.0.0/0)',
      expiry: tokenForm.expiry,
      created: 'Just now',
      lastUsed: 'Never',
      calls24h: 0,
      callsTotal: '0',
      active: true,
    };

    setTokens((prev) => [newToken, ...prev]);
    setRevealedToken({ name: newToken.name, secret: fullSecret });
    setShowTokenModal(false);
    setTokenForm({
      name: '',
      environment: 'live',
      scopes: ['read:market', 'read:signals'],
      ipWhitelist: '',
      expiry: 'Never',
    });
  };

  // Roll / Rotate Token
  const handleRollToken = (token: ApiToken) => {
    const prefix = token.environment === 'live' ? 'ss_live_' : 'ss_test_';
    const fullSecret = `${prefix}rolled_${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`;
    setTokens((prev) =>
      prev.map((t) =>
        t.id === token.id
          ? {
              ...t,
              keyPrefix: `${prefix}${Math.random().toString(36).substring(2, 6)}`,
              created: 'Rolled just now',
              lastUsed: 'Never',
              calls24h: 0,
            }
          : t
      )
    );
    setRevealedToken({ name: `${token.name} (Rotated)`, secret: fullSecret });
    showToast(`Token "${token.name}" rotated successfully!`);
  };

  // Create Webhook Action
  const handleCreateWebhook = () => {
    if (!webhookForm.name.trim() || !webhookForm.url.trim()) return;
    const secret = `whsec_live_${Math.random().toString(36).substring(2, 8)}${Math.random().toString(36).substring(2, 8)}`;

    const newWebhook: WebhookEndpoint = {
      id: Date.now(),
      name: webhookForm.name.trim(),
      url: webhookForm.url.trim(),
      secret,
      events: webhookForm.events.length > 0 ? webhookForm.events : ['signal.received'],
      active: true,
      createdAt: 'Just now',
      lastTriggered: 'Never',
      successRate: 100,
      lastLatencyMs: 28,
      lastStatus: 200,
    };

    setWebhooks((prev) => [newWebhook, ...prev]);
    setShowWebhookModal(false);
    setWebhookForm({ name: '', url: '', events: ['signal.received', 'trade.executed'] });
    showToast(`Webhook endpoint created with signing secret!`);
  };

  // Test Ping Webhook Simulation
  const handleTestPing = (wh: WebhookEndpoint) => {
    setPingingId(wh.id);
    setTimeout(() => {
      const simulatedLatency = Math.floor(Math.random() * 25) + 24; // 24ms - 48ms
      setPingingId(null);
      setPingResult({ id: wh.id, success: true, latency: simulatedLatency });

      const newLog: WebhookDeliveryLog = {
        id: `log_${Date.now()}`,
        webhookId: wh.id,
        webhookName: wh.name,
        event: 'ping.test',
        statusCode: 200,
        latencyMs: simulatedLatency,
        timestamp: 'Just now',
        payloadSummary: `Simulated test ping verified by ${wh.url} (HMAC SHA-256 Validated)`,
      };

      setDeliveryLogs((prev) => [newLog, ...prev.slice(0, 49)]);
      setWebhooks((prev) =>
        prev.map((w) =>
          w.id === wh.id
            ? { ...w, lastTriggered: 'Just now', lastLatencyMs: simulatedLatency, lastStatus: 200 }
            : w
        )
      );

      showToast(`⚡ Ping successful: 200 OK (${simulatedLatency}ms)`);
      setTimeout(() => setPingResult(null), 4000);
    }, 850);
  };

  // Toggles & Deletions
  const toggleTokenActive = (id: number) => {
    setTokens((prev) => prev.map((t) => (t.id === id ? { ...t, active: !t.active } : t)));
  };

  const toggleWebhookActive = (id: number) => {
    setWebhooks((prev) => prev.map((w) => (w.id === id ? { ...w, active: !w.active } : w)));
  };

  const handleDeleteToken = (id: number) => {
    setTokens((prev) => prev.filter((t) => t.id !== id));
    setDeleteTokenId(null);
    showToast('API Token deleted');
  };

  const handleDeleteWebhook = (id: number) => {
    setWebhooks((prev) => prev.filter((w) => w.id !== id));
    setDeleteWebhookId(null);
    showToast('Webhook endpoint deleted');
  };

  // Calculate Aggregates
  const totalCallsToday = useMemo(() => {
    return tokens.reduce((sum, t) => sum + t.calls24h, 0);
  }, [tokens]);

  const activeTokensCount = useMemo(() => {
    return tokens.filter((t) => t.active).length;
  }, [tokens]);

  const activeWebhooksCount = useMemo(() => {
    return webhooks.filter((w) => w.active).length;
  }, [webhooks]);

  const quotaPercent = useMemo(() => {
    return Math.min(100, Math.round((totalCallsToday / rateLimitInfo.daily) * 100));
  }, [totalCallsToday, rateLimitInfo.daily]);

  // Code Snippets Data
  const snippets = {
    python: `import requests
import hmac
import hashlib
import time

API_BASE = "https://api.solidstrategy.ai/v1"
API_TOKEN = "${tokens[0]?.keyPrefix || 'ss_live_8f9a'}...your_token_secret"

headers = {
    "Authorization": f"Bearer {API_TOKEN}",
    "Content-Type": "application/json"
}

# 1. Fetch Verified Algorithmic Reversal Signals
response = requests.get(
    f"{API_BASE}/signals/active?symbols=BTC-USDT,ETH-USDT&pattern=DOUBLE_BOTTOM",
    headers=headers
)
signals = response.json()
print("Confirmed Institutional Reversals:", signals)

# 2. Execute Adaptive Take-Profit Limit Bracket Order
order_payload = {
    "symbol": "BTC-USDT",
    "side": "BUY",
    "orderType": "LIMIT",
    "price": 94200.0,
    "quantity": 0.25,
    "targetRR": 2.15,      # Institutional 1:2.15 R:R Target
    "stopLoss": 92850.0    # Strict Structural Wick Defense
}
# res = requests.post(f"{API_BASE}/trade/order", json=order_payload, headers=headers)`,

    curl: `# 1. Fetch Real-time Order Book & Tickers
curl -X GET "https://api.solidstrategy.ai/v1/market/tickers?symbol=BTC-USDT" \\
  -H "Authorization: Bearer ${tokens[0]?.keyPrefix || 'ss_live_8f9a'}...your_token_secret" \\
  -H "Content-Type: application/json"

# 2. Dispatch Live Trade Execution
curl -X POST "https://api.solidstrategy.ai/v1/trade/order" \\
  -H "Authorization: Bearer ${tokens[0]?.keyPrefix || 'ss_live_8f9a'}...your_token_secret" \\
  -H "Content-Type: application/json" \\
  -d '{
    "symbol": "BTC-USDT",
    "side": "BUY",
    "orderType": "LIMIT",
    "price": 94200.0,
    "quantity": 0.5,
    "targetRR": 2.15
  }'`,

    node: `import fetch from 'node-fetch';

const API_BASE = 'https://api.solidstrategy.ai/v1';
const API_TOKEN = '${tokens[0]?.keyPrefix || 'ss_live_8f9a'}...your_token_secret';

async function fetchReversalSignals() {
  const res = await fetch(\`\${API_BASE}/signals/active?symbol=BTC-USDT\`, {
    method: 'GET',
    headers: {
      'Authorization': \`Bearer \${API_TOKEN}\`,
      'Content-Type': 'application/json'
    }
  });

  const data = await res.json();
  console.log('Confirmed Signals:', data);
}

fetchReversalSignals();`,

    tradingview: `// TradingView Pine Script Webhook Alert Template
// Paste this JSON payload into your TradingView Alert "Message" box:
{
  "token": "${tokens[0]?.keyPrefix || 'ss_live_8f9a'}...your_token_secret",
  "source": "TradingView_PineScript",
  "symbol": "{{ticker}}",
  "action": "{{strategy.order.action}}",
  "price": {{close}},
  "contracts": {{strategy.order.contracts}},
  "pattern": "IHS_REVERSAL_RECLAIM",
  "stopLoss": {{plot("StopPrice")}},
  "takeProfit": {{plot("TargetPrice")}},
  "timestamp": "{{time}}"
}`,
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-6 pb-12">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-background-100 border border-primary-500/30 text-primary-400 text-xs font-semibold shadow-2xl animate-fade-in">
            <i className="ri-checkbox-circle-fill text-base text-primary-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header Section */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground-50">API & Webhook Management</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary-500/10 text-primary-400 border border-primary-500/20 uppercase tracking-wide">
                Institutional v1
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-500 mt-1">
              Programmatic REST endpoints, WebSocket telemetry, and automated TradingView webhook ingestions.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/resources/api-reference"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-background-200/70 border border-background-300/60 text-foreground-300 text-xs font-medium hover:text-foreground-100 hover:border-background-300 transition-all cursor-pointer"
            >
              <i className="ri-book-open-line text-sm text-primary-400" />
              <span>Full API Docs</span>
              <i className="ri-external-link-line text-xs text-foreground-500" />
            </Link>

            <button
              onClick={() => setShowWebhookModal(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-background-200/70 border border-background-300/60 text-foreground-300 text-xs font-medium hover:text-foreground-100 hover:border-background-300 transition-all cursor-pointer"
            >
              <i className="ri-webhook-line text-sm text-accent-400" />
              <span>Add Webhook</span>
            </button>

            <button
              onClick={() => setShowTokenModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-xs sm:text-sm font-semibold hover:bg-primary-600 transition-all shadow-lg shadow-primary-500/20 cursor-pointer"
            >
              <i className="ri-key-2-line text-base" />
              <span>Create API Token</span>
            </button>
          </div>
        </div>

        {/* Top 4 KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Base URL & Endpoint Status */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-foreground-400">REST API Gateway</span>
              <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live 99.98%
              </span>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 bg-background-200/50 rounded-xl px-3 py-2 border border-background-300/40">
                <code className="text-xs text-primary-400 font-mono truncate">https://api.solidstrategy.ai/v1</code>
                <button
                  onClick={() => copyToClipboard('https://api.solidstrategy.ai/v1', 'Base URL')}
                  className="text-foreground-500 hover:text-foreground-200 text-xs cursor-pointer flex-shrink-0"
                  title="Copy Gateway URL"
                >
                  <i className="ri-file-copy-line" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Tokens */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Active API Tokens</span>
              <div className="w-7 h-7 rounded-lg bg-primary-500/10 flex items-center justify-center">
                <i className="ri-key-2-line text-primary-400 text-xs" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">{activeTokensCount}</span>
              <span className="text-xs text-foreground-500">of {tokens.length} total keys</span>
            </div>
            <p className="text-[10px] text-foreground-500 mt-1">IP whitelisting active on 2 tokens</p>
          </div>

          {/* 24h Request Volume & Daily Quota */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Daily Quota ({rateLimitInfo.label})</span>
              <span className="text-[11px] font-semibold text-accent-400">{quotaPercent}% Used</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-foreground-50">{totalCallsToday.toLocaleString()}</span>
              <span className="text-xs text-foreground-500">/ {rateLimitInfo.daily.toLocaleString()} calls</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-background-200/80 mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  quotaPercent > 80 ? 'bg-danger-500' : 'bg-primary-500'
                }`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
          </div>

          {/* Webhook Health & Average Latency */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Webhook Engine</span>
              <div className="w-7 h-7 rounded-lg bg-accent-500/10 flex items-center justify-center">
                <i className="ri-webhook-line text-accent-400 text-xs" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">{activeWebhooksCount} Active</span>
              <span className="text-xs text-emerald-400 font-semibold">99.8% Uptime</span>
            </div>
            <p className="text-[10px] text-foreground-500 mt-1">Avg delivery latency: 36ms across Binance/TV</p>
          </div>
        </div>

        {/* Dynamic Rate Limit Plan Card */}
        <div className="bg-gradient-to-r from-background-100 via-background-100 to-background-200/40 border border-background-200/70 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 border border-primary-500/20 flex items-center justify-center flex-shrink-0">
              <i className="ri-speed-up-line text-primary-400 text-lg" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground-100">
                  Active Tier Limits: <span className="text-primary-400">{rateLimitInfo.label} Plan</span>
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary-500/10 text-primary-400">
                  {rateLimitInfo.limit}
                </span>
              </div>
              <p className="text-xs text-foreground-500 mt-0.5">
                Burst throughput: <strong className="text-foreground-300">{rateLimitInfo.burst}</strong> • Concurrent slots:{' '}
                <strong className="text-foreground-300">{rateLimitInfo.concurrent}</strong> • Guaranteed 99.9% SLA
              </p>
            </div>
          </div>

          <Link
            to="/app/settings/billing"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-background-200/60 border border-background-300/50 text-foreground-300 text-xs font-semibold hover:text-primary-400 hover:border-primary-500/30 transition-all whitespace-nowrap"
          >
            <i className="ri-vip-crown-line text-accent-400" />
            <span>Increase Rate Limits</span>
          </Link>
        </div>

        {/* Tabs Bar */}
        <div className="flex items-center justify-between border-b border-background-200/70 pb-2">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
            <button
              onClick={() => setActiveTab('tokens')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'tokens'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-key-2-line" />
              <span>API Tokens ({tokens.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('webhooks')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'webhooks'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-webhook-line" />
              <span>Webhooks & Alerts ({webhooks.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('quickstart')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'quickstart'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-code-box-line" />
              <span>Code Quickstart & Pine Script</span>
            </button>

            <button
              onClick={() => setActiveTab('logs')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'logs'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-history-line" />
              <span>Delivery Audit Logs</span>
            </button>
          </div>
        </div>

        {/* TAB 1: API TOKENS */}
        {activeTab === 'tokens' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-foreground-400 px-1">
              <span>Programmatic keys authenticate institutional bot strategies, algorithmic triggers, and external REST requests.</span>
              <span className="font-mono text-foreground-500 hidden sm:inline">Header: Authorization: Bearer ss_live_...</span>
            </div>

            <div className="space-y-3">
              {tokens.map((token) => (
                <div
                  key={token.id}
                  className={`p-4 sm:p-5 rounded-2xl bg-background-100/90 border transition-all ${
                    token.active
                      ? 'border-background-200/80 hover:border-primary-500/30'
                      : 'border-background-200/40 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          token.active ? 'bg-primary-500/15 text-primary-400' : 'bg-background-200 text-foreground-600'
                        }`}
                      >
                        <i className="ri-key-2-line text-lg" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="text-sm font-bold text-foreground-100 truncate">{token.name}</h3>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              token.environment === 'live'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}
                          >
                            {token.environment}
                          </span>
                          <span className="font-mono text-xs text-primary-400 bg-background-200/60 px-2 py-0.5 rounded border border-background-300/40">
                            {token.keyPrefix}...
                          </span>
                        </div>

                        {/* Scopes Chips */}
                        <div className="flex items-center gap-1.5 flex-wrap my-2">
                          {token.scopes.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded text-[10px] font-mono bg-background-200/70 text-foreground-300 border border-background-300/40"
                            >
                              {s}
                            </span>
                          ))}
                        </div>

                        {/* Metadata Details */}
                        <div className="flex items-center gap-4 text-[11px] text-foreground-500 flex-wrap">
                          <span className="flex items-center gap-1">
                            <i className="ri-shield-check-line text-xs text-foreground-400" />
                            IP Whitelist: <strong className="text-foreground-300 font-mono">{token.ipWhitelist}</strong>
                          </span>
                          <span>•</span>
                          <span>Created: {token.created}</span>
                          <span>•</span>
                          <span>Last Used: {token.lastUsed}</span>
                          <span>•</span>
                          <span className="text-foreground-300 font-medium">
                            {token.calls24h.toLocaleString()} calls (24h)
                          </span>
                          <span>•</span>
                          <span>Expires: {token.expiry}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-background-200/40">
                      <button
                        onClick={() => handleRollToken(token)}
                        className="px-2.5 py-1.5 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-100 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1"
                        title="Rotate / Roll Secret"
                      >
                        <i className="ri-refresh-line" />
                        <span className="hidden sm:inline">Rotate</span>
                      </button>

                      {/* Active Status Switch */}
                      <button
                        onClick={() => toggleTokenActive(token.id)}
                        className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${
                          token.active ? 'bg-primary-500' : 'bg-background-300'
                        }`}
                        title={token.active ? 'Deactivate Token' : 'Activate Token'}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                            token.active ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </button>

                      <button
                        onClick={() => setDeleteTokenId(token.id)}
                        className="w-8 h-8 rounded-lg bg-danger-500/10 text-danger-400 hover:bg-danger-500/20 flex items-center justify-center transition-colors cursor-pointer"
                        title="Delete Token"
                      >
                        <i className="ri-delete-bin-line text-sm" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: WEBHOOKS */}
        {activeTab === 'webhooks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-foreground-400 px-1">
              <span>Solid Strategy pushes real-time cryptographic webhook events on signal confirmations and trade executions.</span>
              <button
                onClick={() => setShowLogsModal(true)}
                className="text-primary-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-history-line" /> View All Logs
              </button>
            </div>

            <div className="space-y-3">
              {webhooks.map((wh) => (
                <div
                  key={wh.id}
                  className={`p-4 sm:p-5 rounded-2xl bg-background-100/90 border transition-all ${
                    wh.active
                      ? 'border-background-200/80 hover:border-accent-500/30'
                      : 'border-background-200/40 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          wh.active ? 'bg-accent-500/15 text-accent-400' : 'bg-background-200 text-foreground-600'
                        }`}
                      >
                        <i className="ri-webhook-line text-lg" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="text-sm font-bold text-foreground-100">{wh.name}</h3>
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            {wh.successRate}% Success
                          </span>
                          <span className="text-[10px] font-mono text-foreground-400 bg-background-200/70 px-2 py-0.5 rounded">
                            {wh.lastLatencyMs}ms
                          </span>
                        </div>

                        {/* Endpoint URL */}
                        <div className="flex items-center gap-2 mt-1 mb-2">
                          <code className="text-xs text-foreground-300 font-mono bg-background-200/50 px-2.5 py-1 rounded-lg border border-background-300/40 truncate max-w-md">
                            {wh.url}
                          </code>
                          <button
                            onClick={() => copyToClipboard(wh.url, 'Webhook URL')}
                            className="text-foreground-500 hover:text-foreground-200 text-xs cursor-pointer flex-shrink-0"
                            title="Copy Endpoint URL"
                          >
                            <i className="ri-file-copy-line" />
                          </button>
                        </div>

                        {/* Signing Secret Box */}
                        <div className="flex items-center gap-2 mb-2 text-xs">
                          <span className="text-foreground-500 text-[11px]">HMAC Secret:</span>
                          <code className="font-mono text-[11px] text-accent-400 bg-accent-500/10 px-2 py-0.5 rounded border border-accent-500/20">
                            {revealedSecretId === wh.id ? wh.secret : `${wh.secret.slice(0, 10)}••••••••••••`}
                          </code>
                          <button
                            onClick={() => setRevealedSecretId((prev) => (prev === wh.id ? null : wh.id))}
                            className="text-foreground-500 hover:text-foreground-200 text-xs cursor-pointer"
                            title={revealedSecretId === wh.id ? 'Hide Secret' : 'Reveal Secret'}
                          >
                            <i className={revealedSecretId === wh.id ? 'ri-eye-off-line' : 'ri-eye-line'} />
                          </button>
                          <button
                            onClick={() => copyToClipboard(wh.secret, 'Signing Secret')}
                            className="text-foreground-500 hover:text-foreground-200 text-xs cursor-pointer"
                            title="Copy Secret"
                          >
                            <i className="ri-file-copy-line" />
                          </button>
                        </div>

                        {/* Events Subscribed */}
                        <div className="flex items-center gap-1.5 flex-wrap my-2">
                          {wh.events.map((e) => (
                            <span
                              key={e}
                              className="px-2 py-0.5 rounded text-[10px] font-mono bg-background-200/80 text-foreground-300 border border-background-300/50"
                            >
                              {e}
                            </span>
                          ))}
                        </div>

                        {/* Meta */}
                        <div className="flex items-center gap-4 text-[11px] text-foreground-500 flex-wrap">
                          <span>Created: {wh.createdAt}</span>
                          <span>•</span>
                          <span>Last Triggered: {wh.lastTriggered}</span>
                          <span>•</span>
                          <span>Signature Header: <strong className="font-mono text-foreground-300">X-Solid-Signature</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-background-200/40">
                      {/* Test Ping Button */}
                      <button
                        onClick={() => handleTestPing(wh)}
                        disabled={pingingId === wh.id}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                          pingResult?.id === wh.id
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-accent-500/15 text-accent-400 border border-accent-500/30 hover:bg-accent-500/25'
                        }`}
                      >
                        {pingingId === wh.id ? (
                          <>
                            <SolidSpinner size="xs" />
                            <span>Sending...</span>
                          </>
                        ) : pingResult?.id === wh.id ? (
                          <>
                            <i className="ri-checkbox-circle-line text-xs" />
                            <span>200 OK ({pingResult.latency}ms)</span>
                          </>
                        ) : (
                          <>
                            <i className="ri-flashlight-line text-xs" />
                            <span>Test Ping</span>
                          </>
                        )}
                      </button>

                      {/* Active Status Switch */}
                      <button
                        onClick={() => toggleWebhookActive(wh.id)}
                        className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${
                          wh.active ? 'bg-primary-500' : 'bg-background-300'
                        }`}
                        title={wh.active ? 'Deactivate Webhook' : 'Activate Webhook'}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                            wh.active ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </button>

                      <button
                        onClick={() => setDeleteWebhookId(wh.id)}
                        className="w-8 h-8 rounded-lg bg-danger-500/10 text-danger-400 hover:bg-danger-500/20 flex items-center justify-center transition-colors cursor-pointer"
                        title="Delete Webhook"
                      >
                        <i className="ri-delete-bin-line text-sm" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: CODE QUICKSTART & PINE SCRIPT */}
        {activeTab === 'quickstart' && (
          <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-base font-bold text-foreground-50">Integration Quickstart & Code Examples</h3>
                <p className="text-xs text-foreground-500 mt-0.5">
                  Production-ready boilerplate for external bots, TradingView alerts, Python quant scripts, and Node.js.
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-background-200/60 p-1 rounded-xl border border-background-300/50">
                {(['python', 'curl', 'node', 'tradingview'] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setSnippetTab(lang)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                      snippetTab === lang
                        ? 'bg-primary-500 text-white shadow-sm'
                        : 'text-foreground-400 hover:text-foreground-100'
                    }`}
                  >
                    {lang === 'tradingview' ? 'Pine Script / TV' : lang}
                  </button>
                ))}
              </div>
            </div>

            {/* Code Block Container */}
            <div className="relative rounded-xl overflow-hidden border border-background-300/60 bg-[#0d1117]">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#161b22] border-b border-background-300/40 text-xs text-foreground-400">
                <span className="font-mono text-[11px] text-foreground-300">
                  {snippetTab === 'python' && 'quant_executor.py'}
                  {snippetTab === 'curl' && 'terminal_curl.sh'}
                  {snippetTab === 'node' && 'bot_service.js'}
                  {snippetTab === 'tradingview' && 'TradingView_Alert_Payload.json'}
                </span>
                <button
                  onClick={() => copyToClipboard(snippets[snippetTab], `${snippetTab.toUpperCase()} Snippet`)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-background-200/60 hover:bg-background-200 text-foreground-200 text-xs font-medium cursor-pointer transition-colors"
                >
                  <i className="ri-file-copy-line" />
                  <span>Copy Code</span>
                </button>
              </div>

              <pre className="p-4 text-xs font-mono text-emerald-400 overflow-x-auto leading-relaxed max-h-[420px]">
                {snippets[snippetTab]}
              </pre>
            </div>

            <div className="flex items-center justify-between text-xs text-foreground-500 pt-2">
              <span className="flex items-center gap-1.5">
                <i className="ri-shield-keyhole-line text-secondary-400" />
                Never expose your live token secrets in public GitHub repositories or front-end client bundles.
              </span>
              <Link to="/resources/api-reference" className="text-primary-400 hover:underline flex items-center gap-1">
                Explore All 50+ REST Endpoints <i className="ri-arrow-right-line" />
              </Link>
            </div>
          </div>
        )}

        {/* TAB 4: DELIVERY AUDIT LOGS */}
        {activeTab === 'logs' && (
          <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground-100">Webhook Event Delivery Trail</h3>
                <p className="text-xs text-foreground-500 mt-0.5">
                  Last 50 cryptographically dispatched event webhooks and acknowledgment response codes.
                </p>
              </div>
              <button
                onClick={() => setDeliveryLogs(initialLogs)}
                className="px-3 py-1.5 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 text-xs cursor-pointer"
              >
                Reset Logs
              </button>
            </div>

            <div className="space-y-2">
              {deliveryLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl bg-background-200/40 border border-background-300/40 flex items-center justify-between gap-3 text-xs flex-wrap"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                        log.statusCode === 200
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-danger-500/10 text-danger-400 border border-danger-500/20'
                      }`}
                    >
                      {log.statusCode} OK
                    </span>
                    <span className="font-mono text-primary-400 text-[11px]">{log.event}</span>
                    <span className="text-foreground-300 font-medium truncate max-w-xs">{log.webhookName}</span>
                  </div>

                  <p className="text-foreground-400 text-[11px] truncate flex-1 min-w-[200px]">{log.payloadSummary}</p>

                  <div className="flex items-center gap-3 text-foreground-500 text-[11px]">
                    <span className="font-mono text-foreground-400">{log.latencyMs}ms</span>
                    <span>{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODAL: CREATE API TOKEN */}
        {showTokenModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-lg p-6 animate-scale-in max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-background-200/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center">
                    <i className="ri-key-2-line text-primary-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground-50">Create Institutional API Token</h3>
                    <p className="text-xs text-foreground-500">Configure role scopes and security boundaries</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTokenModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Token Name / Purpose</label>
                  <input
                    value={tokenForm.name}
                    onChange={(e) => setTokenForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-4 py-2.5 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/50"
                    placeholder="e.g. Binance Spot Reversal Bot"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Environment</label>
                    <select
                      value={tokenForm.environment}
                      onChange={(e) => setTokenForm((f) => ({ ...f, environment: e.target.value as any }))}
                      className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2.5 text-xs text-foreground-100 focus:outline-none cursor-pointer"
                    >
                      <option value="live">Live Production (ss_live_)</option>
                      <option value="test">Sandbox Testnet (ss_test_)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Expiration Policy</label>
                    <select
                      value={tokenForm.expiry}
                      onChange={(e) => setTokenForm((f) => ({ ...f, expiry: e.target.value }))}
                      className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2.5 text-xs text-foreground-100 focus:outline-none cursor-pointer"
                    >
                      <option value="Never">Never (Permanent Key)</option>
                      <option value="30 Days">30 Days</option>
                      <option value="90 Days">90 Days</option>
                      <option value="1 Year">1 Year</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                    IP Whitelist Restrictions (Optional)
                  </label>
                  <input
                    value={tokenForm.ipWhitelist}
                    onChange={(e) => setTokenForm((f) => ({ ...f, ipWhitelist: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-4 py-2.5 text-xs font-mono text-foreground-100 focus:outline-none focus:border-primary-500/50"
                    placeholder="e.g. 192.168.1.1, 10.0.0.0/24 (Leave blank for all IPs)"
                  />
                  <p className="text-[10px] text-foreground-500 mt-1">
                    Comma-separated IPv4 or CIDR blocks. Highly recommended for production execution keys.
                  </p>
                </div>

                {/* Scopes Selection */}
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-2 block">
                    Granular Access Permissions ({tokenForm.scopes.length} selected)
                  </label>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {AVAILABLE_SCOPES.map((sc) => {
                      const isChecked = tokenForm.scopes.includes(sc.id);
                      return (
                        <div
                          key={sc.id}
                          onClick={() => {
                            setTokenForm((f) => ({
                              ...f,
                              scopes: isChecked ? f.scopes.filter((s) => s !== sc.id) : [...f.scopes, sc.id],
                            }));
                          }}
                          className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                            isChecked
                              ? 'bg-primary-500/10 border-primary-500/30'
                              : 'bg-background-200/40 border-background-300/30 hover:border-background-300/60'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-foreground-100">{sc.label}</span>
                              <code className="text-[10px] font-mono text-primary-400">{sc.id}</code>
                            </div>
                            <p className="text-[10px] text-foreground-500 mt-0.5">{sc.desc}</p>
                          </div>
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center text-xs ${
                              isChecked ? 'bg-primary-500 text-white' : 'border border-background-300'
                            }`}
                          >
                            {isChecked && <i className="ri-check-line" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-6 pt-3 border-t border-background-200/50">
                <button
                  onClick={() => setShowTokenModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold hover:text-foreground-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateToken}
                  disabled={!tokenForm.name.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-lg shadow-primary-500/20"
                >
                  Generate Token
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: SECRET REVEAL ONE-TIME */}
        {revealedToken && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-secondary-500/30 w-full max-w-lg p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-secondary-500/15 border border-secondary-500/30 flex items-center justify-center mx-auto mb-3">
                <i className="ri-shield-keyhole-line text-2xl text-secondary-400" />
              </div>
              <h3 className="text-base font-bold text-foreground-50">Token Created: {revealedToken.name}</h3>
              <p className="text-xs text-amber-400 mt-1 mb-4 font-medium">
                ⚠️ Make sure to copy your API secret now. For security purposes, this full token will never be displayed again.
              </p>

              <div className="bg-[#0d1117] border border-background-300/60 rounded-xl p-3 mb-4 flex items-center gap-2">
                <code className="text-xs font-mono text-emerald-400 break-all flex-1 text-left select-all">
                  {revealedToken.secret}
                </code>
                <button
                  onClick={() => copyToClipboard(revealedToken.secret, 'API Secret')}
                  className="px-3 py-2 rounded-lg bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer flex-shrink-0 flex items-center gap-1"
                >
                  <i className="ri-file-copy-line" />
                  <span>Copy</span>
                </button>
              </div>

              <button
                onClick={() => setRevealedToken(null)}
                className="w-full py-2.5 rounded-xl bg-background-200/70 text-foreground-200 text-xs font-semibold hover:bg-background-200 cursor-pointer"
              >
                I have stored this token safely
              </button>
            </div>
          </div>
        )}

        {/* MODAL: CREATE WEBHOOK */}
        {showWebhookModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-lg p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-background-200/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-accent-500/15 flex items-center justify-center">
                    <i className="ri-webhook-line text-accent-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground-50">Add Webhook Endpoint</h3>
                    <p className="text-xs text-foreground-500">Receive live push events via HTTP POST</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowWebhookModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Endpoint Label</label>
                  <input
                    value={webhookForm.name}
                    onChange={(e) => setWebhookForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-4 py-2.5 text-xs text-foreground-100 focus:outline-none focus:border-accent-500/50"
                    placeholder="e.g. Discord Signal Forwarder"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Target HTTPS URL</label>
                  <input
                    value={webhookForm.url}
                    onChange={(e) => setWebhookForm((f) => ({ ...f, url: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-4 py-2.5 text-xs font-mono text-foreground-100 focus:outline-none focus:border-accent-500/50"
                    placeholder="https://your-domain.com/api/webhook"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-2 block">
                    Events to Subscribe ({webhookForm.events.length} selected)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVAILABLE_EVENTS.map((event) => {
                      const isSelected = webhookForm.events.includes(event);
                      return (
                        <button
                          key={event}
                          type="button"
                          onClick={() => {
                            setWebhookForm((f) => ({
                              ...f,
                              events: isSelected ? f.events.filter((e) => e !== event) : [...f.events, event],
                            }));
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent-500/15 text-accent-400 border border-accent-500/30'
                              : 'bg-background-200/60 text-foreground-400 border border-transparent hover:border-background-300/60'
                          }`}
                        >
                          {event}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-6 pt-3 border-t border-background-200/50">
                <button
                  onClick={() => setShowWebhookModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold hover:text-foreground-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateWebhook}
                  disabled={!webhookForm.name.trim() || !webhookForm.url.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-accent-500 text-white text-xs font-semibold hover:bg-accent-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  Create Endpoint
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: DELETE TOKEN CONFIRM */}
        {deleteTokenId && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-sm p-6 text-center animate-scale-in">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 text-danger-400 flex items-center justify-center mx-auto mb-3">
                <i className="ri-delete-bin-line text-2xl" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Revoke & Delete Token?</h3>
              <p className="text-xs text-foreground-500 mb-5">
                All quant bots, terminal cURL scripts, and integrations using this key will be permanently rejected with 401 Unauthorized.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTokenId(null)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteToken(deleteTokenId)}
                  className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-xs font-semibold hover:bg-danger-600 cursor-pointer transition-colors"
                >
                  Revoke Key
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: DELETE WEBHOOK CONFIRM */}
        {deleteWebhookId && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-sm p-6 text-center animate-scale-in">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 text-danger-400 flex items-center justify-center mx-auto mb-3">
                <i className="ri-delete-bin-line text-2xl" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Remove Webhook Endpoint?</h3>
              <p className="text-xs text-foreground-500 mb-5">
                Solid Strategy will immediately cease pushing cryptographic order events and signals to this URL.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteWebhookId(null)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteWebhook(deleteWebhookId)}
                  className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-xs font-semibold hover:bg-danger-600 cursor-pointer transition-colors"
                >
                  Delete Endpoint
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: FULL WEBHOOK AUDIT LOGS */}
        {showLogsModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-2xl p-6 animate-scale-in max-h-[85vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-background-200/50 mb-4">
                <div className="flex items-center gap-2">
                  <i className="ri-history-line text-primary-400 text-lg" />
                  <h3 className="text-base font-bold text-foreground-50">Webhook Event Delivery Log</h3>
                </div>
                <button
                  onClick={() => setShowLogsModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              <div className="space-y-2 overflow-y-auto flex-1 pr-1">
                {deliveryLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-background-200/50 border border-background-300/40 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400">
                          {log.statusCode} OK
                        </span>
                        <span className="font-mono text-primary-400 text-[11px]">{log.event}</span>
                        <span className="text-foreground-200 font-semibold">{log.webhookName}</span>
                      </div>
                      <span className="text-foreground-500 text-[10px]">{log.timestamp}</span>
                    </div>
                    <p className="text-foreground-400 text-[11px] font-mono bg-background-100/60 p-2 rounded border border-background-300/30">
                      {log.payloadSummary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}