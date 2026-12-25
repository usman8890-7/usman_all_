'use client';

import { useCallback, useEffect, useState } from 'react';
import { fmt } from '@/lib/utils';
import { settingsApi, botsApi } from '@/lib/api';
import {
  defaultPairConfig,
  type MatrixDeployConfig,
  type PairBotConfig,
  pairToStrategySettings,
} from '@/lib/pairBotConfig';
import { PairBotConfigPanel } from './PairBotConfigPanel';
import { Grid3x3, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useTrading } from '@/context/TradingContext';

import { useUserProfile } from '@/context/UserProfileContext';

const SS_MATRIX_KEY = 'coin_matrix_config';

function cleanSymbol(s: string): string {
  let x = s.toUpperCase().trim().replace(/-/g, '');
  if (x.includes(':')) x = x.split(':')[0];
  return x.replace(/\//g, '');
}

interface CoinTimeframeMatrixProps {
  prices: Record<string, number>;
  settings?: { exchange?: string; market_type?: string; mode?: string };
  onMatrixChange?: (config: MatrixDeployConfig) => void;
  bots: any[];
  onRefresh: () => void;
}

export function CoinTimeframeMatrix({ prices, settings, onMatrixChange, bots = [], onRefresh }: CoinTimeframeMatrixProps) {
  const [hasFetched, setHasFetched] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);
  const { getStorageKey } = useUserProfile();

  const [pairConfigs, setPairConfigs] = useState<PairBotConfig[]>([
    defaultPairConfig('BTCUSDT', '5000'),
    defaultPairConfig('ETHUSDT', '5000'),
  ]);
  const [fundAllocation, setFundAllocation] = useState('10000');
  const [allocationMode, setAllocationMode] = useState<'split_total' | 'fixed_per_pair'>('split_total');
  const [deployMode, setDeployMode] = useState<'per_pair' | 'single_multi'>('per_pair');

  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [searchError, setSearchError] = useState('');
  const [validating, setValidating] = useState(false);



  const { mode: tradingMode, marketType, exchange: ctxExchange, displayBalance, paperBalance, demoBalance, liveBalance, connected, hasKeys } = useTrading();
  const exchange = settings?.exchange || ctxExchange || 'binance';

  const [lastMode, setLastMode] = useState(tradingMode);

  // Sync fund allocation with active mode balance when trading mode changes
  const getModeBalance = (m: string): { balance: number; isConnected: boolean } => {
    if (m === 'paper') {
      return { balance: typeof paperBalance === 'number' ? paperBalance : 0, isConnected: true };
    }
    if (m === 'testnet') {
      if (!connected || !hasKeys) return { balance: 0, isConnected: false };
      const val = typeof demoBalance === 'object' && demoBalance
        ? (demoBalance as any).total ?? 0
        : typeof demoBalance === 'number' ? demoBalance : 0;
      return { balance: val, isConnected: true };
    }
    if (m === 'live') {
      if (!connected || !hasKeys || !liveBalance) return { balance: 0, isConnected: false };
      return { balance: liveBalance.total ?? 0, isConnected: true };
    }
    return { balance: 0, isConnected: false };
  };

  const { balance: modeBalance, isConnected: modeIsConnected } = getModeBalance(tradingMode);

  const modeLabelMap: Record<string, string> = { paper: '📄 Paper Trading', testnet: '🧪 Demo Trading', live: '🔴 Live Trading' };
  const modeColors: Record<string, string> = { paper: 'var(--warning)', testnet: 'var(--accent)', live: 'var(--loss)' };

  useEffect(() => {
    if (tradingMode !== lastMode || fundAllocation === '10000') {
      setFundAllocation(modeIsConnected ? modeBalance.toString() : '0');
      setLastMode(tradingMode);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradingMode, modeBalance, lastMode, fundAllocation]);

  // Fetch matrix configuration from backend database once on mount / mode change
  useEffect(() => {
    const fetchMatrixConfig = async () => {
      // 1. Initial hydration from user-scoped localStorage
      try {
        const saved = localStorage.getItem(getStorageKey('coin_matrix_config'));
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.pairs) setPairConfigs(parsed.pairs);
          if (parsed.fundAllocation) setFundAllocation(parsed.fundAllocation);
          if (parsed.allocationMode) setAllocationMode(parsed.allocationMode);
          if (parsed.deployMode) setDeployMode(parsed.deployMode);
        }
      } catch {}
      setHasHydrated(true);

      // 2. Fetch fresh configs from backend database
      try {
        const { data } = await settingsApi.getMatrixConfig();
        const config = data.config;
        if (config) {
          if (config.pairs) setPairConfigs(config.pairs);
          if (config.fundAllocation) setFundAllocation(config.fundAllocation);
          if (config.allocationMode) setAllocationMode(config.allocationMode);
          if (config.deployMode) setDeployMode(config.deployMode);
        }
      } catch (err) {
        console.warn('Failed to load matrix config from backend DB', err);
      } finally {
        setHasFetched(true);
      }
    };
    fetchMatrixConfig();
  }, [tradingMode, getStorageKey]);

  // Auto-persist matrix configuration to localStorage and backend DB whenever any state changes
  useEffect(() => {
    if (!hasHydrated) return;
    try {
      localStorage.setItem(getStorageKey('coin_matrix_config'), JSON.stringify({
        pairs: pairConfigs,
        fundAllocation,
        allocationMode,
        deployMode,
      }));
    } catch { /* ignore */ }

    if (hasFetched) {
      const saveMatrixConfig = async () => {
        try {
          await settingsApi.saveMatrixConfig({
            pairs: pairConfigs,
            fundAllocation,
            allocationMode,
            deployMode,
          });
        } catch (err) {
          console.warn('Failed to save matrix config to backend DB', err);
        }
      };
      saveMatrixConfig();
    }
  }, [pairConfigs, fundAllocation, allocationMode, deployMode, hasHydrated, hasFetched, getStorageKey]);

  // Persist to localStorage whenever config changes
  const persistMatrix = useCallback((configs: PairBotConfig[], funds: string, allocMode: string, dMode: string) => {
    try {
      localStorage.setItem(getStorageKey('coin_matrix_config'), JSON.stringify({
        pairs: configs,
        fundAllocation: funds,
        allocationMode: allocMode,
        deployMode: dMode,
      }));
    } catch { /* ignore */ }
  }, [getStorageKey]);


  const splitFunds = () => {
    const total = parseFloat(fundAllocation) || 0;
    const enabled = pairConfigs.filter((p) => p.enabled);
    const per = enabled.length ? (total / enabled.length).toFixed(2) : '0';
    if (allocationMode === 'split_total') {
      setPairConfigs((list) =>
        list.map((p) => (p.enabled ? { ...p, accountSizeUsd: per } : p)),
      );
    }
  };

  useEffect(() => {
    if (allocationMode === 'split_total') splitFunds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fundAllocation, allocationMode, pairConfigs.length]);

  const notifyParent = useCallback(() => {
    onMatrixChange?.({
      fundAllocation,
      allocationMode,
      deployMode,
      pairs: pairConfigs,
    });
  }, [fundAllocation, allocationMode, deployMode, pairConfigs, onMatrixChange]);

  useEffect(() => {
    notifyParent();
  }, [notifyParent]);

  const addPair = async () => {
    const sym = cleanSymbol(search);
    if (!sym) {
      setSearchError('Enter a valid ticker (e.g. BTCUSDT).');
      return;
    }
    setValidating(true);
    setSearchError('');
    try {
      const { data } = await settingsApi.validateSymbol(sym, marketType, exchange);
      if (!data.valid) {
        setSearchError(data.message || 'Pair not supported.');
        return;
      }
      const key = data.symbol || sym;
      if (!pairConfigs.some((p) => p.symbol === key)) {
        let maxLev = '';
        try {
          const { data: levData } = await settingsApi.maxLeverage(key, marketType, exchange);
          if (levData && levData.max_leverage) {
            maxLev = String(levData.max_leverage);
          }
        } catch (err) {
          console.warn(`Failed to fetch max leverage for ${key}`, err);
        }
        const total = parseFloat(fundAllocation) || 0;
        const share = (total / (pairConfigs.length + 1)).toFixed(2);
        const newPair = defaultPairConfig(key, share);
        if (maxLev) {
          newPair.leverage = maxLev;
        }
        setPairConfigs((list) => [...list, newPair]);
      }
      setSearch('');
    } catch (e: unknown) {
      setSearchError(e instanceof Error ? e.message : 'Validation failed');
    } finally {
      setValidating(false);
    }
  };

  const removePair = (symbol: string) => {
    const next = pairConfigs.filter((p) => p.symbol !== symbol);
    setPairConfigs(next);
    persistMatrix(next, fundAllocation, allocationMode, deployMode);
  };

  const updatePair = (symbol: string, next: PairBotConfig) => {
    const updated = pairConfigs.map((p) => (p.symbol === symbol ? next : p));
    setPairConfigs(updated);
    persistMatrix(updated, fundAllocation, allocationMode, deployMode);
  };

  return (
    <div className="card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Grid3x3 size={14} color="var(--accent)" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>Per-Pair Bot Setup</span>
        </div>
        <button type="button" onClick={() => setCollapsed(!collapsed)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
          {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>

      {!collapsed && (
        <>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input className="input" style={{ flex: 1 }} value={search}
              onChange={(e) => { setSearch(e.target.value); setSearchError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && addPair()}
              placeholder={`Add pair on ${exchange} ${marketType}...`} />
            <button type="button" className="btn btn-primary btn-sm" onClick={addPair} disabled={validating}>
              <Search size={12} /> Add
            </button>
          </div>
          {searchError && <p style={{ fontSize: 10, color: 'var(--loss)', marginBottom: 8 }}>{searchError}</p>}

          {/* Balance info block (Image 2 style) */}
          <div style={{
            padding: '12px 14px',
            background: 'var(--bg-secondary)',
            borderRadius: 10,
            border: '1px solid var(--border-color)',
            marginBottom: 12,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Balance</span>
              <span style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                {fmt.usdPlain(displayBalance.total)}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Available</span>
              <span style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--profit)' }}>
                {fmt.usdPlain(displayBalance.free)}
              </span>
            </div>
            {tradingMode === 'paper' && (
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 8, borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
                Paper trading virtual balance — no real funds used
              </p>
            )}
          </div>

          {/* Allocation Settings Block */}
          <div style={{
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            borderRadius: 10, padding: 14, marginBottom: 12,
          }}>
            {/* Total Funds input + Allocation */}
            <div className="matrix-allocation-grid">
              <div>
                <label className="label" style={{ marginBottom: 6 }}>Total Funds (USDT) — to allocate</label>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input
                    className="input"
                    type="number"
                    value={tradingMode === 'live' && modeIsConnected ? modeBalance.toString() : fundAllocation}
                    onChange={(e) => !(tradingMode === 'live' && modeIsConnected) && setFundAllocation(e.target.value)}
                    readOnly={tradingMode === 'live' && modeIsConnected}
                    style={{
                      flex: 1,
                      fontWeight: 700, fontSize: 13,
                      opacity: (tradingMode === 'live' && modeIsConnected) ? 0.7 : 1,
                      cursor: (tradingMode === 'live' && modeIsConnected) ? 'not-allowed' : 'text',
                      background: (tradingMode === 'live' && modeIsConnected) ? 'var(--bg-secondary)' : 'var(--bg-input)',
                    }}
                    title={tradingMode === 'live' ? 'Live balance is read-only — managed by your exchange account' : 'Set the total capital to allocate across pairs'}
                  />
                  {!(tradingMode === 'live' && modeIsConnected) && modeIsConnected && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setFundAllocation(modeBalance.toString())}
                      style={{ padding: '6px 10px', fontSize: 10, fontWeight: 700 }}
                      title="Use maximum available balance"
                    >
                      Max
                    </button>
                  )}
                </div>
                {tradingMode === 'live' && modeIsConnected && (
                  <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
                    Live balance auto-synced from exchange — cannot be edited manually.
                  </p>
                )}
                {!modeIsConnected && (
                  <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
                    Connect API keys to load balance. You can still enter funds manually.
                  </p>
                )}
              </div>
              <div>
                <label className="label">Allocation</label>
                <select className="input" value={allocationMode}
                  onChange={(e) => setAllocationMode(e.target.value as typeof allocationMode)}>
                  <option value="split_total">Split total across pairs</option>
                  <option value="fixed_per_pair">Fixed $ per pair (below)</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            <label className="label" style={{ marginBottom: 0 }}>Coin Mode</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setDeployMode('per_pair')}
                style={{
                  flex: 1,
                  fontSize: 11,
                  fontWeight: 700,
                  background: deployMode === 'per_pair' ? 'var(--accent)' : 'var(--bg-input)',
                  color: deployMode === 'per_pair' ? 'var(--bg-primary)' : 'var(--text-secondary)',
                  border: `1px solid ${deployMode === 'per_pair' ? 'var(--accent)' : 'var(--border-color)'}`,
                }}
              >
                ◈ Single Coin
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setDeployMode('single_multi')}
                style={{
                  flex: 1,
                  fontSize: 11,
                  fontWeight: 700,
                  background: deployMode === 'single_multi' ? 'var(--accent)' : 'var(--bg-input)',
                  color: deployMode === 'single_multi' ? 'var(--bg-primary)' : 'var(--text-secondary)',
                  border: `1px solid ${deployMode === 'single_multi' ? 'var(--accent)' : 'var(--border-color)'}`,
                }}
              >
                ◈◈ Multi Coin
              </button>
            </div>
            <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
              {deployMode === 'per_pair'
                ? '1 dedicated bot per trading pair — each runs independently.'
                : 'All pairs run inside one shared bot engine.'}
              {' · Mode: '}
              {tradingMode === 'paper' ? '🟢 Paper (simulated)' : tradingMode === 'testnet' ? '🟡 Demo (sandbox)' : '🔴 Live (real money)'}
            </p>
          </div>

          {pairConfigs.map((pc) => (
            <div key={pc.symbol} style={{
              marginBottom: 12,
              padding: 12,
              borderRadius: 8,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-card)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontWeight: 800, color: 'var(--accent)' }}>{pc.symbol}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                  {(() => {
                    const mt = String(settings?.market_type || 'futures').toLowerCase();
                    const pairClean = String(pc.symbol).toUpperCase().replace(/[^A-Z0-9]/g, '');
                    const price = prices[`${mt.toUpperCase()}:${pairClean}`] || 0;
                    return price > 0 ? fmt.price(price) : '—';
                  })()}
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removePair(pc.symbol)}>✕</button>
              </div>
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>
                Exec: <strong>{pc.executionTimeframe}</strong>
                {pc.strategyId === 'smc_multi_confirmation' && pc.enableHtfBias && <> · Bias: {pc.biasTimeframes.join(' + ')}</>}
                · ${pc.accountSizeUsd} · {pc.direction}
              </p>
              <PairBotConfigPanel
                config={pc}
                marketType={marketType}
                onChange={(c) => updatePair(pc.symbol, c)}
              />

            </div>
          ))}

          {pairConfigs.length === 0 && (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Add pairs and configure each before deploying bots below.
            </p>
          )}
        </>
      )}
      <style jsx global>{`
        .matrix-allocation-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        @media (max-width: 500px) {
          .matrix-allocation-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
