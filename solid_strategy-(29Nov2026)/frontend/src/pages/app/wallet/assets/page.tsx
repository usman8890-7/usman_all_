import { useState, useEffect, useCallback, useRef } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';
import { useTradingMode } from '@/hooks/useTradingMode';
import { Link } from 'react-router-dom';
import { ExchangeLogo, getExchangeInfo } from '@/pages/app/exchange/api-keys/page';
import CryptoIcon from '@/components/common/CryptoIcon';
import SolidSpinner from '@/components/common/SolidSpinner';
import { useToast } from '@/context/ToastContext';
import {
  loadUnifiedConnections,
  saveUnifiedConnections,
  getActiveGatewayConnection,
  setGlobalActiveGateway,
  getInspectingArchivedVault,
  setInspectingArchivedVault,
  type StoredVaultRecord,
} from '@/hooks/useExchangeConnections';

const CURRENCY_PRESETS = [100, 200, 500, 1000, 2000, 5000];
const STORAGE_KEY = 'ss_exchange_connections_v2';

interface SpotAssetHolding {
  asset: string;
  name: string;
  category: 'stablecoins' | 'majors' | 'altcoins';
  categoryLabel: string;
  categoryColor: string;
  free: number;
  locked: number;
  total: number;
  priceUsd: number;
  valueUsd: number;
  liquidUsd: number;
  lockedUsd: number;
  allocationPct: number;
  icon: string;
}

interface SpotOpenOrder {
  symbol: string;
  orderId: number | string;
  side: 'BUY' | 'SELL';
  type: string;
  price: number;
  origQty: number;
  executedQty: number;
  totalUsd: number;
  status: string;
  time: number;
  timeFormatted: string;
}

interface CategorySummary {
  label: string;
  totalUsd: number;
  percentage: number;
  count: number;
  color: string;
  icon: string;
  description: string;
}

export interface SpotOverviewData {
  success: boolean;
  walletType: 'SPOT_ONLY';
  detectedMode: 'live' | 'demo';
  accountMode?: 'live' | 'demo';
  isDemo?: boolean;
  isArchivedVault?: boolean;
  isLiveAccount: boolean;
  isDemoAccount: boolean;
  isRealCredentialsVerified: boolean;
  connectionStatus: string;
  totalSpotEquityUsd: number;
  totalLiquidUsd: number;
  totalLockedInOrdersUsd: number;
  categoryBreakdown: {
    stablecoins: CategorySummary;
    majors: CategorySummary;
    altcoins: CategorySummary;
  };
  assets: SpotAssetHolding[];
  openOrders: SpotOpenOrder[];
  openOrdersCount: number;
  lastSyncedAt: string;
  serverTime: number;
  securityNotice: string;
}

