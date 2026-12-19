import { useState, useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface ChartPreference {
  id: string;
  label: string;
  desc: string;
  enabled: boolean;
}

interface TradingDefault {
  id: string;
  label: string;
  value: string;
  options: string[];
}

const STORAGE_KEY = 'ss_appearance_settings_v1';

const defaultAppearanceState = {
  theme: 'amoled',
  workspacePreset: 'quant_desk',
  defaultExchange: 'Binance',
  defaultTimeframe: '1H',
  defaultQuoteCurrency: 'USDT',
  language: 'en',
  compactMode: false,
  autoRefresh: true,
  refreshInterval: '15s',
  decimalPlaces: 'Auto',
  chartType: 'candlestick',
  orderConfirmations: true,
  priceAlertsSound: true,
  soundTone: 'chime',
  antiHuntBuffer: true,
  executionSpeedMode: 'low_latency',
  positionSizingMode: 'risk_percent',
};

const initialChartPreferences: ChartPreference[] = [
  { id: 'volume', label: 'Volume Footprint Bars', desc: 'Display real-time buyer/seller volume delta', enabled: true },
  { id: 'grid', label: 'Chart Grid Lines', desc: 'Subtle horizontal and vertical scale dividers', enabled: true },
  { id: 'crosshair', label: 'Dynamic Crosshair', desc: 'Synchronize price level across active panes', enabled: true },
  { id: 'watermark', label: 'Symbol Watermark & Price Labels', desc: 'Large ambient background pair name', enabled: true },
  { id: 'orders', label: 'Execution Orders on Chart', desc: 'Display pending limit orders and executed fills', enabled: true },
  { id: 'animations', label: 'Hardware Smooth Animations', desc: 'Smooth WebGL candle interpolations', enabled: true },
];

const initialTradingDefaults: TradingDefault[] = [
  { id: 'orderType', label: 'Default Order Type', value: 'Limit', options: ['Limit', 'Market', 'Stop-Limit', 'OCO'] },
  { id: 'positionSize', label: 'Position Sizing Unit', value: '1.0% Equity', options: ['0.5% Equity', '1.0% Equity', '2.0% Equity', '$500 Fixed', '$1,000 Fixed', '1.0 R Unit'] },
  { id: 'defaultLeverage', label: 'Default Leverage Mode', value: '1x (Spot)', options: ['1x (Spot)', '2x Isolated', '3x Isolated', '5x Isolated', '10x Isolated'] },
  { id: 'targetRR', label: 'Adaptive Target R:R', value: '1:2.15 R:R', options: ['1:1.50 R:R', '1:2.00 R:R', '1:2.15 R:R', '1:3.00 R:R', 'Trailing TP'] },
  { id: 'stopLoss', label: 'Default Stop Loss', value: 'Bottom Wick + Buffer', options: ['Bottom Wick + Buffer', '1.5% Fixed', '2.0% Fixed', '3.0% Fixed', 'Recent Swing Low'] },
  { id: 'slippage', label: 'Slippage Protection Cap', value: '0.20%', options: ['0.10%', '0.20%', '0.50%', '1.00%'] },
];

export default function AppearancePage() {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('ss_workspace_settings_v3');
      return saved ? { ...defaultAppearanceState, ...JSON.parse(saved) } : defaultAppearanceState;
    } catch {
      return defaultAppearanceState;
    }
  });

  const [chartPreferences, setChartPreferences] = useState<ChartPreference[]>(initialChartPreferences);
  const [tradingDefaults, setTradingDefaults] = useState<TradingDefault[]>(initialTradingDefaults);

  const [notifications, setNotifications] = useState({
    push: true,
    email: true,
    sms: false,
    desktop: true,
    tradeExecuted: true,
    botStatus: true,
    signalAlert: true,
    dailyReport: true,
    weeklyReport: false,
    securityAlert: true,
  });

  const [savedToast, setSavedToast] = useState(false);
  const [soundPlaying, setSoundPlaying] = useState(false);
  const [showHotkeysModal, setShowHotkeysModal] = useState(false);

  // Initialize theme from document or localStorage
  useEffect(() => {
    try {
      const activeTheme = localStorage.getItem('tradex-theme') || settings.theme;
      if (activeTheme) {
        document.documentElement.className = 'theme-' + activeTheme + ' ' + activeTheme;
        document.documentElement.setAttribute('data-theme', activeTheme);
      }
    } catch {}
  }, [settings.theme]);

  // Real Web Audio API Alert Synthesizer
  const playTestTone = (tone: string) => {
    try {
      setSoundPlaying(true);
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setSoundPlaying(false);
        return;
      }
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (tone === 'chime') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.55);
      } else if (tone === 'ping') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1046.5, now); // C6
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (tone === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, now); // E5
        osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.2); // C5
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
        osc.start(now);
        osc.stop(now + 0.75);
      } else {
        // cyber synth
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.linearRampToValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.38);
      }

      setTimeout(() => setSoundPlaying(false), 600);
    } catch {
      setSoundPlaying(false);
    }
  };

  // Live Real Theme Switcher
  const handleThemeChange = (newTheme: string) => {
    setSettings((prev) => ({ ...prev, theme: newTheme }));
    try {
      localStorage.setItem('tradex-theme', newTheme);
      document.documentElement.className = 'theme-' + newTheme + ' ' + newTheme;
      document.documentElement.setAttribute('data-theme', newTheme);
    } catch {}
  };

  // Switch Appearance Preset
  const handleApplyPreset = (presetKey: string) => {
    let updated = { ...settings, workspacePreset: presetKey };
    if (presetKey === 'quant_desk') {
      updated = {
        ...updated,
        defaultTimeframe: '1H',
        refreshInterval: '15s',
        compactMode: false,
        chartType: 'candlestick',
      };
    } else if (presetKey === 'scalper_mode') {
      updated = {
        ...updated,
        defaultTimeframe: '5M',
        refreshInterval: '5s',
        compactMode: true,
        chartType: 'candlestick',
      };
    } else if (presetKey === 'minimal_clean') {
      updated = {
        ...updated,
        defaultTimeframe: '4H',
        refreshInterval: '30s',
        compactMode: false,
        chartType: 'heikin-ashi',
      };
    }
    setSettings(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  // Save All Settings
  const handleSaveAll = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {}
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  // Export JSON Config
  const handleExportConfig = () => {
    const backupData = {
      settings,
      chartPreferences,
      tradingDefaults,
      notifications,
      platform: 'Solid Strategy Institutional v2.4',
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SolidStrategy_Appearance_Config_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleChartPref = (id: string) => {
    setChartPreferences((prev) => prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));
  };

  const handleTradingDefault = (id: string, value: string) => {
    setTradingDefaults((prev) => prev.map((d) => (d.id === id ? { ...d, value } : d)));
  };

  const toggleNotification = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AppLayout>
      <div className="animate-fade-in w-full space-y-5 sm:space-y-6 pb-16">
        {/* Toast Notification */}
        {savedToast && (
          <div className="fixed top-5 right-5 z-50 bg-accent-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-accent-500/20 flex items-center gap-2 animate-slide-in">
            <i className="ri-checkbox-circle-fill text-base" />
            Appearance preferences saved & synced!
          </div>
        )}

        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 w-full">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                Appearance
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/20 inline-flex items-center gap-1">
                <i className="ri-palette-line text-xs" /> Appearance & Theme Config
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-0.5 sm:mt-1">
              Customize your visual theme, display modes, chart preferences, and audio alerts
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <button
              onClick={() => setShowHotkeysModal(true)}
              className="px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold bg-background-200/50 hover:bg-background-200 text-foreground-300 hover:text-foreground-100 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="ri-keyboard-line text-sm text-accent-400" />
              <span>Keyboard Shortcuts</span>
            </button>

            <button
              onClick={handleExportConfig}
              className="px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold bg-background-200/50 hover:bg-background-200 text-foreground-300 hover:text-foreground-100 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="ri-download-cloud-line text-sm" />
              <span>Export JSON</span>
            </button>

            <button
              onClick={handleSaveAll}
              className="px-4 sm:px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md shadow-primary-500/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="ri-save-line text-sm" />
              <span>Save Appearance</span>
            </button>
          </div>
        </div>

        {/* 1. Appearance Profile Presets Hero Bar */}
        <div className="bg-background-100/90 rounded-2xl p-4 sm:p-5 border border-background-200/60 shadow-sm backdrop-blur-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-500/15 text-primary-400 flex items-center justify-center flex-shrink-0">
                <i className="ri-layout-grid-line text-xl" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">
                  Active Display Preset: <span className="text-primary-400 capitalize">{settings.workspacePreset.replace('_', ' ')}</span>
                </h3>
                <p className="text-xs text-foreground-400">
                  Switch pre-configured display presets tailored for your trading environment
                </p>
              </div>
            </div>

            {/* Presets Selector Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { key: 'quant_desk', label: 'Quant Algo Desk', icon: 'ri-brain-line' },
                { key: 'scalper_mode', label: 'High-Freq Scalper', icon: 'ri-flashlight-line' },
                { key: 'minimal_clean', label: 'Minimalist Macro', icon: 'ri-focus-3-line' },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => handleApplyPreset(p.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                    settings.workspacePreset === p.key
                      ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                      : 'bg-background-200/40 border-background-200/80 text-foreground-400 hover:text-foreground-200 hover:bg-background-200'
                  }`}
                >
                  <i className={`${p.icon} text-xs`} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Main Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
          {/* Card A: Appearance & Live Theme Engine */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-background-200/50 pb-3">
              <div className="flex items-center gap-2">
                <i className="ri-palette-line text-primary-400 text-lg" />
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Appearance & Theme Engine</h3>
              </div>
              <span className="text-[10px] text-accent-400 font-bold bg-accent-500/10 px-2 py-0.5 rounded-md">
                Live Dynamic Sync
              </span>
            </div>

            {/* Theme Selector */}
            <div>
              <label className="text-xs font-bold text-foreground-400 uppercase block mb-2">Display Theme</label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { key: 'amoled', label: 'AMOLED Black', sub: 'Pure #000 Pitch Black', icon: 'ri-contrast-drop-2-line' },
                  { key: 'dark', label: 'Cyber Dark', sub: 'Deep Slate #0A0A0A', icon: 'ri-moon-line' },
                  { key: 'light', label: 'Studio Light', sub: 'Clean Crisp White', icon: 'ri-sun-line' },
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => handleThemeChange(t.key)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      settings.theme === t.key
                        ? 'border-primary-500 bg-primary-500/15 shadow-sm shadow-primary-500/10'
                        : 'border-background-200/70 bg-background-200/30 hover:bg-background-200/50 hover:border-background-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <i
                        className={`${t.icon} text-base ${
                          settings.theme === t.key ? 'text-primary-400' : 'text-foreground-400'
                        }`}
                      />
                      {settings.theme === t.key && (
                        <span className="w-2 h-2 rounded-full bg-primary-400" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-foreground-100">{t.label}</p>
                    <p className="text-[10px] text-foreground-500 truncate">{t.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Language & Decimal Precision */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-bold text-foreground-400 uppercase block mb-1.5">Terminal Language</label>
                <select
                  value={settings.language}
                  onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                  className="w-full bg-background-200/60 border border-background-200/80 rounded-xl px-3 py-2 text-xs text-foreground-100 outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="en" className="bg-background-100">English (US · UK)</option>
                  <option value="ur" className="bg-background-100">Urdu (اردو)</option>
                  <option value="ko" className="bg-background-100">Korean (한국어)</option>
                  <option value="ja" className="bg-background-100">Japanese (日本語)</option>
                  <option value="zh" className="bg-background-100">Chinese (中文)</option>
                  <option value="es" className="bg-background-100">Spanish (Español)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground-400 uppercase block mb-1.5">Price Decimals</label>
                <select
                  value={settings.decimalPlaces}
                  onChange={(e) => setSettings({ ...settings, decimalPlaces: e.target.value })}
                  className="w-full bg-background-200/60 border border-background-200/80 rounded-xl px-3 py-2 text-xs text-foreground-100 outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="Auto" className="bg-background-100">Auto (Asset Adaptive)</option>
                  <option value="2" className="bg-background-100">2 Decimals (e.g. BTC $68,420.50)</option>
                  <option value="4" className="bg-background-100">4 Decimals (e.g. SUI $1.2045)</option>
                  <option value="8" className="bg-background-100">8 Decimals (Satoshi Precision)</option>
                </select>
              </div>
            </div>

            {/* Compact Mode Toggle */}
            <div className="flex items-center justify-between p-3.5 bg-background-200/30 rounded-xl border border-background-200/50">
              <div>
                <p className="text-xs sm:text-sm font-bold text-foreground-100">High-Density Compact Mode</p>
                <p className="text-[11px] text-foreground-400">Condense paddings to maximize charts and orderbook visibility</p>
              </div>
              <button
                type="button"
                onClick={() => setSettings({ ...settings, compactMode: !settings.compactMode })}
                className={`relative w-10 h-5.5 rounded-full transition-all cursor-pointer ${
                  settings.compactMode ? 'bg-primary-500' : 'bg-background-300'
                }`}
                style={{ width: 40, height: 22 }}
              >
                <span
                  className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-all shadow-sm ${
                    settings.compactMode ? 'left-[19px]' : 'left-0.5'
                  }`}
                  style={{ width: 18, height: 18 }}
                />
              </button>
            </div>
          </div>

          {/* Card B: Chart Preferences & Feed Precision */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-background-200/50 pb-3">
              <div className="flex items-center gap-2">
                <i className="ri-line-chart-line text-accent-400 text-lg" />
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Chart & Real-Time Feeds</h3>
              </div>
              <span className="text-[10px] text-foreground-400 font-mono">WebSocket 100 req/s</span>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-bold text-foreground-400 uppercase block mb-1.5">Chart Style</label>
                <select
                  value={settings.chartType}
                  onChange={(e) => setSettings({ ...settings, chartType: e.target.value })}
                  className="w-full bg-background-200/60 border border-background-200/80 rounded-xl px-3 py-2 text-xs text-foreground-100 outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="candlestick" className="bg-background-100">Candlestick (Institutional)</option>
                  <option value="heikin-ashi" className="bg-background-100">Heikin Ashi (Trend Filter)</option>
                  <option value="line" className="bg-background-100">Clean Line (Closing Price)</option>
                  <option value="hollow" className="bg-background-100">Hollow Candles</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground-400 uppercase block mb-1.5">Default Timeframe</label>
                <select
                  value={settings.defaultTimeframe}
                  onChange={(e) => setSettings({ ...settings, defaultTimeframe: e.target.value })}
                  className="w-full bg-background-200/60 border border-background-200/80 rounded-xl px-3 py-2 text-xs text-foreground-100 outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="1M" className="bg-background-100">1 Minute (Scalping)</option>
                  <option value="5M" className="bg-background-100">5 Minutes (Intraday)</option>
                  <option value="15M" className="bg-background-100">15 Minutes (Precision)</option>
                  <option value="1H" className="bg-background-100">1 Hour (RSC Reversal Standard)</option>
                  <option value="4H" className="bg-background-100">4 Hours (Macro Structure)</option>
                  <option value="1D" className="bg-background-100">1 Day (Institutional Cycle)</option>
                </select>
              </div>
            </div>

            {/* Chart Elements Toggles */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground-400 uppercase block mb-1">Active Chart Layers</label>
              {chartPreferences.map((pref) => (
                <div
                  key={pref.id}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-background-200/30 transition-colors border border-transparent hover:border-background-200/50"
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground-200">{pref.label}</p>
                    <p className="text-[10px] text-foreground-500">{pref.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleChartPref(pref.id)}
                    className={`relative w-9 h-5 rounded-full transition-all cursor-pointer ${
                      pref.enabled ? 'bg-accent-500' : 'bg-background-300'
                    }`}
                    style={{ width: 36, height: 20 }}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-sm ${
                        pref.enabled ? 'left-[17px]' : 'left-0.5'
                      }`}
                      style={{ width: 16, height: 16 }}
                    />
                  </button>
                </div>
              ))}
            </div>

            {/* Auto-Refresh Rates */}
            <div className="flex items-center justify-between p-3.5 bg-background-200/30 rounded-xl border border-background-200/50">
              <div>
                <p className="text-xs sm:text-sm font-bold text-foreground-100">Auto-Polling Fallback</p>
                <p className="text-[11px] text-foreground-400">Orderbook & signal re-scan frequency</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={settings.refreshInterval}
                  onChange={(e) => setSettings({ ...settings, refreshInterval: e.target.value })}
                  className="bg-background-200/80 border border-background-300/50 rounded-lg px-2.5 py-1 text-xs text-foreground-100 outline-none cursor-pointer"
                >
                  <option value="5s">5 Seconds</option>
                  <option value="15s">15 Seconds</option>
                  <option value="30s">30 Seconds</option>
                  <option value="1m">1 Minute</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, autoRefresh: !settings.autoRefresh })}
                  className={`relative w-9 h-5 rounded-full transition-all cursor-pointer ${
                    settings.autoRefresh ? 'bg-primary-500' : 'bg-background-300'
                  }`}
                  style={{ width: 36, height: 20 }}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                      settings.autoRefresh ? 'left-[17px]' : 'left-0.5'
                    }`}
                    style={{ width: 16, height: 16 }}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Card C: Quant Execution Safety & Order Defaults */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-background-200/50 pb-3">
              <div className="flex items-center gap-2">
                <i className="ri-shield-flash-line text-amber-400 text-lg" />
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Execution Safety & Risk Defaults</h3>
              </div>
              <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md">
                Capital Protection
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {tradingDefaults.map((td) => (
                <div key={td.id}>
                  <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1.5">{td.label}</label>
                  <select
                    value={td.value}
                    onChange={(e) => handleTradingDefault(td.id, e.target.value)}
                    className="w-full bg-background-200/60 border border-background-200/80 rounded-xl px-3 py-2 text-xs text-foreground-100 outline-none focus:border-primary-500 cursor-pointer"
                  >
                    {td.options.map((opt) => (
                      <option key={opt} value={opt} className="bg-background-100">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Execution Toggles */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between p-3 bg-background-200/30 rounded-xl border border-background-200/50">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-foreground-100">Order Pre-Execution Confirmation</p>
                  <p className="text-[11px] text-foreground-400">Require modal review before sending orders to live exchange</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, orderConfirmations: !settings.orderConfirmations })}
                  className={`relative w-10 h-5.5 rounded-full transition-all cursor-pointer ${
                    settings.orderConfirmations ? 'bg-primary-500' : 'bg-background-300'
                  }`}
                  style={{ width: 40, height: 22 }}
                >
                  <span
                    className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-all shadow-sm ${
                      settings.orderConfirmations ? 'left-[19px]' : 'left-0.5'
                    }`}
                    style={{ width: 18, height: 18 }}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-background-200/30 rounded-xl border border-background-200/50">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-foreground-100">Altcoin Anti-Hunt Stop Loss Buffer</p>
                  <p className="text-[11px] text-foreground-400">Add 0.08% cushion below lower wick cluster on volatile alts</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, antiHuntBuffer: !settings.antiHuntBuffer })}
                  className={`relative w-10 h-5.5 rounded-full transition-all cursor-pointer ${
                    settings.antiHuntBuffer ? 'bg-accent-500' : 'bg-background-300'
                  }`}
                  style={{ width: 40, height: 22 }}
                >
                  <span
                    className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-all shadow-sm ${
                      settings.antiHuntBuffer ? 'left-[19px]' : 'left-0.5'
                    }`}
                    style={{ width: 18, height: 18 }}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Card D: Audio Tone Synthesizer & Multi-Channel Alerts */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-background-200/50 pb-3">
              <div className="flex items-center gap-2">
                <i className="ri-volume-up-line text-primary-400 text-lg" />
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Audio Synthesizer & Alerts</h3>
              </div>
              <span className="text-[10px] text-accent-400 font-bold bg-accent-500/10 px-2 py-0.5 rounded-md">
                Web Audio Engine
              </span>
            </div>

            {/* Audio Tone Selector & Live Test Button */}
            <div className="p-4 rounded-xl bg-background-200/30 border border-background-200/60 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-foreground-100">Price & Reversal Alert Sound</p>
                  <p className="text-[11px] text-foreground-400">Interactive chime synthesized locally without external audio lag</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, priceAlertsSound: !settings.priceAlertsSound })}
                  className={`relative w-10 h-5.5 rounded-full transition-all cursor-pointer ${
                    settings.priceAlertsSound ? 'bg-primary-500' : 'bg-background-300'
                  }`}
                  style={{ width: 40, height: 22 }}
                >
                  <span
                    className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-all shadow-sm ${
                      settings.priceAlertsSound ? 'left-[19px]' : 'left-0.5'
                    }`}
                    style={{ width: 18, height: 18 }}
                  />
                </button>
              </div>

              {settings.priceAlertsSound && (
                <div className="flex items-center gap-2.5 pt-1">
                  <select
                    value={settings.soundTone}
                    onChange={(e) => setSettings({ ...settings, soundTone: e.target.value })}
                    className="flex-1 bg-background-200/80 border border-background-300/60 rounded-xl px-3 py-2 text-xs text-foreground-100 outline-none cursor-pointer"
                  >
                    <option value="chime">Chime Tone (Harmonic D5 - A5)</option>
                    <option value="ping">Radar Ping (High-Pitch C6)</option>
                    <option value="bell">Modern Temple Bell (E5 - C5)</option>
                    <option value="cyber">Cyber Synth Pulse</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => playTestTone(settings.soundTone)}
                    disabled={soundPlaying}
                    className="px-3.5 py-2 rounded-xl bg-primary-500/15 hover:bg-primary-500/25 text-primary-400 border border-primary-500/25 text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <i className={soundPlaying ? 'ri-loader-4-line animate-spin' : 'ri-play-circle-line text-sm'} />
                    <span>{soundPlaying ? 'Playing...' : 'Test Audio'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Notification Matrix */}
            <div>
              <label className="text-xs font-bold text-foreground-400 uppercase block mb-2">Notification Routing</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'tradeExecuted' as const, label: 'Trade Executed' },
                  { key: 'botStatus' as const, label: 'Bot Status Change' },
                  { key: 'signalAlert' as const, label: 'RSC Signal Generated' },
                  { key: 'dailyReport' as const, label: 'Daily Quant Digest' },
                  { key: 'securityAlert' as const, label: 'Security Login Alerts' },
                  { key: 'desktop' as const, label: 'Desktop Toast Alerts' },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-background-200/20 border border-background-200/40 hover:bg-background-200/40 transition-colors"
                  >
                    <span className="text-[11px] font-semibold text-foreground-300">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => toggleNotification(item.key)}
                      className={`relative w-8 h-4.5 rounded-full transition-all cursor-pointer ${
                        notifications[item.key] ? 'bg-primary-500' : 'bg-background-300'
                      }`}
                      style={{ width: 32, height: 18 }}
                    >
                      <span
                        className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all ${
                          notifications[item.key] ? 'left-[15px]' : 'left-0.5'
                        }`}
                        style={{ width: 14, height: 14 }}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* MODAL: Keyboard Shortcuts & Hotkey Map                      */}
        {/* ============================================================ */}
        {showHotkeysModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-lg p-6 shadow-2xl animate-scale-in space-y-4">
              <div className="flex items-center justify-between border-b border-background-200/60 pb-3">
                <div className="flex items-center gap-2">
                  <i className="ri-keyboard-line text-primary-400 text-lg" />
                  <h3 className="text-base font-bold text-foreground-50">Keyboard Shortcuts & Hotkeys</h3>
                </div>
                <button
                  onClick={() => setShowHotkeysModal(false)}
                  className="text-foreground-500 hover:text-foreground-200 cursor-pointer"
                >
                  <i className="ri-close-line text-xl" />
                </button>
              </div>

              <div className="space-y-3 text-xs max-h-[60vh] overflow-y-auto pr-1">
                <div>
                  <h4 className="text-[11px] font-bold text-primary-400 uppercase tracking-wider mb-2">Order Execution</h4>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between p-2 rounded-lg bg-background-200/40">
                      <span className="text-foreground-300">Quick Limit Buy Order</span>
                      <kbd className="px-2 py-0.5 rounded bg-background-300/80 border border-background-400 text-foreground-100 font-mono text-[11px]">
                        Shift + B
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-lg bg-background-200/40">
                      <span className="text-foreground-300">Quick Limit Sell Order</span>
                      <kbd className="px-2 py-0.5 rounded bg-background-300/80 border border-background-400 text-foreground-100 font-mono text-[11px]">
                        Shift + S
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-lg bg-background-200/40">
                      <span className="text-foreground-300">Emergency Cancel All Open Orders</span>
                      <kbd className="px-2 py-0.5 rounded bg-background-300/80 border border-background-400 text-foreground-100 font-mono text-[11px]">
                        Shift + Esc
                      </kbd>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-[11px] font-bold text-accent-400 uppercase tracking-wider mb-2">Navigation & Charts</h4>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between p-2 rounded-lg bg-background-200/40">
                      <span className="text-foreground-300">Next Pair in Watchlist</span>
                      <kbd className="px-2 py-0.5 rounded bg-background-300/80 border border-background-400 text-foreground-100 font-mono text-[11px]">
                        Space
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-lg bg-background-200/40">
                      <span className="text-foreground-300">Previous Pair in Watchlist</span>
                      <kbd className="px-2 py-0.5 rounded bg-background-300/80 border border-background-400 text-foreground-100 font-mono text-[11px]">
                        Shift + Space
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded-lg bg-background-200/40">
                      <span className="text-foreground-300">Switch Timeframe (1H / 4H / 1D)</span>
                      <kbd className="px-2 py-0.5 rounded bg-background-300/80 border border-background-400 text-foreground-100 font-mono text-[11px]">
                        1 / 4 / D
                      </kbd>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-background-200/60 flex justify-end">
                <button
                  onClick={() => setShowHotkeysModal(false)}
                  className="px-4 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
