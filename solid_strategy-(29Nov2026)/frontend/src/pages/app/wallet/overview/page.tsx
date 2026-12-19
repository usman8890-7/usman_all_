import { useState, useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import LinkApiModal from '@/components/feature/LinkApiModal';
import { useExchangeConnections, ALLOWED_EXCHANGES } from '@/hooks/useExchangeConnections';
import CryptoIcon from '@/components/common/CryptoIcon';

export default function WalletOverviewPage() {
  const [activeExchange, setActiveExchange] = useState('binance');
  const [modalOpen, setModalOpen] = useState(false);
  const [targetModalExchange, setTargetModalExchange] = useState('binance');

  const { connections, isConnected, getLiveBalancesForExchange, refetchConnections } = useExchangeConnections();

  useEffect(() => {
    if (!isConnected(activeExchange)) {
      const firstActive = connections.find((c) => c.is_active);
      if (firstActive) {
        setActiveExchange(firstActive.exchange.toLowerCase());
      }
    }
  }, [connections, activeExchange, isConnected]);

  const currentExchangeData = getLiveBalancesForExchange(activeExchange);
  const selectedExchangeInfo = ALLOWED_EXCHANGES.find(e => e.id === activeExchange) || ALLOWED_EXCHANGES[0];
  const weightedChange24h =
    currentExchangeData.totalUsd > 0
      ? currentExchangeData.assets.reduce(
          (sum, a) => sum + ((a.rawUsdValue || 0) / currentExchangeData.totalUsd) * (a.change24h || 0),
          0
        )
      : 0;

  const handleOpenLinkApi = (exchangeId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTargetModalExchange(exchangeId);
    setModalOpen(true);
  };

  const handleModalSuccess = () => {
    refetchConnections();
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-xl font-bold text-foreground-50 tracking-tight">Wallet Overview</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              Live aggregated portfolio & real-time exchange balance management
            </p>
          </div>

          <button
            onClick={() => handleOpenLinkApi(activeExchange)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-semibold text-xs shadow-md transition-all cursor-pointer"
          >
            <i className="ri-key-2-line text-sm" />
            Link API Key
          </button>
        </div>

        {/* Top Summary Banner */}
        <div className="glass-card p-6 border border-background-200/60 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div>
              <p className="text-xs font-semibold text-foreground-500 mb-1">Total Selected Portfolio Balance</p>
              <p className="text-3xl font-extrabold text-foreground-50 tracking-tight tabular-nums">
                ${currentExchangeData.totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <div className="flex items-center gap-2 mt-1.5">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md ${
                    weightedChange24h >= 0
                      ? 'text-accent-400 bg-accent-500/10'
                      : 'text-rose-400 bg-rose-500/10'
                  }`}
                >
                  <i className={weightedChange24h >= 0 ? 'ri-arrow-up-line' : 'ri-arrow-down-line'} />
                  {weightedChange24h >= 0 ? '+' : ''}
                  {weightedChange24h.toFixed(2)}% (24h)
                </span>
                <span className="text-xs text-foreground-500">Live REST API Feed</span>
              </div>
            </div>

            <div className="md:col-span-2 grid grid-cols-3 gap-3">
              {[
                { label: 'Spot USDT', val: currentExchangeData.assets.find(a => a.symbol === 'USDT')?.usdValue || '$0.00', sub: 'Available' },
                { label: 'BTC Asset', val: currentExchangeData.assets.find(a => a.symbol === 'BTC')?.usdValue || '$0.00', sub: currentExchangeData.assets.find(a => a.symbol === 'BTC')?.amount || '0 BTC' },
                { label: 'ETH Asset', val: currentExchangeData.assets.find(a => a.symbol === 'ETH')?.usdValue || '$0.00', sub: currentExchangeData.assets.find(a => a.symbol === 'ETH')?.amount || '0 ETH' },
              ].map((s) => (
                <div key={s.label} className="bg-background-200/40 border border-background-300/30 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-foreground-500">{s.label}</p>
                  <p className="text-sm font-bold text-foreground-100 mt-1 tabular-nums">{s.val}</p>
                  <p className="text-[10px] text-foreground-500 mt-0.5 truncate">{s.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Grid: Scrollable Exchange List (Left) + Selected Exchange Live Balances (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Scrollable Allowed Exchanges List (No Logos/Icons, Black/Slate Text, Blue Hover, Link API) */}
          <div className="lg:col-span-5 glass-card p-5 border border-background-200/60 flex flex-col h-[520px]">
            <div className="flex items-center justify-between pb-3 border-b border-background-200/60 mb-3">
              <h3 className="text-sm font-bold text-foreground-100 tracking-tight">Allowed Exchanges</h3>
              <span className="text-[11px] font-semibold text-foreground-500 bg-background-200/50 px-2 py-0.5 rounded-md">
                {ALLOWED_EXCHANGES.length} Platform Exchanges
              </span>
            </div>

            {/* Scrollable List Container */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
              {ALLOWED_EXCHANGES.map((ex) => {
                const connected = isConnected(ex.id);
                const isSelected = activeExchange === ex.id;

                return (
                  <div
                    key={ex.id}
                    onClick={() => setActiveExchange(ex.id)}
                    className={`flex items-center justify-between p-3 rounded-xl transition-all cursor-pointer group ${
                      isSelected
                        ? 'bg-primary-500/10 border border-primary-500/30'
                        : 'bg-background-200/30 hover:bg-background-200/60 border border-transparent'
                    }`}
                  >
                    {/* Simple Exchange Name in Black/Slate Text with Blue Hover (NO LOGO/ICON) */}
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-bold transition-colors text-foreground-200 group-hover:text-blue-500 dark:group-hover:text-blue-400 ${
                          isSelected ? 'text-primary-400 font-extrabold' : ''
                        }`}
                      >
                        {ex.name}
                      </span>
                      {connected ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent-400 bg-accent-500/10 px-2 py-0.5 rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse" />
                          Connected
                        </span>
                      ) : (
                        <span className="text-[10px] text-foreground-500 font-medium">Unlinked</span>
                      )}
                    </div>

                    {/* Link API Action Button */}
                    <button
                      type="button"
                      onClick={(e) => handleOpenLinkApi(ex.id, e)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        connected
                          ? 'bg-background-200 text-foreground-300 hover:text-blue-500 hover:bg-background-300/80'
                          : 'bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white border border-blue-500/20'
                      }`}
                    >
                      {connected ? 'Manage API' : 'Link API'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Live Coins & Wallet Balances for Selected Exchange */}
          <div className="lg:col-span-7 glass-card p-6 border border-background-200/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-background-200/60 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-foreground-50">{selectedExchangeInfo.name} Live Wallet</h2>
                    {isConnected(selectedExchangeInfo.id) ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-accent-500/10 text-accent-400 border border-accent-500/20">
                        API Connected
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-background-200/80 text-foreground-400 border border-background-300/50">
                        Not Linked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-foreground-500 mt-0.5">Real-time asset allocations & live ticker prices</p>
                </div>

                <button
                  onClick={() => handleOpenLinkApi(selectedExchangeInfo.id)}
                  className="text-xs font-bold text-blue-500 hover:text-blue-400 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <i className="ri-link" /> Link API
                </button>
              </div>

              {/* Coin Asset Table */}
              {currentExchangeData.assets.length === 0 ? (
                <div className="py-12 px-4 rounded-xl bg-background-200/20 border border-dashed border-background-300/50 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-primary-500/10 text-primary-400 flex items-center justify-center mx-auto">
                    <i className="ri-wallet-3-line text-base" />
                  </div>
                  <p className="text-sm font-bold text-foreground-200">
                    {isConnected(selectedExchangeInfo.id)
                      ? `Syncing ${selectedExchangeInfo.name} balances...`
                      : `No ${selectedExchangeInfo.name} API Key Linked`}
                  </p>
                  <p className="text-xs text-foreground-500 max-w-sm mx-auto">
                    {isConnected(selectedExchangeInfo.id)
                      ? 'Fetching verified live holdings via REST API.'
                      : `Link your ${selectedExchangeInfo.name} API credentials to view live spot balances and asset breakdown.`}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentExchangeData.assets.map((asset) => (
                    <div
                      key={asset.symbol}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-background-200/30 hover:bg-background-200/60 transition-all border border-background-300/20"
                    >
                      <div className="flex items-center gap-3">
                        <CryptoIcon symbol={asset.symbol} size="md" />
                        <div>
                          <p className="text-xs font-bold text-foreground-100 tracking-tight">{asset.name}</p>
                          <p className="text-[11px] font-semibold text-foreground-400">{asset.amount}</p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-xs font-bold text-foreground-100 tabular-nums">{asset.usdValue}</p>
                        <p className="text-[10px] font-bold text-accent-400 flex items-center justify-end gap-0.5 mt-0.5">
                          <i className="ri-arrow-up-line" /> ${asset.price.toLocaleString()} USD
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Panel Footer */}
            <div className="mt-6 pt-4 border-t border-background-200/60 flex items-center justify-between text-xs">
              <span className="text-foreground-500">Zero latency real-time WebSocket data feed</span>
              <button
                onClick={() => handleOpenLinkApi(selectedExchangeInfo.id)}
                className="font-bold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer flex items-center gap-1"
              >
                Connect Credentials <i className="ri-arrow-right-line" />
              </button>
            </div>
          </div>
        </div>

        {/* Link API Modal */}
        <LinkApiModal
          isOpen={modalOpen}
          initialExchange={targetModalExchange}
          onClose={() => setModalOpen(false)}
          onSuccess={handleModalSuccess}
        />
      </div>
    </AppLayout>
  );
}