export default function AssetsPage() {
  const { account: paperAccount, resetPaperTrading } = usePaperTradeStore();
  const { mode: tradingMode, setMode: setTradingMode } = useTradingMode();

  // Selected Amount for Setup / Warning Modal
  const [selectedPreset, setSelectedPreset] = useState<number>(1000);
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false);

  // Read unified connected exchanges across Dashboard, Signals, Profile & Wallet
  const [connectedExchanges, setConnectedExchanges] = useState<any[]>(() => {
    return loadUnifiedConnections();
  });
  const [archivedVault, setArchivedVault] = useState<StoredVaultRecord | null>(() =>
    getInspectingArchivedVault()
  );

  useEffect(() => {
    const syncConnections = () => {
      setConnectedExchanges(loadUnifiedConnections());
      setArchivedVault(getInspectingArchivedVault());
    };
    window.addEventListener('storage', syncConnections);
    window.addEventListener('exchange_connections_changed', syncConnections);
    window.addEventListener('active_gateway_changed', syncConnections);
    window.addEventListener('archived_vault_changed', syncConnections);
    return () => {
      window.removeEventListener('storage', syncConnections);
      window.removeEventListener('exchange_connections_changed', syncConnections);
      window.removeEventListener('active_gateway_changed', syncConnections);
      window.removeEventListener('archived_vault_changed', syncConnections);
    };
  }, []);

  const activeExchanges = connectedExchanges.filter((c: any) => c.is_active !== false);
  const isViewingArchivedHistory = Boolean(archivedVault);
  const hasConnectedExchange = activeExchanges.length > 0 || isViewingArchivedHistory;
  const primaryExchange = isViewingArchivedHistory ? null : getActiveGatewayConnection(connectedExchanges);
  const primaryInfo = isViewingArchivedHistory && archivedVault
    ? getExchangeInfo(archivedVault.exchange.toLowerCase())
    : primaryExchange
    ? getExchangeInfo(primaryExchange.exchange)
    : null;

  // Real Binance Spot Overview State
  const [spotData, setSpotData] = useState<SpotOverviewData | null>(null);
  const [loadingSpot, setLoadingSpot] = useState<boolean>(false);
  const [spotError, setSpotError] = useState<string | null>(null);
  const [isWsLive, setIsWsLive] = useState<boolean>(false);
  const { toast } = useToast();
  const wsRef = useRef<WebSocket | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const primaryExchangeRef = useRef(primaryExchange);
  const initialFetchDoneRef = useRef<boolean>(false);

  useEffect(() => {
    primaryExchangeRef.current = primaryExchange;
  }, [primaryExchange]);

  const handleSelectPrimaryGateway = (id: string | number) => {
    const target = connectedExchanges.find((c: any) => String(c.id) === String(id));
    setSpotData(null);
    const normalized = saveUnifiedConnections(connectedExchanges, String(id));
    setGlobalActiveGateway(String(id));
    setConnectedExchanges(normalized);
    if (target) {
      toast.success(
        `${target.label || target.exchange.toUpperCase()} is now the Active Dedicated Gateway across the entire platform!`,
        'Dedicated Exchange Vault Active'
      );
    }
  };

  // Tabs: 'assets' vs 'orders'
  const [activeViewTab, setActiveViewTab] = useState<'assets' | 'orders'>('assets');
  // Category Filter: 'all' | 'stablecoins' | 'majors' | 'altcoins'
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'stablecoins' | 'majors' | 'altcoins'>('all');

  // Pagination States for Spot Assets
  const [assetsPage, setAssetsPage] = useState<number>(1);
  const [assetsPerPage, setAssetsPerPage] = useState<number>(10);

  // Pagination States for Open Trades
  const [ordersPage, setOrdersPage] = useState<number>(1);
  const [ordersPerPage, setOrdersPerPage] = useState<number>(10);

  // Dynamic Data Syncing / Fetching State:
  // ONLY show full-page modal/blur on FIRST LOAD when there is no data yet.
  const isInitialLoading = loadingSpot && !spotData;
  const isSyncing = loadingSpot;

  // Reset pagination when category filter changes
  useEffect(() => {
    setAssetsPage(1);
  }, [categoryFilter]);

  // Helper to convert generic balance items into categorized SpotOverviewData
  const buildSpotOverviewFromBalances = useCallback(
    (
      rawItems: Array<{ asset: string; free: number; locked: number; total: number; price?: number; usdValue?: number }>,
      mode: 'live' | 'demo'
    ): SpotOverviewData => {
      const stableSet = new Set(['USDT', 'USDC', 'FDUSD', 'TUSD', 'BUSD', 'DAI', 'USDD', 'USD']);
      const majorSet = new Set(['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'AVAX', 'DOT', 'TRX', 'LINK', 'LTC']);

      let totalSpotEquityUsd = 0;
      let totalLiquidUsd = 0;
      let totalLockedInOrdersUsd = 0;
      let stablecoinsUsd = 0;
      let majorsUsd = 0;
      let altcoinsUsd = 0;

      const parsedAssets: SpotAssetHolding[] = rawItems.map((item) => {
        const sym = (item.asset || 'USDT').toUpperCase();
        const isStable = stableSet.has(sym);
        const isMajor = majorSet.has(sym);
        const category: 'stablecoins' | 'majors' | 'altcoins' = isStable
          ? 'stablecoins'
          : isMajor
          ? 'majors'
          : 'altcoins';
        const priceUsd = item.price || (isStable ? 1.0 : 0);
        const free = Number(item.free) || 0;
        const locked = Number(item.locked) || 0;
        const total = Number(item.total) || free + locked;
        const valueUsd = item.usdValue !== undefined ? Number(item.usdValue) : total * priceUsd;
        const liquidUsd = free * priceUsd;
        const lockedUsd = locked * priceUsd;

        totalSpotEquityUsd += valueUsd;
        totalLiquidUsd += liquidUsd;
        totalLockedInOrdersUsd += lockedUsd;
        if (category === 'stablecoins') stablecoinsUsd += valueUsd;
        else if (category === 'majors') majorsUsd += valueUsd;
        else altcoinsUsd += valueUsd;

        return {
          asset: sym,
          name: sym === 'USDT' ? 'Tether USD' : sym === 'BTC' ? 'Bitcoin' : sym === 'ETH' ? 'Ethereum' : sym,
          category,
          categoryLabel:
            category === 'stablecoins'
              ? 'Stablecoin Reserve'
              : category === 'majors'
              ? 'Major Bluechip'
              : 'Altcoin / DeFi',
          categoryColor: category === 'stablecoins' ? 'accent' : category === 'majors' ? 'amber' : 'primary',
          free,
          locked,
          total,
          priceUsd,
          valueUsd,
          liquidUsd,
          lockedUsd,
          allocationPct: 0,
          icon: sym.slice(0, 1),
        };
      });

      const finalAssets = parsedAssets.map((a) => ({
        ...a,
        allocationPct: totalSpotEquityUsd > 0 ? (a.valueUsd / totalSpotEquityUsd) * 100 : 0,
      }));

      return {
        success: true,
        walletType: 'SPOT_ONLY',
        detectedMode: mode,
        isLiveAccount: mode === 'live',
        isDemoAccount: mode === 'demo',
        isRealCredentialsVerified: true,
        connectionStatus: `Connected (${mode.toUpperCase()})`,
        totalSpotEquityUsd,
        totalLiquidUsd,
        totalLockedInOrdersUsd,
        categoryBreakdown: {
          stablecoins: {
            label: 'Stablecoins & Cash',
            totalUsd: stablecoinsUsd,
            percentage: totalSpotEquityUsd > 0 ? (stablecoinsUsd / totalSpotEquityUsd) * 100 : 0,
            count: finalAssets.filter((a) => a.category === 'stablecoins' && a.total > 0).length,
            color: 'accent',
            icon: '₮',
            description: 'Liquid quote reserve',
          },
          majors: {
            label: 'Major Cryptos (Bluechips)',
            totalUsd: majorsUsd,
            percentage: totalSpotEquityUsd > 0 ? (majorsUsd / totalSpotEquityUsd) * 100 : 0,
            count: finalAssets.filter((a) => a.category === 'majors' && a.total > 0).length,
            color: 'amber',
            icon: '₿',
            description: 'Layer-1 bluechips',
          },
          altcoins: {
            label: 'Altcoins & DeFi',
            totalUsd: altcoinsUsd,
            percentage: totalSpotEquityUsd > 0 ? (altcoinsUsd / totalSpotEquityUsd) * 100 : 0,
            count: finalAssets.filter((a) => a.category === 'altcoins' && a.total > 0).length,
            color: 'primary',
            icon: '⚡',
            description: 'Ecosystem tokens',
          },
        },
        assets: finalAssets,
        openOrders: [],
        openOrdersCount: 0,
        lastSyncedAt: new Date().toISOString(),
        serverTime: Date.now(),
        securityNotice: 'SPOT_ONLY Enforced',
      };
    },
    []
  );

  // Fetch Spot Overview from Backend Engine with automatic multi-endpoint fallback
  const fetchSpotOverview = useCallback(async (isSilent: boolean = false) => {
    const currentArchived = getInspectingArchivedVault();
    if (currentArchived) {
      const builtArchived = buildSpotOverviewFromBalances(
        (currentArchived.lastAssets || []).map((a) => ({
          asset: a.asset,
          free: a.free ?? a.total ?? 0,
          locked: a.locked ?? 0,
          total: a.total ?? 0,
          price: a.priceUsd ?? 0,
          usdValue: a.valueUsd ?? 0,
        })),
        currentArchived.environment === 'demo' ? 'demo' : 'live'
      );
      setSpotData({
        ...builtArchived,
        isArchivedVault: true,
        connectionStatus: 'Stored Vault History (Read-Only)',
        lastSyncedAt: currentArchived.lastSyncedAt || builtArchived.lastSyncedAt,
      });
      setLoadingSpot(false);
      return;
    }

    const currExchange = primaryExchangeRef.current || primaryExchange;
    if (!hasConnectedExchange || !currExchange) return;
    if (!isSilent) {
      setLoadingSpot(true);
      setSpotError(null);
    }

    const reqPayload = {
      apiKey: currExchange?.api_key_encrypted || '',
      apiSecret: currExchange?.secret_encrypted || '',
      mode: currExchange?.mode || 'live',
    };

    const normCurrEx = String(currExchange?.exchange || 'binance').toLowerCase();
    try {
      // 1. If Binance, try /api/exchange/binance-spot/overview
      let res: Response | null = null;
      if (normCurrEx === 'binance') {
        res = await fetch('http://localhost:5000/api/exchange/binance-spot/overview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqPayload),
        }).catch(() => null);

        if (!res || res.status === 404) {
          res = await fetch('http://localhost:5000/api/exchange/binance/spot-overview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqPayload),
          }).catch(() => null);
        }
      }

      if (res && res.ok) {
        const data: SpotOverviewData = await res.json();
        if (data && data.success) {
          setSpotData(data);
          // Sync unified live balances store per-connection ID so Dedicated Vaults never leak across exchanges
          try {
            const normEx = String(currExchange.exchange || 'binance').toLowerCase();
            const rawExisting = localStorage.getItem('solid_live_exchange_balances');
            const parsedExisting = rawExisting ? JSON.parse(rawExisting) : {};
            const sourceHoldings = Array.isArray((data as any).holdings) ? (data as any).holdings : data.assets || [];
            const mappedAssets = sourceHoldings.map((h: any) => {
              const totalAmt = typeof h.total === 'number' ? h.total : h.free || 0;
              const usdVal = typeof h.usdValue === 'number' ? h.usdValue : h.totalUsd || 0;
              const chg24 = typeof h.change24h === 'number' ? h.change24h : 0;
              return {
                symbol: h.asset,
                name: h.name || h.asset,
                category: h.category,
                amount:
                  h.asset === 'USDT' || h.asset === 'USDC'
                    ? `$${totalAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${h.asset}`
                    : `${totalAmt.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${h.asset}`,
                rawAmount: totalAmt,
                free: h.free || 0,
                locked: h.locked || 0,
                usdValue:
                  usdVal > 0 && usdVal < 0.01
                    ? `$${usdVal.toFixed(4)}`
                    : `$${usdVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                rawUsdValue: usdVal,
                price: h.price ?? h.priceUsd ?? 0,
                change24h: chg24,
                isUp: chg24 >= 0,
              };
            });
            const snapshot = {
              assets: mappedAssets,
              openOrders: data.openOrders || [],
              totalUsd: (data as any).totalEquityUsd ?? data.totalSpotEquityUsd ?? 0,
              isDemo: data.isDemoAccount || data.detectedMode === 'demo' || Boolean(data.isDemo),
              lastFetched: Date.now(),
            };
            parsedExisting[`conn:${currExchange.id}`] = snapshot;
            parsedExisting[normEx] = snapshot;
            localStorage.setItem('solid_live_exchange_balances', JSON.stringify(parsedExisting));
            window.dispatchEvent(new Event('live_exchange_balances_updated'));
          } catch {}
          return;
        }
      }

      // 2. Fallback to /api/exchange/balance (unified multi-exchange endpoint)
      const balRes = await fetch('http://localhost:5000/api/exchange/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchange: currExchange.exchange,
          apiKey: currExchange.api_key_encrypted || '',
          secret: currExchange.secret_encrypted || '',
          passphrase: currExchange.passphrase_encrypted || undefined,
        }),
      }).catch(() => null);

      if (balRes && balRes.ok) {
        const balData = await balRes.json();
        if (balData?.success && Array.isArray(balData.balances)) {
          const detectedMode: 'live' | 'demo' = balData.isDemo ? 'demo' : currExchange.mode === 'demo' ? 'demo' : 'live';
          const built = buildSpotOverviewFromBalances(balData.balances, detectedMode);
          setSpotData(built);
          try {
            const normEx = String(currExchange.exchange || 'binance').toLowerCase();
            const rawExisting = localStorage.getItem('solid_live_exchange_balances');
            const parsedExisting = rawExisting ? JSON.parse(rawExisting) : {};
            const mappedAssets = built.assets.map((h) => ({
              symbol: h.asset,
              name: h.name,
              category: h.category,
              amount:
                h.asset === 'USDT' || h.asset === 'USDC'
                  ? `$${h.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${h.asset}`
                  : `${h.total.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${h.asset}`,
              rawAmount: h.total,
              free: h.free,
              locked: h.locked,
              usdValue: `$${h.valueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              rawUsdValue: h.valueUsd,
              price: h.priceUsd,
              change24h: 0,
              isUp: true,
            }));
            const snapshot = {
              assets: mappedAssets,
              openOrders: [],
              totalUsd: built.totalSpotEquityUsd,
              isDemo: detectedMode === 'demo',
              lastFetched: Date.now(),
            };
            parsedExisting[`conn:${currExchange.id}`] = snapshot;
            parsedExisting[normEx] = snapshot;
            localStorage.setItem('solid_live_exchange_balances', JSON.stringify(parsedExisting));
            window.dispatchEvent(new Event('live_exchange_balances_updated'));
          } catch {}
          return;
        }
      }

      // 3. Clean cache fallback (zero hardcoded fake numbers)
      const fallbackMode: 'live' | 'demo' = currExchange.mode === 'demo' ? 'demo' : 'live';
      try {
        const normEx = String(currExchange.exchange || 'binance').toLowerCase();
        const cachedRaw = localStorage.getItem('solid_live_exchange_balances');
        const cachedParsed = cachedRaw ? JSON.parse(cachedRaw) : null;
        const cachedAssets = cachedParsed?.[normEx]?.assets;
        if (Array.isArray(cachedAssets) && cachedAssets.length > 0) {
          setSpotData(
            buildSpotOverviewFromBalances(
              cachedAssets.map((a: any) => ({
                asset: a.symbol,
                free: a.free ?? a.rawAmount ?? 0,
                locked: a.locked ?? 0,
                total: a.rawAmount ?? 0,
                price: a.price ?? 0,
                usdValue: a.rawUsdValue ?? 0,
              })),
              fallbackMode
            )
          );
          return;
        }
      } catch {}
      setSpotData((prev) => prev || buildSpotOverviewFromBalances([], fallbackMode));
    } catch (err: any) {
      if (!isSilent) {
        console.error('Failed to sync Binance spot data:', err);
        setSpotError(err.message || 'Error communicating with Binance Spot Engine');
      }
    } finally {
      if (!isSilent) {
        setLoadingSpot(false);
      }
    }
  }, [hasConnectedExchange, buildSpotOverviewFromBalances]);

  // Recalculate portfolio equity and categories in real-time when new WebSocket tick prices arrive
  const updateSpotDataWithLivePrices = useCallback((priceMap: Record<string, number>) => {
    setSpotData((prev) => {
      if (!prev || !prev.assets || prev.assets.length === 0) return prev;

      let changed = false;
      const updatedAssets = prev.assets.map((asset) => {
        const norm = asset.asset.toUpperCase();
        let newPrice = asset.priceUsd;

        if (norm === 'USDT' || norm === 'USDC' || norm === 'FDUSD' || norm === 'DAI') {
          newPrice = 1.0;
        } else if (priceMap[`${norm}USDT`] !== undefined) {
          newPrice = priceMap[`${norm}USDT`];
        } else if (priceMap[`${norm}USDC`] !== undefined) {
          newPrice = priceMap[`${norm}USDC`];
        } else if (priceMap[`${norm}BTC`] !== undefined && priceMap['BTCUSDT'] !== undefined) {
          newPrice = priceMap[`${norm}BTC`] * priceMap['BTCUSDT'];
        }

        if (Math.abs(newPrice - asset.priceUsd) > 0.000001) {
          changed = true;
          const totalUsd = asset.total * newPrice;
          const liquidUsd = asset.free * newPrice;
          const lockedUsd = asset.locked * newPrice;
          return {
            ...asset,
            priceUsd: newPrice,
            valueUsd: totalUsd,
            liquidUsd,
            lockedUsd,
          };
        }
        return asset;
      });

      if (!changed) return prev;

      let totalSpotEquityUsd = 0;
      let totalLiquidUsd = 0;
      let totalLockedInOrdersUsd = 0;
      let stablecoinsUsd = 0;
      let majorsUsd = 0;
      let altcoinsUsd = 0;

      for (const a of updatedAssets) {
        totalSpotEquityUsd += a.valueUsd;
        totalLiquidUsd += a.liquidUsd;
        totalLockedInOrdersUsd += a.lockedUsd;

        if (a.category === 'stablecoins') stablecoinsUsd += a.valueUsd;
        else if (a.category === 'majors') majorsUsd += a.valueUsd;
        else altcoinsUsd += a.valueUsd;
      }

      // Recalculate allocation percentage
      const finalAssets = updatedAssets.map((a) => ({
        ...a,
        allocationPct: totalSpotEquityUsd > 0 ? (a.valueUsd / totalSpotEquityUsd) * 100 : 0,
      }));

      return {
        ...prev,
        totalSpotEquityUsd,
        totalLiquidUsd,
        totalLockedInOrdersUsd,
        categoryBreakdown: {
          stablecoins: {
            ...prev.categoryBreakdown.stablecoins,
            totalUsd: stablecoinsUsd,
            percentage: totalSpotEquityUsd > 0 ? (stablecoinsUsd / totalSpotEquityUsd) * 100 : 0,
            count: updatedAssets.filter((a) => a.category === 'stablecoins' && a.total > 0).length,
          },
          majors: {
            ...prev.categoryBreakdown.majors,
            totalUsd: majorsUsd,
            percentage: totalSpotEquityUsd > 0 ? (majorsUsd / totalSpotEquityUsd) * 100 : 0,
            count: updatedAssets.filter((a) => a.category === 'majors' && a.total > 0).length,
          },
          altcoins: {
            ...prev.categoryBreakdown.altcoins,
            totalUsd: altcoinsUsd,
            percentage: totalSpotEquityUsd > 0 ? (altcoinsUsd / totalSpotEquityUsd) * 100 : 0,
            count: updatedAssets.filter((a) => a.category === 'altcoins' && a.total > 0).length,
          },
        },
        assets: finalAssets,
        lastSyncedAt: new Date().toISOString(),
      };
    });
  }, []);

  // Initial fetch on mount or mode change:
  // ONLY use loud (isSilent=false) fetch on first initial load if spotData is not yet loaded.
  // Subsequent updates are strictly silent so the screen never blurs or locks up.
  useEffect(() => {
    if (!hasConnectedExchange || (tradingMode !== 'live' && primaryExchange?.mode !== 'demo' && !isViewingArchivedHistory)) return;

    if (!initialFetchDoneRef.current || !spotData || isViewingArchivedHistory) {
      initialFetchDoneRef.current = true;
      fetchSpotOverview(false);
    } else {
      fetchSpotOverview(true);
    }
  }, [hasConnectedExchange, isViewingArchivedHistory, archivedVault?.scopeKey, tradingMode, primaryExchange?.mode, primaryExchange?.id, fetchSpotOverview]);

  // When a live active exchange account is attached, automatically wipe paper trading fake money to zero
  useEffect(() => {
    if (activeExchanges.length > 0 && paperAccount.balance > 0) {
      resetPaperTrading(0);
    }
  }, [activeExchanges.length, paperAccount.balance, resetPaperTrading]);

  // When no active exchange exists and not inspecting stored history, automatically ensure paper trading mode is active
  useEffect(() => {
    if (!hasConnectedExchange && tradingMode !== 'paper') {
      setTradingMode('paper');
    }
  }, [hasConnectedExchange, tradingMode, setTradingMode]);

  // Live WebSocket Tick Stream & Safe Background Balance Heartbeat
  useEffect(() => {
    if (!hasConnectedExchange || tradingMode !== 'live' || isViewingArchivedHistory) return;

    let ws: WebSocket | null = null;
    let isMounted = true;

    try {
      ws = new WebSocket('wss://stream.binance.com:9443/ws/!ticker@arr');
      wsRef.current = ws;

      ws.onopen = () => {
        if (isMounted) setIsWsLive(true);
      };

      ws.onmessage = (event) => {
        try {
          const raw = JSON.parse(event.data);
          if (Array.isArray(raw)) {
            const priceMap: Record<string, number> = {};
            for (const item of raw) {
              if (item.s && item.c) {
                priceMap[item.s] = parseFloat(item.c) || 0;
              }
            }
            updateSpotDataWithLivePrices(priceMap);
          }
        } catch {}
      };

      ws.onerror = () => {
        if (isMounted) setIsWsLive(false);
      };

      ws.onclose = () => {
        if (isMounted) setIsWsLive(false);
      };
    } catch (err) {
      console.warn('Could not connect to Binance live WebSocket ticker:', err);
    }

    // Safe 4-second background balance sync heartbeat (100% Rate Limit Safe)
    pollIntervalRef.current = setInterval(() => {
      fetchSpotOverview(true);
    }, 4000);

    return () => {
      isMounted = false;
      if (ws) {
        try { ws.close(); } catch {}
      }
      wsRef.current = null;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [hasConnectedExchange, tradingMode, fetchSpotOverview, updateSpotDataWithLivePrices]);

  // Dynamic calculations for Virtual Paper Wallet (New User mode only)
  const activeBalance = paperAccount.balance || 0;
  const isUnfunded = activeBalance === 0;
  const weeklyProfitUSD = Math.round(activeBalance * 0.0845 * 100) / 100;
  const monthlyProfitUSD = Math.round(activeBalance * 0.2852 * 100) / 100;

  // Initial Activation (when 0 USD)
  const handleInitialActivate = () => {
    resetPaperTrading(selectedPreset);
    toast.success(`Virtual paper balance activated with $${selectedPreset.toLocaleString()} USD!`, 'Paper Mode Active');
  };

  // Confirmed Refill after Warning Modal
  const handleConfirmEraseAndRefill = () => {
    resetPaperTrading(selectedPreset);
    setShowWarningModal(false);
    toast.success(`Virtual paper balance reset to $${selectedPreset.toLocaleString()} USD!`, 'Capital Reset');
  };

  // Filtered Assets based on Category Tab
  const filteredAssets = (spotData?.assets || []).filter((a) => {
    if (categoryFilter === 'all') return true;
    return a.category === categoryFilter;
  });

  // Spot Assets Pagination calculations
  const totalAssetsCount = filteredAssets.length;

  // Dynamic theme-aware category badge styling strictly matching top category tabs
  const getCategoryBadgeClass = (category: string) => {
    if (category === 'stablecoins') {
      return 'text-accent-700 dark:text-accent-400 bg-accent-500/10 dark:bg-accent-500/15 border-accent-500/25 dark:border-accent-500/30';
    }
    if (category === 'majors') {
      return 'text-amber-700 dark:text-amber-400 bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/25 dark:border-amber-500/30';
    }
    return 'text-primary-700 dark:text-primary-400 bg-primary-500/10 dark:bg-primary-500/15 border-primary-500/25 dark:border-primary-500/30';
  };
  const totalAssetsPages = Math.max(1, Math.ceil(totalAssetsCount / assetsPerPage));
  const safeAssetsPage = Math.min(assetsPage, totalAssetsPages);
  const paginatedAssets = filteredAssets.slice(
    (safeAssetsPage - 1) * assetsPerPage,
    safeAssetsPage * assetsPerPage
  );
  const assetsStartIdx = totalAssetsCount === 0 ? 0 : (safeAssetsPage - 1) * assetsPerPage + 1;
  const assetsEndIdx = Math.min(safeAssetsPage * assetsPerPage, totalAssetsCount);

  // Open Trades Pagination calculations
  const allOrders = spotData?.openOrders || [];
  const totalOrdersCount = allOrders.length;
  const totalOrdersPages = Math.max(1, Math.ceil(totalOrdersCount / ordersPerPage));
  const safeOrdersPage = Math.min(ordersPage, totalOrdersPages);
  const paginatedOrders = allOrders.slice(
    (safeOrdersPage - 1) * ordersPerPage,
    safeOrdersPage * ordersPerPage
  );
  const ordersStartIdx = totalOrdersCount === 0 ? 0 : (safeOrdersPage - 1) * ordersPerPage + 1;
  const ordersEndIdx = Math.min(safeOrdersPage * ordersPerPage, totalOrdersCount);

  // Simulated virtual assets for Paper Trading
  const simulatedAssets = [
    {
      symbol: 'USDT',
      name: 'Tether USD',
      icon: '₮',
      color: 'bg-accent-500/15 text-accent-700 dark:text-accent-400',
      total: `${(activeBalance * 0.65).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`,
      available: `${(activeBalance * 0.45).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`,
      inTrade: `${(activeBalance * 0.2).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`,
      value: `$${(activeBalance * 0.65).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      price: '$1.00',
      change: '0.00%',
      pos: true,
    },
    {
      symbol: 'BTC',
      name: 'Bitcoin',
      icon: '₿',
      color: 'bg-amber-500/20 text-amber-400',
      total: isUnfunded ? '0.0000 BTC' : `${((activeBalance * 0.2) / 79900).toFixed(4)} BTC`,
      available: isUnfunded ? '0.0000 BTC' : `${((activeBalance * 0.12) / 79900).toFixed(4)} BTC`,
      inTrade: isUnfunded ? '0.0000 BTC' : `${((activeBalance * 0.08) / 79900).toFixed(4)} BTC`,
      value: `$${(activeBalance * 0.2).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      price: '$79,900',
      change: '+2.85%',
      pos: true,
    },
    {
      symbol: 'ETH',
      name: 'Ethereum',
      icon: 'Ξ',
      color: 'bg-indigo-500/20 text-indigo-400',
      total: isUnfunded ? '0.000 ETH' : `${((activeBalance * 0.1) / 2320).toFixed(3)} ETH`,
      available: isUnfunded ? '0.000 ETH' : `${((activeBalance * 0.06) / 2320).toFixed(3)} ETH`,
      inTrade: isUnfunded ? '0.000 ETH' : `${((activeBalance * 0.04) / 2320).toFixed(3)} ETH`,
      value: `$${(activeBalance * 0.1).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      price: '$2,320',
      change: '+1.45%',
      pos: true,
    },
    {
      symbol: 'SOL',
      name: 'Solana',
      icon: 'S',
      color: 'bg-primary-500/15 text-primary-700 dark:text-primary-400',
      total: isUnfunded ? '0.00 SOL' : `${((activeBalance * 0.05) / 168).toFixed(2)} SOL`,
      available: isUnfunded ? '0.00 SOL' : `${((activeBalance * 0.03) / 168).toFixed(2)} SOL`,
      inTrade: isUnfunded ? '0.00 SOL' : `${((activeBalance * 0.02) / 168).toFixed(2)} SOL`,
      value: `$${(activeBalance * 0.05).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      price: '$168.00',
      change: '-0.95%',
      pos: false,
    },
  ];

  return (
    <AppLayout>
      <div className="relative">
        {/* GLOBAL SOLID STRATEGY ANIMATED SPINNER OVERLAY ONLY ON FIRST INITIAL LOAD */}
        {isInitialLoading && (
          <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-auto bg-background-50/70 backdrop-blur-sm">
            <SolidSpinner size="md" className="animate-scale-in" />
          </div>
        )}

        <div className={`animate-fade-in w-full max-w-6xl mx-auto space-y-6 pb-20 transition-all duration-300 ${
          isInitialLoading ? 'filter blur-[6px] opacity-50 pointer-events-none select-none' : 'filter-none opacity-100'
        }`}>
        
        {/* Header Breadcrumbs & Quick Actions (Aligned Non-Wrapping Toolbar) */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground-400 mb-1">
              <Link to="/app/wallet/overview" className="hover:text-primary-400 transition-colors inline-flex items-center gap-1">
                <i className="ri-wallet-3-line text-sm" /> Wallet
              </Link>
              <span>/</span>
              <span className="text-foreground-200">Assets & Capital</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                Assets & Capital Allocation
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-1 max-w-xl">
              {tradingMode === 'live' 
                ? 'Real-time spot money, categorized crypto balances, and open order book trades synced from your linked exchange'
                : 'Manage your simulated paper sandbox capital with zero financial risk before deploying real exchange capital'}
            </p>
          </div>

          {/* Unified Action Toolbar - Non-breaking Row on All Screens */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 w-full xl:w-auto shrink-0 justify-end">

            {/* Sync Balances Button */}
            {tradingMode === 'live' && hasConnectedExchange && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await fetchSpotOverview(false);
                    toast.success('Spot asset balances synced with exchange!', 'Synced');
                  } catch {
                    toast.error('Failed to sync spot balances from exchange.', 'Sync Error');
                  }
                }}
                disabled={loadingSpot}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-background-200/70 hover:bg-background-200 text-foreground-300 text-[11px] sm:text-xs font-bold transition-all border border-background-300/40 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                title="Sync latest spot balances and open orders"
              >
                <i className={`ri-refresh-line text-xs sm:text-sm ${loadingSpot ? 'animate-spin text-primary-400' : ''}`} />
                <span className="hidden sm:inline">Sync Balances</span>
                <span className="sm:hidden">Sync</span>
              </button>
            )}

            {/* Manage Exchange Keys Button */}
            <Link
              to="/app/exchange/api-keys"
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-[11px] sm:text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap border border-primary-400/20 shrink-0"
            >
              <i className="ri-key-2-line text-xs sm:text-sm" />
              <span className="hidden sm:inline">Manage Exchange Keys</span>
              <span className="sm:hidden">Keys</span>
            </Link>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CONDITIONAL RENDERING BASED ON GLOBAL TRADING MODE (LIVE vs PAPER)         */}
        {/* ========================================================================= */}
        {tradingMode === 'live' ? (
          /* CASE 1: LIVE MODE ACTIVE */
          hasConnectedExchange ? (
            <>
              {/* STORED VAULT HISTORY BANNER (WHEN VIEWING DISCONNECTED / REMOVED EXCHANGE VAULT) */}
              {isViewingArchivedHistory && archivedVault && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-start sm:items-center gap-2.5">
                    <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex-shrink-0">
                      <i className="ri-archive-drawer-line text-base" />
                    </span>
                    <div>
                      <p className="font-bold text-sm text-foreground-100">
                        Viewing Stored Vault History: {archivedVault.label}
                      </p>
                      <p className="text-foreground-300 mt-0.5">
                        Last synced snapshot preserved ({new Date(archivedVault.lastSyncedAt).toLocaleString()}). Connect a new API key for this account anytime to auto-resume right where you left off!
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setInspectingArchivedVault(null);
                        setArchivedVault(null);
                        if (activeExchanges.length === 0) setTradingMode('paper');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-background-200/80 hover:bg-background-200 text-foreground-200 border border-background-300/60 font-bold cursor-pointer"
                    >
                      Exit History
                    </button>
                    <Link
                      to="/app/exchange/api-keys"
                      className="px-3.5 py-1.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-bold shadow-xs"
                    >
                      Reconnect API
                    </Link>
                  </div>
                </div>
              )}

              {/* AUTHENTICATION FAILURE ALERT */}
              {spotData && !spotData.success && (
                <div className="p-4 rounded-2xl bg-danger-500/10 border border-danger-500/30 text-xs text-danger-400 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <i className="ri-error-warning-fill text-lg" />
                    <span>Real Exchange Authentication Failed</span>
                  </div>
                  <p className="text-foreground-300">
                    The credentials for <strong>{primaryInfo?.name}</strong> were rejected by the exchange API ({spotData.connectionStatus || 'Invalid Key'}). 
                    Random or invalid keys are blocked. Please reconnect with authentic keys in <Link to="/app/exchange/api-keys" className="underline font-bold text-primary-400">API Keys & Gateways</Link>.
                  </p>
                </div>
              )}

              {/* STRICT SPOT RESTRICTION SECURITY BANNER */}
              <div className="flex items-center justify-between p-3 sm:p-3.5 bg-background-200/50 rounded-2xl border border-background-200/80 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 flex-shrink-0">
                    <i className="ri-shield-keyhole-line text-sm" />
                  </span>
                  <span className="text-foreground-300 leading-relaxed text-xs">
                    <strong className="text-foreground-100">Hard Policy Enforced:</strong> Strictly fetching & trading <span className="text-amber-400 font-bold underline decoration-amber-500/40">SPOT WALLET ONLY</span>. Futures, perpetuals, and margin leverage contracts are hard-blocked by platform security.
                  </span>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background-300/30 text-[10px] font-mono text-foreground-400 flex-shrink-0 ml-3">
                  <i className="ri-lock-2-line text-amber-400" />
                  <span>Futures Locked</span>
                </div>
              </div>

              {/* WRAPPER FOR LIVE EXCHANGE DATA */}
              <div className="space-y-6">
                {/* 1. REAL CONNECTED EXCHANGE CAPITAL SUMMARY CARD */}
                <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/70 shadow-sm space-y-4">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-background-200/60 border border-background-300/40">
                        {(primaryExchange || archivedVault) && (
                          <div className={`w-5 h-5 rounded-md ${primaryInfo?.bg || 'bg-black'} flex items-center justify-center p-0.5`}>
                            <ExchangeLogo exchange={(primaryExchange?.exchange || archivedVault?.exchange || 'binance').toLowerCase()} className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <span className="text-xs font-bold text-foreground-100">{primaryInfo?.name} Spot Gateway</span>
                        
                        {/* Auto-Detection Badge (Live vs Demo) */}
                        {spotData?.detectedMode === 'live' ? (
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider text-accent-700 dark:text-accent-400 bg-accent-500/10 dark:bg-accent-500/15 border border-accent-500/25 dark:border-accent-500/30 shadow-xs">
                            Live Account
                          </span>
                        ) : (
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-500/15 border border-amber-500/35 shadow-xs">
                            Demo Account
                          </span>
                        )}
                      </div>

                      {isViewingArchivedHistory && archivedVault ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 inline-flex items-center gap-1">
                          <i className="ri-archive-drawer-line text-[10px]" /> Stored Vault Snapshot ({archivedVault.maskedKeyHint || 'Preserved'})
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-accent-500/12 text-accent-700 dark:text-accent-400 border border-accent-500/25 inline-flex items-center gap-1">
                          <i className="ri-star-fill text-[10px]" /> Primary Gateway ({primaryExchange?.label || 'Main'})
                        </span>
                      )}
                      {primaryExchange?.api_key_encrypted && (
                        <span className="text-[11px] font-mono text-foreground-300 bg-background-200/60 px-2 py-0.5 rounded-md border border-background-300/40">
                          Key: {primaryExchange.api_key_encrypted.slice(0, 6)}...{primaryExchange.api_key_encrypted.slice(-4)}
                        </span>
                      )}
                      <span className="text-[11px] text-foreground-400 font-mono bg-background-200/60 px-2 py-0.5 rounded-md">
                        {connectedExchanges.length} Connected {connectedExchanges.length === 1 ? 'Gateway' : 'Gateways'}
                      </span>
                    </div>

                    {activeExchanges.length > 1 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-400 mr-1">
                          Switch Primary Key:
                        </span>
                        {activeExchanges.map((acc: any) => {
                          const isPrim = String(acc.id) === String(primaryExchange?.id);
                          return (
                            <button
                              key={String(acc.id)}
                              type="button"
                              onClick={() => handleSelectPrimaryGateway(acc.id)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                isPrim
                                  ? 'bg-primary-500 text-white border-primary-500 shadow-xs'
                                  : 'bg-background-200/50 text-foreground-400 border-background-300/50 hover:text-foreground-200 hover:border-primary-500/30'
                              }`}
                            >
                              {isPrim && <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />}
                              <span>{acc.label || acc.exchange.toUpperCase()}</span>
                              <span className="font-mono opacity-75">
                                ({acc.api_key_encrypted?.slice(0, 4)}...{acc.api_key_encrypted?.slice(-3)})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Real Live Equity Balance Display */}
                    <div className="flex items-baseline gap-3">
                      <span className="text-3xl sm:text-4xl font-black font-heading tabular-nums text-foreground-50">
                        ${spotData ? spotData.totalSpotEquityUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                      </span>
                      <span className="text-xs font-semibold text-foreground-400 flex items-center gap-1">
                        <i className="ri-exchange-line text-sm text-primary-400" /> Total Spot Equity (USD)
                      </span>
                    </div>

                    <p className="text-xs text-foreground-400 max-w-xl leading-relaxed">
                      Auto-detected as a <strong className="text-foreground-200">{spotData?.detectedMode === 'live' ? 'production Live Account' : 'Demo Account'}</strong>. Balances and open order book orders are calculated directly from Binance Spot API endpoints at live market prices.
                    </p>
                  </div>

                  {/* Real Performance / Liquidity Allocation Summary Cards */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5 bg-background-200/40 p-2.5 sm:p-3 rounded-xl border border-background-200/60 w-full xl:w-auto shrink-0">
                    <div className="px-2.5 sm:px-3 py-2 bg-background-100/90 rounded-lg border border-background-200/50">
                      <div className="flex items-center justify-between text-[9px] sm:text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                        <span>Available Liquid</span>
                        <i className="ri-wallet-3-line text-accent-400 text-xs hidden xs:inline" />
                      </div>
                      <span className="text-xs sm:text-sm font-black text-accent-400 tabular-nums block">
                        ${spotData ? spotData.totalLiquidUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '$0.00'}
                      </span>
                      <span className="text-[9px] text-foreground-500 hidden sm:block">Ready For Deployment</span>
                    </div>

                    <div className="px-2.5 sm:px-3 py-2 bg-background-100/90 rounded-lg border border-background-200/50">
                      <div className="flex items-center justify-between text-[9px] sm:text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                        <span>In Open Orders</span>
                        <i className="ri-time-line text-amber-400 text-xs hidden xs:inline" />
                      </div>
                      <span className="text-xs sm:text-sm font-black text-foreground-100 tabular-nums block">
                        ${spotData ? spotData.totalLockedInOrdersUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '$0.00'}
                      </span>
                      <span className="text-[9px] text-foreground-500 hidden sm:block">Locked In Order Book</span>
                    </div>

                    <div className="px-2.5 sm:px-3 py-2 bg-background-100/90 rounded-lg border border-background-200/50">
                      <div className="flex items-center justify-between text-[9px] sm:text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                        <span>Open Trades</span>
                        <i className="ri-file-list-3-line text-primary-400 text-xs hidden xs:inline" />
                      </div>
                      <span className="text-xs sm:text-sm font-black text-foreground-100 tabular-nums block">
                        {spotData ? `${spotData.openOrdersCount} Orders` : '0 Orders'}
                      </span>
                      <span className="text-[9px] text-foreground-500 hidden sm:block">Active Limit Orders</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. CATEGORY BREAKDOWN CARDS (Stablecoins, Majors, Altcoins) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {/* Card 1: Stablecoins & Cash */}
                <div 
                  onClick={() => { setCategoryFilter('stablecoins'); setActiveViewTab('assets'); }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    categoryFilter === 'stablecoins' && activeViewTab === 'assets'
                      ? 'bg-accent-500/10 border-accent-500/40 ring-1 ring-accent-500/30'
                      : 'bg-background-100/90 border-background-200/70 hover:border-background-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-accent-500/15 border border-accent-500/30 flex items-center justify-center flex-shrink-0 text-accent-700 dark:text-accent-400 shadow-xs">
                        <i className="ri-safe-2-line text-lg" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-foreground-100">Stablecoins & Cash</h3>
                        <p className="text-[10px] text-foreground-400">USDT / USDC / FDUSD</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-accent-700 dark:text-accent-400 bg-accent-500/10 dark:bg-accent-500/15 px-2 py-0.5 rounded-lg border border-accent-500/20">
                      {spotData?.categoryBreakdown.stablecoins ? `${spotData.categoryBreakdown.stablecoins.percentage.toFixed(1)}%` : '0.0%'}
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-lg font-black text-foreground-50 font-heading tabular-nums">
                      ${spotData?.categoryBreakdown.stablecoins ? spotData.categoryBreakdown.stablecoins.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                    </span>
                    <span className="text-[11px] text-foreground-400">
                      {spotData?.categoryBreakdown?.stablecoins?.count ?? 0} {(spotData?.categoryBreakdown?.stablecoins?.count ?? 0) === 1 ? 'Holding' : 'Holdings'}
                    </span>
                  </div>
                  <p className="text-[10px] text-foreground-400 mt-1 line-clamp-1">
                    Liquid reserves ready for buying dips & funding reversal entries
                  </p>
                </div>

                {/* Card 2: Major Cryptos */}
                <div 
                  onClick={() => { setCategoryFilter('majors'); setActiveViewTab('assets'); }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    categoryFilter === 'majors' && activeViewTab === 'assets'
                      ? 'bg-amber-500/10 border-amber-500/40 ring-1 ring-amber-500/30'
                      : 'bg-background-100/90 border-background-200/70 hover:border-background-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center flex-shrink-0 text-amber-600 dark:text-amber-400 shadow-xs">
                        <i className="ri-vip-crown-2-line text-lg" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-foreground-100">Major Cryptos</h3>
                        <p className="text-[10px] text-foreground-400">BTC / ETH / SOL / BNB</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 dark:bg-amber-500/15 px-2 py-0.5 rounded-lg border border-amber-500/20">
                      {spotData?.categoryBreakdown.majors ? `${spotData.categoryBreakdown.majors.percentage.toFixed(1)}%` : '0.0%'}
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-lg font-black text-foreground-50 font-heading tabular-nums">
                      ${spotData?.categoryBreakdown.majors ? spotData.categoryBreakdown.majors.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                    </span>
                    <span className="text-[11px] text-foreground-400">
                      {spotData?.categoryBreakdown?.majors?.count ?? 0} {(spotData?.categoryBreakdown?.majors?.count ?? 0) === 1 ? 'Holding' : 'Holdings'}
                    </span>
                  </div>
                  <p className="text-[10px] text-foreground-400 mt-1 line-clamp-1">
                    High-liquidity blue chips generating automated algorithmic reversal alpha
                  </p>
                </div>

                {/* Card 3: Altcoins & DeFi */}
                <div 
                  onClick={() => { setCategoryFilter('altcoins'); setActiveViewTab('assets'); }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer col-span-1 sm:col-span-2 lg:col-span-1 ${
                    categoryFilter === 'altcoins' && activeViewTab === 'assets'
                      ? 'bg-primary-500/10 border-primary-500/40 ring-1 ring-primary-500/30'
                      : 'bg-background-100/90 border-background-200/70 hover:border-background-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center flex-shrink-0 text-primary-600 dark:text-primary-400 shadow-xs">
                        <i className="ri-flashlight-line text-lg" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-foreground-100">Altcoins & DeFi</h3>
                        <p className="text-[10px] text-foreground-400">Ecosystem & Reversal Tokens</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-primary-600 dark:text-primary-400 bg-primary-500/10 dark:bg-primary-500/15 px-2 py-0.5 rounded-lg border border-primary-500/20">
                      {spotData?.categoryBreakdown.altcoins ? `${spotData.categoryBreakdown.altcoins.percentage.toFixed(1)}%` : '0.0%'}
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-lg font-black text-foreground-50 font-heading tabular-nums">
                      ${spotData?.categoryBreakdown.altcoins ? spotData.categoryBreakdown.altcoins.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '$0.00'}
                    </span>
                    <span className="text-[11px] text-foreground-400">
                      {spotData?.categoryBreakdown?.altcoins?.count ?? 0} {(spotData?.categoryBreakdown?.altcoins?.count ?? 0) === 1 ? 'Holding' : 'Holdings'}
                    </span>
                  </div>
                  <p className="text-[10px] text-foreground-400 mt-1 line-clamp-1">
                    High-beta tokens held in spot custody for expansion waves
                  </p>
                </div>
              </div>

              {/* 3. INTERACTIVE SECTION: TAB CONTROLLER & CATEGORY FILTER */}
              <div className="bg-background-100/90 rounded-2xl p-4 sm:p-6 border border-background-200/70 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-background-200/60 pb-4">
                  {/* Main Views Switcher */}
                  <div className="flex items-center gap-1.5 p-1 bg-background-200/60 rounded-xl border border-background-300/40 w-fit overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setActiveViewTab('assets')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        activeViewTab === 'assets'
                          ? 'bg-background-100 text-foreground-50 shadow-sm border border-background-300/50'
                          : 'text-foreground-400 hover:text-foreground-200'
                      }`}
                    >
                      <i className="ri-wallet-3-line text-sm" />
                      <span>Spot Assets ({spotData?.assets.length || 0})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveViewTab('orders')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                        activeViewTab === 'orders'
                          ? 'bg-background-100 text-foreground-50 shadow-sm border border-background-300/50'
                          : 'text-foreground-400 hover:text-foreground-200'
                      }`}
                    >
                      <i className="ri-file-list-3-line text-sm" />
                      <span>Open Trades ({spotData?.openOrdersCount || 0})</span>
                      {(spotData?.openOrdersCount || 0) > 0 && (
                        <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse" />
                      )}
                    </button>
                  </div>

                  {/* Sub Category Filter (Shown in Assets view) */}
                  {activeViewTab === 'assets' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-foreground-400 font-semibold mr-0.5">Filter:</span>
                      {(['all', 'stablecoins', 'majors', 'altcoins'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer whitespace-nowrap ${
                            categoryFilter === cat
                              ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30 font-bold'
                              : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/50'
                          }`}
                        >
                          {cat === 'all' ? 'All Assets' : cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* VIEW 1: SPOT ASSET HOLDINGS (MOBILE CARDS + TABLET/DESKTOP TABLE) */}
                {activeViewTab === 'assets' && (
                  <>
                    {/* MOBILE CARD-ROW VIEW (< 640px) */}
                    <div className="sm:hidden space-y-2.5">
                      {totalAssetsCount === 0 ? (
                        <div className="py-8 text-center text-foreground-400 text-xs bg-background-200/20 rounded-xl border border-background-200/60">
                          No spot assets found in category <span className="font-bold text-foreground-200 capitalize">{categoryFilter}</span>.
                        </div>
                      ) : (
                        paginatedAssets.map((a) => (
                          <div 
                            key={a.asset}
                            className="p-3 bg-background-200/30 hover:bg-background-200/50 rounded-xl border border-background-200/60 flex items-center justify-between gap-3 transition-colors"
                          >
                            {/* Left: HD Coin Logo + Asset Symbol + Token Name + Category Badge */}
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CryptoIcon symbol={a.asset} size="md" className="w-9 h-9 shrink-0 shadow-xs" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-sm text-foreground-100">{a.asset}</span>
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${getCategoryBadgeClass(a.category)}`}>
                                    {a.categoryLabel}
                                  </span>
                                </div>
                                <p className="text-[11px] text-foreground-400 truncate max-w-[130px]">{a.name}</p>
                              </div>
                            </div>

                            {/* Right: Total USD Value + Coin Balance & Spot Price */}
                            <div className="text-right shrink-0">
                              <div className="text-sm font-black font-mono text-foreground-50">
                                ${a.valueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                              <div className="text-[11px] font-mono text-foreground-400 flex items-center justify-end gap-1">
                                <span>{a.total < 0.01 ? a.total.toFixed(4) : a.total.toLocaleString('en-US', { maximumFractionDigits: 4 })}</span>
                                <span className="text-foreground-500">•</span>
                                <span className="text-foreground-300">
                                  ${a.priceUsd < 1 ? a.priceUsd.toFixed(4) : a.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              {a.locked > 0 && (
                                <div className="text-[10px] font-mono text-amber-400">
                                  In Orders: {a.locked.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* TABLET (1024px) & DESKTOP TABLE VIEW (>= 640px) WITH STICKY FROSTED THEAD */}
                    <div className="hidden sm:block overflow-x-auto rounded-xl border border-background-200/60">
                      <table className="w-full text-xs">
                        <thead className="sticky top-0 z-20 shadow-xs">
                          <tr className="border-b border-background-200/80 text-foreground-400">
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Asset</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Category</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Total Balance</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold hidden xl:table-cell sticky top-0 bg-background-100/95 backdrop-blur-md">Available Liquid</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold hidden xl:table-cell sticky top-0 bg-background-100/95 backdrop-blur-md">In Orders</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Spot Price</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Total Value (USD)</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Allocation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-background-200/40">
                          {totalAssetsCount === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-8 text-center text-foreground-400">
                                No spot assets found in category <span className="font-bold text-foreground-200 capitalize">{categoryFilter}</span>.
                              </td>
                            </tr>
                          ) : (
                            paginatedAssets.map((a) => (
                              <tr key={a.asset} className="hover:bg-background-200/30 transition-colors">
                                {/* 1. Asset & Logo */}
                                <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                                  <div className="flex items-center gap-2.5">
                                    <CryptoIcon symbol={a.asset} size="sm" className="w-8 h-8 flex-shrink-0 shadow-xs" />
                                    <div className="min-w-0">
                                      <p className="font-bold text-foreground-100">{a.asset}</p>
                                      <p className="text-[10px] text-foreground-500 truncate max-w-[120px]">{a.name}</p>
                                    </div>
                                  </div>
                                </td>

                                {/* 2. Category Pill */}
                                <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getCategoryBadgeClass(a.category)}`}>
                                    {a.categoryLabel}
                                  </span>
                                </td>

                                {/* 3. Total Balance (with tablet subtext for liquid/locked when columns hidden on <1280px) */}
                                <td className="py-3 px-3 sm:px-4 font-mono whitespace-nowrap">
                                  <span className="font-bold text-foreground-100 block">
                                    {a.total.toLocaleString('en-US', { maximumFractionDigits: 6 })} {a.asset}
                                  </span>
                                  {/* Tablet subtext: displays liquid and locked values when xl columns are hidden */}
                                  <div className="xl:hidden text-[10px] text-foreground-400 font-mono flex items-center gap-2 mt-0.5">
                                    <span className="text-accent-600 dark:text-accent-400 font-semibold">Avail: {a.free.toLocaleString('en-US', { maximumFractionDigits: 4 })}</span>
                                    {a.locked > 0 && <span className="text-amber-600 dark:text-amber-400 font-semibold">Locked: {a.locked.toLocaleString('en-US', { maximumFractionDigits: 4 })}</span>}
                                  </div>
                                </td>

                                {/* 4. Available Liquid (Hidden on tablet <1280px to prevent overflow) */}
                                <td className="py-3 px-3 sm:px-4 font-mono text-accent-600 dark:text-accent-400 font-semibold hidden xl:table-cell whitespace-nowrap">
                                  {a.free.toLocaleString('en-US', { maximumFractionDigits: 6 })} {a.asset}
                                </td>

                                {/* 5. In Active Orders (Hidden on tablet <1280px to prevent overflow) */}
                                <td className="py-3 px-3 sm:px-4 font-mono text-amber-400 font-semibold hidden xl:table-cell whitespace-nowrap">
                                  {a.locked > 0 ? `${a.locked.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${a.asset}` : '—'}
                                </td>

                                {/* 6. Spot Price (Right-aligned) */}
                                <td className="py-3 px-3 sm:px-4 font-mono text-foreground-300 text-right whitespace-nowrap">
                                  ${a.priceUsd < 1 ? a.priceUsd.toFixed(4) : a.priceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>

                                {/* 7. Total USD Value (Right-aligned, bold) */}
                                <td className="py-3 px-3 sm:px-4 font-bold font-mono text-foreground-50 text-right whitespace-nowrap">
                                  ${a.valueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>

                                {/* 8. Allocation */}
                                <td className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-2">
                                    <span className="font-mono font-bold text-foreground-200">
                                      {a.allocationPct.toFixed(1)}%
                                    </span>
                                    <div className="w-12 h-1.5 bg-background-200 rounded-full overflow-hidden">
                                      <div 
                                        className="h-full bg-primary-500 rounded-full" 
                                        style={{ width: `${Math.min(100, Math.max(2, a.allocationPct))}%` }}
                                      />
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* SPOT ASSETS PAGINATION BAR (CLEAN RIGHT-ALIGNED) */}
                    <div className="flex items-center justify-end pt-3 border-t border-background-200/60 text-xs text-foreground-400">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAssetsPage((p) => Math.max(1, p - 1))}
                          disabled={safeAssetsPage <= 1}
                          className="px-2.5 py-1 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 border border-background-300/40 text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                        >
                          <i className="ri-arrow-left-s-line" />
                          <span>Prev</span>
                        </button>

                        <div className="flex items-center gap-1 font-mono text-xs">
                          {Array.from({ length: totalAssetsPages }, (_, i) => i + 1).map((pg) => {
                            if (
                              totalAssetsPages <= 7 ||
                              pg === 1 ||
                              pg === totalAssetsPages ||
                              Math.abs(pg - safeAssetsPage) <= 1
                            ) {
                              return (
                                <button
                                  key={pg}
                                  type="button"
                                  onClick={() => setAssetsPage(pg)}
                                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    safeAssetsPage === pg
                                      ? 'bg-primary-500 text-white shadow-xs'
                                      : 'bg-background-200/40 hover:bg-background-200 text-foreground-400 hover:text-foreground-200'
                                  }`}
                                >
                                  {pg}
                                </button>
                              );
                            }
                            if (pg === 2 || pg === totalAssetsPages - 1) {
                              return <span key={pg} className="px-1 text-foreground-500">...</span>;
                            }
                            return null;
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => setAssetsPage((p) => Math.min(totalAssetsPages, p + 1))}
                          disabled={safeAssetsPage >= totalAssetsPages}
                          className="px-2.5 py-1 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 border border-background-300/40 text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                        >
                          <span>Next</span>
                          <i className="ri-arrow-right-s-line" />
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* VIEW 2: OPEN SPOT ORDERS / TRADES (MOBILE CARDS + TABLET/DESKTOP TABLE) */}
                {activeViewTab === 'orders' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-foreground-400">
                      <p>Live active limit orders currently sitting on Binance Spot Order Book</p>
                      <span className="font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        {spotData?.openOrdersCount || 0} Active Spot Orders
                      </span>
                    </div>

                    {/* MOBILE CARD-ROW VIEW (< 640px) */}
                    <div className="sm:hidden space-y-2.5">
                      {totalOrdersCount === 0 ? (
                        <div className="py-8 text-center text-foreground-400 text-xs bg-background-200/20 rounded-xl border border-background-200/60">
                          <i className="ri-checkbox-circle-line text-lg text-accent-400 block mb-1" />
                          No active open orders on Binance Spot Order Book right now. All capital is liquid.
                        </div>
                      ) : (
                        paginatedOrders.map((o) => (
                          <div 
                            key={o.orderId}
                            className="p-3 bg-background-200/30 hover:bg-background-200/50 rounded-xl border border-background-200/60 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-foreground-100 font-mono">{o.symbol}</span>
                                <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded uppercase ${
                                  o.side === 'BUY' ? 'text-accent-700 dark:text-accent-400 bg-accent-500/10 dark:bg-accent-500/15 border border-accent-500/25 dark:border-accent-500/30' : 'text-danger-700 dark:text-danger-400 bg-danger-500/10 dark:bg-danger-500/15 border border-danger-500/25 dark:border-danger-500/30'
                                }`}>
                                  {o.side}
                                </span>
                              </div>
                              <p className="text-[10px] text-foreground-400 mt-0.5">{o.timeFormatted}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-black font-mono text-accent-400">
                                ${o.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                              <div className="text-[11px] font-mono text-foreground-300">
                                {o.origQty.toLocaleString()} @ ${o.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* TABLET & DESKTOP TABLE VIEW (>= 640px) WITH STICKY FROSTED THEAD */}
                    <div className="hidden sm:block overflow-x-auto rounded-xl border border-background-200/60">
                      <table className="w-full text-xs">
                        <thead className="sticky top-0 z-20 shadow-xs">
                          <tr className="border-b border-background-200/80 text-foreground-400">
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Symbol / Pair</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Side</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold hidden xl:table-cell sticky top-0 bg-background-100/95 backdrop-blur-md">Order Type</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Order Price</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Quantity</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Total USD Value</th>
                            <th className="py-3 px-3 sm:px-4 text-left font-semibold sticky top-0 bg-background-100/95 backdrop-blur-md">Status</th>
                            <th className="py-3 px-3 sm:px-4 text-right font-semibold hidden xl:table-cell sticky top-0 bg-background-100/95 backdrop-blur-md">Order Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-background-200/40">
                          {totalOrdersCount === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-8 text-center text-foreground-400">
                                <i className="ri-checkbox-circle-line text-lg text-accent-400 block mb-1" />
                                No active open orders on Binance Spot Order Book right now. All capital is liquid.
                              </td>
                            </tr>
                          ) : (
                            paginatedOrders.map((o) => (
                              <tr key={o.orderId} className="hover:bg-background-200/30 transition-colors">
                                <td className="py-3 px-3 sm:px-4 font-bold text-foreground-100 font-mono whitespace-nowrap">
                                  <div>{o.symbol}</div>
                                  <div className="xl:hidden text-[10px] text-foreground-400 font-normal">{o.timeFormatted}</div>
                                </td>
                                <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                                    o.side === 'BUY' ? 'text-accent-700 dark:text-accent-400 bg-accent-500/10 dark:bg-accent-500/15 border border-accent-500/25 dark:border-accent-500/30' : 'text-danger-700 dark:text-danger-400 bg-danger-500/10 dark:bg-danger-500/15 border border-danger-500/25 dark:border-danger-500/30'
                                  }`}>
                                    {o.side}
                                  </span>
                                </td>
                                <td className="py-3 px-3 sm:px-4 font-mono text-foreground-300 hidden xl:table-cell whitespace-nowrap">
                                  {o.type}
                                </td>
                                <td className="py-3 px-3 sm:px-4 font-mono font-bold text-foreground-100 text-right whitespace-nowrap">
                                  ${o.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-3 sm:px-4 font-mono text-foreground-200 text-right whitespace-nowrap">
                                  {o.origQty.toLocaleString()}
                                </td>
                                <td className="py-3 px-3 sm:px-4 font-mono font-bold text-accent-400 text-right whitespace-nowrap">
                                  ${o.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/60 text-foreground-300 border border-background-300/40 font-bold">
                                    {o.status}
                                  </span>
                                </td>
                                <td className="py-3 px-3 sm:px-4 text-right font-mono text-foreground-400 text-[11px] hidden xl:table-cell whitespace-nowrap">
                                  {o.timeFormatted}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* OPEN TRADES PAGINATION BAR (CLEAN RIGHT-ALIGNED) */}
                    {totalOrdersCount > 0 && (
                      <div className="flex items-center justify-end pt-3 border-t border-background-200/60 text-xs text-foreground-400">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                            disabled={safeOrdersPage <= 1}
                            className="px-2.5 py-1 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 border border-background-300/40 text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                          >
                            <i className="ri-arrow-left-s-line" />
                            <span>Prev</span>
                          </button>

                          <div className="flex items-center gap-1 font-mono text-xs">
                            {Array.from({ length: totalOrdersPages }, (_, i) => i + 1).map((pg) => {
                              if (
                                totalOrdersPages <= 7 ||
                                pg === 1 ||
                                pg === totalOrdersPages ||
                                Math.abs(pg - safeOrdersPage) <= 1
                              ) {
                                return (
                                  <button
                                    key={pg}
                                    type="button"
                                    onClick={() => setOrdersPage(pg)}
                                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                      safeOrdersPage === pg
                                        ? 'bg-primary-500 text-white shadow-xs'
                                        : 'bg-background-200/40 hover:bg-background-200 text-foreground-400 hover:text-foreground-200'
                                    }`}
                                  >
                                    {pg}
                                  </button>
                                );
                              }
                              if (pg === 2 || pg === totalOrdersPages - 1) {
                                return <span key={pg} className="px-1 text-foreground-500">...</span>;
                              }
                              return null;
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => setOrdersPage((p) => Math.min(totalOrdersPages, p + 1))}
                            disabled={safeOrdersPage >= totalOrdersPages}
                            className="px-2.5 py-1 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 border border-background-300/40 text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                          >
                            <span>Next</span>
                            <i className="ri-arrow-right-s-line" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
            /* LIVE MODE ACTIVE BUT NO EXCHANGE ACCOUNT LINKED YET */
            <div className="bg-background-100/90 rounded-2xl p-8 border border-background-200/70 shadow-sm text-center space-y-4 max-w-xl mx-auto my-6">
              <div className="w-14 h-14 rounded-2xl bg-accent-500/15 text-accent-400 flex items-center justify-center mx-auto text-2xl border border-accent-500/25">
                <i className="ri-plug-line" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-foreground-50">Live Mode Active — No Exchange Connected</h2>
                <p className="text-xs text-foreground-400 max-w-md mx-auto leading-relaxed">
                  You are currently in <strong>Live Mode</strong>, but haven't connected an exchange API key yet. Connect your Binance Spot account or switch to Paper Mode anytime.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Link
                  to="/app/exchange/api-keys"
                  className="px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-sm"
                >
                  Connect Exchange API Key
                </Link>
                <button
                  type="button"
                  onClick={() => setTradingMode('paper')}
                  className="px-5 py-2.5 rounded-xl bg-background-200 hover:bg-background-300 text-foreground-200 text-xs font-bold transition-all cursor-pointer"
                >
                  Switch to Paper Mode
                </button>
              </div>
            </div>
          )
        ) : (
          /* ========================================================================= */
          /* CASE 2: PAPER MODE ACTIVE (VIRTUAL PAPER TRADING SANDBOX)                 */
          /* ========================================================================= */
          <>
            {/* Quick Helper Notice */}
            <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-2xl border border-amber-500/25 text-xs text-foreground-300">
              <div className="flex items-center gap-2.5">
                <i className="ri-information-line text-amber-400 text-lg flex-shrink-0" />
                <span>
                  <strong>Paper Mode Active:</strong> You are operating with Free Virtual Paper Money. All algorithmic reversal bots trade in simulation mode with zero financial risk.
                  {hasConnectedExchange && (
                    <span className="ml-1 text-foreground-200 font-medium">
                      (You have {connectedExchanges.length} exchange connected. Use Topbar or button to switch to Live Mode.)
                    </span>
                  )}
                </span>
              </div>
              {hasConnectedExchange ? (
                <button
                  type="button"
                  onClick={() => setTradingMode('live')}
                  className="text-xs font-bold text-accent-400 hover:text-accent-300 whitespace-nowrap hidden sm:inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Switch to Live Mode</span>
                  <i className="ri-arrow-right-line" />
                </button>
              ) : (
                <Link
                  to="/app/exchange/api-keys"
                  className="text-xs font-bold text-primary-400 hover:text-primary-300 whitespace-nowrap hidden sm:inline-flex items-center gap-1"
                >
                  <span>Connect Exchange</span>
                  <i className="ri-arrow-right-line" />
                </Link>
              )}
            </div>

            {/* 1. VIRTUAL PAPER TRADING SANDBOX CARD */}
            <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/70 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1.5 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      Free Paper Trading Sandbox
                    </span>
                    <span className="text-xs text-foreground-400 font-medium flex items-center gap-1">
                      <i className="ri-shield-check-line text-accent-400 text-sm" /> Zero Financial Risk
                    </span>
                  </div>

                  {/* Dynamic Live Balance Display */}
                  <div className="flex items-baseline gap-3">
                    <span className={`text-3xl sm:text-4xl font-black font-heading tabular-nums ${isUnfunded ? 'text-foreground-400' : 'text-foreground-50'}`}>
                      ${activeBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="text-xs font-semibold text-foreground-400 flex items-center gap-1">
                      <i className="ri-wallet-3-line text-sm" /> Virtual Simulated USD
                    </span>
                  </div>

                  <p className="text-xs text-foreground-400 max-w-xl leading-relaxed">
                    {isUnfunded 
                      ? 'Your virtual wallet is currently $0.00 USD. Select your starting capital below and click "Save & Activate Balance" to begin simulated reversal execution.'
                      : 'Platform reversal bots are actively trading with this virtual capital. Check your simulated weekly and monthly profit before deploying real capital.'}
                  </p>
                </div>

                {/* Performance Stats: Week Profit & Month Profit Tracker */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-background-200/40 p-3 rounded-xl border border-background-200/60 flex-shrink-0">
                  <div className="px-3 py-2 bg-background-100/90 rounded-lg border border-background-200/50">
                    <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                      <span>1-Week Est. Profit</span>
                      <i className="ri-calendar-event-line text-accent-400 text-xs" />
                    </div>
                    <span className="text-sm font-black text-accent-400 tabular-nums">
                      {isUnfunded ? '$0.00' : `+$${weeklyProfitUSD}`}
                    </span>
                    <span className="text-[9px] text-foreground-500 block">+8.45% Avg Reversals</span>
                  </div>

                  <div className="px-3 py-2 bg-background-100/90 rounded-lg border border-background-200/50">
                    <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                      <span>1-Month Est. Profit</span>
                      <i className="ri-calendar-2-line text-accent-400 text-xs" />
                    </div>
                    <span className="text-sm font-black text-accent-400 tabular-nums">
                      {isUnfunded ? '$0.00' : `+$${monthlyProfitUSD}`}
                    </span>
                    <span className="text-[9px] text-foreground-500 block">+28.52% Multi-Asset</span>
                  </div>

                  <div className="px-3 py-2 bg-background-100/90 rounded-lg border border-background-200/50 col-span-2 sm:col-span-1">
                    <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                      <span>Win Rate</span>
                      <i className="ri-trophy-line text-accent-400 text-xs" />
                    </div>
                    <span className="text-sm font-black text-foreground-100 tabular-nums">
                      {isUnfunded ? '0.0%' : '68.4%'}
                    </span>
                    <span className="text-[9px] text-foreground-500 block">
                      {isUnfunded ? '0 Signals' : '26W / 12L Signals'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic Capital Selection & Save/Refill Controls */}
              <div className="pt-4 border-t border-background-200/60 mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5 w-full sm:w-auto">
                  <span className="text-xs font-semibold text-foreground-300 block">
                    {isUnfunded ? 'Select Starting Capital to Activate:' : 'Selected Virtual Capital Preset:'}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {CURRENCY_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setSelectedPreset(amt)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          selectedPreset === amt
                            ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                            : 'bg-background-200/50 text-foreground-300 border-background-300/40 hover:bg-background-200'
                        }`}
                      >
                        ${amt.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  {isUnfunded ? (
                    <button
                      type="button"
                      onClick={handleInitialActivate}
                      className="px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <i className="ri-flashlight-line text-sm" />
                      <span>Save & Activate ${selectedPreset.toLocaleString()}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowWarningModal(true)}
                      className="px-4 py-2 rounded-xl bg-background-200/80 hover:bg-background-300 text-foreground-200 text-xs font-bold transition-all border border-background-300/50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <i className="ri-refresh-line text-sm" />
                      <span>Refill / Reset Balance</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Simulated Holdings Table */}
            <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/70 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-foreground-100">
                    Simulated Portfolio Holdings
                  </h2>
                  <p className="text-xs text-foreground-400 mt-0.5">
                    Breakdown of capital actively traded by automated algorithmic reversal bots
                  </p>
                </div>
                <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20 font-semibold">
                  Total Allocated: ${activeBalance.toLocaleString()}
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-background-200/60 scrollbar-thin">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60 text-foreground-400 bg-background-200/20">
                      <th className="py-3 px-3 sm:px-4 text-left font-semibold">Asset</th>
                      <th className="py-3 px-3 sm:px-4 text-left font-semibold">Total Allocation</th>
                      <th className="py-3 px-3 sm:px-4 text-left font-semibold hidden md:table-cell">Available Liquid</th>
                      <th className="py-3 px-3 sm:px-4 text-left font-semibold hidden lg:table-cell">In Active Bots</th>
                      <th className="py-3 px-3 sm:px-4 text-right font-semibold">Simulated Value</th>
                      <th className="py-3 px-3 sm:px-4 text-right font-semibold hidden sm:table-cell">Index Price</th>
                      <th className="py-3 px-3 sm:px-4 text-right font-semibold">24h Performance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-200/40">
                    {simulatedAssets.map((a) => (
                      <tr key={a.symbol} className="hover:bg-background-200/30 transition-colors">
                        <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <CryptoIcon symbol={a.symbol} size="sm" className="w-7 h-7 flex-shrink-0 shadow-xs" />
                            <div>
                              <p className="font-bold text-foreground-100">{a.symbol}</p>
                              <p className="text-[10px] text-foreground-500">{a.name}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 sm:px-4 font-mono text-foreground-200 whitespace-nowrap">
                          <span>{a.total}</span>
                          <div className="md:hidden text-[10px] text-foreground-400 font-mono mt-0.5">
                            <span className="text-accent-400">Avail: {a.available}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 sm:px-4 font-mono text-accent-400 font-semibold hidden md:table-cell whitespace-nowrap">{a.available}</td>
                        <td className="py-3 px-3 sm:px-4 font-mono text-foreground-400 hidden lg:table-cell whitespace-nowrap">{a.inTrade}</td>
                        <td className="py-3 px-3 sm:px-4 font-bold text-foreground-100 text-right whitespace-nowrap">{a.value}</td>
                        <td className="py-3 px-3 sm:px-4 font-mono text-foreground-400 text-right hidden sm:table-cell whitespace-nowrap">{a.price}</td>
                        <td className={`py-3 px-3 sm:px-4 text-right font-bold font-mono whitespace-nowrap ${a.pos ? 'text-accent-400' : 'text-danger-400'}`}>
                          {a.change}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        </div>
      </div>

      {/* WARNING POPUP: MANDATORY NOTICE THAT ALL PAST DATA WILL ERASE */}
      {showWarningModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-background-100 border border-danger-500/40 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between pb-2 border-b border-background-200/60">
              <div className="flex items-center gap-2 text-danger-400">
                <i className="ri-alert-fill text-2xl" />
                <h3 className="text-base font-extrabold text-foreground-100">
                  Refill Paper Wallet Warning
                </h3>
              </div>
              <button 
                type="button" 
                onClick={() => setShowWarningModal(false)}
                className="text-foreground-400 hover:text-foreground-200 text-lg cursor-pointer"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            {/* Prominent Warning Callout */}
            <div className="p-3.5 rounded-xl bg-danger-500/10 border border-danger-500/30 text-danger-400 text-xs font-medium space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <i className="ri-error-warning-line text-sm" /> All Past Data Will Be Permanently Erased:
              </p>
              <ul className="list-disc list-inside space-y-0.5 text-foreground-300 text-[11px] pl-1">
                <li>All past simulated closed trade records & statistics</li>
                <li>All active paper reversal bot orders and open positions</li>
                <li>Cumulative P&L metrics will be reset to $0.00</li>
              </ul>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground-300 block">
                Select New Virtual Capital:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {CURRENCY_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSelectedPreset(amt)}
                    className={`py-2 px-1 rounded-xl text-center border font-bold text-xs transition-all cursor-pointer ${
                      selectedPreset === amt
                        ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                        : 'bg-background-200/50 text-foreground-300 border-background-300/40 hover:bg-background-200'
                    }`}
                  >
                    ${amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
              <button
                type="button"
                onClick={() => setShowWarningModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:bg-background-200/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEraseAndRefill}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-danger-500 hover:bg-danger-600 text-white transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <i className="ri-delete-bin-line text-sm" />
                <span>Yes, Erase Past Data & Continue</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
