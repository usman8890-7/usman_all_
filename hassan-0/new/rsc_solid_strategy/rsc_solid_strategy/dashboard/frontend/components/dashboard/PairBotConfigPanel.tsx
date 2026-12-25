'use client';

import { useState } from 'react';
import { STRATEGY_OPTIONS, getDefaultRewardRatio, type PairBotConfig } from '@/lib/pairBotConfig';
import { TIMEFRAMES } from '@/lib/utils';
import { ChevronDown, ChevronUp, Settings2 } from 'lucide-react';

const labelStyle: React.CSSProperties = {
  fontSize: 9,
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  marginBottom: 4,
  display: 'block',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  borderRadius: 6,
  border: '1px solid var(--border-color)',
  background: 'var(--bg-input)',
  color: 'var(--text-primary)',
  fontSize: 11,
};

interface PairBotConfigPanelProps {
  config: PairBotConfig;
  marketType: string;
  onChange: (c: PairBotConfig) => void;
}

export function PairBotConfigPanel({ config, marketType, onChange }: PairBotConfigPanelProps) {
  const [open, setOpen] = useState(false);
  const set = <K extends keyof PairBotConfig>(key: K, value: PairBotConfig[K]) =>
    onChange({ ...config, [key]: value });

  const riskUsd =
    ((parseFloat(config.accountSizeUsd) || 0) * (parseFloat(config.riskPct) || 1)) / 100;

  return (
    <div style={{
      marginTop: 8,
      padding: 10,
      borderRadius: 8,
      border: '1px solid var(--border-color)',
      background: 'var(--bg-secondary)',
    }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          fontSize: 11,
          fontWeight: 700,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Settings2 size={12} color="var(--accent)" />
          Bot config (same as backtest) — {config.symbol}
        </span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
            <div>
              <label style={labelStyle}>Strategy</label>
              <select
                style={inputStyle}
                value={config.strategyId}
                onChange={(e) => {
                  const val = e.target.value;
                  const defaultRR = getDefaultRewardRatio(val);
                  onChange({
                    ...config,
                    strategyId: val,
                    rewardRatio: defaultRR
                  });
                }}
              >
                {STRATEGY_OPTIONS.map((strategy) => (
                  <option key={strategy.id} value={strategy.id}>{strategy.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Execution TF</label>
              <select style={inputStyle} value={config.executionTimeframe}
                onChange={(e) => set('executionTimeframe', e.target.value)}>
                {TIMEFRAMES.map((tf) => <option key={tf} value={tf}>{tf}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Funds ($)</label>
              <input style={inputStyle} type="number" value={config.accountSizeUsd}
                onChange={(e) => set('accountSizeUsd', e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Risk %</label>
              <input style={inputStyle} type="number" step="0.1" value={config.riskPct}
                onChange={(e) => set('riskPct', e.target.value)} />
              <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>≈ ${riskUsd.toFixed(2)}/trade</span>
            </div>
            <div>
              <label style={labelStyle}>Reward (TP) R:R</label>
              <input style={inputStyle} type="number" step="0.5" value={config.rewardRatio}
                onChange={(e) => set('rewardRatio', e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Max trades/day</label>
              <input style={inputStyle} type="number" value={config.maxTradesPerDay}
                onChange={(e) => set('maxTradesPerDay', e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Loss limit ($)</label>
              <input style={inputStyle} type="number" placeholder="optional"
                value={config.accountLossLimitUsd}
                onChange={(e) => set('accountLossLimitUsd', e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Direction</label>
              <select style={inputStyle} value={config.direction}
                onChange={(e) => set('direction', e.target.value as PairBotConfig['direction'])}>
                <option value="both">Long + Short</option>
                <option value="long">Long only</option>
                <option value="short">Short only</option>
              </select>
            </div>
            {marketType === 'futures' && (
              <>
                <div>
                  <label style={labelStyle}>Leverage</label>
                  <input style={inputStyle} type="number" min="1" max="125" value={config.leverage}
                    onChange={(e) => set('leverage', e.target.value)} />
                </div>
                <div>
                  <label style={labelStyle}>Margin</label>
                  <select style={inputStyle} value={config.marginMode}
                    onChange={(e) => set('marginMode', e.target.value as 'cross' | 'isolated')}>
                    <option value="cross">Cross</option>
                    <option value="isolated">Isolated</option>
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Strategy 4 Premium Horizontal Options Row */}
          {config.strategyId === 'smc_multi_confirmation' && (
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 16,
              padding: '12px 18px',
              background: 'var(--bg-primary)',
              borderRadius: 10,
              border: '1px solid var(--border-color)',
              marginTop: 10,
            }}>
              {/* Enable HTF Directional Bias Checkbox */}
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.enableHtfBias}
                  onChange={(e) => set('enableHtfBias', e.target.checked)}
                  style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                />
                <span>Enable HTF Directional Bias</span>
              </label>

              {/* Timeframe Bias buttons */}
              <div style={{ display: 'flex', gap: 6, opacity: config.enableHtfBias ? 1 : 0.4, pointerEvents: config.enableHtfBias ? 'auto' : 'none', transition: 'opacity 0.2s' }}>
                {['15m', '1h', '4h', '1d'].map((tf) => {
                  const isActive = (config.biasTimeframes || []).includes(tf);
                  return (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        const prev = config.biasTimeframes || [];
                        const next = prev.includes(tf)
                          ? prev.filter(x => x !== tf)
                          : [...prev, tf];
                        set('biasTimeframes', next.length > 0 ? next : [tf]);
                      }}
                      style={{
                        padding: '4px 10px', borderRadius: 6, fontSize: 9, fontWeight: 700, cursor: 'pointer',
                        background: isActive ? 'var(--accent-dim)' : 'var(--bg-input)',
                        color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                        border: `1.5px solid ${isActive ? 'var(--accent)' : 'var(--border-color)'}`,
                        transition: 'all 0.15s ease',
                      }}>
                      {tf} bias
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, borderLeft: '1px solid var(--border-color)', paddingLeft: 12 }}>
                {/* Sequential Trades */}
                <label className="premium-tooltip-wrapper" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={config.sequentialOnly}
                    onChange={(e) => set('sequentialOnly', e.target.checked)}
                    style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                  />
                  <span>Sequential trades only</span>
                  <span className="premium-info-icon" style={{ fontSize: 9 }}>ⓘ</span>
                  <span className="premium-tooltip-card align-center">
                    <span className="premium-tooltip-title">Sequential Trades</span>
                    Only one trade can be open at a time.
                  </span>
                </label>

                {/* Direction Lock */}
                <label className="premium-tooltip-wrapper" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={config.directionLock}
                    onChange={(e) => set('directionLock', e.target.checked)}
                    style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                  />
                  <span>Direction Lock</span>
                  <span className="premium-info-icon" style={{ fontSize: 9 }}>ⓘ</span>
                  <span className="premium-tooltip-card align-center">
                    <span className="premium-tooltip-title">Direction Lock</span>
                    Allows concurrent trades only in the same direction.
                  </span>
                </label>

                {/* Pyramiding */}
                <label className="premium-tooltip-wrapper" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={config.allowSameDirectionConcurrent}
                    onChange={(e) => set('allowSameDirectionConcurrent', e.target.checked)}
                    style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                  />
                  <span>Allow Pyramiding</span>
                  <span className="premium-info-icon" style={{ fontSize: 9 }}>ⓘ</span>
                  <span className="premium-tooltip-card align-right">
                    <span className="premium-tooltip-title">Pyramiding</span>
                    Allows opening multiple concurrent trades in the same direction.
                  </span>
                </label>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
