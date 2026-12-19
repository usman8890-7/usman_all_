import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { Link } from 'react-router-dom';
import {
  getAudioSettings,
  saveAudioSettings,
  type AudioAlertSettings,
  playNewSignalSound,
  playBreakevenSound,
  playTakeProfitSound,
  playStopLossSound,
} from '@/lib/audioAlerts';

const DISPATCH_STORAGE_KEY = 'ss_signal_alert_dispatch';

interface DispatchSettings {
  telegramHandle: string;
  discordWebhook: string;
  notifyOnSignal: boolean;
  notifyOnFill: boolean;
  notifyOnTP: boolean;
  notifyOnSL: boolean;
  emailDigest: boolean;
  instantMobilePush: boolean;
}

const defaultDispatchSettings: DispatchSettings = {
  telegramHandle: '@hasnain_quant',
  discordWebhook: 'https://discord.com/api/webhooks/solid-strategy-reversals',
  notifyOnSignal: true,
  notifyOnFill: true,
  notifyOnTP: true,
  notifyOnSL: true,
  emailDigest: false,
  instantMobilePush: true,
};

export default function NotificationsSettingsPage() {
  const [dispatch, setDispatch] = useState<DispatchSettings>(() => {
    try {
      const saved = localStorage.getItem(DISPATCH_STORAGE_KEY);
      return saved ? { ...defaultDispatchSettings, ...JSON.parse(saved) } : defaultDispatchSettings;
    } catch {
      return defaultDispatchSettings;
    }
  });

  const [audioSettings, setAudioSettings] = useState<AudioAlertSettings>(getAudioSettings);
  const [saved, setSaved] = useState(false);
  const [testAlertSent, setTestAlertSent] = useState(false);

  const handleSendTestAlert = () => {
    setTestAlertSent(true);
    setTimeout(() => setTestAlertSent(false), 3000);
  };

  const updateAudio = (partial: Partial<AudioAlertSettings>) => {
    const updated = { ...audioSettings, ...partial };
    setAudioSettings(updated);
    saveAudioSettings(updated);
  };

  const handleSave = () => {
    localStorage.setItem(DISPATCH_STORAGE_KEY, JSON.stringify(dispatch));
    saveAudioSettings(audioSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in w-full max-w-6xl mx-auto space-y-6 pb-20">
        
        {/* Header Breadcrumb & Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground-400 mb-1">
              <Link to="/app/settings/profile" className="hover:text-primary-400 transition-colors">Settings</Link>
              <span>/</span>
              <span className="text-foreground-200">Notifications</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                Notifications & Audio Alerts
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-500/15 text-primary-400 border border-primary-500/20 inline-flex items-center gap-1">
                <i className="ri-broadcast-line text-xs" /> Sub-second Dispatch
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-1">
              Configure real-time webhook channels (Telegram, Discord) and Web Audio synthesizer chimes for live trade execution
            </p>
          </div>

          <button
            onClick={handleSave}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap ${
              saved
                ? 'bg-accent-500 text-white shadow-accent-500/20'
                : 'bg-primary-500 text-white hover:bg-primary-600 shadow-primary-500/20'
            }`}
          >
            {saved ? (
              <>
                <i className="ri-check-line text-sm" /> Settings Saved!
              </>
            ) : (
              <>
                <i className="ri-save-line text-sm" /> Save Settings
              </>
            )}
          </button>
        </div>

        {/* 2-Column Grid: Webhook Dispatch & Audio Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Card 1: Signal Alert Dispatch Channels */}
          <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-background-200/40">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center text-primary-400">
                  <i className="ri-notification-3-line text-base" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground-100 uppercase tracking-wider">
                    Signal Alert Dispatch
                  </h3>
                  <p className="text-[11px] text-foreground-500">Automated Webhooks & Instant Feeds</p>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-accent-400 bg-accent-500/10 px-2 py-0.5 rounded-md">
                Active & Monitored
              </span>
            </div>

            <div className="space-y-4">
              {/* Telegram Channel */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-foreground-300 flex items-center gap-1.5">
                    <i className="ri-telegram-fill text-sky-400 text-base" /> Telegram Alerts Handle
                  </label>
                  <button
                    type="button"
                    onClick={handleSendTestAlert}
                    className="text-[11px] font-semibold text-primary-400 hover:text-primary-300 transition-colors inline-flex items-center gap-1 cursor-pointer"
                  >
                    {testAlertSent ? (
                      <span className="text-accent-400 inline-flex items-center gap-1">
                        <i className="ri-check-line" /> Test Ping Sent!
                      </span>
                    ) : (
                      <>
                        <i className="ri-send-plane-line" /> Send Test Ping
                      </>
                    )}
                  </button>
                </div>
                <input
                  value={dispatch.telegramHandle}
                  onChange={(e) => setDispatch({ ...dispatch, telegramHandle: e.target.value })}
                  placeholder="@your_telegram_bot_or_handle"
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-foreground-100 focus:outline-none focus:border-primary-500/60 font-mono transition-colors"
                />
              </div>

              {/* Discord Webhook */}
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 flex items-center gap-1.5">
                  <i className="ri-discord-fill text-indigo-400 text-base" /> Discord Channel Webhook
                </label>
                <input
                  value={dispatch.discordWebhook}
                  onChange={(e) => setDispatch({ ...dispatch, discordWebhook: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-foreground-100 focus:outline-none focus:border-primary-500/60 font-mono text-[11px] transition-colors"
                />
              </div>

              {/* Event Subscriptions */}
              <div className="space-y-2 pt-2">
                <span className="text-[11px] font-semibold text-foreground-400 block uppercase tracking-wider">
                  Event Subscriptions
                </span>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDispatch({ ...dispatch, notifyOnSignal: !dispatch.notifyOnSignal })}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      dispatch.notifyOnSignal
                        ? 'bg-accent-500/10 border-accent-500/30 text-foreground-100'
                        : 'bg-background-200/30 border-background-200/50 text-foreground-500'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-semibold block">Reversal Breakout</span>
                      <span className="text-[10px] text-foreground-500">80%+ Super-Confluence</span>
                    </div>
                    <i
                      className={`text-base ${
                        dispatch.notifyOnSignal
                          ? 'ri-checkbox-circle-fill text-accent-400'
                          : 'ri-checkbox-blank-circle-line text-foreground-600'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDispatch({ ...dispatch, notifyOnFill: !dispatch.notifyOnFill })}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      dispatch.notifyOnFill
                        ? 'bg-accent-500/10 border-accent-500/30 text-foreground-100'
                        : 'bg-background-200/30 border-background-200/50 text-foreground-500'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-semibold block">Order Fill</span>
                      <span className="text-[10px] text-foreground-500">Limit order executed</span>
                    </div>
                    <i
                      className={`text-base ${
                        dispatch.notifyOnFill
                          ? 'ri-checkbox-circle-fill text-accent-400'
                          : 'ri-checkbox-blank-circle-line text-foreground-600'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDispatch({ ...dispatch, notifyOnTP: !dispatch.notifyOnTP })}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      dispatch.notifyOnTP
                        ? 'bg-accent-500/10 border-accent-500/30 text-foreground-100'
                        : 'bg-background-200/30 border-background-200/50 text-foreground-500'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-semibold block">Target Hit (TP)</span>
                      <span className="text-[10px] text-foreground-500">1:2.15 R Profit locked</span>
                    </div>
                    <i
                      className={`text-base ${
                        dispatch.notifyOnTP
                          ? 'ri-checkbox-circle-fill text-accent-400'
                          : 'ri-checkbox-blank-circle-line text-foreground-600'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDispatch({ ...dispatch, notifyOnSL: !dispatch.notifyOnSL })}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      dispatch.notifyOnSL
                        ? 'bg-accent-500/10 border-accent-500/30 text-foreground-100'
                        : 'bg-background-200/30 border-background-200/50 text-foreground-500'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-semibold block">SL Protection</span>
                      <span className="text-[10px] text-foreground-500">Capital floor defense</span>
                    </div>
                    <i
                      className={`text-base ${
                        dispatch.notifyOnSL
                          ? 'ri-checkbox-circle-fill text-accent-400'
                          : 'ri-checkbox-blank-circle-line text-foreground-600'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Additional Delivery Toggles */}
              <div className="pt-2 flex flex-col gap-2 border-t border-background-200/40">
                <div className="flex items-center justify-between p-3 bg-background-200/30 rounded-xl border border-background-200/50">
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-foreground-200">Instant Mobile Push (PWA)</span>
                    <p className="text-[10px] text-foreground-500">Deliver system tray alert on mobile and desktop browsers</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDispatch({ ...dispatch, instantMobilePush: !dispatch.instantMobilePush })}
                    className={`relative w-10 h-5 rounded-full transition-all cursor-pointer flex-shrink-0 ${
                      dispatch.instantMobilePush ? 'bg-primary-500' : 'bg-background-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                        dispatch.instantMobilePush ? 'left-5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Signal Audio & Synthesizer Alerts */}
          <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-background-200/40">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-accent-500/15 flex items-center justify-center text-accent-400">
                  <i className="ri-volume-up-line text-base" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground-100 uppercase tracking-wider">
                    Execution Audio Chimes
                  </h3>
                  <p className="text-[11px] text-foreground-500">Zero-Latency Web Audio Synthesizer</p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={audioSettings.masterEnabled}
                  onChange={(e) => updateAudio({ masterEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-background-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
              </label>
            </div>

            <div className={`space-y-3 transition-opacity ${audioSettings.masterEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
              
              {/* 1. New Signal Alert */}
              <div className="p-3.5 rounded-xl bg-background-200/40 border border-background-300/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center text-primary-400 shrink-0">
                    <i className="ri-flashlight-line text-sm" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-foreground-100">New Signal Alert (Rising Chime)</h4>
                    <p className="text-[11px] text-foreground-400">Dual-tone bell (880Hz → 1320Hz) on confirmed reversal setups</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => playNewSignalSound(true)}
                    className="px-2.5 py-1 rounded-lg bg-background-300/40 hover:bg-background-300/70 text-foreground-300 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
                    title="Test Alert Sound"
                  >
                    <i className="ri-play-circle-line text-xs text-primary-400" />
                    <span>Test Tone</span>
                  </button>
                  <input
                    type="checkbox"
                    checked={audioSettings.newSignalSound}
                    onChange={(e) => updateAudio({ newSignalSound: e.target.checked })}
                    className="w-4 h-4 rounded text-primary-500 focus:ring-0 cursor-pointer accent-primary-500"
                  />
                </div>
              </div>

              {/* 2. Breakeven Protection Alert */}
              <div className="p-3.5 rounded-xl bg-background-200/40 border border-background-300/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-accent-500/15 flex items-center justify-center text-accent-400 shrink-0">
                    <i className="ri-shield-check-line text-sm" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-foreground-100">Breakeven Protection (Harmonic Lock)</h4>
                    <p className="text-[11px] text-foreground-400">Harmonic pulse (660Hz → 880Hz) when trade reaches risk-free breakeven</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => playBreakevenSound(true)}
                    className="px-2.5 py-1 rounded-lg bg-background-300/40 hover:bg-background-300/70 text-foreground-300 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
                    title="Test Alert Sound"
                  >
                    <i className="ri-play-circle-line text-xs text-accent-400" />
                    <span>Test Tone</span>
                  </button>
                  <input
                    type="checkbox"
                    checked={audioSettings.breakevenSound}
                    onChange={(e) => updateAudio({ breakevenSound: e.target.checked })}
                    className="w-4 h-4 rounded text-primary-500 focus:ring-0 cursor-pointer accent-primary-500"
                  />
                </div>
              </div>

              {/* 3. Take Profit (TP) Win Alert */}
              <div className="p-3.5 rounded-xl bg-background-200/40 border border-background-300/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                    <i className="ri-trophy-line text-sm" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-foreground-100">Take Profit Win (Celebratory Arpeggio)</h4>
                    <p className="text-[11px] text-foreground-400">Major-triad chord (C5 → E5 → G5) when target price is reached</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => playTakeProfitSound(true)}
                    className="px-2.5 py-1 rounded-lg bg-background-300/40 hover:bg-background-300/70 text-foreground-300 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
                    title="Test Alert Sound"
                  >
                    <i className="ri-play-circle-line text-xs text-emerald-400" />
                    <span>Test Tone</span>
                  </button>
                  <input
                    type="checkbox"
                    checked={audioSettings.takeProfitSound}
                    onChange={(e) => updateAudio({ takeProfitSound: e.target.checked })}
                    className="w-4 h-4 rounded text-primary-500 focus:ring-0 cursor-pointer accent-primary-500"
                  />
                </div>
              </div>

              {/* 4. Stop Loss (SL) Exit Alert */}
              <div className="p-3.5 rounded-xl bg-background-200/40 border border-background-300/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/15 flex items-center justify-center text-rose-400 shrink-0">
                    <i className="ri-alarm-warning-line text-sm" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-foreground-100">Stop Loss Exit (Caution Tone)</h4>
                    <p className="text-[11px] text-foreground-400">Downward caution tone (440Hz → 330Hz) on stop loss exit</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => playStopLossSound(true)}
                    className="px-2.5 py-1 rounded-lg bg-background-300/40 hover:bg-background-300/70 text-foreground-300 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
                    title="Test Alert Sound"
                  >
                    <i className="ri-play-circle-line text-xs text-rose-400" />
                    <span>Test Tone</span>
                  </button>
                  <input
                    type="checkbox"
                    checked={audioSettings.stopLossSound}
                    onChange={(e) => updateAudio({ stopLossSound: e.target.checked })}
                    className="w-4 h-4 rounded text-primary-500 focus:ring-0 cursor-pointer accent-primary-500"
                  />
                </div>
              </div>

              {/* Volume Control */}
              <div className="pt-3 flex items-center justify-between gap-4 border-t border-background-200/40">
                <span className="text-xs text-foreground-400 flex items-center gap-1.5 font-medium">
                  <i className="ri-volume-down-line text-sm" />
                  Master Alert Volume: {Math.round(audioSettings.volume * 100)}%
                </span>
                <input
                  type="range"
                  min="0.05"
                  max="0.8"
                  step="0.05"
                  value={audioSettings.volume}
                  onChange={(e) => updateAudio({ volume: parseFloat(e.target.value) })}
                  className="w-44 h-1.5 bg-background-300 rounded-lg appearance-none cursor-pointer accent-primary-500"
                />
              </div>

            </div>
          </div>

        </div>

        {/* Bottom Save Bar */}
        <div className="sticky bottom-4 z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-background-100/95 backdrop-blur-lg rounded-2xl border border-background-200/70 shadow-lg">
          <div className="flex items-center gap-2">
            <i className="ri-broadcast-line text-primary-400 text-sm" />
            <p className="text-xs text-foreground-400">
              Notification webhooks and audio chimes activate instantaneously for live and paper bots.
            </p>
          </div>
          <button
            onClick={handleSave}
            className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap w-full sm:w-auto ${
              saved
                ? 'bg-accent-500 text-white shadow-accent-500/20'
                : 'bg-primary-500 text-white hover:bg-primary-600 shadow-primary-500/20'
            }`}
          >
            {saved ? (
              <>
                <i className="ri-check-line text-sm" /> Settings Saved!
              </>
            ) : (
              <>
                <i className="ri-save-line text-sm" /> Save Notification Settings
              </>
            )}
          </button>
        </div>

      </div>
    </AppLayout>
  );
}

