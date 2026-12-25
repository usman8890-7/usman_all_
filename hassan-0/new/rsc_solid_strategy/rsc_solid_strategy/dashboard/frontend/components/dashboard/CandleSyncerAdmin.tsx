import React, { useState, useEffect, useCallback, useRef } from 'react';
import { triggerToast } from '@/context/ToastContext';
import { triggerConfirm } from '@/context/ConfirmContext';
import { 
  Database, RefreshCw, Play, Pause, Clock, AlertTriangle, 
  CheckCircle, ShieldAlert, AlertCircle, Settings, StopCircle,
  Calendar, List, Sliders, Save, X, ToggleLeft, ToggleRight,
  TrendingUp, Layers, CheckSquare, Sparkles, HelpCircle,
  Search, Plus
} from 'lucide-react';

const QUICK_PICKS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
  'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'MATICUSDT',
];

const getRelativeTime = (isoString: string | null) => {
  if (!isoString) return 'Never';
  const date = new Date(isoString);
  if (date.getFullYear() <= 1970) return 'Never';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));
  
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

interface SyncerConfig {
  id: number;
  exchange: string;
  is_active: boolean;
  sync_interval_mins: number;
  market_types: string[];
  timeframes: string[];
  date_from: string | null;
  date_to: string | null;
  symbols_mode: string;
  custom_symbols: string[];
  last_sync_at: string | null;
  progress_info: {
    current?: string;
    completed?: number;
    total?: number;
    status?: string;
    active_coins?: string[];
  };
}

interface SyncerStatusResponse {
  is_paused_window: boolean;
  current_minute: number;
  syncers: SyncerConfig[];
}

interface CandleSyncerAdminProps {
  accessToken: string;
  API: string;
}

