import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ALLOWED_EXCHANGES, useExchangeConnections } from '@/hooks/useExchangeConnections';
import { LinkApiFormContent } from '@/components/feature/LinkApiModal';
import { ExchangeLogo } from '@/components/common/ExchangeLogo';
import CryptoIcon from '@/components/common/CryptoIcon';

export default function ExchangeBalances() {
  const [selectedExchange, setSelectedExchange] = useState('binance');
  const [showExchangeMenu, setShowExchangeMenu] = useState(false);
  const [viewMode, setViewMode] = useState<'balances' | 'linkApi'>('balances');
  const [refreshing, setRefreshing] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const {
    activeGateway,
    setActiveGateway,
    getActiveGatewayBalances,
    inspectingArchivedVault,
    isConnected,
    getLiveBalancesForExchange,
    fetchLiveBalancesForExchange,
    getPrimaryConnection,
    getConnectionsForExchange,
    refetchConnections,
    setPrimaryAccount,
  } = useExchangeConnections();

  // Keep Wallet Overview synchronized with the globally active Exchange Vault or Stored History Vault
  useEffect(() => {
    if (inspectingArchivedVault) {
      setSelectedExchange(inspectingArchivedVault.exchange.toLowerCase());
    } else if (activeGateway) {
      setSelectedExchange(activeGateway.exchange.toLowerCase());
    }
  }, [activeGateway?.id, activeGateway?.exchange, inspectingArchivedVault?.scopeKey]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowExchangeMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectedExchangeInfo = ALLOWED_EXCHANGES.find((e) => e.id === selectedExchange) || ALLOWED_EXCHANGES[0];
  const isViewingArchived = Boolean(
    inspectingArchivedVault && inspectingArchivedVault.exchange.toLowerCase() === selectedExchange
  );
  const archivedBalanceView = getActiveGatewayBalances();
  const liveBalances = isViewingArchived
    ? archivedBalanceView
    : (activeGateway && activeGateway.exchange.toLowerCase() === selectedExchange
        ? archivedBalanceView
        : getLiveBalancesForExchange(selectedExchange));
  const connected = isConnected(selectedExchange) || isViewingArchived;
  const primaryAcc = getPrimaryConnection(selectedExchange);
  const allAccs = getConnectionsForExchange(selectedExchange);

  const handleSelectExchange = (exId: string) => {
    setSelectedExchange(exId);
    const exConn = getPrimaryConnection(exId);
    if (exConn) {
      setActiveGateway(exConn.id);
    }
    setShowExchangeMenu(false);
  };

  const handleManualRefresh = async () => {
    if (!connected || refreshing) return;
    setRefreshing(true);
    await fetchLiveBalancesForExchange(selectedExchange, undefined, true);
    setTimeout(() => setRefreshing(false), 350);
  };

  return (
    <div
      className="bg-background-100/90 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-background-200/60 shadow-sm flex flex-col justify-between h-full min-h-[300px] select-none"
      onClick={() => setShowExchangeMenu(false)}
    >
      <div>
        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-foreground-100 tracking-tight">Wallet Overview</h3>
            {viewMode === 'linkApi' && (
              <span className="text-[10px] font-bold text-primary-400 bg-primary-500/15 px-2 py-0.5 rounded-md border border-primary-500/30">
                Link API
              </span>
            )}
            {viewMode === 'balances' && !connected && (
              <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-md bg-foreground-500/10 text-foreground-400 border border-foreground-500/20">
                UNLINKED
              </span>
            )}
            {viewMode === 'balances' && isViewingArchived && (
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/35">
                STORED HISTORY
              </span>
            )}
            {viewMode === 'balances' && connected && !isViewingArchived && (primaryAcc?.mode === 'demo' || liveBalances.isDemo) && (
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#F59E0B] text-slate-950 shadow-xs">
                DEMO
              </span>
            )}
            {viewMode === 'balances' && connected && !isViewingArchived && primaryAcc?.mode === 'live' && !liveBalances.isDemo && (
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                LIVE
              </span>
            )}
            {viewMode === 'balances' && connected && allAccs.length > 1 && (
              <div className="flex items-center gap-1 bg-background-200/80 border border-background-300/40 p-0.5 rounded-lg">
                {allAccs.map((acc, idx) => {
                  const isAct = acc.is_primary;
                  const shortLabel = acc.label
                    ? acc.label.replace(/^binance\s+/i, '').replace(/^coinbase\s+/i, '').slice(0, 10)
                    : `Acc ${idx + 1}`;
                  return (
                    <button
                      key={acc.id}
                      onClick={() => {
                        setPrimaryAccount(acc.id);
                        fetchLiveBalancesForExchange(selectedExchange, undefined, true);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
                        isAct
                          ? 'bg-primary-500 text-white shadow-xs'
                          : 'text-foreground-400 hover:text-foreground-100'
                      }`}
                      title={`Switch to ${acc.label || `Account #${idx + 1}`} (${acc.mode})`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {viewMode === 'balances' && connected && (
              <button
                onClick={handleManualRefresh}
                title="Refresh Balances"
                className="p-1.5 rounded-lg bg-background-200/50 border border-background-300/40 text-foreground-400 hover:text-foreground-100 hover:bg-background-200/80 transition-all cursor-pointer flex items-center justify-center"
              >
                <i className={`ri-refresh-line text-xs ${refreshing ? 'animate-spin text-primary-400' : ''}`} />
              </button>
            )}

            {/* Sleek Slim Exchange Dropdown (100% Matching Top Gainers Style) */}
            <div className="relative" ref={dropdownRef} onClick={(e) => e.stopPropagation()}>
              <button
                className="text-[11px] font-semibold text-foreground-300 bg-background-200/50 border border-background-300/40 px-2.5 py-1 rounded-lg hover:text-foreground-100 hover:bg-background-200/80 transition-all cursor-pointer flex items-center gap-1.5"
                onClick={() => setShowExchangeMenu((p) => !p)}
              >
                <ExchangeLogo exchange={selectedExchange} className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{selectedExchangeInfo.name}</span>
                <i className="ri-arrow-down-s-line text-[11px] text-foreground-400" />
              </button>

              {showExchangeMenu && (
                <div className="absolute right-0 top-full mt-1.5 z-50 bg-background-100/95 backdrop-blur-md border border-background-200/80 rounded-xl shadow-xl overflow-hidden min-w-[150px] max-h-56 overflow-y-auto py-1 custom-scrollbar">
                  {ALLOWED_EXCHANGES.map((ex) => {
                    const exConns = getConnectionsForExchange(ex.id);
                    const isExConnected = exConns.length > 0;
                    const isSelected = ex.id === selectedExchange;
                    return (
                      <button
                        key={ex.id}
                        onClick={() => handleSelectExchange(ex.id)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer gap-2 ${
                          isSelected
                            ? 'text-primary-400 bg-primary-500/10'
                            : 'text-foreground-300 hover:text-primary-400 hover:bg-primary-500/5'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ExchangeLogo exchange={ex.id} className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="transition-colors truncate">{ex.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {exConns.length > 1 && (
                            <span
                              className="text-[9px] font-bold text-primary-400 bg-primary-500/15 border border-primary-500/30 px-1 py-0.2 rounded flex items-center gap-0.5"
                              title={`${exConns.length} accounts connected`}
                            >
                              <i className="ri-stack-line text-[9px]" />
                              {exConns.length}
                            </span>
                          )}
                          {isExConnected && (
                            <i className="ri-check-line text-emerald-500 text-xs font-bold" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Content View: Live Balances vs Inline Link API Form ──── */}
        {viewMode === 'balances' ? (
          !connected ? (
            <div className="py-7 px-4 rounded-xl bg-background-200/20 border border-dashed border-background-300/50 text-center flex flex-col items-center justify-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-background-200/70 border border-background-300/50 flex items-center justify-center shadow-xs">
                <ExchangeLogo exchange={selectedExchange} className="w-5 h-5 flex-shrink-0" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-foreground-100 tracking-tight">
                  No {selectedExchangeInfo.name} Gateway Linked
                </p>
                <p className="text-[11px] text-foreground-400 max-w-[240px] mx-auto leading-relaxed">
                  Connect your {selectedExchangeInfo.name} API key to stream live spot balances and execute automated strategies.
                </p>
              </div>
              <div className="flex flex-col gap-2 w-full max-w-[220px] pt-1">
                <button
                  onClick={() => setViewMode('linkApi')}
                  className="w-full py-2 px-3 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <i className="ri-key-2-line text-sm" />
                  <span>Link {selectedExchangeInfo.name} API</span>
                </button>
                <Link
                  to="/app/exchange/api-keys"
                  className="text-[11px] font-semibold text-foreground-400 hover:text-primary-500 transition-colors flex items-center justify-center gap-1 py-0.5"
                >
                  <span>Manage All API Keys</span>
                  <i className="ri-arrow-right-s-line text-xs" />
                </Link>
              </div>
            </div>
          ) : liveBalances.assets.length === 0 ? (
            <div className="py-7 px-3 rounded-xl bg-background-200/20 border border-background-300/40 text-center space-y-1.5">
              <i className="ri-loader-4-line animate-spin text-base text-primary-400 inline-block" />
              <p className="text-xs font-semibold text-foreground-300">
                Syncing live {selectedExchangeInfo.name} wallet...
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1.5 custom-scrollbar">
              {liveBalances.assets.map((asset) => {
                const rawChg = typeof asset.change24h === 'number' ? asset.change24h : Number(asset.change24h) || 0;
                const isZero = Math.abs(rawChg) < 0.005;
                const isPositive = rawChg > 0;
                const formattedChg = isZero
                  ? '0.00%'
                  : `${isPositive ? '+' : ''}${rawChg.toFixed(2)}%`;

                return (
                  <div
                    key={asset.symbol}
                    className="flex items-center justify-between py-2.5 px-3 rounded-xl bg-background-200/30 hover:bg-background-200/60 transition-all duration-200 cursor-default"
                  >
                    <div className="flex items-center gap-3">
                      <CryptoIcon symbol={asset.symbol} size="md" />
                      <div>
                        <p className="text-xs font-bold text-foreground-100 tracking-tight">{asset.name}</p>
                        <p className="text-[10px] text-foreground-500 font-medium">{asset.amount}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-foreground-100 tabular-nums">{asset.usdValue}</p>
                      <p
                        className={`text-[10px] font-bold tabular-nums flex items-center justify-end ${
                          isZero
                            ? 'text-foreground-500'
                            : isPositive
                            ? 'text-accent-600 dark:text-accent-400'
                            : 'text-rose-500'
                        }`}
                      >
                        {!isZero && (
                          <i className={`${isPositive ? 'ri-arrow-right-up-line' : 'ri-arrow-right-down-line'} mr-1 text-[11px]`} />
                        )}
                        <span>{formattedChg}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Inline Link API Form inside the card */
          <div className="pt-1">
            <LinkApiFormContent
              initialExchange={selectedExchange}
              onCancel={() => setViewMode('balances')}
              onSuccess={() => {
                refetchConnections();
                setViewMode('balances');
              }}
            />
          </div>
        )}
      </div>

      {/* ── Footer ──────────────────────────────────────────────── */}
      {viewMode === 'balances' && (
        <div className="pt-2 border-t border-background-200/40 mt-2 flex items-center justify-between">
          <Link
            to="/app/exchange/api-keys"
            className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-500 transition-colors cursor-pointer py-1 px-2 rounded-lg hover:bg-primary-500/10 inline-flex items-center gap-1.5"
          >
            <i className="ri-shield-keyhole-line text-xs" />
            <span>Manage Gateways</span>
            <i className="ri-arrow-right-s-line text-xs opacity-70" />
          </Link>
          <span className="text-[11px] font-bold text-foreground-300 tabular-nums">
            Total: ${connected ? liveBalances.totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </span>
        </div>
      )}
    </div>
  );
}
