import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface ChartPreference {
  id: string;
  label: string;
  enabled: boolean;
}

interface TradingDefault {
  id: string;
  label: string;
  value: string;
  options: string[];
}

export default function WorkspacePage() {
  const [theme, setTheme] = useState('dark');
  const [defaultExchange, setDefaultExchange] = useState('Binance');
  const [defaultTimeframe, setDefaultTimeframe] = useState('1H');
  const [saved, setSaved] = useState(false);
  const [language, setLanguage] = useState('en');
  const [compactMode, setCompactMode] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState('30s');
  const [decimalPlaces, setDecimalPlaces] = useState('Auto');
  const [chartType, setChartType] = useState('candlestick');
  const [orderConfirmations, setOrderConfirmations] = useState(true);
  const [priceAlertsSound, setPriceAlertsSound] = useState(true);

  const [notifications, setNotifications] = useState({
    push: true, email: true, sms: false, desktop: true,
    tradeExecuted: true, botStatus: true, signalAlert: true,
    dailyReport: true, weeklyReport: false, securityAlert: true,
  });

  const [chartPreferences, setChartPreferences] = useState<ChartPreference[]>([
    { id: 'volume', label: 'Volume Bars', enabled: true },
    { id: 'grid', label: 'Grid Lines', enabled: true },
    { id: 'crosshair', label: 'Crosshair', enabled: true },
    { id: 'watermark', label: 'Price Labels', enabled: true },
    { id: 'animations', label: 'Chart Animations', enabled: false },
    { id: 'orders', label: 'Show Orders on Chart', enabled: true },
  ]);

  const [tradingDefaults, setTradingDefaults] = useState<TradingDefault[]>([
    { id: 'orderType', label: 'Default Order Type', value: 'Limit', options: ['Limit', 'Market', 'Stop-Limit', 'OCO'] },
    { id: 'riskPerTrade', label: 'Risk per Trade', value: '2%', options: ['0.5%', '1%', '2%', '3%', '5%', 'Custom'] },
    { id: 'defaultLeverage', label: 'Default Leverage', value: '5x', options: ['1x', '2x', '3x', '5x', '10x', '20x'] },
    { id: 'takeProfit', label: 'Default Take Profit', value: '5%', options: ['2%', '3%', '5%', '10%', 'Custom'] },
    { id: 'stopLoss', label: 'Default Stop Loss', value: '2%', options: ['1%', '2%', '3%', '5%', 'Custom'] },
    { id: 'slippage', label: 'Slippage Tolerance', value: '0.5%', options: ['0.1%', '0.5%', '1%', '2%'] },
  ]);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const toggleNotify = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleChartPref = (id: string) => {
    setChartPreferences((prev) => prev.map((p) => p.id === id ? { ...p, enabled: !p.enabled } : p));
  };

  const handleTradingDefault = (id: string, value: string) => {
    setTradingDefaults((prev) => prev.map((d) => d.id === id ? { ...d, value } : d));
  };

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-2xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">Workspace Settings</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Customize your trading environment and preferences</p>
        </div>

        {/* Appearance */}
        <div className="bg-background-100 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground-200">Appearance</h3>

          <div>
            <label className="text-xs text-foreground-400 mb-2 block">Theme</label>
            <div className="flex gap-2">
              {[
                { key: 'dark', icon: 'ri-moon-line', label: 'Dark' },
                { key: 'light', icon: 'ri-sun-line', label: 'Light' },
                { key: 'auto', icon: 'ri-contrast-2-line', label: 'Auto' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTheme(t.key)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium capitalize border transition-all cursor-pointer whitespace-nowrap ${
                    theme === t.key ? 'border-primary-500/40 bg-primary-500/10 text-primary-400' : 'border-background-200 text-foreground-400 hover:border-background-300'
                  }`}
                >
                  <i className={`${t.icon} text-sm`} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Language</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option value="en">English</option>
                <option value="ko">한국어</option>
                <option value="ja">日本語</option>
                <option value="zh">中文</option>
                <option value="es">Español</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Decimal Places</label>
              <select value={decimalPlaces} onChange={(e) => setDecimalPlaces(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option>Auto</option><option>2</option><option>4</option><option>6</option><option>8</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl">
            <div>
              <p className="text-sm font-medium text-foreground-200">Compact Mode</p>
              <p className="text-xs text-foreground-500">Reduce spacing for more data density</p>
            </div>
            <button onClick={() => setCompactMode(!compactMode)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${compactMode ? 'bg-primary-500' : 'bg-background-300'}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${compactMode ? 'left-5' : 'left-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Chart Preferences */}
        <div className="bg-background-100 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground-200">Chart Preferences</h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Chart Type</label>
              <select value={chartType} onChange={(e) => setChartType(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option value="candlestick">Candlestick</option>
                <option value="line">Line</option>
                <option value="heikin-ashi">Heikin Ashi</option>
                <option value="renko">Renko</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Default Timeframe</label>
              <select value={defaultTimeframe} onChange={(e) => setDefaultTimeframe(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option>1M</option><option>5M</option><option>15M</option><option>30M</option><option>1H</option><option>4H</option><option>1D</option><option>1W</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            {chartPreferences.map((pref) => (
              <div key={pref.id} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-background-200/30 transition-colors">
                <span className="text-xs text-foreground-400">{pref.label}</span>
                <button onClick={() => toggleChartPref(pref.id)} className={`relative w-9 h-4.5 rounded-full transition-all cursor-pointer ${pref.enabled ? 'bg-primary-500' : 'bg-background-300'}`} style={{ width: 36, height: 20 }}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${pref.enabled ? 'left-[16px]' : 'left-0.5'}`} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl">
            <div>
              <p className="text-sm font-medium text-foreground-200">Auto-Refresh Data</p>
              <p className="text-xs text-foreground-500">Automatically refresh market data</p>
            </div>
            <div className="flex items-center gap-3">
              {autoRefresh && (
                <select value={refreshInterval} onChange={(e) => setRefreshInterval(e.target.value)} className="bg-background-200/60 border border-background-300/50 rounded-lg px-2 py-1 text-xs text-foreground-100 focus:outline-none cursor-pointer">
                  <option>15s</option><option>30s</option><option>1m</option><option>5m</option>
                </select>
              )}
              <button onClick={() => setAutoRefresh(!autoRefresh)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${autoRefresh ? 'bg-primary-500' : 'bg-background-300'}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${autoRefresh ? 'left-5' : 'left-0.5'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Exchange Defaults */}
        <div className="bg-background-100 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground-200">Exchange Defaults</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Default Exchange</label>
              <select value={defaultExchange} onChange={(e) => setDefaultExchange(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option>Binance</option><option>Bybit</option><option>OKX</option><option>KuCoin</option><option>Coinbase</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Default Quote Currency</label>
              <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option>USDT</option><option>USDC</option><option>BTC</option><option>ETH</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl">
            <div>
              <p className="text-sm font-medium text-foreground-200">Order Confirmations</p>
              <p className="text-xs text-foreground-500">Show confirmation dialog before placing orders</p>
            </div>
            <button onClick={() => setOrderConfirmations(!orderConfirmations)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${orderConfirmations ? 'bg-primary-500' : 'bg-background-300'}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${orderConfirmations ? 'left-5' : 'left-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Trading Defaults */}
        <div className="bg-background-100 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground-200">Trading Defaults</h3>
          <div className="grid grid-cols-2 gap-4">
            {tradingDefaults.map((td) => (
              <div key={td.id}>
                <label className="text-xs text-foreground-400 mb-1.5 block">{td.label}</label>
                <select
                  value={td.value}
                  onChange={(e) => handleTradingDefault(td.id, e.target.value)}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"
                >
                  {td.options.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-background-100 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-foreground-200">Notification Channels</h3>
          {[
            { key: 'push' as const, label: 'Push Notifications', desc: 'Browser and mobile push alerts', icon: 'ri-notification-3-line' },
            { key: 'email' as const, label: 'Email Notifications', desc: 'Trade alerts, reports & digests', icon: 'ri-mail-line' },
            { key: 'sms' as const, label: 'SMS Notifications', desc: 'Critical alerts only (carrier fees may apply)', icon: 'ri-message-2-line' },
            { key: 'desktop' as const, label: 'Desktop Notifications', desc: 'In-app toast notifications', icon: 'ri-computer-line' },
          ].map((n) => (
            <div key={n.key} className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center flex-shrink-0">
                  <i className={`${n.icon} text-foreground-400 text-sm`} />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground-200">{n.label}</p>
                  <p className="text-xs text-foreground-500">{n.desc}</p>
                </div>
              </div>
              <button onClick={() => toggleNotify(n.key)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${notifications[n.key] ? 'bg-primary-500' : 'bg-background-300'}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${notifications[n.key] ? 'left-5' : 'left-0.5'}`} />
              </button>
            </div>
          ))}

          <div className="pt-3 border-t border-background-200/40">
            <p className="text-xs text-foreground-400 mb-2 font-medium">Alert Types</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {[
                { key: 'tradeExecuted' as const, label: 'Trade Executed' },
                { key: 'botStatus' as const, label: 'Bot Status Change' },
                { key: 'signalAlert' as const, label: 'Trading Signals' },
                { key: 'dailyReport' as const, label: 'Daily Report' },
                { key: 'weeklyReport' as const, label: 'Weekly Report' },
                { key: 'securityAlert' as const, label: 'Security Alerts' },
              ].map((a) => (
                <div key={a.key} className="flex items-center justify-between p-2 rounded-lg hover:bg-background-200/20">
                  <span className="text-[11px] text-foreground-400">{a.label}</span>
                  <button onClick={() => toggleNotify(a.key)} className={`relative w-8 h-4.5 rounded-full transition-all cursor-pointer ${notifications[a.key] ? 'bg-primary-500' : 'bg-background-300'}`} style={{ width: 32, height: 18 }}>
                    <span className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all ${notifications[a.key] ? 'left-[14px]' : 'left-0.5'}`} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Audio Preferences */}
        <div className="bg-background-100 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-foreground-200">Audio</h3>
          <div className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl">
            <div>
              <p className="text-sm font-medium text-foreground-200">Price Alert Sound</p>
              <p className="text-xs text-foreground-500">Play sound when price alerts trigger</p>
            </div>
            <button onClick={() => setPriceAlertsSound(!priceAlertsSound)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${priceAlertsSound ? 'bg-primary-500' : 'bg-background-300'}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${priceAlertsSound ? 'left-5' : 'left-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            saved ? 'bg-accent-500 text-white' : 'bg-primary-500 text-white hover:bg-primary-600'
          }`}
        >
          {saved ? <><i className="ri-check-line" />Settings Saved!</> : <><i className="ri-save-line" />Save All Settings</>}
        </button>
      </div>
    </AppLayout>
  );
}