export default function CandleSyncerAdmin({ accessToken, API }: CandleSyncerAdminProps) {
  const [data, setData] = useState<SyncerStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modal state
  const [selectedExchange, setSelectedExchange] = useState<SyncerConfig | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  
  // Form fields
  const [marketTypes, setMarketTypes] = useState<string[]>([]);
  const [timeframes, setTimeframes] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [syncInterval, setSyncInterval] = useState('60');
  const [symbolsMode, setSymbolsMode] = useState('all');
  const [customSymbols, setCustomSymbols] = useState<string[]>([]);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [addError, setAddError] = useState('');
  const searchRef = useRef<HTMLDivElement>(null);
  const [isActiveSched, setIsActiveSched] = useState(false);
  const [presetLoading, setPresetLoading] = useState(false);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [loadingPresetKey, setLoadingPresetKey] = useState<string | null>(null);

  // Universe & Filter Modal States
  const [allCoinsUniverse, setAllCoinsUniverse] = useState<{
    symbols: string[];
    ranks: Record<string, number>;
    exchange_positions: Record<string, number>;
  } | null>(null);
  const [isAllFilterModalOpen, setIsAllFilterModalOpen] = useState(false);
  const [allFilterModalLoading, setAllFilterModalLoading] = useState(false);
  const [allFilterError, setAllFilterError] = useState('');
  const [allCoinsCount, setAllCoinsCount] = useState(0);
  const [cmcCoinsCount, setCmcCoinsCount] = useState(0);
  const [exchangeCoinsCount, setExchangeCoinsCount] = useState(0);

  // Modal openness ref for race condition check
  const isModalOpenRef = useRef(false);

  // Database cache stats
  interface TimeframeCacheStat {
    count: number;
    start: string | null;
    end: string | null;
  }
  interface CacheStatsResponse {
    last_sync_at: string | null;
    spot: Record<string, TimeframeCacheStat>;
    futures: Record<string, TimeframeCacheStat>;
  }
  const [cacheStats, setCacheStats] = useState<CacheStatsResponse | null>(null);
  const [cacheStatsLoading, setCacheStatsLoading] = useState(false);

  // Expanded row state for database cache timeframe cleaning panel
  const [activeCleanRow, setActiveCleanRow] = useState<{ marketType: 'spot' | 'futures'; timeframe: string } | null>(null);
  
  // Custom date clean fields for specific row
  const [rowCleanDateFrom, setRowCleanDateFrom] = useState('');
  const [rowCleanDateTo, setRowCleanDateTo] = useState('');

  // Clean db parameters
  const [cleanMode, setCleanMode] = useState<'all' | 'range'>('all');
  const [cleanDateFrom, setCleanDateFrom] = useState('');
  const [cleanDateTo, setCleanDateTo] = useState('');
  const [isCleaning, setIsCleaning] = useState(false);

  const fetchStatus = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/status`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const statusData = await res.json();
      setData(statusData);
      
      // Update selectedExchange progress details dynamically if modal is open
      if (isModalOpenRef.current && selectedExchange) {
        const matching = statusData.syncers.find((s: SyncerConfig) => s.id === selectedExchange.id);
        if (matching) {
          setSelectedExchange(matching);
        }
      }
      
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to load syncer status');
    } finally {
      setLoading(false);
    }
  }, [accessToken, API, selectedExchange]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000); // Poll every 3 seconds for fast feedback
    return () => clearInterval(interval);
  }, [fetchStatus]);

  // Fetch available symbols for autocomplete
  useEffect(() => {
    const exchangeName = selectedExchange?.exchange;
    if (!exchangeName || !accessToken) return;
    const fetchMarkets = async () => {
      const mType = marketTypes[0] || 'futures';
      try {
        const res = await fetch(`${API}/api/v1/settings/markets?exchange=${exchangeName}&market_type=${mType}`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData && resData.symbols) {
            const cleaned = (resData.symbols || [])
              .map((s: string) => s.toUpperCase().trim().replace(/-/g, '').replace(/\//g, '').split(':')[0])
              .filter((s: string) => s.endsWith('USDT'));
            setAllSymbols(cleaned.sort());
          }
        }
      } catch (err) {
        console.warn('Failed to load autocomplete markets:', err);
      }
    };
    fetchMarkets();
  }, [selectedExchange?.exchange, marketTypes, accessToken, API]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const addSymbol = (sym: string) => {
    const s = sym.trim().toUpperCase();
    if (!s) return;
    if (!customSymbols.includes(s)) {
      setCustomSymbols(prev => [...prev, s]);
      setActivePreset(null);
    }
    setSymbolSearch('');
    setSuggestions([]);
    setShowDropdown(false);
    setAddError('');
  };

  const removeSymbol = (sym: string) => {
    setCustomSymbols(prev => prev.filter(s => s !== sym));
    setActivePreset(null);
  };

  const addSymbolFromSearch = () => {
    const q = symbolSearch.trim().toUpperCase();
    if (!q) return;

    if (allSymbols.includes(q) || QUICK_PICKS.includes(q)) {
      addSymbol(q);
    } else {
      if (q.endsWith('USDT') && q.length >= 6) {
        addSymbol(q);
      } else {
        setAddError('Invalid coin format or not end with USDT.');
      }
    }
  };

  const handleSearchChange = (q: string) => {
    setSymbolSearch(q);
    setAddError('');

    const upper = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!upper) {
      setSuggestions(QUICK_PICKS.filter(s => !customSymbols.includes(s)));
      setShowDropdown(true);
      return;
    }
    const pool = allSymbols.length > 0 ? allSymbols : QUICK_PICKS;
    const matches = pool.filter(s => s.includes(upper) && !customSymbols.includes(s)).slice(0, 10);
    setSuggestions(matches);
    setShowDropdown(matches.length > 0);
  };

  const fetchCacheStats = async (exchangeName: string) => {
    if (!accessToken) return;
    setCacheStatsLoading(true);
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/cache-stats?exchange=${exchangeName}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.ok) {
        const stats = await res.json();
        setCacheStats(stats);
      }
    } catch (err) {
      console.warn('Failed to load cache stats:', err);
    } finally {
      setCacheStatsLoading(false);
    }
  };

  const handleCleanCache = async () => {
    if (!selectedExchange || !accessToken) return;
    
    const confirmMsg = cleanMode === 'all' 
      ? `Are you sure you want to delete ALL database candles for ${selectedExchange.exchange.toUpperCase()}? This is irreversible.`
      : `Are you sure you want to delete database candles for ${selectedExchange.exchange.toUpperCase()} from ${cleanDateFrom} to ${cleanDateTo}? This is irreversible.`;
      
    const confirmed = await triggerConfirm({
      title: 'Delete Database Candles',
      message: confirmMsg,
      confirmText: 'Delete Candles',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;
    
    setIsCleaning(true);
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/clean-cache`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          exchange: selectedExchange.exchange,
          market_types: marketTypes.length > 0 ? marketTypes : ['spot', 'futures'],
          clean_mode: cleanMode,
          date_from: cleanMode === 'range' ? cleanDateFrom : null,
          date_to: cleanMode === 'range' ? cleanDateTo : null
        })
      });
      
      if (res.ok) {
        const data = await res.json();
        triggerToast(data.message || 'Database cache cleaned successfully!', 'success');
        await fetchCacheStats(selectedExchange.exchange);
      } else {
        const err = await res.json().catch(() => ({}));
        triggerToast(err.detail || 'Failed to clean database cache.', 'error');
      }
    } catch (err) {
      triggerToast('Network error cleaning cache.', 'error');
    } finally {
      setIsCleaning(false);
    }
  };

  const handleCleanCacheTimeframe = async (marketType: 'spot' | 'futures', timeframe: string, mode: 'all' | 'range', fromDate?: string, toDate?: string) => {
    if (!selectedExchange || !accessToken) return;
    
    const confirmMsg = mode === 'all' 
      ? `Are you sure you want to delete ALL database candles for ${selectedExchange.exchange.toUpperCase()} (${marketType.toUpperCase()} - ${timeframe})? This is irreversible.`
      : `Are you sure you want to delete database candles for ${selectedExchange.exchange.toUpperCase()} (${marketType.toUpperCase()} - ${timeframe}) from ${fromDate} to ${toDate}? This is irreversible.`;
      
    const confirmed = await triggerConfirm({
      title: 'Delete Candle Cache',
      message: confirmMsg,
      confirmText: 'Delete Candles',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;
    
    setIsCleaning(true);
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/clean-cache`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          exchange: selectedExchange.exchange,
          market_types: [marketType],
          clean_mode: mode,
          timeframe: timeframe,
          date_from: mode === 'range' ? fromDate : null,
          date_to: mode === 'range' ? toDate : null
        })
      });
      
      if (res.ok) {
        const data = await res.json();
        triggerToast(data.message || 'Database cache cleaned successfully!', 'success');
        setActiveCleanRow(null);
        await fetchCacheStats(selectedExchange.exchange);
      } else {
        const err = await res.json().catch(() => ({}));
        triggerToast(err.detail || 'Failed to clean database cache.', 'error');
      }
    } catch (err) {
      triggerToast('Network error cleaning cache.', 'error');
    } finally {
      setIsCleaning(false);
    }
  };

  // Open configuration modal
  const openConfigModal = (config: SyncerConfig) => {
    isModalOpenRef.current = true;
    setSelectedExchange(config);
    setMarketTypes(config.market_types || []);
    setTimeframes(config.timeframes || []);
    setDateFrom(config.date_from || '');
    setDateTo(config.date_to || '');
    setSyncInterval(String(config.sync_interval_mins));
    setSymbolsMode(config.symbols_mode || 'all');
    setCustomSymbols(config.custom_symbols || []);
    setActivePreset(null);
    setSymbolSearch('');
    setSuggestions([]);
    setShowDropdown(false);
    setAddError('');
    setIsActiveSched(config.is_active);
    
    // Fetch stats
    fetchCacheStats(config.exchange);
    setCleanMode('all');
    setCleanDateFrom('');
    setCleanDateTo('');
    setActiveCleanRow(null);
    setRowCleanDateFrom('');
    setRowCleanDateTo('');
  };

  const closeConfigModal = () => {
    isModalOpenRef.current = false;
    setSelectedExchange(null);
    setAllCoinsUniverse(null);
    setCacheStats(null);
    setIsAllFilterModalOpen(false);
    setActiveCleanRow(null);
    setRowCleanDateFrom('');
    setRowCleanDateTo('');
  };

  // Background Universe fetch for ranks and exchange positions
  useEffect(() => {
    const exchangeName = selectedExchange?.exchange;
    if (!exchangeName || !accessToken) return;
    const fetchUniverse = async () => {
      const mType = marketTypes[0] || 'futures';
      try {
        const res = await fetch(`${API}/api/v1/universe/coins?exchange=${exchangeName}&market_type=${mType}&preset=all`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData && resData.symbols) {
            setAllCoinsUniverse({
              symbols: resData.symbols,
              ranks: resData.ranks || {},
              exchange_positions: resData.exchange_positions || {}
            });
            const cmcCount = Object.keys(resData.ranks || {}).length;
            setAllCoinsCount(resData.symbols.length);
            setCmcCoinsCount(cmcCount);
            setExchangeCoinsCount(resData.symbols.length - cmcCount);
          }
        }
      } catch (err) {
        console.warn('Failed to load universe coins details in background:', err);
      }
    };
    fetchUniverse();
  }, [selectedExchange?.exchange, marketTypes, accessToken, API]);

  const openAllFilterModal = async () => {
    setIsAllFilterModalOpen(true);
    setAllFilterModalLoading(true);
    setAllFilterError('');
    const mType = marketTypes[0] || 'futures';
    try {
      const res = await fetch(`${API}/api/v1/universe/coins?exchange=${selectedExchange!.exchange}&market_type=${mType}&preset=all`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.ok) {
        const resData = await res.json();
        if (resData && resData.symbols) {
          setAllCoinsUniverse({
            symbols: resData.symbols,
            ranks: resData.ranks || {},
            exchange_positions: resData.exchange_positions || {}
          });
          const cmcCount = Object.keys(resData.ranks || {}).length;
          setAllCoinsCount(resData.symbols.length);
          setCmcCoinsCount(cmcCount);
          setExchangeCoinsCount(resData.symbols.length - cmcCount);
        } else {
          setAllFilterError('Failed to fetch universe coins list.');
        }
      } else {
        setAllFilterError(`HTTP error: ${res.status}`);
      }
    } catch (err) {
      console.error('Error fetching universe coins:', err);
      setAllFilterError('Network error loading coins universe.');
    } finally {
      setAllFilterModalLoading(false);
    }
  };

  const handleApplyAllFilterChoice = (choice: 'mix' | 'cmc' | 'exchange') => {
    if (!allCoinsUniverse) return;
    let syms = allCoinsUniverse.symbols;
    if (choice === 'cmc') {
      syms = syms.filter(s => allCoinsUniverse.ranks[s] !== undefined);
    } else if (choice === 'exchange') {
      syms = syms.filter(s => allCoinsUniverse.ranks[s] === undefined);
    }
    setCustomSymbols(syms);
    setIsAllFilterModalOpen(false);
    setActivePreset('all');
  };

  // Load symbols preset from the Backend Universe API
  const loadSymbolsPreset = async (preset: string) => {
    if (!selectedExchange || !accessToken) return;
    if (preset === 'all') {
      setActivePreset('all');
      await openAllFilterModal();
      return;
    }
    setPresetLoading(true);
    setLoadingPresetKey(preset);
    const mType = marketTypes[0] || 'futures';
    try {
      const res = await fetch(`${API}/api/v1/universe/coins?exchange=${selectedExchange.exchange}&market_type=${mType}&preset=${preset}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const presetData = await res.json();
      if (presetData && presetData.symbols) {
        setCustomSymbols(presetData.symbols);
        setActivePreset(preset);
      }
    } catch (err) {
      triggerToast('Failed to load coins preset from universe API.', 'error');
    } finally {
      setPresetLoading(false);
      setLoadingPresetKey(null);
    }
  };

  // Save configurations
  const handleSaveConfig = async () => {
    if (!accessToken || !selectedExchange) return;
    setUpdatingId(selectedExchange.id);
    
    const intervalMins = parseInt(syncInterval, 10);
    if (isNaN(intervalMins) || intervalMins < 1 || intervalMins > 1440) {
      triggerToast('Sync interval must be between 1 and 1440 minutes.', 'warning');
      setUpdatingId(null);
      return;
    }

    try {
      // 1. Save configure parameters
      const configRes = await fetch(`${API}/api/v1/admin/syncer/configure`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          id: selectedExchange.id,
          sync_interval_mins: intervalMins,
          market_types: marketTypes,
          timeframes: timeframes,
          date_from: dateFrom || null,
          date_to: dateTo || null,
          symbols_mode: symbolsMode,
          custom_symbols: customSymbols
        })
      });

      if (!configRes.ok) {
        const err = await configRes.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to update configurations');
      }

      // 2. Toggle active state if it differs
      if (selectedExchange.is_active !== isActiveSched) {
        const toggleRes = await fetch(`${API}/api/v1/admin/syncer/toggle`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            id: selectedExchange.id,
            is_active: isActiveSched
          })
        });
        if (!toggleRes.ok) {
          const err = await toggleRes.json().catch(() => ({}));
          throw new Error(err.detail || 'Failed to toggle scheduler active state');
        }
      }

      triggerToast('Exchange syncer configured successfully!', 'success');
      closeConfigModal();
      await fetchStatus();
    } catch (err: any) {
      triggerToast(err.message || 'Error saving configurations', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Immediate Start / Run Now
  const handleStartSync = async (id: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ id })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        triggerToast(err.detail || 'Failed to start sync', 'error');
      } else {
        await fetchStatus();
      }
    } catch (err) {
      triggerToast('Network error starting sync', 'error');
    }
  };

  // Pause Sync
  const handlePauseSync = async (id: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/pause`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ id })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        triggerToast(err.detail || 'Failed to pause sync', 'error');
      } else {
        await fetchStatus();
      }
    } catch (err) {
      triggerToast('Network error pausing sync', 'error');
    }
  };

  // Resume Sync
  const handleResumeSync = async (id: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/resume`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ id })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        triggerToast(err.detail || 'Failed to resume sync', 'error');
      } else {
        await fetchStatus();
      }
    } catch (err) {
      triggerToast('Network error resuming sync', 'error');
    }
  };

  // Stop Sync
  const handleStopSync = async (id: number) => {
    if (!accessToken) return;
    const confirmed = await triggerConfirm({
      title: 'Stop Candle Sync',
      message: 'Are you sure you want to stop the active sync? It will discard current progress.',
      confirmText: 'Stop Sync',
      cancelText: 'Cancel',
      type: 'warning',
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/syncer/stop`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ id })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        triggerToast(err.detail || 'Failed to stop sync', 'error');
      } else {
        await fetchStatus();
      }
    } catch (err) {
      triggerToast('Network error stopping sync', 'error');
    }
  };

  const handleToggleMarketType = (type: string) => {
    setMarketTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleToggleTimeframe = (tf: string) => {
    setTimeframes(prev => 
      prev.includes(tf) ? prev.filter(t => t !== tf) : [...prev, tf]
    );
  };

  if (loading && !data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '240px', gap: 12 }}>
        <RefreshCw size={24} style={{ color: 'var(--accent)', animation: 'spin 1.2s linear infinite' }} />
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Loading candle warehouse status...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '20px', background: 'var(--loss-dim)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 12, color: 'var(--loss)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <AlertCircle size={20} />
        <span>{error}</span>
      </div>
    );
  }

  const syncers = data?.syncers || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Pause Window Notice / Health Card */}
      <div style={{
        background: data?.is_paused_window 
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(245, 158, 11, 0.03) 100%)' 
          : 'linear-gradient(135deg, rgba(34, 197, 94, 0.08) 0%, rgba(34, 197, 94, 0.03) 100%)',
        border: data?.is_paused_window 
          ? '1px solid rgba(245, 158, 11, 0.2)' 
          : '1px solid rgba(34, 197, 94, 0.2)',
        borderRadius: 16,
        padding: '20px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        boxShadow: 'var(--shadow)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: data?.is_paused_window ? 'rgba(245, 158, 11, 0.12)' : 'rgba(34, 197, 94, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: data?.is_paused_window ? '#f59e0b' : '#22c55e',
          }}>
            {data?.is_paused_window ? <ShieldAlert size={22} /> : <CheckCircle size={22} />}
          </div>
          <div>
            <h4 style={{ fontSize: 14, fontWeight: 800, margin: 0, color: 'var(--text-bright)' }}>
              Warehouse Syncing State: {data?.is_paused_window ? 'PAUSED' : 'ACTIVE'}
            </h4>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0', fontWeight: 500, lineHeight: 1.4, maxWidth: 650 }}>
              {data?.is_paused_window 
                ? `System is within a candle close execution window (minute ${data.current_minute}). Heavy background fetching is suspended for 2 mins before and after the 15m boundaries to prioritize live bot operations.`
                : `System is outside candle close boundaries (minute ${data?.current_minute}). Continuous 24/7 background candle syncing is fully operational.`}
            </p>
          </div>
        </div>
        
        <div style={{ display: 'flex', gap: 12 }}>
          <button 
            onClick={fetchStatus}
            style={{
              padding: '8px 14px', borderRadius: 8, background: 'var(--bg-input)',
              color: 'var(--text-secondary)', fontSize: 11, fontWeight: 700, border: '1px solid var(--border-color)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
            }}
          >
            <RefreshCw size={12} /> Force Refresh
          </button>
        </div>
      </div>

      {/* Exchange Cards Grid */}
      <div>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: 13, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Supported Exchanges & Syncers
          </h3>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{syncers.length} exchanges configured</span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: 24
        }}>
          {syncers.map(c => {
            const status = c.progress_info?.status || 'idle';
            const isSyncing = status === 'syncing' || status === 'pending_manual';
            const isPaused = status === 'paused';
            
            const currentSymbol = c.progress_info?.current || '';
            const completed = c.progress_info?.completed || 0;
            const total = c.progress_info?.total || 0;
            const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;

            // Formatted date range label
            const dateRangeLabel = c.date_from 
              ? `${c.date_from} to ${c.date_to || 'Present'}`
              : 'Continuous Live Sync';

            return (
              <div key={c.id} style={{
                background: 'var(--bg-card)',
                backdropFilter: 'blur(12px)',
                border: isSyncing 
                  ? '1px solid rgba(34, 197, 94, 0.4)' 
                  : isPaused 
                    ? '1px solid rgba(245, 158, 11, 0.4)' 
                    : '1px solid var(--border-color)',
                borderRadius: 20,
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 18,
                boxShadow: isSyncing 
                  ? '0 8px 30px rgba(34, 197, 94, 0.08)' 
                  : 'var(--shadow)',
                position: 'relative',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                if (!isSyncing && !isPaused) e.currentTarget.style.borderColor = 'var(--accent)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                if (!isSyncing && !isPaused) e.currentTarget.style.borderColor = 'var(--border-color)';
              }}
              >
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: 'var(--text-bright)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Database size={18} style={{ color: 'var(--accent)' }} />
                      {c.exchange}
                    </h4>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      DATABASE ID: #{c.id}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <div>
                    {isSyncing ? (
                      <span style={{
                        fontSize: 9, padding: '4px 10px', borderRadius: 8,
                        background: 'rgba(34, 197, 94, 0.08)', color: '#22c55e',
                        fontWeight: 900, border: '1px solid rgba(34, 197, 94, 0.2)',
                        display: 'inline-flex', alignItems: 'center', gap: 6
                      }}>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }}></span>
                        SYNCING
                      </span>
                    ) : isPaused ? (
                      <span style={{
                        fontSize: 9, padding: '4px 10px', borderRadius: 8,
                        background: 'rgba(245, 158, 11, 0.08)', color: '#f59e0b',
                        fontWeight: 900, border: '1px solid rgba(245, 158, 11, 0.2)',
                        display: 'inline-flex', alignItems: 'center', gap: 6
                      }}>
                        <span className="animate-ping" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#f59e0b' }}></span>
                        PAUSED
                      </span>
                    ) : c.is_active ? (
                      <span style={{
                        fontSize: 9, padding: '4px 10px', borderRadius: 8,
                        background: 'rgba(59, 130, 246, 0.08)', color: '#3b82f6',
                        fontWeight: 900, border: '1px solid rgba(59, 130, 246, 0.2)'
                      }}>
                        SCHEDULED
                      </span>
                    ) : (
                      <span style={{
                        fontSize: 9, padding: '4px 10px', borderRadius: 8,
                        background: 'var(--bg-input)', color: 'var(--text-muted)',
                        fontWeight: 900, border: '1px solid var(--border-color)'
                      }}>
                        INACTIVE
                      </span>
                    )}
                  </div>
                </div>

                {/* Configurations Overview */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Market Scope:</span>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', fontSize: 11 }}>
                      {c.market_types?.length > 0 ? c.market_types.join(' & ') : 'None'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Interval Trigger:</span>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>
                      {c.is_active ? `Every ${c.sync_interval_mins} mins` : 'Scheduler Disabled'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Range:</span>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 700, fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} style={{ color: 'var(--accent)' }} />
                      {dateRangeLabel}
                      {c.date_from && (
                        <span style={{ fontSize: 9, padding: '1px 4px', background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e', borderRadius: 4, marginLeft: 4 }}>
                          Auto-Live Transition
                        </span>
                      )}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Active Timeframes:</span>
                    <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 180 }}>
                      {c.timeframes?.map(tf => (
                        <span key={tf} style={{
                          fontSize: 9, padding: '2px 6px', borderRadius: 4,
                          background: 'var(--bg-input)', color: 'var(--text-secondary)',
                          border: '1px solid var(--border-color)', fontWeight: 800
                        }}>{tf}</span>
                      )) || <span style={{ color: 'var(--text-muted)' }}>None</span>}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Symbols Mode:</span>
                    <span style={{ color: 'var(--text-bright)', fontWeight: 800, textTransform: 'uppercase', fontSize: 10 }}>
                      {c.symbols_mode === 'custom' 
                        ? `${c.custom_symbols?.length || 0} Custom Coins`
                        : 'All Exchange Coins'}
                    </span>
                  </div>
                </div>

                {/* Progress bar if active/syncing */}
                {(isSyncing || isPaused) && (
                  <div style={{ 
                    padding: 14, 
                    background: 'var(--bg-input)', 
                    borderRadius: 12, 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: 8,
                    border: '1px solid var(--border-color)' 
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700 }}>
                      <span style={{ color: 'var(--text-secondary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: 190 }}>
                        {isSyncing ? currentSymbol : 'Paused'}
                      </span>
                      <span style={{ color: 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>{progressPct}%</span>
                    </div>
                    <div style={{ width: '100%', height: 5, background: 'var(--border-color)', borderRadius: 2.5, overflow: 'hidden' }}>
                      <div style={{ 
                        width: `${progressPct}%`, 
                        height: '100%', 
                        background: isPaused ? '#f59e0b' : 'var(--accent)',
                        transition: 'width 0.4s ease' 
                      }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--text-muted)', fontWeight: 600 }}>
                      <span>Sync Progress:</span>
                      <span>{completed}/{total} coins</span>
                    </div>

                    {c.progress_info?.active_coins && c.progress_info.active_coins.length > 0 && (
                      <div style={{
                        marginTop: 4,
                        paddingTop: 8,
                        borderTop: '1px solid rgba(255, 255, 255, 0.04)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6
                      }}>
                        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Active Concurrent Fetches ({c.progress_info.active_coins.length}):
                        </span>
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '6px 12px',
                          maxHeight: 90,
                          overflowY: 'auto',
                          paddingRight: 4
                        }}>
                          {c.progress_info.active_coins.map((coin: string) => (
                            <div key={coin} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 9, color: 'var(--text-secondary)' }}>
                              <span style={{
                                display: 'inline-block',
                                width: 5,
                                height: 5,
                                borderRadius: '50%',
                                background: '#22c55e',
                                boxShadow: '0 0 6px #22c55e',
                                flexShrink: 0
                              }} />
                              <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{coin}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Last Sync Footer */}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={11} /> Last Synced:
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                    {c.last_sync_at ? new Date(c.last_sync_at).toLocaleString() : 'Never'}
                  </span>
                </div>

                {/* Buttons Control Row */}
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    onClick={() => openConfigModal(c)}
                    style={{
                      flex: 1, padding: '9px 12px', borderRadius: 10,
                      background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                      color: 'var(--text-secondary)', fontSize: 11, fontWeight: 700,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                      transition: 'all 0.15s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'var(--text-bright)';
                      e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'var(--text-secondary)';
                      e.currentTarget.style.background = 'var(--bg-input)';
                    }}
                  >
                    <Sliders size={12} /> Configure
                  </button>

                  {/* Contextual Run Action Button */}
                  {isSyncing ? (
                    <>
                      <button
                        onClick={() => handlePauseSync(c.id)}
                        style={{
                          padding: '9px 12px', borderRadius: 10,
                          background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)',
                          color: '#f59e0b', fontSize: 11, fontWeight: 800,
                          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                          transition: 'all 0.15s'
                        }}
                        title="Pause sync run"
                      >
                        <Pause size={12} /> Pause
                      </button>
                      <button
                        onClick={() => handleStopSync(c.id)}
                        style={{
                          padding: '9px 12px', borderRadius: 10,
                          background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)',
                          color: '#ef4444', fontSize: 11, fontWeight: 800,
                          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                          transition: 'all 0.15s'
                        }}
                        title="Stop sync run"
                      >
                        <StopCircle size={12} /> Stop
                      </button>
                    </>
                  ) : isPaused ? (
                    <>
                      <button
                        onClick={() => handleResumeSync(c.id)}
                        style={{
                          padding: '9px 14px', borderRadius: 10,
                          background: 'rgba(34, 197, 94, 0.08)', border: '1px solid rgba(34, 197, 94, 0.2)',
                          color: '#22c55e', fontSize: 11, fontWeight: 800,
                          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                          transition: 'all 0.15s'
                        }}
                      >
                        <Play size={12} /> Resume
                      </button>
                      <button
                        onClick={() => handleStopSync(c.id)}
                        style={{
                          padding: '9px 12px', borderRadius: 10,
                          background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)',
                          color: '#ef4444', fontSize: 11, fontWeight: 800,
                          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                          transition: 'all 0.15s'
                        }}
                      >
                        <StopCircle size={12} /> Stop
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleStartSync(c.id)}
                      style={{
                        padding: '9px 16px', borderRadius: 10,
                        background: 'rgba(34, 197, 94, 0.08)', border: '1px solid rgba(34, 197, 94, 0.2)',
                        color: '#22c55e', fontSize: 11, fontWeight: 800,
                        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(34, 197, 94, 0.15)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(34, 197, 94, 0.08)';
                      }}
                    >
                      <Play size={12} /> Run Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Configuration Details Modal */}
      {selectedExchange && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(6, 6, 8, 0.88)',
          backdropFilter: 'blur(16px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            borderRadius: 24,
            width: '100%',
            maxWidth: 720,
            boxShadow: '0 30px 70px -15px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255,255,255,0.05)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            animation: 'modalSlideIn 0.3s ease-out'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '24px 32px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 19, fontWeight: 900, color: 'var(--text-bright)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={20} style={{ color: 'var(--accent)' }} />
                  Configure {selectedExchange.exchange} Syncer
                </h3>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Set parameters for continuous historical candle harvesting.
                </span>
              </div>
              <button
                onClick={closeConfigModal}
                style={{
                  background: 'none', border: 'none', color: 'var(--text-muted)',
                  cursor: 'pointer', padding: 6, borderRadius: 8, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--text-bright)';
                  e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--text-muted)';
                  e.currentTarget.style.background = 'none';
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{
              padding: '28px 32px',
              overflowY: 'auto',
              maxHeight: 'calc(85vh - 120px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 24
            }}>
              {/* Scheduler Toggle & Sync Interval */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, borderBottom: '1px solid var(--border-color)', paddingBottom: 20 }}>
                <div style={{ flex: 1, minWidth: 220, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h5 style={{ margin: 0, fontSize: 13, fontWeight: 900, color: 'var(--text-bright)' }}>
                      Auto-Sync Scheduler
                    </h5>
                    <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--text-muted)' }}>
                      Periodically harvest latest candles in the background
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsActiveSched(!isActiveSched)}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex',
                      color: isActiveSched ? 'var(--accent)' : 'var(--text-muted)',
                      transition: 'transform 0.15s'
                    }}
                    onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.95)'}
                    onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    {isActiveSched ? <ToggleRight size={44} /> : <ToggleLeft size={44} />}
                  </button>
                </div>

                <div style={{ width: 200 }}>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 900, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Sync Interval (Minutes)
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="number"
                      value={syncInterval}
                      onChange={(e) => setSyncInterval(e.target.value)}
                      disabled={updatingId !== null}
                      style={{
                        flex: 1, padding: '10px 14px', borderRadius: 10,
                        border: '1px solid var(--border-color)', background: 'var(--bg-input)',
                        color: 'var(--text-bright)', fontSize: 13, fontWeight: 800
                      }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>mins</span>
                  </div>
                </div>
              </div>

              {/* Market Types & Timeframes */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 32 }}>
                {/* Markets Selection */}
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 900, color: 'var(--text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Market Types
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {['spot', 'futures'].map(t => {
                      const isCoinbaseFutures = selectedExchange.exchange === 'coinbase' && t === 'futures';
                      return (
                        <label key={t} style={{
                          display: 'flex', alignItems: 'center', gap: 12,
                          fontSize: 13, fontWeight: 700, color: isCoinbaseFutures ? 'var(--text-muted)' : 'var(--text-bright)',
                          cursor: isCoinbaseFutures ? 'not-allowed' : 'pointer',
                          opacity: isCoinbaseFutures ? 0.4 : 1,
                          userSelect: 'none'
                        }}>
                          <input
                            type="checkbox"
                            checked={marketTypes.includes(t)}
                            onChange={() => handleToggleMarketType(t)}
                            disabled={isCoinbaseFutures || updatingId !== null}
                            style={{ 
                              width: 18, 
                              height: 18, 
                              accentColor: 'var(--accent)',
                              cursor: isCoinbaseFutures ? 'not-allowed' : 'pointer'
                            }}
                          />
                          <span style={{ textTransform: 'capitalize' }}>{t} Market</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Timeframes Selection */}
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 900, color: 'var(--text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Target Timeframes
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {['5m', '15m', '30m', '45m', '1h', '2h', '3h', '4h', '1d'].map(tf => {
                      const active = timeframes.includes(tf);
                      return (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => handleToggleTimeframe(tf)}
                          disabled={updatingId !== null}
                          style={{
                            padding: '8px 4px', borderRadius: 8, fontSize: 11, fontWeight: 800,
                            cursor: 'pointer', transition: 'all 0.15s', textAlign: 'center',
                            background: active ? 'var(--accent)' : 'var(--bg-input)',
                            color: active ? 'var(--bg-primary)' : 'var(--text-secondary)',
                            border: active ? '1px solid var(--accent)' : '1px solid var(--border-color)'
                          }}
                        >
                          {tf}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Historical Date Range */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 900, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Historical Candle Sync Range
                  </label>
                  <span style={{
                    fontSize: 9,
                    padding: '4px 10px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    color: 'var(--text-bright)',
                    borderRadius: 20,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }}></span>
                    Auto-Live Transition Active
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>
                      Start Date (From)
                    </label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      disabled={updatingId !== null}
                      style={{
                        width: '100%', padding: '10px 14px', borderRadius: 10,
                        border: '1px solid var(--border-color)', background: 'var(--bg-input)',
                        color: 'var(--text-bright)', fontSize: 12, fontWeight: 700
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>
                      End Date (To)
                    </label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      disabled={updatingId !== null}
                      placeholder="Present (dynamic)"
                      style={{
                        width: '100%', padding: '10px 14px', borderRadius: 10,
                        border: '1px solid var(--border-color)', background: 'var(--bg-input)',
                        color: 'var(--text-bright)', fontSize: 12, fontWeight: 700
                      }}
                    />
                  </div>
                </div>
                <div style={{
                  background: 'rgba(255, 255, 255, 0.01)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  padding: '16px 20px',
                  borderRadius: 16,
                  marginTop: 12,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.03)'
                }}>
                  <Sparkles size={16} style={{ color: 'var(--accent)', marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <h5 style={{ margin: 0, fontSize: 11, fontWeight: 900, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Smart Transition Mode
                    </h5>
                    <p style={{ margin: '4px 0 0', fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.5, fontWeight: 500 }}>
                      Once the historical sync completes for your specified range, the backend worker will clear the dates and transition to continuous live updates automatically.
                    </p>
                  </div>
                </div>
              </div>

              {/* Database Cache Stats & Operations */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 900, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Database Cache Information
                    </label>
                    {cacheStats && (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <Clock size={11} style={{ color: 'var(--accent)' }} />
                        <span>Last fetched: {getRelativeTime(cacheStats.last_sync_at)}</span>
                        {cacheStats.last_sync_at && (
                          <span style={{ fontSize: 9, opacity: 0.7 }}>({new Date(cacheStats.last_sync_at).toLocaleString()})</span>
                        )}
                      </div>
                    )}
                  </div>
                  {cacheStatsLoading && (
                    <RefreshCw size={12} style={{ color: 'var(--accent)', animation: 'spin 1.2s linear infinite' }} />
                  )}
                </div>

                {cacheStats ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, background: 'rgba(255, 255, 255, 0.01)', padding: 16, borderRadius: 16, border: '1px solid rgba(255, 255, 255, 0.04)' }}>
                    {/* Spot Cache Column */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <span style={{ fontWeight: 800, color: 'var(--text-bright)', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 6, borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: 6 }}>
                        <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }}></span>
                        Spot Database
                      </span>
                      
                      {Object.keys(cacheStats.spot).length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {(() => {
                            const TF_ORDER: Record<string, number> = { '5m': 1, '15m': 2, '30m': 3, '45m': 4, '1h': 5, '2h': 6, '3h': 7, '4h': 8, '1d': 9 };
                            const sortedTfs = Object.keys(cacheStats.spot).sort((a, b) => (TF_ORDER[a] || 99) - (TF_ORDER[b] || 99));
                            
                            return sortedTfs.map(tf => {
                              const stat = cacheStats.spot[tf];
                              const isCleanActive = activeCleanRow?.marketType === 'spot' && activeCleanRow?.timeframe === tf;
                              
                              return (
                                <div key={tf} style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6, padding: '8px 12px', background: 'var(--bg-input)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                      <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 6, background: 'rgba(59, 130, 246, 0.08)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.15)', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                                        {tf}
                                      </span>
                                      <span style={{ color: 'var(--text-secondary)', fontWeight: 700, fontSize: 11 }}>
                                        {stat.count} coins
                                      </span>
                                    </div>
                                    <span style={{ color: 'var(--text-muted)', fontSize: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
                                      <Calendar size={11} style={{ opacity: 0.6 }} />
                                      {stat.start} → {stat.end}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isCleanActive) {
                                          setActiveCleanRow(null);
                                        } else {
                                          setActiveCleanRow({ marketType: 'spot', timeframe: tf });
                                          setRowCleanDateFrom('');
                                          setRowCleanDateTo('');
                                        }
                                      }}
                                      style={{
                                        padding: '4px 8px', borderRadius: 6, background: isCleanActive ? 'rgba(239, 68, 68, 0.08)' : 'var(--bg-secondary)',
                                        border: isCleanActive ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid var(--border-color)', color: isCleanActive ? '#ef4444' : 'var(--text-secondary)',
                                        fontSize: 9, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.15s'
                                      }}
                                    >
                                      {isCleanActive ? <X size={10} /> : <Sliders size={10} />}
                                      {isCleanActive ? 'Close' : 'Clean'}
                                    </button>
                                  </div>
                                  
                                  {isCleanActive && (
                                    <div style={{ padding: '10px 0 2px 0', borderTop: '1px solid rgba(255,255,255,0.03)', marginTop: 4, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                      <div style={{ display: 'flex', gap: 8 }}>
                                        <button
                                          type="button"
                                          disabled={isCleaning}
                                          onClick={() => handleCleanCacheTimeframe('spot', tf, 'all')}
                                          style={{ flex: 1, padding: '6px 12px', borderRadius: 8, background: 'rgba(239, 68, 68, 0.06)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.15)', fontSize: 10, fontWeight: 800, cursor: 'pointer', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                                        >
                                          {isCleaning ? <RefreshCw size={10} style={{ animation: 'spin 1.2s linear infinite' }} /> : <StopCircle size={10} />}
                                          Clear All {tf} Data
                                        </button>
                                      </div>
                                      
                                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.02)', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                        <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--text-muted)' }}>PRUNE BY DATE RANGE:</span>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                                          <div style={{ flex: 1 }}>
                                            <input
                                              type="date"
                                              value={rowCleanDateFrom}
                                              onChange={e => setRowCleanDateFrom(e.target.value)}
                                              style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-bright)', fontSize: 10 }}
                                            />
                                          </div>
                                          <div style={{ flex: 1 }}>
                                            <input
                                              type="date"
                                              value={rowCleanDateTo}
                                              onChange={e => setRowCleanDateTo(e.target.value)}
                                              style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-bright)', fontSize: 10 }}
                                            />
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isCleaning || !rowCleanDateFrom || !rowCleanDateTo}
                                            onClick={() => handleCleanCacheTimeframe('spot', tf, 'range', rowCleanDateFrom, rowCleanDateTo)}
                                            style={{
                                              padding: '5px 10px', borderRadius: 6,
                                              background: (rowCleanDateFrom && rowCleanDateTo) ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
                                              color: (rowCleanDateFrom && rowCleanDateTo) ? '#60a5fa' : 'var(--text-muted)',
                                              border: (rowCleanDateFrom && rowCleanDateTo) ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid var(--border-color)',
                                              fontSize: 9, fontWeight: 800,
                                              cursor: (rowCleanDateFrom && rowCleanDateTo) ? 'pointer' : 'not-allowed',
                                              transition: 'all 0.15s'
                                            }}
                                          >
                                            Prune
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          })()}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0', border: '1px dashed rgba(255,255,255,0.03)', borderRadius: 10 }}>
                          No cached Spot data
                        </div>
                      )}
                    </div>

                    {/* Futures Cache Column */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, borderLeft: '1px solid rgba(255,255,255,0.04)', paddingLeft: 24 }}>
                      <span style={{ fontWeight: 800, color: 'var(--text-bright)', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 6, borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: 6 }}>
                        <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--warning)' }}></span>
                        Futures Database
                      </span>
                      
                      {Object.keys(cacheStats.futures).length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {(() => {
                            const TF_ORDER: Record<string, number> = { '5m': 1, '15m': 2, '30m': 3, '45m': 4, '1h': 5, '2h': 6, '3h': 7, '4h': 8, '1d': 9 };
                            const sortedTfs = Object.keys(cacheStats.futures).sort((a, b) => (TF_ORDER[a] || 99) - (TF_ORDER[b] || 99));
                            
                            return sortedTfs.map(tf => {
                              const stat = cacheStats.futures[tf];
                              const isCleanActive = activeCleanRow?.marketType === 'futures' && activeCleanRow?.timeframe === tf;
                              
                              return (
                                <div key={tf} style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6, padding: '8px 12px', background: 'var(--bg-input)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                      <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 6, background: 'rgba(245, 158, 11, 0.08)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.15)', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                                        {tf}
                                      </span>
                                      <span style={{ color: 'var(--text-secondary)', fontWeight: 700, fontSize: 11 }}>
                                        {stat.count} coins
                                      </span>
                                    </div>
                                    <span style={{ color: 'var(--text-muted)', fontSize: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
                                      <Calendar size={11} style={{ opacity: 0.6 }} />
                                      {stat.start} → {stat.end}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isCleanActive) {
                                          setActiveCleanRow(null);
                                        } else {
                                          setActiveCleanRow({ marketType: 'futures', timeframe: tf });
                                          setRowCleanDateFrom('');
                                          setRowCleanDateTo('');
                                        }
                                      }}
                                      style={{
                                        padding: '4px 8px', borderRadius: 6, background: isCleanActive ? 'rgba(239, 68, 68, 0.08)' : 'var(--bg-secondary)',
                                        border: isCleanActive ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid var(--border-color)', color: isCleanActive ? '#ef4444' : 'var(--text-secondary)',
                                        fontSize: 9, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.15s'
                                      }}
                                    >
                                      {isCleanActive ? <X size={10} /> : <Sliders size={10} />}
                                      {isCleanActive ? 'Close' : 'Clean'}
                                    </button>
                                  </div>
                                  
                                  {isCleanActive && (
                                    <div style={{ padding: '10px 0 2px 0', borderTop: '1px solid rgba(255,255,255,0.03)', marginTop: 4, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                      <div style={{ display: 'flex', gap: 8 }}>
                                        <button
                                          type="button"
                                          disabled={isCleaning}
                                          onClick={() => handleCleanCacheTimeframe('futures', tf, 'all')}
                                          style={{ flex: 1, padding: '6px 12px', borderRadius: 8, background: 'rgba(239, 68, 68, 0.06)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.15)', fontSize: 10, fontWeight: 800, cursor: 'pointer', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                                        >
                                          {isCleaning ? <RefreshCw size={10} style={{ animation: 'spin 1.2s linear infinite' }} /> : <StopCircle size={10} />}
                                          Clear All {tf} Data
                                        </button>
                                      </div>
                                      
                                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.02)', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                        <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--text-muted)' }}>PRUNE BY DATE RANGE:</span>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                                          <div style={{ flex: 1 }}>
                                            <input
                                              type="date"
                                              value={rowCleanDateFrom}
                                              onChange={e => setRowCleanDateFrom(e.target.value)}
                                              style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-bright)', fontSize: 10 }}
                                            />
                                          </div>
                                          <div style={{ flex: 1 }}>
                                            <input
                                              type="date"
                                              value={rowCleanDateTo}
                                              onChange={e => setRowCleanDateTo(e.target.value)}
                                              style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-input)', color: 'var(--text-bright)', fontSize: 10 }}
                                            />
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isCleaning || !rowCleanDateFrom || !rowCleanDateTo}
                                            onClick={() => handleCleanCacheTimeframe('futures', tf, 'range', rowCleanDateFrom, rowCleanDateTo)}
                                            style={{
                                              padding: '5px 10px', borderRadius: 6,
                                              background: (rowCleanDateFrom && rowCleanDateTo) ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
                                              color: (rowCleanDateFrom && rowCleanDateTo) ? '#60a5fa' : 'var(--text-muted)',
                                              border: (rowCleanDateFrom && rowCleanDateTo) ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid var(--border-color)',
                                              fontSize: 9, fontWeight: 800,
                                              cursor: (rowCleanDateFrom && rowCleanDateTo) ? 'pointer' : 'not-allowed',
                                              transition: 'all 0.15s'
                                            }}
                                          >
                                            Prune
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          })()}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0', border: '1px dashed rgba(255,255,255,0.03)', borderRadius: 10 }}>
                          No cached Futures data
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '14px 20px', background: 'var(--bg-input)', borderRadius: 16, border: '1px dashed var(--border-color)', textAlign: 'center' }}>
                    Loading database cache details...
                  </div>
                )}

                {/* Master Cleaning Button */}
                {cacheStats && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                    <button
                      type="button"
                      disabled={isCleaning}
                      onClick={() => {
                        setCleanMode('all');
                        handleCleanCache();
                      }}
                      style={{
                        padding: '8px 14px', borderRadius: 10,
                        background: 'rgba(255, 255, 255, 0.02)', color: 'var(--text-secondary)',
                        border: '1px solid var(--border-color)', fontSize: 11, fontWeight: 700,
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background = 'rgba(239, 68, 68, 0.06)';
                        e.currentTarget.style.color = '#ef4444';
                        e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.2)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                        e.currentTarget.style.color = 'var(--text-secondary)';
                        e.currentTarget.style.borderColor = 'var(--border-color)';
                      }}
                    >
                      <Database size={13} />
                      Wipe Entire Cache Database
                    </button>
                  </div>
                )}
              </div>

              {/* Symbols Mode & Custom Symbols List */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 20 }}>
                <label style={{ display: 'block', fontSize: 10, fontWeight: 900, color: 'var(--text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Target Symbols Mode
                </label>
                
                <div style={{ display: 'flex', gap: 24, marginBottom: 14 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-bright)', cursor: 'pointer', userSelect: 'none' }}>
                    <input
                      type="radio"
                      name="symbolsMode"
                      value="all"
                      checked={symbolsMode === 'all'}
                      onChange={() => setSymbolsMode('all')}
                      disabled={updatingId !== null}
                      style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                    />
                    All Exchange Markets
                  </label>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-bright)', cursor: 'pointer', userSelect: 'none' }}>
                    <input
                      type="radio"
                      name="symbolsMode"
                      value="custom"
                      checked={symbolsMode === 'custom'}
                      onChange={() => setSymbolsMode('custom')}
                      disabled={updatingId !== null}
                      style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                    />
                    Custom Symbols Selection
                  </label>
                </div>

                {symbolsMode === 'custom' && (
                  <div style={{ animation: 'fadeIn 0.25s cubic-bezier(0.4, 0, 0.2, 1)', display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* Coin Presets Panel */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      background: 'rgba(255, 255, 255, 0.01)',
                      padding: '16px',
                      borderRadius: 16,
                      border: '1px solid rgba(255, 255, 255, 0.04)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Sliders size={12} style={{ color: 'var(--accent)' }} />
                          <span style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Universe Presets:
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          {['top_10', 'top_20', 'top_30', 'top_50', 'top_100', 'all'].map(presetKey => {
                            const label = presetKey === 'all' ? 'All Coins' : presetKey.replace('_', ' ').toUpperCase();
                            const isActive = activePreset === presetKey;
                            const isLoading = loadingPresetKey === presetKey;
                            return (
                              <button
                                key={presetKey}
                                type="button"
                                disabled={presetLoading || updatingId !== null}
                                onClick={() => loadSymbolsPreset(presetKey)}
                                style={{
                                  padding: '6px 12px', borderRadius: 8, fontSize: 9, fontWeight: 800,
                                  background: isActive ? 'var(--accent-dim)' : 'var(--bg-input)',
                                  color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                                  border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border-color)'}`,
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease', display: 'inline-flex', alignItems: 'center',
                                  gap: 6,
                                  boxShadow: isActive ? '0 0 12px rgba(96,165,250,0.2)' : '0 2px 4px rgba(0,0,0,0.1)'
                                }}
                                onMouseEnter={(e) => {
                                  if (!isActive) {
                                    e.currentTarget.style.borderColor = 'var(--accent)';
                                    e.currentTarget.style.color = 'var(--accent)';
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!isActive) {
                                    e.currentTarget.style.borderColor = 'var(--border-color)';
                                    e.currentTarget.style.color = 'var(--text-secondary)';
                                  }
                                }}
                              >
                                {isLoading && (
                                  <RefreshCw size={10} style={{ color: 'var(--accent)', animation: 'spin 1.2s linear infinite' }} />
                                )}
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Search box autocomplete */}
                    <div ref={searchRef} style={{ position: 'relative' }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                          <input
                            type="text"
                            value={symbolSearch}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            onFocus={() => {
                              setSuggestions(symbolSearch
                                ? allSymbols.filter(s => s.includes(symbolSearch.toUpperCase())).slice(0, 10)
                                : QUICK_PICKS.filter(s => !customSymbols.includes(s))
                              );
                              setShowDropdown(true);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); addSymbolFromSearch(); }
                              if (e.key === 'Escape') setShowDropdown(false);
                            }}
                            disabled={updatingId !== null || presetLoading}
                            placeholder="Search coin (e.g. BTC, ETH, SOL, DOGE)..."
                            style={{
                              width: '100%', padding: '12px 14px 12px 36px', borderRadius: 12,
                              border: '1px solid var(--border-color)', background: 'var(--bg-input)',
                              color: 'var(--text-bright)', fontSize: 12, fontWeight: 700,
                              outline: 'none', transition: 'all 0.15s'
                            }}
                            onFocusCapture={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                            onBlurCapture={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={addSymbolFromSearch}
                          disabled={!symbolSearch.trim() || updatingId !== null || presetLoading}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 6,
                            padding: '0 18px', borderRadius: 12,
                            background: symbolSearch.trim() ? 'var(--accent)' : 'var(--bg-secondary)',
                            color: symbolSearch.trim() ? 'var(--bg-primary)' : 'var(--text-muted)',
                            fontWeight: 800, fontSize: 12,
                            cursor: symbolSearch.trim() ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease',
                            border: '1px solid var(--border-color)'
                          }}
                        >
                          <Plus size={14} /> Add
                        </button>
                      </div>

                      {/* Autocomplete suggestions dropdown */}
                      {showDropdown && suggestions.length > 0 && (
                        <div style={{
                          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
                          background: 'var(--bg-card)', border: '1px solid var(--border-color)',
                          borderRadius: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.6)',
                          maxHeight: 220, overflowY: 'auto', marginTop: 6,
                          backdropFilter: 'blur(16px)'
                        }}>
                          {!symbolSearch && (
                            <div style={{ padding: '8px 12px', fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--border-color)' }}>
                              Popular Suggestions
                            </div>
                          )}
                          {suggestions.map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onMouseDown={(e) => { e.preventDefault(); addSymbol(sym); }}
                              style={{
                                display: 'block', width: '100%', textAlign: 'left',
                                padding: '10px 14px', background: 'transparent',
                                border: 'none', color: 'var(--text-primary)',
                                fontSize: 12, fontWeight: 600,
                                cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.01)'
                              }}
                              onMouseEnter={e => {
                                e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                                e.currentTarget.style.color = 'var(--accent)';
                              }}
                              onMouseLeave={e => {
                                e.currentTarget.style.background = 'transparent';
                                e.currentTarget.style.color = 'var(--text-primary)';
                              }}
                            >
                              + {sym}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {addError && (
                      <div style={{ color: '#ef4444', fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <AlertCircle size={12} /> {addError}
                      </div>
                    )}

                    {/* Selected Coins Grid/Chips */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          Selected Coins ({customSymbols.length})
                        </span>
                        {customSymbols.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomSymbols([]);
                              setActivePreset(null);
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 9, fontWeight: 800, textTransform: 'uppercase', cursor: 'pointer' }}
                            onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      <div style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: 16,
                        background: 'var(--bg-input)',
                        padding: 16,
                        minHeight: 80,
                        maxHeight: 200,
                        overflowY: 'auto',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        alignContent: 'flex-start'
                      }}>
                        {presetLoading ? (
                          <div style={{ display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 80, color: 'var(--accent)' }}>
                            <RefreshCw size={20} style={{ color: 'var(--accent)', animation: 'spin 1.2s linear infinite' }} />
                            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                              Loading Preset Coins...
                            </span>
                          </div>
                        ) : customSymbols.length === 0 ? (
                          <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 11, fontWeight: 600, border: '1px dashed rgba(255,255,255,0.05)', borderRadius: 10, padding: 12 }}>
                            No coins selected. Use presets or search to add coins to the custom list.
                          </div>
                        ) : (
                          customSymbols.map((sym) => {
                            const rank = allCoinsUniverse?.ranks[sym];
                            const isCmc = rank !== undefined;
                            
                            return (
                              <div
                                key={sym}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  padding: '4px 8px 4px 10px',
                                  borderRadius: 8,
                                  background: isCmc ? 'rgba(245, 158, 11, 0.02)' : 'rgba(255,255,255,0.01)',
                                  border: isCmc ? '1px solid rgba(245, 158, 11, 0.1)' : '1px solid rgba(255, 255, 255, 0.03)',
                                  fontSize: 11,
                                  fontWeight: 800,
                                  color: 'var(--text-bright)',
                                  transition: 'all 0.15s'
                                }}
                                onMouseEnter={e => {
                                  e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                                  e.currentTarget.style.borderColor = 'var(--accent)';
                                }}
                                onMouseLeave={e => {
                                  e.currentTarget.style.background = isCmc ? 'rgba(245, 158, 11, 0.02)' : 'rgba(255,255,255,0.01)';
                                  e.currentTarget.style.borderColor = isCmc ? 'rgba(245, 158, 11, 0.1)' : 'rgba(255, 255, 255, 0.03)';
                                }}
                              >
                                <span style={{
                                  fontSize: 9,
                                  fontWeight: 900,
                                  color: isCmc ? '#f59e0b' : '#a78bfa',
                                  marginRight: 2,
                                  fontFamily: 'var(--font-mono)'
                                }}>
                                  {isCmc ? `#${rank}` : `~`}
                                </span>
                                <span>{sym}</span>
                                <button
                                  type="button"
                                  onClick={() => removeSymbol(sym)}
                                  style={{
                                    background: 'none', border: 'none', color: 'var(--text-muted)',
                                    cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center',
                                    borderRadius: 4, transition: 'all 0.1s'
                                  }}
                                  onMouseEnter={e => {
                                    e.currentTarget.style.color = '#ef4444';
                                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)';
                                  }}
                                  onMouseLeave={e => {
                                    e.currentTarget.style.color = 'var(--text-muted)';
                                    e.currentTarget.style.background = 'none';
                                  }}
                                >
                                  <X size={10} />
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Progress details if currently active */}
              {selectedExchange.progress_info?.status === 'syncing' && (
                <div style={{ background: 'var(--bg-input)', borderRadius: 12, padding: 14, border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Syncing: {selectedExchange.progress_info?.current}</span>
                    <span style={{ color: 'var(--text-bright)' }}>
                      {selectedExchange.progress_info?.completed}/{selectedExchange.progress_info?.total}
                    </span>
                  </div>
                  <div style={{ width: '100%', height: 5, background: 'var(--border-color)', borderRadius: 2.5, overflow: 'hidden' }}>
                    <div style={{
                      width: `${selectedExchange.progress_info?.total ? Math.round((selectedExchange.progress_info.completed! / selectedExchange.progress_info.total!) * 100) : 0}%`,
                      height: '100%',
                      background: 'var(--accent)'
                    }} />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Controls */}
            <div style={{
              padding: '20px 32px',
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              {/* Left Side: Inline actions if running */}
              <div style={{ display: 'flex', gap: 8 }}>
                {selectedExchange.progress_info?.status === 'syncing' ? (
                  <>
                    <button
                      onClick={() => handlePauseSync(selectedExchange.id)}
                      disabled={updatingId !== null}
                      style={{
                        padding: '9px 14px', borderRadius: 10, background: 'rgba(245, 158, 11, 0.08)',
                        border: '1px solid rgba(245, 158, 11, 0.2)', color: '#f59e0b', fontSize: 11, fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <Pause size={12} style={{ display: 'inline', marginRight: 4 }} /> Pause Run
                    </button>
                    <button
                      onClick={() => handleStopSync(selectedExchange.id)}
                      disabled={updatingId !== null}
                      style={{
                        padding: '9px 14px', borderRadius: 10, background: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.2)', color: '#ef4444', fontSize: 11, fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <StopCircle size={12} style={{ display: 'inline', marginRight: 4 }} /> Stop Run
                    </button>
                  </>
                ) : selectedExchange.progress_info?.status === 'paused' ? (
                  <>
                    <button
                      onClick={() => handleResumeSync(selectedExchange.id)}
                      disabled={updatingId !== null}
                      style={{
                        padding: '9px 14px', borderRadius: 10, background: 'rgba(34, 197, 94, 0.08)',
                        border: '1px solid rgba(34, 197, 94, 0.2)', color: '#22c55e', fontSize: 11, fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <Play size={12} style={{ display: 'inline', marginRight: 4 }} /> Resume Run
                    </button>
                    <button
                      onClick={() => handleStopSync(selectedExchange.id)}
                      disabled={updatingId !== null}
                      style={{
                        padding: '9px 14px', borderRadius: 10, background: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.2)', color: '#ef4444', fontSize: 11, fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <StopCircle size={12} style={{ display: 'inline', marginRight: 4 }} /> Stop Run
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => handleStartSync(selectedExchange.id)}
                    disabled={updatingId !== null}
                    style={{
                      padding: '9px 16px', borderRadius: 10, background: 'rgba(34, 197, 94, 0.08)',
                      border: '1px solid rgba(34, 197, 94, 0.2)', color: '#22c55e', fontSize: 11, fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    <Play size={12} style={{ display: 'inline', marginRight: 4 }} /> Start Sync Now
                  </button>
                )}
              </div>

              {/* Right Side: Standard Save & Close */}
              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  onClick={closeConfigModal}
                  disabled={updatingId !== null}
                  style={{
                    padding: '9px 16px', borderRadius: 10, background: 'none',
                    border: '1px solid var(--border-color)', color: 'var(--text-secondary)',
                    fontSize: 11, fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveConfig}
                  disabled={updatingId !== null}
                  style={{
                    padding: '9px 18px', borderRadius: 10, background: 'var(--accent)',
                    color: 'var(--bg-primary)', border: 'none', fontSize: 11, fontWeight: 800,
                    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                    boxShadow: '0 4px 14px rgba(34, 197, 94, 0.2)'
                  }}
                >
                  {updatingId === selectedExchange.id ? (
                    <RefreshCw size={12} style={{ animation: 'spin 1.2s linear infinite' }} />
                  ) : (
                    <Save size={12} />
                  )}
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isAllFilterModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(6, 6, 8, 0.85)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1100,
          padding: 16
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: 20,
            width: '100%',
            maxWidth: 500,
            boxShadow: '0 30px 60px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255,255,255,0.02)',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            animation: 'modalSlideIn 0.2s ease-out'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ margin: 0, fontSize: 13, fontWeight: 900, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={16} style={{ color: 'var(--accent)' }} />
                Filter All Exchange Coins
              </h4>
              <button
                type="button"
                onClick={() => setIsAllFilterModalOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
              >
                <X size={16} />
              </button>
            </div>

            {allFilterModalLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '40px 0' }}>
                <RefreshCw size={24} style={{ color: 'var(--accent)', animation: 'spin 1.2s linear infinite' }} />
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Analyzing universe...</span>
              </div>
            ) : allFilterError ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '20px 0', color: '#ef4444' }}>
                <AlertCircle size={24} />
                <span style={{ fontSize: 12, fontWeight: 700 }}>{allFilterError}</span>
                <button
                  type="button"
                  onClick={openAllFilterModal}
                  style={{
                    padding: '8px 16px', borderRadius: 8, background: 'var(--accent)',
                    color: 'var(--bg-primary)', border: 'none', fontSize: 11, fontWeight: 800, cursor: 'pointer'
                  }}
                >
                  Retry Fetch
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  We loaded <b style={{ color: 'var(--text-bright)' }}>{allCoinsCount}</b> compliant coins on <b style={{ color: 'var(--accent)', textTransform: 'uppercase' }}>{selectedExchange?.exchange} {marketTypes[0]}</b>. Choose which subset to configure:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* Option 1: CMC Ranked Only */}
                  <button
                    type="button"
                    onClick={() => handleApplyAllFilterChoice('cmc')}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      background: 'rgba(255, 255, 255, 0.01)', border: '1px solid rgba(255, 255, 255, 0.04)',
                      borderRadius: 12, padding: '12px 16px', textAlign: 'left', cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = 'var(--accent)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.01)';
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '75%' }}>
                      <span style={{ fontSize: 12, fontWeight: 900, color: 'var(--text-bright)' }}>
                        CMC Ranked Coins (<span style={{ color: 'var(--accent)' }}>#</span>)
                      </span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        Only assets verified on CoinMarketCap (e.g. BTC, ETH, SOL).
                      </span>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '4px 8px', borderRadius: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-bright)' }}>
                      {cmcCoinsCount} Coins
                    </span>
                  </button>

                  {/* Option 2: Fallback Exchange Only */}
                  <button
                    type="button"
                    onClick={() => handleApplyAllFilterChoice('exchange')}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      background: 'rgba(255, 255, 255, 0.01)', border: '1px solid rgba(255, 255, 255, 0.04)',
                      borderRadius: 12, padding: '12px 16px', textAlign: 'left', cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = 'var(--accent)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.01)';
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '75%' }}>
                      <span style={{ fontSize: 12, fontWeight: 900, color: 'var(--text-bright)' }}>
                        Exchange Fallback Coins (<span style={{ color: '#a78bfa' }}>~</span>)
                      </span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        Speculative, new, or unranked coins listing on exchange.
                      </span>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '4px 8px', borderRadius: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-bright)' }}>
                      {exchangeCoinsCount} Coins
                    </span>
                  </button>

                  {/* Option 3: Mix All */}
                  <button
                    type="button"
                    onClick={() => handleApplyAllFilterChoice('mix')}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      background: 'rgba(255, 255, 255, 0.01)', border: '1px solid rgba(255, 255, 255, 0.04)',
                      borderRadius: 12, padding: '12px 16px', textAlign: 'left', cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = 'var(--accent)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.01)';
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '75%' }}>
                      <span style={{ fontSize: 12, fontWeight: 900, color: 'var(--text-bright)' }}>
                        Mix All (Ranked + Fallback)
                      </span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        Add all screening-compliant assets on this market.
                      </span>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '4px 8px', borderRadius: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-bright)' }}>
                      {allCoinsCount} Coins
                    </span>
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid var(--border-color)', paddingTop: 16 }}>
              <button
                type="button"
                onClick={() => setIsAllFilterModalOpen(false)}
                style={{
                  padding: '9px 16px', borderRadius: 10, background: 'none',
                  border: '1px solid var(--border-color)', color: 'var(--text-secondary)',
                  fontSize: 11, fontWeight: 700, cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
