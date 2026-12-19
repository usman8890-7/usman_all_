'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { botsApi, settingsApi, universeApi, dashboardApi } from '@/lib/api';
import { useTrading } from '@/context/TradingContext';
import { triggerToast } from '@/context/ToastContext';
import { triggerConfirm } from '@/context/ConfirmContext';
import { Bot, Play, Square, Trash2, Plus, RotateCw, StopCircle, RefreshCw, Coins, X, Shield, TrendingUp, Clock, Briefcase, Layers, Search, Settings, ChevronUp, ChevronDown, CheckCircle2 } from 'lucide-react';
import { useAuthOptional } from '@/context/AuthContext';
import { useUserProfile } from '@/context/UserProfileContext';
import { TIMEFRAMES, fmt, colors } from '@/lib/utils';
import {
  STRATEGY_OPTIONS,
  getDefaultRewardRatio,
  type MatrixDeployConfig,
  pairToStrategySettings,
} from '@/lib/pairBotConfig';
import { usePersistentTableState, useDebounce, exportTableToCSV, highlightSearchMatch } from '@/lib/tableUtils';

const getOriginalCoinColor = (sym: string): string => {
  const s = sym.toUpperCase();
  if (s.startsWith('BTC')) return '#F7931A';
  if (s.startsWith('ETH')) return '#627EEA';
  if (s.startsWith('SOL')) return '#9945FF';
  if (s.startsWith('BNB')) return '#F3BA2F';
  if (s.startsWith('XRP')) return '#346AA9';
  if (s.startsWith('ADA')) return '#0033AD';
  if (s.startsWith('DOGE')) return '#C2A633';
  if (s.startsWith('AVAX')) return '#E84142';
  if (s.startsWith('DOT')) return '#E6007A';
  if (s.startsWith('LINK')) return '#375BD2';
  // HSL hash fallback
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = s.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 75%, 60%)`;
};

const getCoinColor = (sym: string, isMounted: boolean): string => {
  if (isMounted && typeof document !== 'undefined') {
    const theme = document.documentElement.getAttribute('data-theme');
    if (theme === 'full-white') {
      return '#18181C'; // Crisp near-black/matte charcoal for white theme
    }
  }
  return '#CCCCCC'; // Softer, more premium silver/gray instead of pure harsh white
};

const EXCHANGE_FALLBACKS = [
  { id: 'binance', name: 'Binance' },
  { id: 'bybit', name: 'Bybit' },
  { id: 'okx', name: 'OKX' },
  { id: 'bitget', name: 'Bitget' },
  { id: 'kucoin', name: 'KuCoin' },
  { id: 'gate', name: 'Gate.io' },
  { id: 'mexc', name: 'MEXC' },
  { id: 'coinbase', name: 'Coinbase' },
];

const MARKET_TYPE_FALLBACKS = [
  { id: 'spot', name: 'Spot' },
  { id: 'futures', name: 'Futures' },
];

interface BotDeploymentFactoryProps {
  bots?: any[];
  settings?: any;
  matrixConfig?: MatrixDeployConfig | null;
  onRefresh: () => void;
  onlyForm?: boolean;
  initialCoins?: string[];
  initialMarketType?: 'spot' | 'futures';
  onCloseForm?: () => void;
  visibleForm?: boolean;
  onDeploySuccess?: () => void;
  initialConfig?: any;
}

export function BotDeploymentFactory({
  bots = [],
  settings: initialPropSettings,
  matrixConfig,
  onRefresh,
  onlyForm = false,
  initialCoins,
  initialMarketType,
  onCloseForm,
  visibleForm,
  onDeploySuccess,
  initialConfig,
}: BotDeploymentFactoryProps) {
  const [hasFetchedBackend, setHasFetchedBackend] = useState(false);

  // States for interactive table filtering, sorting, pagination using persistent state hook
  const [tableState, setTableState] = usePersistentTableState('ss_bots_table_state', {
    sortColumn: '',
    sortDirection: 'asc' as 'asc' | 'desc',
    pageSize: 10,
    currentPage: 1,
  });

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  const sortColumn = tableState.sortColumn;
  const sortDirection = tableState.sortDirection;
  const pageSize = tableState.pageSize;
  const currentPage = tableState.currentPage;

  const setCurrentPage = (page: number | ((prev: number) => number)) => {
    setTableState(prev => {
      const nextVal = typeof page === 'function' ? page(prev.currentPage) : page;
      return { ...prev, currentPage: nextVal };
    });
  };

  const setPageSize = (size: number) => {
    setTableState(prev => ({ ...prev, pageSize: size, currentPage: 1 }));
  };
  const {
    displayBalance,
    mode: globalMode,
    paperBalance,
    demoBalance,
    liveBalance,
    connected,
    hasKeys,
    allBalances,
    exchange: activeTradingExchange,
  } = useTrading();
  const auth = useAuthOptional();
  const isAuth = auth?.isAuthenticated ?? false;
  const { getStorageKey } = useUserProfile();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const modalRef = useRef<HTMLDivElement | null>(null);

  const [settings, setSettings] = useState<any>(initialPropSettings);

  useEffect(() => {
    if (initialPropSettings) {
      setSettings(initialPropSettings);
    } else if (onlyForm) {
      const fetchSettings = async () => {
        try {
          const { data } = await dashboardApi.getDashboard();
          setSettings(data.settings);
        } catch (err) {
          console.warn('Failed to fetch settings internally in BotDeploymentFactory', err);
        }
      };
      fetchSettings();
    }
  }, [initialPropSettings, onlyForm]);

  const showFormQuery = searchParams.get('deploy') === 'true';
  const [showForm, setShowFormState] = useState(onlyForm ? !!visibleForm : false);

  // On mount: if ?deploy=true is in the URL, immediately strip it via replaceState
  // so that a hard-refresh can never reuse the param to auto-open the modal.
  useEffect(() => {
    if (!onlyForm && typeof window !== 'undefined' && showFormQuery) {
      const cleanParams = new URLSearchParams(window.location.search);
      cleanParams.delete('deploy');
      const newUrl = cleanParams.toString()
        ? `${window.location.pathname}?${cleanParams.toString()}`
        : window.location.pathname;
      window.history.replaceState(null, '', newUrl);
    }
   
  }, []); // run once on mount only

  useEffect(() => {
    if (onlyForm) {
      if (visibleForm !== undefined) {
        setShowFormState(visibleForm);
      }
    } else {
      if (showFormQuery) {
        setShowFormState(true);
      } else {
        setShowFormState(false);
      }
    }
  }, [showFormQuery, onlyForm, visibleForm]);

  useEffect(() => {
    if (showForm) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showForm]);

  const setShowForm = (val: boolean) => {
    setShowFormState(val);
    if (!val) {
      setHasFetchedBackend(false);
      setShowCompoundingModal(false);
    }
    if (onlyForm) {
      if (onCloseForm && !val) {
        onCloseForm();
      }
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (val) {
      params.set('deploy', 'true');
      // Use replace (not push) so ?deploy=true is never added to browser history.
      // This prevents back-button or hard-refresh from re-opening the modal.
      navigate(`${window.location.pathname}?${params.toString()}`, { replace: true });
    } else {
      params.delete('deploy');
      // Immediately strip the param from the URL on close — no browser history entry.
      const cleanUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState(null, '', cleanUrl);
      navigate(cleanUrl, { replace: true });
    }
    try {
      // Always clear the persisted open-state key when closing so localStorage
      // can never reopen the modal on refresh either.
      localStorage.setItem(getStorageKey('ss_show_deploy_form'), String(val));
      if (!val) localStorage.removeItem(getStorageKey('ss_show_deploy_form'));
    } catch {
      /* ignore */
    }
  };
  // coinMode is locked to manual to remove matrix options from the deployment modal
  const coinMode = 'manual' as any;
  // deployType: 'individual' = separate bot instances, 'portfolio' = single unified multi-coin bot
  const [deployType, setDeployType] = useState<'individual' | 'portfolio'>('individual');
  // selectedCoins: array of symbols for multi-coin support
  const [selectedCoins, setSelectedCoins] = useState<string[]>([]);
  // Filter for Bot History modal
  const [historyFilterMode, setHistoryFilterMode] = useState<string>('all');
  // Per-coin dedicated fund allocations: { 'BTCUSDT': '100', 'ETHUSDT': '200' }
  const [coinAllocations, setCoinAllocations] = useState<Record<string, string>>({});
  // Per-coin leverage settings overrides: { 'BTCUSDT': '125', 'ETHUSDT': '100' }
  const [coinLeverageSettings, setCoinLeverageSettings] = useState<Record<string, string>>({});
  const [coinMaxLeverages, setCoinMaxLeverages] = useState<Record<string, number>>({});
  const [customCoinInput, setCustomCoinInput] = useState('');
  const [customCoinError, setCustomCoinError] = useState('');
  const [toast, setToast] = useState<{ show: boolean; message: string }>({ show: false, message: '' });

  // Auto-hide toast after 3 seconds
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast(prev => ({ ...prev, show: false }));
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  // Dynamic exchange and market type states
  const [exchangesList, setExchangesList] = useState<{ id: string; name: string }[]>(EXCHANGE_FALLBACKS);
  const [marketTypesList, setMarketTypesList] = useState<{ id: string; name: string }[]>(MARKET_TYPE_FALLBACKS);
  const [loadingMarketTypes, setLoadingMarketTypes] = useState(false);
  const [deployBalance, setDeployBalance] = useState<{
    connected: boolean;
    has_keys: boolean;
    exchange: string;
    mode: string;
    market_type: string;
    total_balance: number;
    free_balance: number;
    used_balance: number;
    assets?: any[];
    message?: string;
  } | null>(null);
  const [deployBalanceLoading, setDeployBalanceLoading] = useState(false);
  const [showCompoundingModal, setShowCompoundingModal] = useState(false);
  const [showAdvancedParams, setShowAdvancedParams] = useState(false);
  const [showAdvancedLossLimit, setShowAdvancedLossLimit] = useState(false);
  const advancedParamsRef = useRef<HTMLDivElement>(null);

  const [activeManageBot, setActiveManageBot] = useState<any | null>(null);
  const [manageSaving, setManageSaving] = useState(false);
  const [loadedBotId, setLoadedBotId] = useState<string | null>(null);
  const [deployBotId, setDeployBotId] = useState('');
  const [loadingConfig, setLoadingConfig] = useState(false);

  // States and refs for strict coin universe search autocomplete dropdown
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [symbolSuggestions, setSymbolSuggestions] = useState<string[]>([]);
  const [showSymbolDropdown, setShowSymbolDropdown] = useState(false);
  const [addSymbolLoading, setAddSymbolLoading] = useState(false);
  const symbolSearchRef = useRef<HTMLDivElement>(null);

  // Fetch supported exchanges list on mount
  useEffect(() => {
    const fetchExchanges = async () => {
      try {
        const { data } = await universeApi.exchanges();
        if (data && data.exchanges) {
          setExchangesList(data.exchanges);
        }
      } catch {
        setExchangesList(EXCHANGE_FALLBACKS);
      }
    };
    fetchExchanges();
  }, []);

  const [form, setForm] = useState({
    name: 'Bot 1',
    strategy_id: 'smc_holy_combo',
    exchange: settings?.exchange || 'binance',
    symbol: 'BTCUSDT',
    timeframes: ['1h'] as string[],
    mode: settings?.mode || globalMode || 'paper',
    market_type: settings?.market_type || 'futures',
    fund_allocation: '',
    allocation_mode: 'per_coin' as 'combined' | 'per_coin',
    allocation_distribution: 'divide_equally' as 'divide_equally' | 'full_allocation_each',
    compounding_enabled: false,
    compounding_frequency: 'monthly' as 'daily' | 'weekly' | 'monthly' | 'custom_days',
    compounding_reinvest_pct: '50.0',
    compounding_custom_days: '15',
    compounding_cap: '',
    account_size: '',
    allocated_size: '',
    risk_pct: '1.0',
    account_loss_limit_usd: '',
    loss_limit_pct: '',
    loss_limit_type: 'combined' as 'combined' | 'individual',
    loss_limit_relative_to_allocated: true,
    reward_ratio: '5.3',
    max_trades_per_day: '',
    max_concurrent: '1',
    direction: 'both',
    stop_loss_pct: '',
    take_profit_rr: '5.3',
    leverage: '10',
    leverage_mode: 'custom',
    margin_mode: 'cross',
    entry_offset: '0.5',
    use_2x_sl_3_2_rr: false,
    partial_rr: '',
    partial_pct: '50.0',
  });

  const [modalCompoundingFrequency, setModalCompoundingFrequency] = useState<'daily' | 'weekly' | 'monthly' | 'custom_days'>('monthly');
  const [modalCompoundingReinvestPct, setModalCompoundingReinvestPct] = useState('50.0');
  const [modalCompoundingCustomDays, setModalCompoundingCustomDays] = useState('15');
  const [modalCompoundingCap, setModalCompoundingCap] = useState('');

  const openCompoundingModal = () => {
    setModalCompoundingFrequency(form.compounding_frequency || 'monthly');
    setModalCompoundingReinvestPct(form.compounding_reinvest_pct || '50.0');
    setModalCompoundingCustomDays(form.compounding_custom_days || '15');
    setModalCompoundingCap(form.compounding_cap || '');
    setShowCompoundingModal(true);
  };

  // Fetch maximum leverage for selected coins dynamically in parallel
  useEffect(() => {
    if (!showForm || !form.exchange || !form.market_type || selectedCoins.length === 0) return;

    let cancelled = false;
    const fetchMaxLeverages = async () => {
      const missing = selectedCoins.filter(c => coinMaxLeverages[c] === undefined);
      if (missing.length === 0) return;

      const newMaxes = { ...coinMaxLeverages };
      const newSettings = { ...coinLeverageSettings };
      let changed = false;

      try {
        const promises = missing.map(async (coin) => {
          try {
            const { data } = await settingsApi.maxLeverage(coin, form.market_type, form.exchange, form.mode);
            const maxLev = parseInt(data.max_leverage, 10) || 20;
            newMaxes[coin] = maxLev;

            // Store authentic exchange max leverage, but set default selected leverage to 50% (half) of max leverage
            if (!coinLeverageSettings[coin]) {
              const defaultSelected = Math.max(1, Math.floor(maxLev / 2));
              newSettings[coin] = String(defaultSelected);
            }
            changed = true;
          } catch (err) {
            console.warn(`Failed to fetch max leverage for ${coin}`, err);
            newMaxes[coin] = 20; // safe fallback
            if (!coinLeverageSettings[coin]) {
              newSettings[coin] = '10';
            }
            changed = true;
          }
        });
        await Promise.all(promises);
      } catch (e) {
        console.error('Error fetching leverages in parallel:', e);
      }

      if (!cancelled && changed) {
        setCoinMaxLeverages(newMaxes);
        setCoinLeverageSettings(newSettings);
      }
    };

    fetchMaxLeverages();
    return () => { cancelled = true; };
  }, [showForm, selectedCoins, form.exchange, form.market_type, coinMaxLeverages, coinLeverageSettings]);

  // Automatically clamp any coin leverage settings that exceed their maximum leverage
  useEffect(() => {
    if (!showForm) return;
    let changed = false;
    const newSettings = { ...coinLeverageSettings };

    selectedCoins.forEach(coin => {
      const maxLev = coinMaxLeverages[coin];
      if (maxLev !== undefined) {
        const currentValStr = coinLeverageSettings[coin];
        const currentVal = parseInt(currentValStr, 10);
        const defaultHalfVal = Math.max(1, Math.floor(maxLev / 2));
        if (!currentValStr || isNaN(currentVal) || currentVal > maxLev) {
          newSettings[coin] = String(Math.min(currentVal || defaultHalfVal, maxLev));
          changed = true;
        }
      }
    });

    if (changed) {
      setCoinLeverageSettings(newSettings);
    }
  }, [showForm, selectedCoins, coinMaxLeverages, coinLeverageSettings]);

  // Reset coin max leverages and values when exchange or market type changes
  useEffect(() => {
    if (!showForm || loadedBotId !== null) return;
    setCoinMaxLeverages({});
    setCoinLeverageSettings({});
  }, [form.exchange, form.market_type, loadedBotId]);

  // Fetch maximum leverage for pairs in Manage Bot modal dynamically


  // Synchronize wizard form with the active settings when opened
  useEffect(() => {
    if (showForm && !activeManageBot && !loadedBotId) {
      setForm(prev => ({
        ...prev,
        exchange: activeTradingExchange || prev.exchange,
        mode: globalMode || prev.mode,
      }));
    }
  }, [showForm, globalMode, activeTradingExchange, activeManageBot, loadedBotId]);

  // Pre-fill selected coins and market type for onlyForm embeds (e.g. from backtests)
  useEffect(() => {
    if (onlyForm && showForm && initialCoins && initialCoins.length > 0) {
      setSelectedCoins(initialCoins);
      const initialAllocations: Record<string, string> = {};
      const initialLeverage: Record<string, string> = {};
      initialCoins.forEach(coin => {
        initialAllocations[coin] = '';
        initialLeverage[coin] = '';
      });
      setCoinAllocations(initialAllocations);
      setCoinLeverageSettings(initialLeverage);

      // Select the first symbol as primary form symbol if single coin, or clear symbol if multi
      setForm(prev => ({
        ...prev,
        symbol: initialCoins.length === 1 ? initialCoins[0] : '',
      }));

      // If multiple coins are pre-selected, default deployType to portfolio
      if (initialCoins.length > 1) {
        setDeployType('portfolio');
      } else {
        setDeployType('individual');
      }
    }
  }, [onlyForm, showForm, initialCoins]);

  useEffect(() => {
    if (onlyForm && showForm && initialMarketType) {
      setForm(prev => ({
        ...prev,
        market_type: initialMarketType,
      }));
    }
  }, [onlyForm, showForm, initialMarketType]);

  // Fetch exchange symbols into allSymbols cache (background, silent)
  const fetchAllSymbols = useCallback(async () => {
    if (!showForm || !form.exchange) return;
    try {
      const { data } = await settingsApi.markets('', form.market_type, form.exchange);
      const cleaned: string[] = (data.symbols || [])
        .map((s: string) => {
          if (!s || typeof s !== 'string') return '';
          let x = s.toUpperCase().trim().replace(/-/g, '');
          if (x.includes(':')) x = x.split(':')[0];
          return x.replace(/\//g, '');
        })
        .filter((s: string) => s.endsWith('USDT'));
      if (cleaned.length) {
        setAllSymbols(cleaned.sort());
      } else {
        setAllSymbols([]);
      }
    } catch {
      setAllSymbols([]);
    }
  }, [showForm, form.exchange, form.market_type]);

  useEffect(() => {
    fetchAllSymbols();
  }, [fetchAllSymbols]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (symbolSearchRef.current && !symbolSearchRef.current.contains(e.target as Node)) {
        setShowSymbolDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close advanced settings popover on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (advancedParamsRef.current && !advancedParamsRef.current.contains(e.target as Node)) {
        setShowAdvancedParams(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const clearAssetSelection = () => {
    setSelectedCoins([]);
    setCoinAllocations({});
    setCoinLeverageSettings({});
    setForm(prev => ({ ...prev, symbol: '' }));
    setCustomCoinInput('');
    setCustomCoinError('');
  };

  useEffect(() => {
    let cancelled = false;

    const fetchMarketTypes = async () => {
      if (!form.exchange) return;
      setLoadingMarketTypes(true);
      try {
        const { data } = await universeApi.marketTypes(form.exchange);
        const options = Array.isArray(data?.market_types) && data.market_types.length
          ? data.market_types
          : MARKET_TYPE_FALLBACKS;

        if (!cancelled) {
          setMarketTypesList(options);
          
          if (loadedBotId === null && !options.some((option: { id: string }) => option.id === form.market_type)) {
            setForm(prev => ({ ...prev, market_type: options[0].id, symbol: '' }));
            setSelectedCoins([]);
            setCoinAllocations({});
            setCustomCoinInput('');
            setCustomCoinError('');
          }
        }
      } catch {
        if (!cancelled) {
          setMarketTypesList(MARKET_TYPE_FALLBACKS);
        }
      } finally {
        if (!cancelled) {
          setLoadingMarketTypes(false);
        }
      }
    };

    fetchMarketTypes();
    return () => {
      cancelled = true;
    };
  }, [form.exchange, form.market_type, loadedBotId]);

  useEffect(() => {
    if (!showForm || !form.exchange || !form.mode || !form.market_type) return;
    let cancelled = false;
    let intervalId: any = null;

    const fetchDeployBalance = async (isSilent = false) => {
      // If deployBalance is already pre-seeded with matching params (e.g. from
      // openManageBot), treat the first fetch as a silent refresh — no null/loading
      // flash so the user always sees correct data from frame 1.
      const isAlreadySeeded = !isSilent &&
        deployBalance &&
        deployBalance.exchange === form.exchange &&
        deployBalance.mode === form.mode &&
        deployBalance.market_type === form.market_type &&
        (deployBalance.total_balance ?? 0) > 0;

      if (!isSilent && !isAlreadySeeded) {
        setDeployBalance(null);
        setDeployBalanceLoading(true);
      }
      try {
        const { data } = await settingsApi.deployBalance({
          exchange: form.exchange,
          mode: form.mode,
          market_type: form.market_type,
        });
        if (!cancelled) {
          setDeployBalance(data);
        }
      } catch (err) {
        if (isSilent) {
          // Preserve last known balance during silent background refresh errors
          return;
        }
        try {
          if (form.mode !== 'paper') {
            await settingsApi.resume();
          }
          const { data } = await settingsApi.deployBalance({
            exchange: form.exchange,
            mode: form.mode,
            market_type: form.market_type,
          });
          if (!cancelled) {
            setDeployBalance(data);
          }
        } catch {
          if (!cancelled) {
            setDeployBalance({
              connected: false,
              has_keys: false,
              exchange: form.exchange,
              mode: form.mode,
              market_type: form.market_type,
              total_balance: 0,
              free_balance: 0,
              used_balance: 0,
              message: form.mode === 'paper'
                ? 'Loading paper balance...'
                : 'Reconnecting saved API keys...',
            });
          }
        }
      } finally {
        if (!cancelled) {
          if (!isSilent) {
            setDeployBalanceLoading(false);
          }
        }
      }
    };

    fetchDeployBalance(false);

    intervalId = setInterval(() => {
      fetchDeployBalance(true);
    }, 3000);

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [showForm, form.exchange, form.mode, form.market_type]);

  useEffect(() => {
    if ((!showForm && !showCompoundingModal) || typeof window === 'undefined' || typeof document === 'undefined') return;

    const scrollY = window.scrollY;
    const previousBodyPosition = document.body.style.position;
    const previousBodyTop = document.body.style.top;
    const previousBodyWidth = document.body.style.width;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverscroll = document.body.style.overscrollBehavior;
    const previousHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.documentElement.style.overscrollBehavior = previousHtmlOverscroll;
      document.body.style.position = previousBodyPosition;
      document.body.style.top = previousBodyTop;
      document.body.style.width = previousBodyWidth;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.overscrollBehavior = previousBodyOverscroll;
      window.scrollTo(0, scrollY);
    };
  }, [showForm, showCompoundingModal]);

  useEffect(() => {
    if (!showForm || typeof document === 'undefined') return;

    const focusableSelector = [
      'a[href]',
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');

    const getFocusable = () => {
      const modal = modalRef.current;
      if (!modal) return [];
      return Array.from(modal.querySelectorAll<HTMLElement>(focusableSelector))
        .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
    };

    modalRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowForm(false);
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        modalRef.current?.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showForm]);

  // ── Strategy 4 exclusive options ────────────────────────────────────────────
  const [smc4HtfBias, setSmc4HtfBias] = useState(true);
  const [smc4HtfTimeframes, setSmc4HtfTimeframes] = useState<string[]>(['1h', '4h']);
  const [smc4Sequential, setSmc4Sequential] = useState(false);
  const [smc4DirectionLock, setSmc4DirectionLock] = useState(false);
  const [smc4Pyramiding, setSmc4Pyramiding] = useState(false);
  const [smc4MinConditions, setSmc4MinConditions] = useState(3);

  const [hasHydrated, setHasHydrated] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Restore Strategy 4 options and form settings from localStorage and backend DB after mount
  useEffect(() => {
    setMounted(true);
    if (!showForm) {
      setHasFetchedBackend(false);
      return;
    }
    if (activeManageBot) {
      setHasFetchedBackend(true);
      return;
    }

    if (!initialConfig) {
      // Normal deploy form: starts in a Default Clean State.
      // We do NOT load from local storage or getDeployFactoryConfig.
      // We just mark it as hydrated/fetched backend.
      setHasHydrated(true);
      setHasFetchedBackend(true);
      return;
    }

    const fetchDeployConfig = async () => {
      try {
        const cleanForm = { ...form };
        if (initialConfig.strategy_id) cleanForm.strategy_id = initialConfig.strategy_id;
        if (initialConfig.timeframe) cleanForm.timeframes = [initialConfig.timeframe];
        if (initialConfig.exchange) cleanForm.exchange = initialConfig.exchange;
        if (initialConfig.market_type) cleanForm.market_type = initialConfig.market_type;
        const allocVal = initialConfig.allocated_size !== undefined && initialConfig.allocated_size !== null && initialConfig.allocated_size !== ''
          ? String(initialConfig.allocated_size)
          : (initialConfig.account_size !== undefined ? String(initialConfig.account_size) : undefined);
        if (allocVal) {
          cleanForm.fund_allocation = allocVal;
          cleanForm.account_size = allocVal;
        }
        if (initialConfig.allocated_size !== undefined && initialConfig.allocated_size !== null) {
          cleanForm.allocated_size = String(initialConfig.allocated_size);
        }
        if (initialConfig.allocation_mode) cleanForm.allocation_mode = initialConfig.allocation_mode;
        if (initialConfig.risk_pct !== undefined) cleanForm.risk_pct = String(initialConfig.risk_pct);
        if (initialConfig.reward_ratio !== undefined) {
          cleanForm.reward_ratio = String(initialConfig.reward_ratio);
          cleanForm.take_profit_rr = String(initialConfig.reward_ratio);
        }
        if (initialConfig.max_trades_per_day !== undefined) cleanForm.max_trades_per_day = String(initialConfig.max_trades_per_day);
        if (initialConfig.max_concurrent !== undefined) cleanForm.max_concurrent = String(initialConfig.max_concurrent);
        if (initialConfig.direction) cleanForm.direction = initialConfig.direction;
        if (initialConfig.compounding_enabled !== undefined) cleanForm.compounding_enabled = !!initialConfig.compounding_enabled;
        if (initialConfig.compounding_frequency) cleanForm.compounding_frequency = initialConfig.compounding_frequency;
        if (initialConfig.compounding_reinvest_pct !== undefined) cleanForm.compounding_reinvest_pct = String(initialConfig.compounding_reinvest_pct);
        if (initialConfig.compounding_custom_days !== undefined) cleanForm.compounding_custom_days = String(initialConfig.compounding_custom_days);
        if (initialConfig.compounding_cap !== undefined) cleanForm.compounding_cap = String(initialConfig.compounding_cap);
        if (initialConfig.entry_offset !== undefined) cleanForm.entry_offset = String(initialConfig.entry_offset);
        if (initialConfig.use_2x_sl_3_2_rr !== undefined) cleanForm.use_2x_sl_3_2_rr = !!initialConfig.use_2x_sl_3_2_rr;
        if (initialConfig.partial_rr !== undefined) cleanForm.partial_rr = String(initialConfig.partial_rr);
        if (initialConfig.partial_pct !== undefined) cleanForm.partial_pct = String(initialConfig.partial_pct);
        if (initialConfig.loss_limit_pct !== undefined) cleanForm.loss_limit_pct = String(initialConfig.loss_limit_pct);
        if (initialConfig.loss_limit_type) cleanForm.loss_limit_type = initialConfig.loss_limit_type;
        if (initialConfig.loss_limit_relative_to_allocated !== undefined) cleanForm.loss_limit_relative_to_allocated = !!initialConfig.loss_limit_relative_to_allocated;
        if (initialConfig.account_loss_limit_usd !== undefined) cleanForm.account_loss_limit_usd = String(initialConfig.account_loss_limit_usd);
        
        setForm(cleanForm);

        if (initialConfig.strategy_id === 'smc_multi_confirmation') {
          if (initialConfig.htf_bias_enabled !== undefined) setSmc4HtfBias(!!initialConfig.htf_bias_enabled);
          if (initialConfig.htf_bias_timeframe) {
            const tfs = initialConfig.htf_bias_timeframe.split(',').map((t: string) => t.trim()).filter(Boolean);
            setSmc4HtfTimeframes(tfs);
          }
          if (initialConfig.sequential_trades_only !== undefined) setSmc4Sequential(!!initialConfig.sequential_trades_only);
          if (initialConfig.direction_lock !== undefined) setSmc4DirectionLock(!!initialConfig.direction_lock);
          if (initialConfig.allow_pyramiding !== undefined) setSmc4Pyramiding(!!initialConfig.allow_pyramiding);
          if (initialConfig.min_conditions !== undefined) setSmc4MinConditions(Number(initialConfig.min_conditions));
        }
      } catch (err) {
        console.warn('Failed to load initial config', err);
      } finally {
        setHasHydrated(true);
        setHasFetchedBackend(true);
      }
    };
    fetchDeployConfig();
  }, [globalMode, getStorageKey, showForm, initialConfig, activeManageBot]);

  // Auto-persist form, coins, allocations, coinMode AND Strategy 4 settings to localStorage and backend DB after hydration/fetch
  useEffect(() => {
    if (!hasHydrated || activeManageBot) return;
    try {
      localStorage.setItem(getStorageKey('ss_deploy_form'), JSON.stringify(form));
      localStorage.setItem(getStorageKey('ss_deploy_selected_coins'), JSON.stringify(selectedCoins));
      localStorage.setItem(getStorageKey('ss_deploy_coin_allocations'), JSON.stringify(coinAllocations));
      localStorage.setItem(getStorageKey('ss_deploy_coin_mode'), coinMode);
      localStorage.setItem(getStorageKey('ss_deploy_deploy_type'), deployType);
      // Strategy 4 exclusive settings
      localStorage.setItem(getStorageKey('ss_deploy_smc4_htfbias'), String(smc4HtfBias));
      localStorage.setItem(getStorageKey('ss_deploy_smc4_htftfs'), JSON.stringify(smc4HtfTimeframes));
      localStorage.setItem(getStorageKey('ss_deploy_smc4_seq'), String(smc4Sequential));
      localStorage.setItem(getStorageKey('ss_deploy_smc4_dirlock'), String(smc4DirectionLock));
      localStorage.setItem(getStorageKey('ss_deploy_smc4_pyr'), String(smc4Pyramiding));
      localStorage.setItem(getStorageKey('ss_deploy_smc4_mincond'), String(smc4MinConditions));
      localStorage.setItem(getStorageKey('ss_deploy_coin_leverage'), JSON.stringify(coinLeverageSettings));
    } catch { /* ignore */ }

    if (hasFetchedBackend) {
      const saveDeployConfig = async () => {
        try {
          await settingsApi.saveDeployFactoryConfig({
            form,
            selectedCoins,
            coinAllocations,
            coinMode,
            deployType,
            smc4HtfBias,
            smc4HtfTimeframes,
            smc4Sequential,
            smc4DirectionLock,
            smc4Pyramiding,
            smc4MinConditions,
            coinLeverageSettings,
          });
        } catch (err) {
          console.warn('Failed to save deployment factory config to backend DB', err);
        }
      };
      saveDeployConfig();
    }
  }, [form, selectedCoins, coinAllocations, coinMode, deployType, hasHydrated, hasFetchedBackend,
    smc4HtfBias, smc4HtfTimeframes, smc4Sequential, smc4DirectionLock, smc4Pyramiding, smc4MinConditions, coinLeverageSettings, getStorageKey, activeManageBot]);

  // Persist-aware wrappers
  const setSmc4HtfBiasPersist = (v: boolean) => {
    setSmc4HtfBias(v);
    try { localStorage.setItem(getStorageKey('ss_deploy_smc4_htfbias'), String(v)); } catch { /* ignore */ }
  };
  const setSmc4HtfTimeframesPersist = (updater: string[] | ((prev: string[]) => string[])) => {
    setSmc4HtfTimeframes(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try { localStorage.setItem(getStorageKey('ss_deploy_smc4_htftfs'), JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const setSmc4SequentialPersist = (v: boolean) => {
    setSmc4Sequential(v);
    try { localStorage.setItem(getStorageKey('ss_deploy_smc4_seq'), String(v)); } catch { /* ignore */ }
  };
  const setSmc4DirectionLockPersist = (v: boolean) => {
    setSmc4DirectionLock(v);
    try { localStorage.setItem(getStorageKey('ss_deploy_smc4_dirlock'), String(v)); } catch { /* ignore */ }
  };
  const setSmc4PyramidingPersist = (v: boolean) => {
    setSmc4Pyramiding(v);
    try { localStorage.setItem(getStorageKey('ss_deploy_smc4_pyr'), String(v)); } catch { /* ignore */ }
  };
  const setSmc4MinConditionsPersist = (v: number) => {
    setSmc4MinConditions(v);
    try { localStorage.setItem(getStorageKey('ss_deploy_smc4_mincond'), String(v)); } catch { /* ignore */ }
  };

  const [symbolSearch, setSymbolSearch] = useState('');
  const [symbolError, setSymbolError] = useState('');
  const [creating, setCreating] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [restartId, setRestartId] = useState<number | null>(null);
  const [stopAllLoading, setStopAllLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [botHistory, setBotHistory] = useState<any[]>([]);
  const [removingHistoryId, setRemovingHistoryId] = useState<number | null>(null);
  const [confirmRemoveBot, setConfirmRemoveBot] = useState<any | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [importBotId, setImportBotId] = useState('');
  const [importingId, setImportingId] = useState(false);
  const [copiedBotId, setCopiedBotId] = useState<number | null>(null);
  const [copiedConfigId, setCopiedConfigId] = useState<number | null>(null);

  const copyToClipboard = async (text: string) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  };

  const copyBotId = async (botId: number) => {
    await copyToClipboard(String(botId));
    setCopiedBotId(botId);
    setMsg(`✓ Bot ID ${botId} copied. Paste it in the Import ID box on another account.`);
    setTimeout(() => setCopiedBotId(null), 2500);
    setTimeout(() => setMsg(''), 5000);
  };

  const copyBotConfig = async (item: any) => {
    await copyToClipboard(JSON.stringify(item, null, 2));
    setCopiedConfigId(item.bot_id);
    setMsg(`✓ Bot #${item.bot_id} config copied`);
    setTimeout(() => setCopiedConfigId(null), 2500);
    setTimeout(() => setMsg(''), 3500);
  };

  const formatRuntimeSeconds = (seconds?: number) => {
    const total = Math.max(0, Math.floor(Number(seconds || 0)));
    if (total <= 0) return '0m';
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return minutes > 0 ? `${minutes}m` : '<1m';
  };

  const handleBacktestBot = (bot: any) => {
    if (!bot) return;
    // History items use `settings` key; active bots use `strategy_settings`
    const s = bot.settings || bot.strategy_settings || {};
    const marketType = bot.market_type || s.market_type || 'futures';
    const lane = marketType === 'spot' ? 'spot' : 'futures';
    const route = marketType === 'spot' ? '/backtest-long' : '/backtest';

    // 1. Get symbols list
    const pairs = Array.isArray(s.pairs) ? s.pairs : [];
    const symbols = bot.bots?.map((b: any) => b.symbol) || s.pairs?.map((p: any) => p.symbol) || [bot.symbol];
    const cleanSymbols = symbols.filter(Boolean);

    // 2. Get execution timeframes
    const tfs = bot.timeframes?.length
      ? bot.timeframes
      : pairs.length
        ? Array.from(new Set(pairs.map((p: any) => p.execution_timeframe || p.timeframe).filter(Boolean)))
        : [bot.timeframe || s.timeframe || '1h'];

    // 3. Clear existing localStorage keys for the target backtest lane to reset everything else
    const keysToRemove = [
      `ss_bt_form_${lane}`,
      `ss_bt_multimode_${lane}`,
      `ss_bt_symbols_${lane}`,
      `ss_bt_smc4_htfbias_${lane}`,
      `ss_bt_smc4_htftfs_${lane}`,
      `ss_bt_smc4_seq_${lane}`,
      `ss_bt_smc4_dirlock_${lane}`,
      `ss_bt_smc4_pyr_${lane}`,
      `ss_bt_smc4_mincond_${lane}`
    ];
    keysToRemove.forEach(k => {
      try { localStorage.removeItem(k); } catch (e) { /* ignore */ }
    });

    // 4. Set the new backtest configuration into localStorage
    const backtestForm = {
      strategy_id: s.strategy_id || bot.strategy_id || 'smc_holy_combo',
      risk_pct: s.risk_pct !== undefined ? String(s.risk_pct) : '1',
      reward_ratio: s.reward_ratio !== undefined ? String(s.reward_ratio) : '3',
      direction: s.direction || 'both',
      leverage: s.leverage_val !== undefined ? String(s.leverage_val) : (s.leverage !== undefined ? String(s.leverage) : '10'),
      leverage_mode: s.leverage_mode || 'custom',
      margin_mode: s.margin_mode || 'cross',
      allocated_size: s.allocated_size !== undefined ? String(s.allocated_size) : '',
      account_size: s.account_size !== undefined ? String(s.account_size) : '10000',
      maker_fee: '0.0006',
      taker_fee: '0.0006',
      loss_limit_pct: s.loss_limit_pct !== undefined ? String(s.loss_limit_pct) : '',
      loss_limit_type: s.loss_limit_type || 'combined',
      loss_limit_relative_to_allocated: s.loss_limit_relative_to_allocated !== undefined ? !!s.loss_limit_relative_to_allocated : true,
      take_profit_rr: s.take_profit_rr !== undefined ? String(s.take_profit_rr) : '3',
      fund_allocation: s.total_fund_allocation !== undefined ? String(s.total_fund_allocation) : (s.fund_allocation !== undefined ? String(s.fund_allocation) : ''),
      allocation_distribution: s.allocation_distribution || 'divide_equally',
      compounding_enabled: !!s.compounding_enabled,
      compounding_frequency: s.compounding_frequency || 'monthly',
      compounding_reinvest_pct: s.compounding_reinvest_pct !== undefined ? String(s.compounding_reinvest_pct) : '50',
      compounding_custom_days: s.compounding_custom_days !== undefined ? String(s.compounding_custom_days) : '15',
      compounding_cap: s.compounding_cap !== undefined ? String(s.compounding_cap) : '',
      entry_offset: s.entry_offset !== undefined ? String(s.entry_offset) : '0.5',
      use_2x_sl_3_2_rr: !!s.use_2x_sl_3_2_rr,
      partial_rr: s.partial_rr !== undefined ? String(s.partial_rr) : '',
      partial_pct: s.partial_pct !== undefined ? String(s.partial_pct) : '50',
      timeframe: tfs[0] || '1h',
      htf_bias_timeframe: s.htf_bias_timeframe || '4h',
    };

    localStorage.setItem(`ss_bt_form_${lane}`, JSON.stringify(backtestForm));
    localStorage.setItem(`ss_bt_multimode_${lane}`, String(cleanSymbols.length > 1));
    localStorage.setItem(`ss_bt_symbols_${lane}`, JSON.stringify(cleanSymbols));
    if (s.htf_bias_timeframe) {
      localStorage.setItem(`ss_bt_smc4_htfbias_${lane}`, String(s.htf_bias_timeframe));
    }
    const biasTfs = s.htf_bias_timeframes || (s.htf_bias_timeframe ? s.htf_bias_timeframe.split(',') : ['4h', '1d']);
    localStorage.setItem(`ss_bt_smc4_htftfs_${lane}`, JSON.stringify(biasTfs));
    
    if (s.htf_sequence_validation !== undefined) localStorage.setItem(`ss_bt_smc4_seq_${lane}`, String(s.htf_sequence_validation));
    if (s.htf_direction_lock !== undefined) localStorage.setItem(`ss_bt_smc4_dirlock_${lane}`, String(s.htf_direction_lock));
    if (s.pyramiding_enabled !== undefined) localStorage.setItem(`ss_bt_smc4_pyr_${lane}`, String(s.pyramiding_enabled));
    if (s.min_bias_conditions !== undefined) localStorage.setItem(`ss_bt_smc4_mincond_${lane}`, String(s.min_bias_conditions));

    // Redirect to backtest page
    window.location.href = route;
  };

  const loadBotConfigIntoForm = (record: any, isManage = false) => {
    const firstDefined = (...values: any[]) => values.find(v => v !== undefined && v !== null && v !== '');
    const toFormString = (...values: any[]) => {
      const value = firstDefined(...values);
      return value === undefined ? '' : String(value);
    };

    const isGroup = !!record.isGroup;
    // History items use `settings`; active bots use `strategy_settings`; support both
    const s = isGroup 
      ? (record.bots?.[0]?.strategy_settings || {}) 
      : (record.settings || record.strategy_settings || {});
    
    const pairs = Array.isArray(s.pairs) ? s.pairs : [];
    
    // Map symbols (prioritize settings pairs list)
    const symbols = (isGroup
      ? (record.bots ? Array.from(new Set(record.bots.map((b: any) => b.symbol).filter(Boolean))) as string[] : [])
      : pairs.length 
        ? pairs.map((p: any) => p.symbol).filter(Boolean)
        : record.symbols?.length 
          ? record.symbols 
          : [record.symbol || s.symbol].filter(Boolean)
    ).map((sym: string) => String(sym).toUpperCase().trim());

    // Map timeframes (prioritize settings pairs list)
    const timeframes = isGroup
      ? (record.bots ? Array.from(new Set(record.bots.map((b: any) => b.timeframe || b.execution_timeframe || b.strategy_settings?.execution_timeframe).filter(Boolean))) as string[] : [])
      : pairs.length
        ? Array.from(new Set(pairs.map((p: any) => p.execution_timeframe || p.timeframe).filter(Boolean)))
        : record.timeframes?.length
          ? record.timeframes
          : [record.timeframe || s.timeframe || '1h'];

    // Map coin-specific allocations and leverages from pairs array or group bots
    const allocs: Record<string, string> = {};
    const leverages: Record<string, string> = {};

    if (isGroup && record.bots) {
      record.bots.forEach((b: any) => {
        if (b.symbol) {
          const botS = b.strategy_settings || {};
          const pairAllocation = firstDefined(
            botS.fund_allocation,
            botS.allowed_trading_capital,
            botS.allocated_size,
            botS.account_size,
            botS.max_fund_allocation
          );
          if (pairAllocation !== undefined) {
            allocs[b.symbol] = String(pairAllocation);
          }
          const pairLeverage = firstDefined(
            botS.leverage,
            botS.leverage_val
          );
          if (pairLeverage !== undefined) {
            leverages[b.symbol] = String(pairLeverage);
          }
        }
      });
    } else {
      pairs.forEach((p: any) => {
        if (p.symbol) {
          const pairAllocation = firstDefined(
            p.fund_allocation,
            p.allowed_trading_capital,
            p.allocated_size,
            p.account_size,
            p.max_fund_allocation
          );
          if (pairAllocation !== undefined) {
            allocs[p.symbol] = String(pairAllocation);
          }
          const pairLeverage = firstDefined(
            p.leverage,
            p.leverage_val
          );
          if (pairLeverage !== undefined) {
            leverages[p.symbol] = String(pairLeverage);
          }
        }
      });
    }

    const rawAllocation = isGroup
      ? (record.bots ? record.bots.reduce((sum: number, b: any) => sum + (parseFloat(b.strategy_settings?.fund_allocation || b.strategy_settings?.allowed_trading_capital || b.strategy_settings?.account_size) || 0), 0) : 0)
      : firstDefined(
          s.total_fund_allocation,
          s.fund_allocation,
          s.allowed_trading_capital,
          s.max_fund_allocation,
          s.allocated_size,
          s.account_size
        );

    if (!isGroup && !pairs.length && symbols.length === 1) {
      if (rawAllocation !== undefined) {
        allocs[symbols[0]] = String(rawAllocation);
      }
      const singleLeverage = firstDefined(s.leverage, s.leverage_val);
      if (singleLeverage !== undefined) {
        leverages[symbols[0]] = String(singleLeverage);
      }
    }

    setDeployType(isGroup ? 'portfolio' : (pairs.length > 1 || symbols.length > 1 ? 'portfolio' : 'individual'));
    setSelectedCoins(symbols);
    setCoinAllocations(allocs);
    setCoinMaxLeverages({});
    // Apply the leverages map that was built from pairs / group bots above.
    // Previously this was incorrectly reset to {} which caused 125x default to show.
    setCoinLeverageSettings(leverages);

    // Do not scale or cap the loaded fund allocation, always load the exact original allocation
    const targetMode = isGroup ? (record.bots?.[0]?.mode || 'paper') : (record.mode || s.mode || 'paper');
    const calculatedAllocation = rawAllocation !== undefined ? String(rawAllocation) : '1000';

    // Load Strategy 4 HTF specific parameters
    let nextSmc4HtfBias = false;
    let nextSmc4HtfTimeframes = ['1h', '4h'];
    let nextSmc4Sequential = false;
    let nextSmc4DirectionLock = false;
    let nextSmc4Pyramiding = false;
    let nextSmc4MinConditions = 3;
    // strategy_id may be at top-level of history item or inside settings
    const stratId = s.strategy_id || (isGroup ? record.bots?.[0]?.strategy_id : (record.strategy_id || record.strategy_ids?.[0])) || 'smc_holy_combo';
    if (stratId === 'smc_multi_confirmation') {
      const htfBias = firstDefined(s.htf_bias_enabled, s.enable_htf_bias);
      if (htfBias !== undefined) nextSmc4HtfBias = !!htfBias;
      const rawHtfTimeframes = firstDefined(s.htf_bias_timeframes, s.htf_bias_timeframe);
      if (rawHtfTimeframes) {
        const tfs = typeof rawHtfTimeframes === 'string'
          ? rawHtfTimeframes.split(',').map((t: string) => t.trim()).filter(Boolean)
          : Array.isArray(rawHtfTimeframes) ? rawHtfTimeframes : ['1h', '4h'];
        nextSmc4HtfTimeframes = tfs.length ? tfs : ['1h', '4h'];
      }
      const sequential = firstDefined(s.sequential_trades_only, s.sequential_only);
      if (sequential !== undefined) nextSmc4Sequential = !!sequential;
      if (s.direction_lock !== undefined) nextSmc4DirectionLock = !!s.direction_lock;
      const pyramiding = firstDefined(s.allow_pyramiding, s.allow_same_direction_concurrent);
      if (pyramiding !== undefined) nextSmc4Pyramiding = !!pyramiding;
      if (s.min_conditions !== undefined) nextSmc4MinConditions = Number(s.min_conditions);
    }
    setSmc4HtfBias(nextSmc4HtfBias);
    setSmc4HtfTimeframes(nextSmc4HtfTimeframes);
    setSmc4Sequential(nextSmc4Sequential);
    setSmc4DirectionLock(nextSmc4DirectionLock);
    setSmc4Pyramiding(nextSmc4Pyramiding);
    setSmc4MinConditions(nextSmc4MinConditions);

    setForm(prev => ({
      ...prev,
      // When loading from history, show the original bot name so user knows what they restored
      name: record.name || record.bot_name || s.bot_name || (isManage ? '' : ''),
      symbol: symbols[0] || record.symbol || '',
      exchange: isGroup ? (record.bots?.[0]?.exchange || prev.exchange) : (record.exchange || s.exchange || prev.exchange || 'binance'),
      mode: targetMode,
      market_type: isGroup ? (record.bots?.[0]?.market_type || prev.market_type) : (record.market_type || s.market_type || prev.market_type || 'futures'),
      leverage: s.leverage_mode === 'max' ? '125' : toFormString(s.leverage_val, s.leverage, '10'),
      leverage_mode: s.leverage_mode || 'custom',
      margin_mode: s.margin_mode || 'cross',
      risk_pct: toFormString(s.risk_pct, '1'),
      reward_ratio: toFormString(s.reward_ratio, getDefaultRewardRatio(stratId)),
      max_trades_per_day: toFormString(s.max_trades_per_day),
      max_concurrent: toFormString(s.max_concurrent, '1'),
      direction: s.direction || 'both',
      take_profit_rr: toFormString(s.take_profit_rr, s.reward_ratio, getDefaultRewardRatio(stratId)),
      fund_allocation: String(calculatedAllocation),
      allocation_distribution: s.allocation_distribution || 'divide_equally',
      compounding_enabled: !!s.compounding_enabled,
      compounding_frequency: s.compounding_frequency || 'monthly',
      compounding_reinvest_pct: toFormString(s.compounding_reinvest_pct, '50'),
      compounding_custom_days: toFormString(s.compounding_custom_days, '15'),
      compounding_cap: toFormString(s.compounding_cap),
      entry_offset: toFormString(s.entry_offset, '0.5'),
      use_2x_sl_3_2_rr: !!s.use_2x_sl_3_2_rr,
      partial_rr: toFormString(s.partial_rr),
      partial_pct: toFormString(s.partial_pct, '50'),
      strategy_id: stratId,
      loss_limit_pct: toFormString(s.loss_limit_pct),
      loss_limit_type: s.loss_limit_type || 'combined',
      loss_limit_relative_to_allocated: s.loss_limit_relative_to_allocated !== undefined ? !!s.loss_limit_relative_to_allocated : true,
      allocated_size: toFormString(s.allocated_size, rawAllocation),
      account_size: toFormString(s.account_size, rawAllocation),
      account_loss_limit_usd: toFormString(s.account_loss_limit_usd),
      stop_loss_pct: toFormString(s.stop_loss_pct),
      allocation_mode: s.allocation_mode || 'per_coin',
      timeframes: timeframes.length ? timeframes as string[] : ['1h'],
    }));
    setHistoryOpen(false);
    setShowForm(true);
    if (isManage) {
      setLoadedBotId(String(record.id || ''));
      setMsg(`✓ Bot settings loaded with full saved configuration`);
    } else {
      // When loading from Bot History, set the loaded bot ID so form knows which bot was loaded
      const recordBotId = record.bot_id || record.id;
      if (recordBotId) setLoadedBotId(String(recordBotId));
      setMsg(`✓ Bot settings loaded — fund allocation adjusted to $${calculatedAllocation} relative to your balance`);
    }
    setTimeout(() => setMsg(''), 4000);
  };

  const openBotHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryFilterMode(globalMode); // Default to current dashboard view mode (paper / testnet / live)
    try {
      const { data } = await botsApi.history();
      setBotHistory(data.items || []);
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Bot history failed'}`);
      setTimeout(() => setMsg(''), 4000);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleRemoveFromHistory = (item: any) => {
    const blockReason = item.remove_block_reason || 'Stop this bot before hiding it from history. Active/running bots stay visible to prevent accidental removal.';
    const isBlocked = item.active || item.is_running || item.can_remove_from_history === false;
    if (isBlocked) {
      setMsg(`✗ ${blockReason}`);
      setTimeout(() => setMsg(''), 4500);
      return;
    }
    setConfirmRemoveBot(item);
  };

  const executeRemoveFromHistory = async (item: any) => {
    const botId = item.bot_id;
    setConfirmRemoveBot(null);
    setRemovingHistoryId(botId);
    try {
      await botsApi.deleteHistory(botId);
      setBotHistory(prev => prev.filter(b => b.bot_id !== botId));
      setMsg(`✓ Bot #${botId} hidden from dashboard history`);
      setTimeout(() => setMsg(''), 3500);
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Remove failed'}`);
      setTimeout(() => setMsg(''), 4000);
    } finally {
      setRemovingHistoryId(null);
    }
  };

  const executeClearHistory = async () => {
    setConfirmClearHistory(false);
    setClearingHistory(true);
    try {
      await botsApi.clearHistory();
      setBotHistory(prev => prev.filter(b => b.active || b.is_running || b.can_remove_from_history === false));
      setMsg(`✓ Stopped bots cleared from history`);
      setTimeout(() => setMsg(''), 3500);
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Clear failed'}`);
      setTimeout(() => setMsg(''), 4000);
    } finally {
      setClearingHistory(false);
    }
  };

  const resetFormToDefault = () => {
    setForm({
      name: 'Bot 1',
      strategy_id: 'smc_holy_combo',
      exchange: settings?.exchange || 'binance',
      symbol: 'BTCUSDT',
      timeframes: ['1h'] as string[],
      mode: settings?.mode || globalMode || 'paper',
      market_type: settings?.market_type || 'futures',
      fund_allocation: '',
      allocation_mode: 'per_coin' as 'combined' | 'per_coin',
      allocation_distribution: 'divide_equally' as 'divide_equally' | 'full_allocation_each',
      compounding_enabled: false,
      compounding_frequency: 'monthly' as 'daily' | 'weekly' | 'monthly' | 'custom_days',
      compounding_reinvest_pct: '50.0',
      compounding_custom_days: '15',
      compounding_cap: '',
      account_size: '',
      allocated_size: '',
      risk_pct: '1.0',
      account_loss_limit_usd: '',
      loss_limit_pct: '',
      loss_limit_type: 'combined' as 'combined' | 'individual',
      loss_limit_relative_to_allocated: true,
      reward_ratio: '5.3',
      max_trades_per_day: '',
      max_concurrent: '1',
      direction: 'both',
      stop_loss_pct: '',
      take_profit_rr: '5.3',
      leverage: '10',
      leverage_mode: 'custom',
      margin_mode: 'cross',
      entry_offset: '0.5',
      use_2x_sl_3_2_rr: false,
      partial_rr: '',
      partial_pct: '50.0',
    });
    setDeployType('individual');
    setSelectedCoins([]);
    setCoinAllocations({});
    setCoinLeverageSettings({});
    setCoinMaxLeverages({});
    setSmc4HtfBias(true);
    setSmc4HtfTimeframes(['1h', '4h']);
    setSmc4Sequential(false);
    setSmc4DirectionLock(false);
    setSmc4Pyramiding(false);
    setSmc4MinConditions(3);
    setLoadedBotId(null);
    setDeployBotId('');
  };

  // Open Deploy Form in a clean state by default
  useEffect(() => {
    if (showForm && !activeManageBot && !loadedBotId && !initialConfig) {
      resetFormToDefault();
    }
  }, [showForm, activeManageBot, loadedBotId, initialConfig]);

  const loadBotConfigById = async (botId: number) => {
    setLoadingConfig(true);
    try {
      const { data } = await botsApi.share(botId);
      if (!data) {
        throw new Error('No data returned from share API');
      }

      const firstDefined = (...values: any[]) => values.find(v => v !== undefined && v !== null && v !== '');
      const toFormString = (...values: any[]) => {
        const value = firstDefined(...values);
        return value === undefined ? '' : String(value);
      };

      const s = data.settings || {};
      const pairs = Array.isArray(s.pairs) ? s.pairs : [];
      const symbols = (pairs.length ? pairs.map((p: any) => p.symbol).filter(Boolean) : (data.symbol ? [data.symbol] : []))
        .map((sym: string) => String(sym).toUpperCase().trim());
      const timeframes = pairs.length ? Array.from(new Set(pairs.map((p: any) => p.execution_timeframe || p.timeframe).filter(Boolean))) : (data.timeframe ? [data.timeframe] : ['1h']);

      // Map coin allocations and leverages
      const allocs: Record<string, string> = {};
      const leverages: Record<string, string> = {};

      pairs.forEach((p: any) => {
        if (p.symbol) {
          const pairAllocation = firstDefined(
            p.fund_allocation,
            p.allowed_trading_capital,
            p.allocated_size,
            p.account_size,
            p.max_fund_allocation
          );
          if (pairAllocation !== undefined) {
            allocs[p.symbol] = String(pairAllocation);
          }
          const pairLeverage = firstDefined(
            p.leverage,
            p.leverage_val
          );
          if (pairLeverage !== undefined) {
            leverages[p.symbol] = String(pairLeverage);
          }
        }
      });

      const rawAllocation = firstDefined(
        s.total_fund_allocation,
        s.fund_allocation,
        s.allowed_trading_capital,
        s.max_fund_allocation,
        s.allocated_size,
        s.account_size
      );

      if (!pairs.length && symbols.length === 1) {
        if (rawAllocation !== undefined) {
          allocs[symbols[0]] = String(rawAllocation);
        }
        const singleLeverage = firstDefined(s.leverage, s.leverage_val);
        if (singleLeverage !== undefined) {
          leverages[symbols[0]] = String(singleLeverage);
        }
      }

      // Do not scale or cap the loaded fund allocation, always load the exact original allocation
      const targetMode = data.mode || s.mode || 'paper';
      const calculatedAllocation = rawAllocation !== undefined ? String(rawAllocation) : '1000';

      // Load Strategy 4 HTF specific parameters
      let nextSmc4HtfBias = false;
      let nextSmc4HtfTimeframes = ['1h', '4h'];
      let nextSmc4Sequential = false;
      let nextSmc4DirectionLock = false;
      let nextSmc4Pyramiding = false;
      let nextSmc4MinConditions = 3;
      const stratId = s.strategy_id || data.strategy_id || data.strategy_ids?.[0] || 'smc_holy_combo';
      if (stratId === 'smc_multi_confirmation') {
        const htfBias = firstDefined(s.htf_bias_enabled, s.enable_htf_bias);
        if (htfBias !== undefined) nextSmc4HtfBias = !!htfBias;
        const rawHtfTimeframes = firstDefined(s.htf_bias_timeframes, s.htf_bias_timeframe);
        if (rawHtfTimeframes) {
          const tfs = typeof rawHtfTimeframes === 'string'
            ? rawHtfTimeframes.split(',').map((t: string) => t.trim()).filter(Boolean)
            : Array.isArray(rawHtfTimeframes) ? rawHtfTimeframes : ['1h', '4h'];
          nextSmc4HtfTimeframes = tfs.length ? tfs : ['1h', '4h'];
        }
        const sequential = firstDefined(s.sequential_trades_only, s.sequential_only);
        if (sequential !== undefined) nextSmc4Sequential = !!sequential;
        if (s.direction_lock !== undefined) nextSmc4DirectionLock = !!s.direction_lock;
        const pyramiding = firstDefined(s.allow_pyramiding, s.allow_same_direction_concurrent);
        if (pyramiding !== undefined) nextSmc4Pyramiding = !!pyramiding;
        if (s.min_conditions !== undefined) nextSmc4MinConditions = Number(s.min_conditions);
      }

      setDeployType(pairs.length > 1 || symbols.length > 1 ? 'portfolio' : 'individual');
      setSelectedCoins(symbols);
      setCoinAllocations(allocs);
      setCoinLeverageSettings(leverages);
      setCoinMaxLeverages({});
      setSmc4HtfBias(nextSmc4HtfBias);
      setSmc4HtfTimeframes(nextSmc4HtfTimeframes);
      setSmc4Sequential(nextSmc4Sequential);
      setSmc4DirectionLock(nextSmc4DirectionLock);
      setSmc4Pyramiding(nextSmc4Pyramiding);
      setSmc4MinConditions(nextSmc4MinConditions);
      setLoadedBotId(String(data.bot_id));
      setDeployBotId(String(data.bot_id));

      setForm(prev => ({
        ...prev,
        name: data.bot_name || s.bot_name || '',
        symbol: symbols[0] || data.symbol || '',
        exchange: data.exchange || s.exchange || prev.exchange || 'binance',
        mode: targetMode || prev.mode || 'paper',
        market_type: data.market_type || s.market_type || prev.market_type || 'futures',
        leverage: s.leverage_mode === 'max' ? '125' : toFormString(s.leverage_val, s.leverage, '10'),
        leverage_mode: s.leverage_mode || 'custom',
        margin_mode: s.margin_mode || 'cross',
        risk_pct: toFormString(s.risk_pct, '1'),
        reward_ratio: toFormString(s.reward_ratio, getDefaultRewardRatio(stratId)),
        max_trades_per_day: toFormString(s.max_trades_per_day),
        max_concurrent: toFormString(s.max_concurrent, '1'),
        direction: s.direction || 'both',
        take_profit_rr: toFormString(s.take_profit_rr, s.reward_ratio, getDefaultRewardRatio(stratId)),
        fund_allocation: String(calculatedAllocation),
        allocation_distribution: s.allocation_distribution || 'divide_equally',
        compounding_enabled: !!s.compounding_enabled,
        compounding_frequency: s.compounding_frequency || 'monthly',
        compounding_reinvest_pct: toFormString(s.compounding_reinvest_pct, '50'),
        compounding_custom_days: toFormString(s.compounding_custom_days, '15'),
        compounding_cap: toFormString(s.compounding_cap),
        entry_offset: toFormString(s.entry_offset, '0.5'),
        use_2x_sl_3_2_rr: !!s.use_2x_sl_3_2_rr,
        partial_rr: toFormString(s.partial_rr),
        partial_pct: toFormString(s.partial_pct, '50'),
        strategy_id: stratId,
        loss_limit_pct: toFormString(s.loss_limit_pct),
        loss_limit_type: s.loss_limit_type || 'combined',
        loss_limit_relative_to_allocated: s.loss_limit_relative_to_allocated !== undefined ? !!s.loss_limit_relative_to_allocated : true,
        allocated_size: toFormString(s.allocated_size, rawAllocation),
        account_size: toFormString(s.account_size, rawAllocation),
        account_loss_limit_usd: toFormString(s.account_loss_limit_usd),
        timeframes: timeframes.length ? timeframes as string[] : ['1h'],
        allocation_mode: s.allocation_mode || 'per_coin',
        stop_loss_pct: toFormString(s.stop_loss_pct),
      }));

      setHistoryOpen(false);
      setShowForm(true);
      setMsg(`✓ Bot settings loaded — fund allocation adjusted to $${calculatedAllocation} relative to your balance`);
      setTimeout(() => setMsg(''), 4000);
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Failed to fetch bot settings. Check the ID.'}`);
      setTimeout(() => setMsg(''), 4000);
    } finally {
      setLoadingConfig(false);
    }
  };

  const openManageBot = (bot: any) => {
    setActiveManageBot(bot);

    // Pre-seed the balance from already-known TradingContext data so the modal
    // renders with the correct values on the very first frame — no stale/blank flash.
    const botMode = bot.mode || 'paper';
    const botMarketType = bot.market_type || 'futures';
    const botExchange = (bot.exchange || activeTradingExchange || '').toLowerCase();
    const activeExchange = (activeTradingExchange || '').toLowerCase();
    const exchangeMatches = !botExchange || botExchange === activeExchange;

    let preTotal = 0;
    let preFree = 0;
    let preConnected = false;

    if (botMode === 'paper') {
      const pb = typeof paperBalance === 'number' ? paperBalance : (paperBalance as any)?.total ?? 0;
      preTotal = pb;
      preFree = pb;
      preConnected = true;
    } else if (botMode === 'testnet' && exchangeMatches) {
      const db = typeof demoBalance === 'number' ? demoBalance : (demoBalance as any)?.total ?? 0;
      preTotal = db;
      preFree = typeof demoBalance === 'object' && demoBalance ? (demoBalance as any).free ?? db : db;
      preConnected = preTotal > 0;
    } else if (botMode === 'live' && exchangeMatches && liveBalance) {
      preTotal = (liveBalance as any).total ?? 0;
      preFree = (liveBalance as any).free ?? preTotal;
      preConnected = preTotal > 0;
    }

    // Use allBalances lookup if available (more precise)
    if (allBalances && botMode !== 'paper') {
      const key = `${botExchange || activeExchange}_${botMode}_${botMarketType}`;
      const ab = (allBalances as any)[key];
      if (ab) {
        preTotal = ab.total ?? preTotal;
        preFree = ab.free ?? preFree;
        preConnected = true;
      }
    }

    if (preTotal > 0 || botMode === 'paper') {
      setDeployBalance({
        connected: preConnected,
        has_keys: preConnected,
        exchange: botExchange || activeExchange,
        mode: botMode,
        market_type: botMarketType,
        total_balance: preTotal,
        free_balance: preFree,
        used_balance: Math.max(0, preTotal - preFree),
        assets: [],
        message: '',
      });
    }

    loadBotConfigIntoForm(bot, true);
  };

  const closeDeployForm = () => {
    setShowForm(false);
    setActiveManageBot(null);
    setLoadedBotId(null);
  };

  const importSettingsById = async () => {
    const id = parseInt(importBotId.trim(), 10);
    if (!id || isNaN(id) || importBotId.trim().length !== 8) {
      setMsg('✗ Please enter a valid 8-digit Bot ID');
      setTimeout(() => setMsg(''), 3500);
      return;
    }
    setImportingId(true);
    try {
      await loadBotConfigById(id);
      setImportBotId('');
    } catch (e) {
      // Message already handled in loadBotConfigById
    } finally {
      setImportingId(false);
    }
  };

  // Mode balance labels
  const modeLabelMap: Record<string, string> = { paper: '📄 Paper Trading', testnet: '🧪 Demo Trading', live: '🔴 Live Trading' };
  const modeColors: Record<string, string> = { paper: 'var(--warning)', testnet: 'var(--accent)', live: 'var(--loss)' };

  // Compute the correct balance for the MODE selected in the form (not global mode)
  const getModeBalance = (m: string): { balance: number; isConnected: boolean } => {
    const mt = form.market_type || 'futures';
    const selectedExchange = (form.exchange || '').toLowerCase();
    const activeExchange = (settings?.exchange || activeTradingExchange || '').toLowerCase();
    const exchangeMatchesActiveApi = selectedExchange === activeExchange;
    const hasKeysForMode = m === 'paper'
      ? true
      : m === 'testnet'
        ? !!settings?.has_testnet_keys
        : m === 'live'
          ? !!settings?.has_live_keys
          : false;

    if (m !== 'paper' && (!exchangeMatchesActiveApi || !hasKeysForMode)) {
      return { balance: 0, isConnected: false };
    }

    // First try allBalances from TradingContext
    if (allBalances) {
      const bal = allBalances[m]?.[mt] ?? 0;
      const isConnected = m === 'paper' ? true : exchangeMatchesActiveApi && hasKeysForMode;
      return { balance: bal, isConnected };
    }

    // Fallback to legacy
    if (m === 'paper') {
      return { balance: typeof paperBalance === 'number' ? paperBalance : 0, isConnected: true };
    }
    if (m === 'testnet') {
      if (!exchangeMatchesActiveApi || !hasKeysForMode) return { balance: 0, isConnected: false };
      const val = typeof demoBalance === 'object' && demoBalance
        ? (demoBalance as any).total ?? 0
        : typeof demoBalance === 'number' ? demoBalance : 0;
      return { balance: val, isConnected: true };
    }
    if (m === 'live') {
      if (!exchangeMatchesActiveApi || !hasKeysForMode || !liveBalance) return { balance: 0, isConnected: false };
      return { balance: liveBalance.total ?? 0, isConnected: true };
    }
    return { balance: 0, isConnected: false };
  };

  const availableBalance = deployBalance?.total_balance ?? 0;
  const modeIsConnected = !!deployBalance?.connected;
  const selectedExchangeLabel = exchangesList.find(ex => ex.id === form.exchange)?.name || form.exchange.toUpperCase();
  const activeApiExchange = (settings?.exchange || activeTradingExchange || '').toLowerCase();
  const selectedExchangeHasApi = form.mode === 'paper' || (form.exchange || '').toLowerCase() === activeApiExchange;
  const selectedModeHasKeys = form.mode === 'paper'
    ? true
    : form.mode === 'testnet'
      ? !!settings?.has_testnet_keys
      : form.mode === 'live'
        ? !!settings?.has_live_keys
        : false;
  const balanceUnavailableMessage = deployBalance?.message || (!selectedExchangeHasApi
    ? `API keys are configured for ${(settings?.exchange || activeTradingExchange || 'current exchange').toUpperCase()}, not ${selectedExchangeLabel}.`
    : !selectedModeHasKeys
      ? `No ${form.mode === 'testnet' ? 'Demo' : 'Live'} API keys configured for ${selectedExchangeLabel}.`
      : 'Balance unavailable for this selection.');
  const balanceIsRecovering = balanceUnavailableMessage.toLowerCase().includes('reconnecting')
    || balanceUnavailableMessage.toLowerCase().includes('loading');

  // Total allocated across all selected coins (shared pool or split pool doesn't multiply total allocation budget)
  const isDivideEqually = form.allocation_distribution === 'divide_equally';
  const totalAllocated = parseFloat(form.fund_allocation) || 0;
  const remainingBalance = availableBalance - totalAllocated;

  // Get effective alloc for a given coin (falls back to global fund_allocation)
  const getCoinAlloc = (coin: string) => {
    const total = parseFloat(form.fund_allocation) || 0;
    return isDivideEqually ? (total / Math.max(1, selectedCoins.length)) : total;
  };

  const toggleCoin = (symbol: string) => {
    setSelectedCoins(prev => {
      if (prev.includes(symbol)) {
        const next = prev.filter(s => s !== symbol);
        return next;
      } else {
        setCoinAllocations(a => ({ ...a, [symbol]: a[symbol] || '' }));
        return [...prev, symbol];
      }
    });
  };

  const QUICK_PICKS = [
    'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
    'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'MATICUSDT',
  ];

  const handleSearchChange = (q: string) => {
    setCustomCoinInput(q.toUpperCase());
    setCustomCoinError('');
    const upper = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!upper) {
      setSymbolSuggestions(QUICK_PICKS.filter(s => !selectedCoins.includes(s)));
      setShowSymbolDropdown(true);
      return;
    }
    const pool = allSymbols.length > 0 ? allSymbols : QUICK_PICKS;
    const matches = pool.filter(s => s.includes(upper)).slice(0, 12);
    setSymbolSuggestions(matches);
    setShowSymbolDropdown(matches.length > 0);
  };

  const addSymbol = (sym: string) => {
    const s = sym.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!s) return;
    if (!selectedCoins.includes(s)) {
      setSelectedCoins(prev => [...prev, s]);
      setCoinAllocations(a => ({ ...a, [s]: '' }));
    }
    setCustomCoinInput('');
    setSymbolSuggestions([]);
    setShowSymbolDropdown(false);
    setCustomCoinError('');
  };

  const addCustomCoin = async () => {
    const clean = customCoinInput.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;

    if (selectedCoins.includes(clean)) {
      setCustomCoinError('Already added');
      return;
    }

    const pool = allSymbols.length > 0 ? allSymbols : QUICK_PICKS;
    if (pool.includes(clean)) {
      addSymbol(clean);
      return;
    }

    setAddSymbolLoading(true);
    setCustomCoinError('');
    try {
      const { data } = await settingsApi.validateSymbol(clean, form.market_type, form.exchange);
      if (data.valid) {
        const validated = data.symbol.toUpperCase().replace(/[^A-Z0-9]/g, '') || clean;
        if (!allSymbols.includes(validated)) {
          setAllSymbols(prev => [...prev, validated].sort());
        }
        addSymbol(validated);
      } else {
        setCustomCoinError(data.message || 'Invalid ticker for selected exchange/market');
      }
    } catch (e: unknown) {
      setCustomCoinError(e instanceof Error ? e.message : 'Could not validate symbol with server');
    } finally {
      setAddSymbolLoading(false);
    }
  };

  const validateAndSetSymbol = async (sym: string) => {
    const clean = sym.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    try {
      const { data } = await settingsApi.validateSymbol(clean, form.market_type, form.exchange);
      if (data.valid) {
        setForm((f: any) => ({ ...f, symbol: data.symbol }));
        setSymbolError('');
      } else {
        setSymbolError(data.message);
      }
    } catch (e: unknown) {
      setSymbolError(e instanceof Error ? e.message : 'Invalid symbol');
    }
  };

  const toggleTimeframe = (tf: string) => {
    setForm((f: any) => ({
      ...f,
      timeframes: [tf]
    }));
  };

  const buildStrategySettings = (symbol: string, timeframe: string, alloc: number) => {
    // Risk in USD = alloc * risk_pct / 100 (always based on coin's dedicated allocation)
    const riskPct = parseFloat(form.risk_pct);
    const maxLev = coinMaxLeverages[symbol] || 20;
    const defaultHalfVal = Math.max(1, Math.floor(maxLev / 2));
    const customVal = coinLeverageSettings[symbol] || String(defaultHalfVal);
    const finalLeverageVal = Math.min(parseInt(customVal, 10) || defaultHalfVal, maxLev);

    const base = {
      account_size: alloc,
      total_account_capital: availableBalance || displayBalance.total || alloc,
      allowed_trading_capital: alloc,
      strategy_id: form.strategy_id,
      strategy_ids: [form.strategy_id],
      risk_pct: riskPct,
      risk_usd: (alloc * riskPct) / 100,
      reward_ratio: parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
      max_trades_per_day: form.max_trades_per_day ? parseInt(form.max_trades_per_day, 10) : undefined,
      account_loss_limit_usd: form.account_loss_limit_usd ? parseFloat(form.account_loss_limit_usd) : undefined,
      loss_limit_pct: form.loss_limit_pct ? parseFloat(form.loss_limit_pct) : undefined,
      loss_limit_type: form.loss_limit_type || 'combined',
      loss_limit_relative_to_allocated: true,
      allocated_size: form.allocated_size ? parseFloat(form.allocated_size) : undefined,
      max_concurrent: parseInt(form.max_concurrent, 10),
      direction: form.direction,
      market_type: form.market_type,
      leverage: finalLeverageVal,
      margin_mode: form.margin_mode,
      stop_loss_pct: form.stop_loss_pct ? parseFloat(form.stop_loss_pct) : undefined,
      take_profit_rr: parseFloat(form.take_profit_rr) || parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
      fund_allocation: alloc,
      max_fund_allocation: alloc,
      allocation_mode: form.allocation_mode,
      allocation_distribution: form.allocation_distribution,
      compounding_enabled: form.compounding_enabled,
      compounding_frequency: form.compounding_frequency,
      compounding_reinvest_pct: parseFloat(form.compounding_reinvest_pct) || 50.0,
      compounding_custom_days: parseInt(form.compounding_custom_days, 10) || 15,
      compounding_cap: form.compounding_cap ? parseFloat(form.compounding_cap) : undefined,
    };
    // ── Strategy 4 exclusive params ─────────────────────────────────────────
    if (form.strategy_id === 'smc_multi_confirmation') {
      return {
        ...base,
        // Dual-mapping for 100% compatibility across both single/multi strategy systems
        htf_bias_enabled: smc4HtfBias,
        enable_htf_bias: smc4HtfBias,
        htf_bias_timeframe: smc4HtfTimeframes.join(','),
        htf_bias_timeframes: smc4HtfTimeframes,
        sequential_trades_only: smc4Sequential,
        sequential_only: smc4Sequential,
        direction_lock: smc4DirectionLock,
        allow_pyramiding: smc4Pyramiding,
        allow_same_direction_concurrent: smc4Pyramiding,
        min_conditions: smc4MinConditions,
      };
    }
    return base;
  };


  const handleCreate = async () => {
    setCreating(true);
    setMsg('');
    let successMsg = '';
    try {
      if (deployBalanceLoading) {
        setMsg('Please wait for selected exchange balance to load.');
        setCreating(false);
        return;
      }

      const effectiveDeployAllocation = coinMode === 'matrix'
        ? (parseFloat(matrixConfig?.fundAllocation || '') || 0)
        : totalAllocated;
      if (effectiveDeployAllocation <= 0) {
        setMsg('Set Fund Allocation before deploying. Risk is calculated from this allocation.');
        setCreating(false);
        return;
      }

      if (form.mode !== 'paper' && !modeIsConnected) {
        setMsg(`✗ ${balanceUnavailableMessage}`);
        setCreating(false);
        return;
      }

      // Matrix mode: use matrix pairs
      if (coinMode === 'matrix') {
        const enabledPairs = (matrixConfig?.pairs || []).filter((p) => p.enabled);
        if (matrixConfig && enabledPairs.length > 0) {
          if (matrixConfig.deployMode === 'single_multi') {
            const pairsPayload = enabledPairs.map((p) => {
              const stratSettings = pairToStrategySettings(p, form.market_type);
              if (form.strategy_id === 'smc_multi_confirmation') {
                return {
                  ...stratSettings,
                  strategy_id: form.strategy_id,
                  strategy_ids: [form.strategy_id],
                  htf_bias_enabled: smc4HtfBias,
                  enable_htf_bias: smc4HtfBias,
                  htf_bias_timeframe: smc4HtfTimeframes.join(','),
                  htf_bias_timeframes: smc4HtfTimeframes,
                  sequential_trades_only: smc4Sequential,
                  sequential_only: smc4Sequential,
                  direction_lock: smc4DirectionLock,
                  allow_pyramiding: smc4Pyramiding,
                  allow_same_direction_concurrent: smc4Pyramiding,
                };
              }
              return {
                ...stratSettings,
                strategy_id: form.strategy_id,
                strategy_ids: [form.strategy_id],
              };
            });
            const res = await botsApi.create({
              name: `${form.name} (multi)`,
              exchange: form.exchange,
              symbol: enabledPairs[0].symbol,
              timeframe: enabledPairs[0].executionTimeframe,
              mode: form.mode,
              market_type: form.market_type,
              strategy_settings: {
                deploy_mode: 'single_multi',
                total_fund_allocation: parseFloat(matrixConfig.fundAllocation) || 0,
                pairs: pairsPayload,
              },
            });
            if (res?.data?.id) {
              await botsApi.start(res.data.id);
            }
            successMsg = `Deployed and started 1 multi-pair bot (${enabledPairs.length} pairs)`;
            setMsg(successMsg);
          } else {
            let n = 0;
            for (const p of enabledPairs) {
              const stratSettings = pairToStrategySettings(p, form.market_type);
              const strat = form.strategy_id === 'smc_multi_confirmation' ? {
                ...stratSettings,
                strategy_id: form.strategy_id,
                strategy_ids: [form.strategy_id],
                htf_bias_enabled: smc4HtfBias,
                enable_htf_bias: smc4HtfBias,
                htf_bias_timeframe: smc4HtfTimeframes.join(','),
                htf_bias_timeframes: smc4HtfTimeframes,
                sequential_trades_only: smc4Sequential,
                sequential_only: smc4Sequential,
                direction_lock: smc4DirectionLock,
                allow_pyramiding: smc4Pyramiding,
                allow_same_direction_concurrent: smc4Pyramiding,
              } : {
                ...stratSettings,
                strategy_id: form.strategy_id,
                strategy_ids: [form.strategy_id],
              };
              const res = await botsApi.create({
                name: `${form.name} ${p.symbol}`,
                exchange: form.exchange,
                symbol: p.symbol,
                timeframe: p.executionTimeframe,
                mode: form.mode,
                market_type: form.market_type,
                strategy_settings: strat,
              });
              if (res?.data?.id) {
                await botsApi.start(res.data.id);
              }
              n += 1;
            }
            successMsg = `Deployed and started ${n} bot(s)`;
            setMsg(successMsg);
          }
        } else {
          setMsg('No enabled pairs in matrix. Please add pairs in the matrix above.');
          setCreating(false);
          return;
        }
      } else {
        const coinsToUse = selectedCoins.length > 0 ? selectedCoins : (form.symbol ? [form.symbol] : []);
        if (coinsToUse.length === 0) {
          setMsg('Please select a trading coin before deploying.');
          setCreating(false);
          return;
        }

        if (deployType === 'portfolio') {
          // Unified Portfolio Bot Deployment: deploy exactly ONE single_multi bot config containing all selected coins
          const pairsPayload = [];
          for (const coin of coinsToUse) {
            const coinAlloc = getCoinAlloc(coin);
            for (const tf of form.timeframes) {
              pairsPayload.push({
                symbol: coin,
                execution_timeframe: tf,
                enabled: true,
                ...buildStrategySettings(coin, tf, coinAlloc),
              });
            }
          }
          const res = await botsApi.create({
            name: form.name || 'Strategy Portfolio',
            exchange: form.exchange,
            symbol: coinsToUse[0] || 'MULTI',
            timeframe: form.timeframes[0] || '1h',
            mode: form.mode,
            market_type: form.market_type,
            strategy_settings: {
              ...buildStrategySettings(coinsToUse[0], form.timeframes[0], totalAllocated),
              deploy_mode: 'single_multi',
              total_fund_allocation: totalAllocated,
              pairs: pairsPayload,
            },
          });
          if (res?.data?.id) {
            await botsApi.start(res.data.id);
          }
          successMsg = `✓ Deployed and started unified portfolio bot on ${coinsToUse.length} coin(s)`;
          setMsg(successMsg);
        } else {
          // Individual separate bot deployments for each selected coin-timeframe combo
          let botCount = 0;
          for (const coin of coinsToUse) {
            const coinAlloc = getCoinAlloc(coin);
            for (const tf of form.timeframes) {
              const botName = (coinsToUse.length > 1 || form.timeframes.length > 1) 
                ? `${form.name} ${coin} ${tf}` 
                : form.name;
              const res = await botsApi.create({
                name: botName,
                exchange: form.exchange,
                symbol: coin,
                timeframe: tf,
                mode: form.mode,
                market_type: form.market_type,
                strategy_settings: {
                  ...buildStrategySettings(coin, tf, coinAlloc),
                  execution_timeframe: tf,
                  allocation_distribution: form.allocation_distribution || 'divide_equally',
                },
              });
              if (res?.data?.id) {
                await botsApi.start(res.data.id);
              }
              botCount++;
            }
          }
          successMsg = `✓ Deployed and started ${botCount} separate bot(s)`;
          setMsg(successMsg);
        }
      }
      setShowForm(false);
      onRefresh();
      onDeploySuccess?.();
      if (successMsg) {
        setToast({ show: true, message: successMsg });
      }
    } catch (e: unknown) {
      setMsg(`Error: ${e instanceof Error ? e.message : 'Deploy failed'}`);
    } finally {
      setCreating(false);
      setTimeout(() => setMsg(''), 4000);
    }
  };



  // Helper to parse base name (e.g. "Bot 1 DOGEUSDT" -> "Bot 1")
  const getBaseName = (botName: string, botSymbol: string) => {
    const name = botName || '';
    const symbol = botSymbol || '';
    if (symbol && name.toUpperCase().endsWith(symbol.toUpperCase())) {
      return name.substring(0, name.length - symbol.length).trim();
    }
    return name;
  };

  const getGroupedBots = (botsList: any[]) => {
    const groups: Record<string, any[]> = {};
    const singleMultiBots: any[] = [];
    const individualBots: any[] = [];

    (botsList || []).forEach(bot => {
      if (bot.strategy_settings?.deploy_mode === 'single_multi') {
        singleMultiBots.push(bot);
      } else {
        individualBots.push(bot);
      }
    });

    individualBots.forEach(bot => {
      const baseName = getBaseName(bot.name, bot.symbol);
      const key = `${baseName}_${bot.exchange}_${bot.mode}_${bot.market_type}`;
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(bot);
    });

    const result: any[] = [...singleMultiBots];

    Object.keys(groups).forEach(key => {
      const list = groups[key];
      if (list.length > 1) {
        const first = list[0];
        const baseName = getBaseName(first.name, first.symbol);
        const anyRunning = list.some(b => b.is_running || b.active);
        const allRunning = list.every(b => b.is_running || b.active);
        result.push({
          isGroup: true,
          id: `group-${key}`,
          name: baseName,
          exchange: first.exchange,
          mode: first.mode,
          market_type: first.market_type,
          timeframe: first.timeframe,
          is_running: anyRunning,
          all_running: allRunning,
          running_count: list.filter(b => b.is_running || b.active).length,
          total_count: list.length,
          strategy_settings: first.strategy_settings || {},
          bots: list,
        });
      } else if (list.length === 1) {
        result.push(list[0]);
      }
    });

    return result;
  };

  const handleManageSave = async () => {
    if (!activeManageBot) return;
    setManageSaving(true);
    setMsg('');
    try {
      const isPortfolio = activeManageBot.strategy_settings?.deploy_mode === 'single_multi';
      const total = parseFloat(form.fund_allocation) || 0;
      if (total <= 0) {
        setMsg('Set Fund Allocation before saving. Risk is calculated from this allocation.');
        setManageSaving(false);
        return;
      }

      const updatedSettings: any = {
        ...activeManageBot.strategy_settings,
        total_account_capital: activeManageBot.strategy_settings?.total_account_capital || availableBalance || displayBalance.total || total,
        allowed_trading_capital: total,
        leverage: parseInt(form.leverage, 10),
        margin_mode: form.margin_mode,
        risk_pct: parseFloat(form.risk_pct),
        reward_ratio: parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
        max_trades_per_day: form.max_trades_per_day ? parseInt(form.max_trades_per_day, 10) : undefined,
        max_concurrent: parseInt(form.max_concurrent, 10),
        direction: form.direction,
        take_profit_rr: parseFloat(form.take_profit_rr) || parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
        stop_loss_pct: form.stop_loss_pct ? parseFloat(form.stop_loss_pct) : undefined,
        compounding_enabled: form.compounding_enabled,
        compounding_frequency: form.compounding_frequency,
        compounding_reinvest_pct: parseFloat(form.compounding_reinvest_pct) || 50.0,
        compounding_custom_days: parseInt(form.compounding_custom_days, 10) || 15,
        compounding_cap: form.compounding_cap ? parseFloat(form.compounding_cap) : undefined,

        strategy_id: form.strategy_id,
        entry_offset: parseFloat(form.entry_offset) || 0.5,
        use_2x_sl_3_2_rr: !!form.use_2x_sl_3_2_rr,
        partial_rr: form.partial_rr ? parseFloat(form.partial_rr) : undefined,
        partial_pct: form.partial_pct ? parseFloat(form.partial_pct) : 50.0,

        loss_limit_pct: form.loss_limit_pct ? parseFloat(form.loss_limit_pct) : undefined,
        loss_limit_type: form.loss_limit_type || 'combined',
        loss_limit_relative_to_allocated: true,
        allocated_size: form.allocated_size ? parseFloat(form.allocated_size) : undefined,
        account_loss_limit_usd: form.account_loss_limit_usd ? parseFloat(form.account_loss_limit_usd) : undefined,

        htf_bias_enabled: !!smc4HtfBias,
        enable_htf_bias: !!smc4HtfBias,
        htf_bias_timeframe: Array.isArray(smc4HtfTimeframes) ? smc4HtfTimeframes.join(',') : smc4HtfTimeframes,
        htf_bias_timeframes: smc4HtfTimeframes,
        sequential_trades_only: !!smc4Sequential,
        sequential_only: !!smc4Sequential,
        direction_lock: !!smc4DirectionLock,
        allow_pyramiding: !!smc4Pyramiding,
        allow_same_direction_concurrent: !!smc4Pyramiding,
        min_conditions: parseInt(smc4MinConditions as any, 10) || 3,
      };

      if (activeManageBot.isGroup) {
        const originalBotsMap = new Map(activeManageBot.bots.map((b: any) => [b.id, b]));
        
        // Construct updatedPairs dynamically from selectedCoins and form.timeframes
        const updatedPairs: any[] = [];
        const coinsToUse = selectedCoins.length > 0 ? selectedCoins : (form.symbol ? [form.symbol] : []);
        for (const coin of coinsToUse) {
          for (const tf of form.timeframes) {
            const existing = activeManageBot.bots?.find((b: any) => b.symbol === coin && b.timeframe === tf);
            if (existing) {
              updatedPairs.push({
                id: existing.id,
                symbol: coin,
                execution_timeframe: tf,
                enabled: existing.active,
                is_running: existing.is_running,
                strategy_settings: existing.strategy_settings || {},
              });
            } else {
              updatedPairs.push({
                symbol: coin,
                execution_timeframe: tf,
                enabled: true,
                strategy_id: form.strategy_id,
                strategy_ids: [form.strategy_id],
              });
            }
          }
        }

        const deletedIds = activeManageBot.bots
          .filter((b: any) => !updatedPairs.some((p: any) => p.id === b.id))
          .map((b: any) => b.id);

        const newPairs = updatedPairs.filter((p: any) => !p.id);
        const existingPairs = updatedPairs.filter((p: any) => p.id);

        const totalCount = updatedPairs.length;
        const pairAlloc = form.allocation_distribution === 'divide_equally' ? (total / Math.max(1, totalCount)) : total;

        // Delete removed bots
        for (const id of deletedIds) {
          await botsApi.delete(id);
        }

        // Customize existing bots
        for (const pair of existingPairs) {
          const originalBot = originalBotsMap.get(pair.id) as any;
          if (!originalBot) continue;

          const individualSettings = {
            ...originalBot.strategy_settings,
            ...updatedSettings,
            fund_allocation: pairAlloc,
            account_size: pairAlloc,
            allowed_trading_capital: pairAlloc,
            leverage: parseInt(coinLeverageSettings[pair.symbol] || form.leverage, 10) || 10,
          };

          await botsApi.customize(pair.id, {
            name: `${form.name} ${pair.symbol}`,
            symbol: pair.symbol,
            exchange: originalBot.exchange,
            mode: originalBot.mode,
            market_type: originalBot.market_type,
            strategy_settings: individualSettings,
          });

          if (pair.enabled !== originalBot.active) {
            if (pair.enabled) {
              await botsApi.start(pair.id);
            } else {
              await botsApi.stop(pair.id);
            }
          }
        }

        // Create new bots
        for (const pair of newPairs) {
          const firstBot = activeManageBot.bots[0];
          const stratId = form.strategy_id || firstBot?.strategy_settings?.strategy_id || 'smc_holy_combo';

          const newStratSettings = {
            ...firstBot?.strategy_settings,
            ...updatedSettings,
            fund_allocation: pairAlloc,
            account_size: pairAlloc,
            allowed_trading_capital: pairAlloc,
            strategy_id: stratId,
            strategy_ids: [stratId],
            leverage: parseInt(coinLeverageSettings[pair.symbol] || form.leverage, 10) || 10,
          };

          const res = await botsApi.create({
            name: `${form.name} ${pair.symbol}`,
            exchange: activeManageBot.exchange,
            symbol: pair.symbol,
            timeframe: activeManageBot.timeframe || '1h',
            mode: activeManageBot.mode,
            market_type: activeManageBot.market_type,
            strategy_settings: newStratSettings,
          });

          if (res?.data?.id && pair.enabled) {
            await botsApi.start(res.data.id);
          }
        }

        setMsg('✓ Group settings successfully updated');
        closeDeployForm();
        onRefresh();
        return;
      }

      if (isPortfolio) {
        const coinsToUse = selectedCoins.length > 0 ? selectedCoins : (form.symbol ? [form.symbol] : []);
        const count = Math.max(1, coinsToUse.length * form.timeframes.length);
        const pairAlloc = form.allocation_distribution === 'divide_equally' ? (total / count) : total;

        updatedSettings.total_fund_allocation = total;
        updatedSettings.allowed_trading_capital = total;
        updatedSettings.allocation_distribution = form.allocation_distribution;
        
        // Construct updatedSettings.pairs
        updatedSettings.pairs = [];
        for (const coin of coinsToUse) {
          const coinAlloc = getCoinAlloc(coin);
          for (const tf of form.timeframes) {
            const existingPair = activeManageBot.strategy_settings?.pairs?.find((p: any) => p.symbol === coin && p.execution_timeframe === tf);
            const baseSettings = existingPair 
              ? { ...existingPair } 
              : buildStrategySettings(coin, tf, coinAlloc);

            updatedSettings.pairs.push({
              ...baseSettings,
              symbol: coin,
              execution_timeframe: tf,
              enabled: existingPair ? existingPair.enabled !== false : true,
              account_size: pairAlloc,
              fund_allocation: pairAlloc,
              max_fund_allocation: pairAlloc,
              allowed_trading_capital: pairAlloc,
              leverage: parseInt(coinLeverageSettings[coin] || form.leverage, 10) || 10,
              margin_mode: form.margin_mode,
              risk_pct: parseFloat(form.risk_pct),
              reward_ratio: parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
              max_trades_per_day: form.max_trades_per_day ? parseInt(form.max_trades_per_day, 10) : undefined,
              max_concurrent: parseInt(form.max_concurrent, 10),
              direction: form.direction,
              take_profit_rr: parseFloat(form.take_profit_rr) || parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
              stop_loss_pct: form.stop_loss_pct ? parseFloat(form.stop_loss_pct) : undefined,
              compounding_enabled: form.compounding_enabled,
              compounding_frequency: form.compounding_frequency,
              compounding_reinvest_pct: parseFloat(form.compounding_reinvest_pct) || 50.0,
              compounding_custom_days: parseInt(form.compounding_custom_days, 10) || 15,
              compounding_cap: form.compounding_cap ? parseFloat(form.compounding_cap) : undefined,

              strategy_id: form.strategy_id,
              entry_offset: parseFloat(form.entry_offset) || 0.5,
              use_2x_sl_3_2_rr: !!form.use_2x_sl_3_2_rr,
              partial_rr: form.partial_rr ? parseFloat(form.partial_rr) : undefined,
              partial_pct: form.partial_pct ? parseFloat(form.partial_pct) : 50.0,

              loss_limit_pct: form.loss_limit_pct ? parseFloat(form.loss_limit_pct) : undefined,
              loss_limit_type: form.loss_limit_type || 'combined',
              loss_limit_relative_to_allocated: true,
              allocated_size: form.allocated_size ? parseFloat(form.allocated_size) : undefined,
              account_loss_limit_usd: form.account_loss_limit_usd ? parseFloat(form.account_loss_limit_usd) : undefined,

              htf_bias_enabled: !!smc4HtfBias,
              enable_htf_bias: !!smc4HtfBias,
              htf_bias_timeframe: Array.isArray(smc4HtfTimeframes) ? smc4HtfTimeframes.join(',') : smc4HtfTimeframes,
              htf_bias_timeframes: smc4HtfTimeframes,
              sequential_trades_only: !!smc4Sequential,
              sequential_only: !!smc4Sequential,
              direction_lock: !!smc4DirectionLock,
              allow_pyramiding: !!smc4Pyramiding,
              allow_same_direction_concurrent: !!smc4Pyramiding,
              min_conditions: Number(smc4MinConditions) || 3,
            });
          }
        }
      } else {
        updatedSettings.fund_allocation = total;
        updatedSettings.account_size = total;
        updatedSettings.allowed_trading_capital = total;
      }

      await botsApi.customize(activeManageBot.id, {
        name: form.name,
        symbol: activeManageBot.symbol,
        exchange: activeManageBot.exchange,
        mode: activeManageBot.mode,
        market_type: activeManageBot.market_type,
        strategy_settings: updatedSettings,
      });

      setMsg('✓ Bot settings successfully updated');
      closeDeployForm();
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ Save failed: ${e instanceof Error ? e.message : 'Unknown error'}`);
    } finally {
      setManageSaving(false);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleStart = async (id: number) => {
    setActionId(id);
    setMsg('');
    try {
      await botsApi.start(id);
      setMsg('✓ Bot started');
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Start failed'}`);
    } finally {
      setActionId(null);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleStop = async (id: number) => {
    setActionId(id);
    setMsg('');
    try {
      await botsApi.stop(id);
      setMsg('✓ Bot stopped');
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Stop failed'}`);
    } finally {
      setActionId(null);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleRestart = async (id: number) => {
    setRestartId(id);
    setMsg('');
    try {
      await botsApi.stop(id);
      await new Promise(r => setTimeout(r, 800));
      await botsApi.start(id);
      setMsg('✓ Bot restarted');
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Restart failed'}`);
    } finally {
      setRestartId(null);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleDelete = async (id: number, botMode: string) => {
    const confirmed = await triggerConfirm({
      title: 'Delete Trading Bot',
      message: `Are you sure you want to delete this ${botMode} trading bot? It will be safely preserved in your Bot History timeline.`,
      confirmText: 'Delete Bot',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;

    try {
      await botsApi.delete(id);
      onRefresh();
    } catch {
      /* ignore */
    }
  };

  const handleStartGroup = async (groupedBot: any) => {
    setActionId(groupedBot.id);
    setMsg('');
    try {
      const stoppedBots = groupedBot.bots.filter((b: any) => !b.active);
      for (const b of stoppedBots) {
        await botsApi.start(b.id);
      }
      setMsg(`✓ Started ${stoppedBots.length} bot(s)`);
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Start group failed'}`);
    } finally {
      setActionId(null);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleStopGroup = async (groupedBot: any) => {
    setActionId(groupedBot.id);
    setMsg('');
    try {
      const runningBots = groupedBot.bots.filter((b: any) => b.active);
      for (const b of runningBots) {
        await botsApi.stop(b.id);
      }
      setMsg(`✓ Stopped ${runningBots.length} bot(s)`);
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Stop group failed'}`);
    } finally {
      setActionId(null);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleRestartGroup = async (groupedBot: any) => {
    setRestartId(groupedBot.id);
    setMsg('');
    try {
      const activeBots = groupedBot.bots.filter((b: any) => b.active);
      for (const b of activeBots) {
        await botsApi.stop(b.id);
      }
      await new Promise(r => setTimeout(r, 800));
      for (const b of activeBots) {
        await botsApi.start(b.id);
      }
      setMsg(`✓ Restarted ${activeBots.length} bot(s)`);
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Restart group failed'}`);
    } finally {
      setRestartId(null);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleDeleteGroup = async (groupedBot: any) => {
    const isLive = groupedBot.mode !== 'paper';
    const confirmMsg = isLive
      ? `WARNING: You are about to delete a group of ${groupedBot.total_count} ${groupedBot.mode} trading bots! Are you sure?`
      : `Are you sure you want to delete all ${groupedBot.total_count} paper trading bots in group "${groupedBot.name}"?`;
    
    const confirmed = await triggerConfirm({
      title: 'Delete Bot Group',
      message: confirmMsg,
      confirmText: 'Delete Group',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;

    setMsg('');
    try {
      for (const b of groupedBot.bots) {
        await botsApi.delete(b.id);
      }
      setMsg('✓ Group deleted');
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ Delete failed: ${e instanceof Error ? e.message : 'Delete failed'}`);
    } finally {
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleStopAll = async () => {
    const running = bots.filter(b => b.is_running).length;
    setStopAllLoading(true);
    setMsg('');
    try {
      await fetch('/api/v1/bots/stop-all', { method: 'POST' });
      setMsg('✓ All bots stopped');
      onRefresh();
    } catch (e: unknown) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Stop all failed'}`);
    } finally {
      setStopAllLoading(false);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleExportBotsCSV = () => {
    const headers = ['ID', 'Name', 'Symbol(s)', 'Timeframe(s)', 'Mode', 'Market', 'Status'];
    const rows = filteredBots.map((bot: any) => {
      const symbolsStr = bot.isGroup
        ? Array.from(new Set(bot.bots.map((b: any) => b.symbol))).join(';')
        : bot.strategy_settings?.deploy_mode === 'single_multi' && bot.strategy_settings.pairs
          ? Array.from(new Set(bot.strategy_settings.pairs.filter((p: any) => p.enabled !== false).map((p: any) => p.symbol))).join(';')
          : bot.symbol;

      const tfsStr = bot.isGroup
        ? Array.from(new Set(bot.bots.map((b: any) => b.timeframe))).join(';')
        : bot.strategy_settings?.deploy_mode === 'single_multi' && bot.strategy_settings.pairs
          ? Array.from(new Set(bot.strategy_settings.pairs.filter((p: any) => p.enabled !== false).map((p: any) => p.execution_timeframe || p.timeframe))).join(';')
          : bot.timeframe;

      const statusStr = bot.isGroup
        ? `${bot.running_count}/${bot.total_count} RUNNING`
        : bot.is_running ? 'RUNNING' : 'STOPPED';

      return [
        bot.id,
        bot.name,
        symbolsStr,
        tfsStr,
        bot.mode,
        bot.market_type || 'futures',
        statusStr
      ];
    });
    exportTableToCSV(headers, rows, `deployed_bots_${new Date().toISOString().substring(0, 10)}.csv`);
  };

  // Risk USD = first selected coin's alloc * risk_pct (or fallback)
  const firstCoinAlloc = getCoinAlloc(selectedCoins[0] || 'BTCUSDT');
  const riskUsd = (firstCoinAlloc * parseFloat(form.risk_pct || '1')) / 100;
  const runningCount = bots.filter(b => b.is_running).length;
  const executionTimeframesSection = (coinMode === 'manual' || !matrixConfig?.pairs?.filter((p) => p.enabled).length) ? (
    <div style={{
      padding: 10,
      background: 'var(--bg-card)',
      borderRadius: 12,
      border: '1px solid var(--border-color)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
        <Clock size={14} color="var(--accent)" />
        <h4 style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: 0 }}>
          2. Execution Timeframes
        </h4>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {TIMEFRAMES.map((tf) => (
          <button key={tf} type="button" onClick={() => toggleTimeframe(tf)}
            style={{
              padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: 'pointer',
              background: form.timeframes.includes(tf) ? 'var(--accent)' : 'var(--bg-input)',
              color: form.timeframes.includes(tf) ? 'var(--bg-primary)' : 'var(--text-muted)',
              border: `1px solid ${form.timeframes.includes(tf) ? 'var(--accent)' : 'var(--border-color)'}`,
            }}>
            {tf}
          </button>
        ))}
      </div>
    </div>
  ) : null;

  const renderSymbols = (bot: any) => {
    if (bot.isGroup) {
      const symbols = Array.from(new Set(bot.bots.map((b: any) => b.symbol)));
      if (symbols.length === 0) return <span style={{ color: 'var(--text-muted)' }}>No pairs</span>;
      return (
        <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 4 }}>
          {symbols.slice(0, 2).map((sym: any) => {
            const color = getCoinColor(sym, mounted);
            return (
              <span key={sym} style={{
                fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
                background: `${color}15`, color: color, border: `1px solid ${color}35`,
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}>
                {highlightSearchMatch(sym, debouncedSearchTerm)}
              </span>
            );
          })}
          {symbols.length > 2 && (
            <span style={{
              fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
              background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}>
              +{symbols.length - 2}
            </span>
          )}
        </div>
      );
    }
    if (bot.strategy_settings?.deploy_mode === 'single_multi' && bot.strategy_settings.pairs) {
      const enabledPairs = bot.strategy_settings.pairs.filter((p: any) => p.enabled !== false);
      const symbols = Array.from(new Set(enabledPairs.map((p: any) => p.symbol)));
      if (symbols.length === 0) return <span style={{ color: 'var(--text-muted)' }}>No pairs</span>;
      return (
        <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 4 }}>
          {symbols.slice(0, 2).map((sym: any) => {
            const color = getCoinColor(sym, mounted);
            return (
              <span key={sym} style={{
                fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
                background: `${color}15`, color: color, border: `1px solid ${color}35`,
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}>
                {highlightSearchMatch(sym, debouncedSearchTerm)}
              </span>
            );
          })}
          {symbols.length > 2 && (
            <span style={{
              fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
              background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}>
              +{symbols.length - 2}
            </span>
          )}
        </div>
      );
    }
    const color = getCoinColor(bot.symbol, mounted);
    return (
      <span style={{
        fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
        background: `${color}15`, color: color, border: `1px solid ${color}35`,
        fontFamily: 'var(--font-mono)'
      }}>
        {highlightSearchMatch(bot.symbol, debouncedSearchTerm)}
      </span>
    );
  };

  const renderTimeframes = (bot: any) => {
    if (bot.isGroup) {
      const tfs = Array.from(new Set(bot.bots.map((b: any) => b.timeframe)));
      if (tfs.length === 0) return null;
      return (
        <div style={{ display: 'flex', gap: 3 }}>
          {tfs.map((tf: any) => (
            <span key={tf} style={{
              fontSize: 8, padding: '2px 5px', borderRadius: 3, fontWeight: 700,
              background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)',
            }}>
              {tf}
            </span>
          ))}
        </div>
      );
    }
    if (bot.strategy_settings?.deploy_mode === 'single_multi' && bot.strategy_settings.pairs) {
      const enabledPairs = bot.strategy_settings.pairs.filter((p: any) => p.enabled !== false);
      const tfs = Array.from(new Set(enabledPairs.map((p: any) => p.execution_timeframe || p.timeframe)));
      if (tfs.length === 0) return null;
      return (
        <div style={{ display: 'flex', gap: 3 }}>
          {tfs.map((tf: any) => (
            <span key={tf} style={{
              fontSize: 8, padding: '2px 5px', borderRadius: 3, fontWeight: 700,
              background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)',
            }}>
              {tf}
            </span>
          ))}
        </div>
      );
    }
    return (
      <span style={{
        fontSize: 9, padding: '2px 6px', borderRadius: 4, fontWeight: 700,
        background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)',
      }}>
        {bot.timeframe}
      </span>
    );
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setTableState(prev => ({
        ...prev,
        sortDirection: prev.sortDirection === 'asc' ? 'desc' : 'asc',
        currentPage: 1
      }));
    } else {
      setTableState(prev => ({
        ...prev,
        sortColumn: column,
        sortDirection: 'asc',
        currentPage: 1
      }));
    }
  };

  const renderSortIndicator = (column: string) => {
    if (sortColumn !== column) return <span style={{ opacity: 0.3, marginLeft: 4 }}>↕</span>;
    return sortDirection === 'asc'
      ? <ChevronUp size={10} style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 4, color: 'var(--accent)' }} />
      : <ChevronDown size={10} style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 4, color: 'var(--accent)' }} />;
  };

  const allGroupedBots = getGroupedBots(bots);

  // Search filter (using debounced term)
  const filteredBots = allGroupedBots.filter((bot: any) => {
    if (!debouncedSearchTerm) return true;
    const term = debouncedSearchTerm.toLowerCase();

    // Check name
    if ((bot.name || '').toLowerCase().includes(term)) return true;

    // Check symbol
    if (bot.isGroup) {
      const symbols = Array.from(new Set(bot.bots.map((b: any) => b.symbol)));
      if (symbols.some((sym: any) => (sym || '').toLowerCase().includes(term))) return true;
    } else if (bot.strategy_settings?.deploy_mode === 'single_multi' && bot.strategy_settings.pairs) {
      const enabledPairs = bot.strategy_settings.pairs.filter((p: any) => p.enabled !== false);
      const symbols = Array.from(new Set(enabledPairs.map((p: any) => p.symbol)));
      if (symbols.some((sym: any) => (sym || '').toLowerCase().includes(term))) return true;
    } else {
      if ((bot.symbol || '').toLowerCase().includes(term)) return true;
    }

    // Check mode
    if ((bot.mode || '').toLowerCase().includes(term)) return true;

    // Check market type
    if ((bot.market_type || '').toLowerCase().includes(term)) return true;

    // Check exchange
    if ((bot.exchange || '').toLowerCase().includes(term)) return true;

    return false;
  });

  // Sort
  const sortedBots = [...filteredBots].sort((a: any, b: any) => {
    if (!sortColumn) return 0;

    let valA: any = a[sortColumn];
    let valB: any = b[sortColumn];

    if (sortColumn === 'symbol') {
      valA = a.isGroup
        ? Array.from(new Set(a.bots.map((b: any) => b.symbol))).join(',')
        : a.strategy_settings?.deploy_mode === 'single_multi' && a.strategy_settings.pairs
          ? Array.from(new Set(a.strategy_settings.pairs.filter((p: any) => p.enabled !== false).map((p: any) => p.symbol))).join(',')
          : a.symbol || '';
      valB = b.isGroup
        ? Array.from(new Set(b.bots.map((b: any) => b.symbol))).join(',')
        : b.strategy_settings?.deploy_mode === 'single_multi' && b.strategy_settings.pairs
          ? Array.from(new Set(b.strategy_settings.pairs.filter((p: any) => p.enabled !== false).map((p: any) => p.symbol))).join(',')
          : b.symbol || '';
    } else if (sortColumn === 'status') {
      valA = a.isGroup ? (a.running_count > 0 ? 1 : 0) : (a.is_running ? 1 : 0);
      valB = b.isGroup ? (b.running_count > 0 ? 1 : 0) : (b.is_running ? 1 : 0);
    } else {
      valA = String(valA || '').toLowerCase();
      valB = String(valB || '').toLowerCase();
    }

    if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Pagination
  const totalPages = Math.ceil(sortedBots.length / pageSize);
  const paginatedBots = sortedBots.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const renderedBots = paginatedBots;

  return (
    <div className={onlyForm ? "" : "card"} style={onlyForm ? { display: 'none' } : { padding: 0, overflow: 'hidden', position: 'relative' }}>
      {!onlyForm && (
        <>
          {/* If not authenticated, overlay a beautiful glassmorphism lock screen */}
          {!isAuth && (
            <div className="auth-lock-overlay" style={{
              position: 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 50,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 24,
              textAlign: 'center',
            }}>
              {/* Padlock Icon & Description */}
              <div style={{
                width: 44, height: 44, borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: 12,
                boxShadow: '0 0 16px rgba(239, 68, 68, 0.25)',
              }}>
                <Shield size={20} color="var(--loss)" />
              </div>
              <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-bright)', marginBottom: 6 }}>
                Authentication Required
              </h4>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 280, lineHeight: 1.5, marginBottom: 16 }}>
                Sign up or Log in to unlock live, paper, and demo trading bot deployment, real-time portfolio management, and API configurations.
              </p>
              <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 220 }}>
                <a href="/auth/login" style={{ flex: 1, textDecoration: 'none' }}>
                  <button type="button" className="btn btn-accent btn-sm" style={{ width: '100%', justifyContent: 'center', fontSize: 11 }}>
                    Log In
                  </button>
                </a>
                <a href="/auth/signup" style={{ flex: 1, textDecoration: 'none' }}>
                  <button type="button" className="btn btn-sm" style={{ width: '100%', justifyContent: 'center', fontSize: 11, background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                    Sign Up
                  </button>
                </a>
              </div>
            </div>
          )}
          {/* ── Header ── */}
          <div style={{
            padding: '13px 18px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            background: 'var(--bg-secondary)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 30, height: 30, borderRadius: 8,
                background: 'rgba(96,165,250,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Bot size={14} color="var(--accent)" />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>Bot Deployment</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                  {runningCount > 0 ? <span style={{ color: 'var(--profit)', fontWeight: 700 }}>{runningCount} running</span> : '0 running'}
                  {bots.length > 0 && <span style={{ color: 'var(--text-muted)' }}> · {bots.length} total</span>}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {msg && (
                <span style={{ fontSize: 11, color: msg.startsWith('✓') ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                  {msg}
                </span>
              )}
              {runningCount > 0 && (
                <button
                  type="button"
                  id="bot-factory-stop-all-btn"
                  onClick={handleStopAll}
                  disabled={stopAllLoading}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    padding: '5px 12px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                    background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                    border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}>
                  {stopAllLoading
                    ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                    : <StopCircle size={10} />}
                  {stopAllLoading ? 'Stopping…' : `Stop All (${runningCount})`}
                </button>
              )}
              <button
                type="button"
                onClick={openBotHistory}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                  background: 'rgba(99,102,241,0.1)', color: '#a5b4fc',
                  border: '1px solid rgba(99,102,241,0.25)', cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                <Clock size={11} /> Bot History
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setActiveManageBot(null);
                  setLoadedBotId(null);
                  setSelectedCoins([]);
                  setCoinAllocations({});
                  setCoinLeverageSettings({});
                  setCoinMaxLeverages({});
                  setSmc4HtfBias(false);
                  setSmc4HtfTimeframes(['1h', '4h']);
                  setSmc4Sequential(false);
                  setSmc4DirectionLock(false);
                  setSmc4Pyramiding(false);
                  setSmc4MinConditions(3);
                  setForm({
                    name: 'Bot 1',
                    strategy_id: 'smc_holy_combo',
                    exchange: settings?.exchange || activeTradingExchange || 'binance',
                    symbol: 'BTCUSDT',
                    timeframes: ['1h'],
                    mode: settings?.mode || globalMode || 'paper',
                    market_type: settings?.market_type || 'futures',
                    fund_allocation: '',
                    allocation_mode: 'per_coin',
                    allocation_distribution: 'divide_equally',
                    compounding_enabled: false,
                    compounding_frequency: 'monthly',
                    compounding_reinvest_pct: '50.0',
                    compounding_custom_days: '15',
                    compounding_cap: '',
                    account_size: '',
                    allocated_size: '',
                    risk_pct: '1.0',
                    account_loss_limit_usd: '',
                    loss_limit_pct: '',
                    loss_limit_type: 'combined',
                    loss_limit_relative_to_allocated: true,
                    reward_ratio: '5.3',
                    max_trades_per_day: '',
                    max_concurrent: '1',
                    direction: 'both',
                    stop_loss_pct: '',
                    take_profit_rr: '5.3',
                    leverage: '10',
                    leverage_mode: 'custom',
                    margin_mode: 'cross',
                    entry_offset: '0.5',
                    use_2x_sl_3_2_rr: false,
                    partial_rr: '',
                    partial_pct: '50.0',
                  });
                  setShowForm(true);
                }}
                style={{ gap: 5 }}
              >
                <Plus size={11} /> Deploy Bot
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Deploy Form Modal Overlay ── */}
      {historyOpen && mounted && createPortal(
        <div
          onClick={() => setHistoryOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(7, 11, 20, 0.82)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            zIndex: 99998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass"
            style={{
              width: 'min(980px, 96vw)',
              maxHeight: '86vh',
              overflow: 'hidden',
              borderRadius: 12,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-card)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Clock size={16} color="var(--accent)" />
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>Bot History</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>Full bot timeline, settings snapshot, and restore-ready config</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {botHistory.some(b => !b.active && !b.is_running) && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(true)}
                    disabled={clearingHistory}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 6,
                      background: 'rgba(239,68,68,0.1)',
                      color: 'var(--loss)',
                      border: '1px solid rgba(239,68,68,0.25)',
                      fontSize: 10,
                      fontWeight: 800,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {clearingHistory ? 'Clearing…' : '🧹 Clear All Stopped'}
                  </button>
                )}
                <button type="button" onClick={() => setHistoryOpen(false)} style={{ width: 28, height: 28, borderRadius: 6, border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <X size={14} />
                </button>
              </div>
            </div>
            {/* ── Import by Bot ID bar ── */}
            <div style={{ padding: '10px 18px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 0, background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 8, overflow: 'hidden' }}>
                <span style={{ padding: '0 10px', fontSize: 10, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap', letterSpacing: '0.04em' }}>IMPORT ID</span>
                <input
                  type="text"
                  placeholder="Paste 8-digit Bot ID from someone else…"
                  maxLength={8}
                  value={importBotId}
                  onChange={e => setImportBotId(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={e => e.key === 'Enter' && importSettingsById()}
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 11, padding: '7px 8px', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em' }}
                />
              </div>
              <button
                type="button"
                onClick={importSettingsById}
                disabled={importingId || importBotId.trim().length !== 8}
                style={{ padding: '7px 14px', borderRadius: 8, fontSize: 11, fontWeight: 800, background: importBotId.trim().length === 8 ? 'var(--accent)' : 'var(--bg-input)', color: importBotId.trim().length === 8 ? '#fff' : 'var(--text-muted)', border: '1px solid var(--border-color)', cursor: importBotId.trim().length === 8 ? 'pointer' : 'not-allowed', transition: 'all 0.15s', whiteSpace: 'nowrap' }}
              >
                {importingId ? 'Importing…' : 'Import Strategy'}
              </button>
            </div>
            {/* ── Mode Filter Tabs ── */}
            <div style={{ display: 'flex', gap: 6, padding: '10px 18px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'All History' },
                { id: 'paper', label: 'Paper Trading' },
                { id: 'testnet', label: 'Demo Trading' },
                { id: 'live', label: 'Real Live Trading' }
              ].map(t => {
                const isActive = historyFilterMode === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setHistoryFilterMode(t.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 6,
                      background: isActive ? 'var(--accent)' : 'var(--bg-input)',
                      color: isActive ? '#fff' : 'var(--text-muted)',
                      border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border-color)'}`,
                      fontSize: 10,
                      fontWeight: 800,
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>

              {historyLoading && <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>Loading bot history...</div>}
              {!historyLoading && (() => {
                const filteredHistory = botHistory.filter(item => {
                  if (historyFilterMode === 'all') return true;
                  return item.mode === historyFilterMode;
                });
                if (filteredHistory.length === 0) {
                  return <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>No bot history in this mode yet</div>;
                }
                return filteredHistory.map((item) => {
                  const s = item.settings || {};
                  const allocation = s.fund_allocation || s.allowed_trading_capital || s.allocated_size || s.account_size || '';
                  const strategy = STRATEGY_OPTIONS.find(opt => opt.id === (item.strategy_id || s.strategy_id))?.label || item.strategy_id || s.strategy_id || 'Strategy N/A';
                  const symbols = (item.symbols?.length ? item.symbols : [item.symbol]).filter(Boolean).join(', ');
                  const tfs = (item.timeframes?.length ? item.timeframes : [item.timeframe]).filter(Boolean).join(', ');
                  const hasSettings = item.settings && Object.keys(item.settings).length > 0;
                  const isRemoving = removingHistoryId === item.bot_id;
                  const isIdCopied = copiedBotId === item.bot_id;
                  const displayStatus = item.is_running ? 'running' : item.active ? 'active' : (item.status || 'deleted_or_missing');
                  const statusColor = displayStatus === 'running' || displayStatus === 'active' ? 'var(--profit)' : displayStatus === 'stopped' ? 'var(--warning)' : 'var(--text-muted)';
                  const statusBg = displayStatus === 'running' || displayStatus === 'active' ? 'rgba(34,197,94,0.12)' : displayStatus === 'stopped' ? 'rgba(251,191,36,0.1)' : 'var(--bg-input)';
                  const currentDashboardMarket = (settings?.market_type || 'futures').toLowerCase();
                  const itemMarket = String(item.market_type || 'futures').toLowerCase();
                  const itemMode = String(item.mode || 'paper').toLowerCase();
                  const currentMode = String(globalMode || 'paper').toLowerCase();
                  const activeOutsideCurrentLane = Boolean((item.active || item.is_running) && (itemMode !== currentMode || itemMarket !== currentDashboardMarket));
                  const removeBlocked = Boolean(item.active || item.is_running || item.can_remove_from_history === false);
                  const removeTitle = removeBlocked
                    ? (activeOutsideCurrentLane
                      ? `Switch dashboard to ${itemMode.toUpperCase()} / ${itemMarket.toUpperCase()} to stop first.`
                      : (item.remove_block_reason || 'Stop this bot before hiding it from history.'))
                    : 'Hide this stopped/deleted bot from dashboard history';
                  return (
                    <div key={`${item.source}-${item.bot_id}`} style={{
                      border: '1px solid var(--border-color)',
                      borderRadius: 10,
                      background: 'var(--bg-secondary)',
                      padding: '12px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      transition: 'box-shadow 0.15s',
                    }}>
                      {/* Row 1: Name + Status + ID */}
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{item.bot_name || `Bot #${item.bot_id}`}</span>
                        <span style={{ fontSize: 9, fontWeight: 800, borderRadius: 999, padding: '2px 8px', color: statusColor, background: statusBg, border: `1px solid ${statusColor}33`, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{displayStatus}</span>
                        {item.is_current_bot && <span style={{ fontSize: 9, fontWeight: 800, borderRadius: 999, padding: '2px 8px', color: '#93c5fd', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>CURRENT CONFIG</span>}
                        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', background: 'var(--bg-input)', padding: '2px 7px', borderRadius: 5, border: '1px solid var(--border-color)', letterSpacing: '0.04em' }}>ID {item.bot_id}</span>
                      </div>
                      {/* Row 2: Strategy badges */}
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {[strategy, `${item.market_type || 'futures'} / ${item.mode || 'paper'}`, `TF ${tfs || 'N/A'}`, symbols || 'No symbol'].map(label => (
                          <span key={label} style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-secondary)', background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 5, padding: '2px 6px' }}>{label}</span>
                        ))}
                      </div>
                      {/* Row 3: Stats */}
                      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 10, color: 'var(--text-muted)' }}>
                        <span>Trades: <strong style={{ color: 'var(--text-primary)' }}>{item.trade_count}</strong></span>
                        <span>Type: <strong style={{ color: 'var(--text-primary)' }}>{item.bot_type || (item.mode === 'live' ? 'Live Trading' : item.mode === 'testnet' ? 'Demo' : 'Paper Trading')}</strong></span>
                        <span>Runtime: <strong style={{ color: 'var(--text-primary)' }}>{formatRuntimeSeconds(item.runtime_seconds)}</strong></span>
                        <span>Net P&L: <strong style={{ color: colors.pnl(item.net_pnl || 0) }}>{fmt.usd(item.net_pnl || 0)}</strong></span>
                        <span>Allocation: <strong style={{ color: 'var(--text-primary)' }}>{allocation ? `$${allocation}` : 'N/A'}</strong></span>
                        <span>Risk: <strong style={{ color: 'var(--text-primary)' }}>{s.risk_pct ?? 'N/A'}%</strong></span>
                        <span>Ran: <strong style={{ color: 'var(--text-primary)' }}>{item.first_trade_at ? `${fmt.ts(item.first_trade_at)} → ${fmt.ts(item.last_trade_at)}` : (item.created_at ? `Created ${fmt.ts(item.created_at)}` : 'N/A')}</strong></span>
                      </div>
                      {/* Row 4: Actions */}
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 2 }}>
                        <button type="button" onClick={() => handleBacktestBot(item)} disabled={!hasSettings} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)', cursor: hasSettings ? 'pointer' : 'not-allowed', opacity: hasSettings ? 1 : 0.5 }}>
                          📊 Backtest
                        </button>
                        <button type="button" onClick={() => copyBotId(item.bot_id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: isIdCopied ? 'rgba(34,197,94,0.14)' : 'rgba(99,102,241,0.1)', color: isIdCopied ? 'var(--profit)' : '#a5b4fc', border: `1px solid ${isIdCopied ? 'rgba(34,197,94,0.35)' : 'rgba(99,102,241,0.25)'}`, cursor: 'pointer' }}>{isIdCopied ? `Copied ${item.bot_id}` : 'Copy ID'}</button>
                        
                        <button type="button" onClick={() => loadBotConfigIntoForm(item)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: 'rgba(34,197,94,0.1)', color: 'var(--profit)', border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer' }}>
                          <RotateCw size={10} /> Load Setting
                        </button>
                        <button type="button" onClick={() => handleRemoveFromHistory(item)} disabled={isRemoving || removeBlocked} title={removeTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: removeBlocked ? 'var(--bg-input)' : 'rgba(239,68,68,0.08)', color: removeBlocked ? 'var(--text-muted)' : 'var(--loss)', border: `1px solid ${removeBlocked ? 'var(--border-color)' : 'rgba(239,68,68,0.2)'}`, cursor: (isRemoving || removeBlocked) ? 'not-allowed' : 'pointer', opacity: (isRemoving || removeBlocked) ? 0.55 : 1 }}>
                          <Trash2 size={10} /> {isRemoving ? 'Removing…' : removeBlocked ? 'Stop first' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* ── Custom confirm modal for removing a single bot ── */}
            {confirmRemoveBot && (
              <div style={{
                position: 'absolute',
                inset: 0,
                zIndex: 100000,
                background: 'rgba(7, 11, 20, 0.85)',
                backdropFilter: 'blur(8px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
              }}>
                <div style={{
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-accent)',
                  borderRadius: 14,
                  padding: '24px 20px',
                  maxWidth: 420,
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                  boxShadow: '0 20px 50px rgba(0,0,0,0.6), 0 0 15px var(--accent-glow)',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: 24, margin: '0 auto 4px' }}>🗑️</div>
                  <h3 style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>Remove Bot from History?</h3>
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.4 }}>
                    Are you sure you want to hide <strong>{confirmRemoveBot.bot_name || `Bot #${confirmRemoveBot.bot_id}`}</strong> from dashboard history?
                    <br />
                    <span style={{ fontSize: 9.5, opacity: 0.8, color: 'var(--warning)', display: 'block', marginTop: 4 }}>* Trade logs and database snapshots stay untouched.</span>
                  </p>
                  <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                    <button
                      type="button"
                      onClick={() => executeRemoveFromHistory(confirmRemoveBot)}
                      style={{
                        flex: 1,
                        padding: '10px 16px',
                        borderRadius: 8,
                        background: 'var(--loss)',
                        color: '#fff',
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Yes, Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveBot(null)}
                      style={{
                        flex: 1,
                        padding: '10px 16px',
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-color)',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      No, Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Custom confirm modal for clearing all stopped bots ── */}
            {confirmClearHistory && (
              <div style={{
                position: 'absolute',
                inset: 0,
                zIndex: 100000,
                background: 'rgba(7, 11, 20, 0.85)',
                backdropFilter: 'blur(8px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
              }}>
                <div style={{
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-accent)',
                  borderRadius: 14,
                  padding: '24px 20px',
                  maxWidth: 420,
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                  boxShadow: '0 20px 50px rgba(0,0,0,0.6), 0 0 15px var(--accent-glow)',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: 24, margin: '0 auto 4px' }}>🧹</div>
                  <h3 style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>Clear Stopped Bots?</h3>
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.4 }}>
                    Are you sure you want to hide all stopped and deleted bots from dashboard history?
                    <br />
                    <span style={{ fontSize: 9.5, opacity: 0.8, color: 'var(--warning)', display: 'block', marginTop: 4 }}>* Active and running bots will remain visible.</span>
                  </p>
                  <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                    <button
                      type="button"
                      onClick={executeClearHistory}
                      style={{
                        flex: 1,
                        padding: '10px 16px',
                        borderRadius: 8,
                        background: 'var(--loss)',
                        color: '#fff',
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Yes, Clear All
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearHistory(false)}
                      style={{
                        flex: 1,
                        padding: '10px 16px',
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-color)',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      No, Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {showForm && mounted && createPortal(
        <div
          onClick={closeDeployForm}
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(7, 11, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflowY: 'auto',
            padding: '16px',
            overscrollBehavior: 'contain',
            pointerEvents: 'auto',
            animation: 'fade-in 0.2s ease',
          }}>
          <div
            onClick={(e) => e.stopPropagation()}
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="deploy-bot-modal-title"
            tabIndex={-1}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              width: '100%',
              maxWidth: 1450,
              height: 'calc(100% - 32px)',
              maxHeight: 'calc(100% - 32px)',
              margin: 'auto',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 0 60px rgba(0, 0, 0, 0.6)',
              overflow: 'hidden',
              outline: 'none',
              animation: 'scale-up 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}>
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: 6,
                  background: 'var(--accent-dim)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Bot size={13} color="var(--accent)" />
                </div>
                <div>
                  <h3 id="deploy-bot-modal-title" style={{ fontSize: 15, fontWeight: 900, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{activeManageBot ? `Manage Bot Configuration: ${activeManageBot.name}` : 'Deploy Strategy Trading Bot'}</span>
                    {activeManageBot && (
                      <span style={{
                        fontSize: 10, fontWeight: 800, color: 'var(--accent)',
                        background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.2)',
                        padding: '2px 8px', borderRadius: 6, fontFamily: 'var(--font-mono)',
                        letterSpacing: '0.04em'
                      }}>
                        ID: {activeManageBot.id}
                      </span>
                    )}
                  </h3>
                  <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                    {activeManageBot ? 'Modify strategy settings, risk parameters, and portfolio coins' : 'Configure and launch a new automated instance'}
                  </p>
                </div>
              </div>
              {!activeManageBot && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', marginRight: 16 }}>
                  {loadedBotId && (
                    <span style={{
                      fontSize: 10,
                      fontWeight: 800,
                      color: 'var(--profit)',
                      background: 'rgba(34,197,94,0.1)',
                      border: '1px solid rgba(34,197,94,0.2)',
                      padding: '4px 8px',
                      borderRadius: 6,
                      fontFamily: 'var(--font-mono)',
                      letterSpacing: '0.04em'
                    }}>
                      LOADED ID: {loadedBotId}
                    </span>
                  )}
                  <input
                    type="text"
                    value={deployBotId}
                    onChange={(e) => setDeployBotId(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="Paste Bot ID"
                    style={{
                      width: 120,
                      height: 32,
                      fontSize: 11,
                      padding: '0 10px',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const id = parseInt(deployBotId.trim(), 10);
                      if (id) loadBotConfigById(id);
                    }}
                    disabled={loadingConfig || deployBotId.trim().length !== 8}
                    style={{
                      height: 32,
                      padding: '0 12px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 800,
                      background: deployBotId.trim().length === 8 ? 'var(--accent)' : 'var(--bg-input)',
                      color: deployBotId.trim().length === 8 ? '#fff' : 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                      cursor: deployBotId.trim().length === 8 ? 'pointer' : 'not-allowed',
                      opacity: deployBotId.trim().length === 8 ? 1 : 0.6,
                      transition: 'all 0.15s',
                    }}
                  >
                    {loadingConfig ? 'Loading...' : 'Load'}
                  </button>
                  <button
                    type="button"
                    onClick={resetFormToDefault}
                    style={{
                      height: 32,
                      padding: '0 12px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 800,
                      background: 'rgba(239, 68, 68, 0.1)',
                      color: 'var(--loss)',
                      border: '1px solid rgba(239, 68, 68, 0.25)',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.18)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                    }}
                  >
                    Reset
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={closeDeployForm}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  borderRadius: '50%',
                  width: 30,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 12,
                  transition: 'all 0.2s',
                }}
              >
                ✕
              </button>
            </div>

            {!hasFetchedBackend ? (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
                padding: '120px 24px',
                flex: 1,
                background: 'var(--bg-primary)',
              }}>
                <RotateCw size={36} color="var(--accent)" style={{ animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                  Revalidating deployment settings with server...
                </span>
              </div>
            ) : (
              <>
                {/* Modal Body */}
                <div style={{
                  padding: '16px 24px',
                  background: 'var(--bg-primary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  flex: 1,
                  overflowY: 'auto',
                }}>
                  <div className="deploy-grid-layout">
                    {/* Left Column: Asset Selection & Timeframes */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {/* ── Section 1: Asset Configuration ── */}
                      <div style={{
                        padding: 10,
                        background: 'var(--bg-card)',
                        borderRadius: 12,
                        border: '1px solid var(--border-color)',
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                          <Coins size={14} color="var(--accent)" />
                          <h4 style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: 0 }}>
                            1. Asset Configuration
                          </h4>
                        </div>

                        <div style={{
                          background: 'var(--bg-primary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 10,
                          padding: 10,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                        }}>
                          {/* Exchange & Market Type Row */}
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                            gap: 10,
                          }}>
                            <div>
                              <label className="label" style={{ marginBottom: 4, display: 'block', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                Exchange Source
                              </label>
                              <select
                                className="input"
                                value={form.exchange}
                                disabled={!!activeManageBot}
                                onChange={(e) => {
                                  const newEx = e.target.value;
                                  setForm(prev => ({ ...prev, exchange: newEx }));
                                  setLoadedBotId(null);
                                  clearAssetSelection();
                                }}
                                style={{ height: 34 }}
                              >
                                {exchangesList.map((ex) => (
                                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="label" style={{ marginBottom: 4, display: 'block', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                Market Type
                              </label>
                              <select
                                className="input"
                                value={form.market_type}
                                disabled={loadingMarketTypes || !!activeManageBot}
                                onChange={(e) => {
                                  const newMt = e.target.value;
                                  setForm(prev => ({ ...prev, market_type: newMt }));
                                  setLoadedBotId(null);
                                  clearAssetSelection();
                                }}
                                style={{ height: 34 }}
                              >
                                {marketTypesList.map((market) => (
                                  <option key={market.id} value={market.id}>{market.name}</option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: 0, opacity: 0.5 }} />

                          {/* Deployment Style Segmented Options */}
                          <div>
                            <label className="label" style={{ marginBottom: 8, display: 'block', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                              Deployment Style
                            </label>
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                              gap: 12,
                            }}>
                               {/* Option A: Separate Bots Deployment */}
                               <div
                                 onClick={() => {
                                   if (!activeManageBot) setDeployType('individual');
                                 }}
                                 style={{
                                   padding: '10px 14px',
                                   borderRadius: 12,
                                   background: deployType === 'individual' ? 'rgba(96,165,250,0.06)' : 'var(--bg-card)',
                                   border: `1.5px solid ${deployType === 'individual' ? 'var(--accent)' : 'var(--border-color)'}`,
                                   boxShadow: deployType === 'individual' ? '0 0 16px rgba(96,165,250,0.15)' : 'none',
                                   cursor: activeManageBot ? 'not-allowed' : 'pointer',
                                   opacity: activeManageBot && deployType !== 'individual' ? 0.4 : 1,
                                   transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                                   position: 'relative',
                                 }}
                               >
                                 <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                   <div style={{
                                     width: 28, height: 28, borderRadius: 6,
                                     background: deployType === 'individual' ? 'var(--accent-dim)' : 'var(--bg-input)',
                                     display: 'flex', alignItems: 'center', justifyContent: 'center',
                                     transition: 'all 0.2s',
                                   }}>
                                     <Layers size={13} color={deployType === 'individual' ? 'var(--accent)' : 'var(--text-muted)'} />
                                   </div>
                                   <div style={{ flex: 1 }}>
                                     <h5 style={{ fontSize: 12, fontWeight: 900, color: deployType === 'individual' ? 'var(--text-primary)' : 'var(--text-muted)', margin: 0, transition: 'all 0.2s' }}>
                                       Option A – Separate Bots
                                     </h5>
                                     <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.3 }}>
                                       Deploy a separate, independent bot for each selected coin.
                                     </p>
                                   </div>
                                   <div style={{
                                     width: 14, height: 14, borderRadius: '50%',
                                     border: `1.5px solid ${deployType === 'individual' ? 'var(--accent)' : 'var(--border-color)'}`,
                                     display: 'flex', alignItems: 'center', justifyContent: 'center',
                                     transition: 'all 0.2s',
                                   }}>
                                     {deployType === 'individual' && <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />}
                                   </div>
                                 </div>
                               </div>
 
                               {/* Option B: Multi-Coin Deployment */}
                               <div
                                 onClick={() => {
                                   if (!activeManageBot) setDeployType('portfolio');
                                 }}
                                 style={{
                                   padding: '10px 14px',
                                   borderRadius: 12,
                                   background: deployType === 'portfolio' ? 'rgba(96,165,250,0.06)' : 'var(--bg-card)',
                                   border: `1.5px solid ${deployType === 'portfolio' ? 'var(--accent)' : 'var(--border-color)'}`,
                                   boxShadow: deployType === 'portfolio' ? '0 0 16px rgba(96,165,250,0.15)' : 'none',
                                   cursor: activeManageBot ? 'not-allowed' : 'pointer',
                                   opacity: activeManageBot && deployType !== 'portfolio' ? 0.4 : 1,
                                   transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                                   position: 'relative',
                                 }}
                               >
                                 <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                   <div style={{
                                     width: 28, height: 28, borderRadius: 6,
                                     background: deployType === 'portfolio' ? 'var(--accent-dim)' : 'var(--bg-input)',
                                     display: 'flex', alignItems: 'center', justifyContent: 'center',
                                     transition: 'all 0.2s',
                                   }}>
                                     <Briefcase size={13} color={deployType === 'portfolio' ? 'var(--accent)' : 'var(--text-muted)'} />
                                   </div>
                                   <div style={{ flex: 1 }}>
                                     <h5 style={{ fontSize: 12, fontWeight: 900, color: deployType === 'portfolio' ? 'var(--text-primary)' : 'var(--text-muted)', margin: 0, transition: 'all 0.2s' }}>
                                       Option B – Combine Bot
                                     </h5>
                                     <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.3 }}>
                                       Apply a single strategy configuration template across multiple coins at once.
                                     </p>
                                   </div>
                                   <div style={{
                                     width: 14, height: 14, borderRadius: '50%',
                                     border: `1.5px solid ${deployType === 'portfolio' ? 'var(--accent)' : 'var(--border-color)'}`,
                                     display: 'flex', alignItems: 'center', justifyContent: 'center',
                                     transition: 'all 0.2s',
                                   }}>
                                     {deployType === 'portfolio' && <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />}
                                   </div>
                                 </div>
                               </div>
                            </div>
                          </div>

                          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: 0, opacity: 0.5 }} />

                          {/* Manual Coin Entry */}
                          <div ref={symbolSearchRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, position: 'relative' }}>
                            <label className="label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span>Select Trading Coins (Multi-select)</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                {selectedCoins.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedCoins([]);
                                      setCoinAllocations({});
                                      setCoinLeverageSettings({});
                                      setForm(prev => ({ ...prev, symbol: '' }));
                                    }}
                                    style={{
                                      fontSize: 9,
                                      fontWeight: 800,
                                      padding: '2px 8px',
                                      borderRadius: 4,
                                      background: 'rgba(239, 68, 68, 0.1)',
                                      color: 'var(--loss)',
                                      border: '1px solid rgba(239, 68, 68, 0.25)',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease',
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.18)';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                                    }}
                                  >
                                    Clear All
                                  </button>
                                )}
                                <span style={{
                                  fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 10,
                                  background: 'var(--accent-dim)', color: 'var(--accent)',
                                }}>{selectedCoins.length} Selected</span>
                              </div>
                            </label>

                            <div style={{ display: 'flex', gap: 6, position: 'relative' }}>
                              <div style={{ position: 'relative', flex: 1 }}>
                                <input
                                  className="input"
                                  value={customCoinInput}
                                  onChange={(e) => handleSearchChange(e.target.value)}
                                  onFocus={() => handleSearchChange(customCoinInput)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      addCustomCoin();
                                    } else if (e.key === 'Escape') {
                                      setShowSymbolDropdown(false);
                                    }
                                  }}
                                  placeholder="Type pair manually and add..."
                                  style={{ textTransform: 'uppercase', paddingLeft: 34, height: 34 }}
                                />
                                <div style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.5, pointerEvents: 'none' }}>
                                  <Search size={13} color="var(--text-muted)" />
                                </div>
                              </div>
                              {customCoinInput && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => {
                                    addCustomCoin();
                                  }}
                                  disabled={addSymbolLoading}
                                  style={{ height: 34, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 4 }}
                                >
                                  <Plus size={12} /> {addSymbolLoading ? '...' : 'Add'}
                                </button>
                              )}

                              {/* Autocomplete dropdown */}
                              {showSymbolDropdown && symbolSuggestions.length > 0 && (
                                <div style={{
                                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
                                  background: 'var(--bg-card)', border: '1px solid var(--border-color)',
                                  borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                                  maxHeight: 220, overflowY: 'auto', marginTop: 4,
                                }}>
                                  {!customCoinInput && (
                                    <div style={{ padding: '6px 12px', fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--border-color)' }}>
                                      Popular Coins
                                    </div>
                                  )}
                                  {symbolSuggestions.map((sym) => (
                                    <button
                                      key={sym}
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        addSymbol(sym);
                                      }}
                                      style={{
                                        display: 'block', width: '100%', textAlign: 'left',
                                        padding: '8px 12px', background: 'transparent',
                                        border: 'none', color: selectedCoins.includes(sym) ? 'var(--accent)' : 'var(--text-primary)',
                                        fontSize: 12, fontWeight: selectedCoins.includes(sym) ? 700 : 500,
                                        cursor: 'pointer',
                                      }}
                                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-secondary)')}
                                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                    >
                                      {selectedCoins.includes(sym) ? '✓ ' : '+ '}{sym}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                            {customCoinError && <p style={{ fontSize: 10, color: 'var(--loss)', marginTop: 3 }}>{customCoinError}</p>}

                            {/* Selected coins list shown as premium chips */}
                            {selectedCoins.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4, minHeight: 30 }}>
                                {selectedCoins.map(coin => {
                                  return (
                                    <span
                                      key={coin}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        padding: '4px 10px',
                                        borderRadius: 16,
                                        fontSize: 10,
                                        fontWeight: 700,
                                        background: 'rgba(255, 255, 255, 0.03)',
                                        border: '1px solid rgba(255, 255, 255, 0.08)',
                                        color: 'var(--text-primary)',
                                        fontFamily: 'var(--font-mono)',
                                        letterSpacing: '0.02em',
                                        transition: 'all 0.15s ease',
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                                        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                                        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                                      }}
                                    >
                                      {coin}
                                      <button
                                        type="button"
                                        onClick={() => setSelectedCoins(prev => prev.filter(s => s !== coin))}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          cursor: 'pointer',
                                          padding: 0,
                                          color: 'var(--text-muted)',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          opacity: 0.6,
                                          transition: 'opacity 0.2s',
                                        }}
                                        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                                        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                                      >
                                        <X size={10} />
                                      </button>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            {/* Leverage Configuration overrides panel */}
                            {form.market_type === 'futures' && selectedCoins.length > 0 && (
                              <div style={{
                                marginTop: 14,
                                background: 'var(--bg-secondary)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 8,
                                padding: '12px 14px',
                              }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
                                    Configure Leverage per Coin
                                  </span>
                                  <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                                    Shows authentic exchange max leverage. Default selected leverage set to 50% (half) of max leverage.
                                  </span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 180, overflowY: 'auto', paddingRight: 4 }}>
                                  {selectedCoins.map(coin => {
                                    const coinColor = getCoinColor(coin, mounted);
                                    const maxLev = coinMaxLeverages[coin] || 20;
                                    const defaultHalfVal = Math.max(1, Math.floor(maxLev / 2));
                                    const currentLevStr = coinLeverageSettings[coin] || String(defaultHalfVal);
                                    const currentLev = Math.min(parseInt(currentLevStr, 10) || defaultHalfVal, maxLev);
                                    const percent = Math.min(100, Math.max(0, Math.round((currentLev / maxLev) * 100)));
                                    return (
                                      <div key={coin} style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 8,
                                        background: 'var(--bg-card)',
                                        border: '1px solid var(--border-subtle)',
                                        borderRadius: 10,
                                        padding: '12px 14px',
                                        transition: 'all 0.2s ease',
                                      }}
                                        onMouseEnter={(e) => {
                                          e.currentTarget.style.borderColor = 'var(--border-accent)';
                                        }}
                                        onMouseLeave={(e) => {
                                          e.currentTarget.style.borderColor = 'var(--border-subtle)';
                                        }}>
                                        {/* Top Row: Coin Badge, Current Lev display, and Numerical Input */}
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span style={{
                                              fontSize: 11,
                                              fontWeight: 900,
                                              color: coinColor,
                                              background: `${coinColor}12`,
                                              padding: '3px 8px',
                                              borderRadius: 6,
                                              border: `1.5px solid ${coinColor}33`,
                                              fontFamily: 'var(--font-mono)'
                                            }}>
                                              {coin}
                                            </span>
                                            <span style={{
                                              fontSize: 9,
                                              color: 'var(--text-muted)',
                                              fontWeight: 600,
                                              background: 'rgba(255,255,255,0.03)',
                                              padding: '2px 6px',
                                              borderRadius: 4,
                                            }}>
                                              {percent}% of limit
                                            </span>
                                          </div>

                                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                              <input
                                                type="number"
                                                min="1"
                                                max={maxLev}
                                                value={currentLevStr}
                                                onChange={(e) => {
                                                  const val = parseInt(e.target.value, 10);
                                                  const clamped = isNaN(val) ? '' : String(Math.max(1, Math.min(val, maxLev)));
                                                  setCoinLeverageSettings(prev => ({
                                                    ...prev,
                                                    [coin]: clamped
                                                  }));
                                                }}
                                                className="input"
                                                style={{
                                                  height: 28,
                                                  width: 58,
                                                  fontSize: 11,
                                                  padding: '2px 4px',
                                                  textAlign: 'center',
                                                  borderColor: `${coinColor}66`,
                                                  color: 'var(--text-primary)',
                                                  fontWeight: 700,
                                                  borderRadius: 6,
                                                  background: 'var(--bg-input)'
                                                }}
                                              />
                                              <span style={{
                                                position: 'absolute',
                                                right: -24,
                                                fontSize: 11,
                                                fontWeight: 800,
                                                color: coinColor,
                                              }}>x</span>
                                            </div>
                                            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, marginLeft: 26 }}>
                                              / {maxLev}x Max
                                            </span>
                                          </div>
                                        </div>

                                        {/* Bottom Row: Slider and Preset Quick-Buttons */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4 }}>
                                          <input
                                            type="range"
                                            min="1"
                                            max={maxLev}
                                            value={currentLev}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setCoinLeverageSettings(prev => ({
                                                ...prev,
                                                [coin]: val
                                              }));
                                            }}
                                            className="premium-slider"
                                            style={{
                                              flex: 1,
                                              height: 6,
                                              borderRadius: 3,
                                              outline: 'none',
                                              cursor: 'pointer',
                                              accentColor: coinColor,
                                              ['--slider-color' as any]: coinColor,
                                            }}
                                          />
                                          <div style={{ display: 'flex', gap: 4 }}>
                                            {[25, 50, 75, 100].map(pct => {
                                              const calculatedLev = Math.max(1, Math.round(maxLev * (pct / 100)));
                                              const isActive = currentLev === calculatedLev;
                                              return (
                                                <button
                                                  key={pct}
                                                  type="button"
                                                  onClick={() => {
                                                    setCoinLeverageSettings(prev => ({
                                                      ...prev,
                                                      [coin]: String(calculatedLev)
                                                    }));
                                                  }}
                                                  style={{
                                                    padding: '2px 6px',
                                                    borderRadius: 4,
                                                    fontSize: 9,
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                    background: isActive ? `${coinColor}22` : 'var(--bg-input)',
                                                    color: isActive ? coinColor : 'var(--text-muted)',
                                                    border: `1px solid ${isActive ? coinColor : 'var(--border-color)'}`,
                                                    transition: 'all 0.15s ease',
                                                  }}
                                                  onMouseEnter={(e) => {
                                                    if (!isActive) {
                                                      e.currentTarget.style.color = coinColor;
                                                      e.currentTarget.style.borderColor = `${coinColor}aa`;
                                                    }
                                                  }}
                                                  onMouseLeave={(e) => {
                                                    if (!isActive) {
                                                      e.currentTarget.style.color = 'var(--text-muted)';
                                                      e.currentTarget.style.borderColor = 'var(--border-color)';
                                                    }
                                                  }}>
                                                  {pct}%
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {executionTimeframesSection}
                    </div>

                    {/* Right Column: Core Parameters */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {/* ── Section 3: Core Parameters ── */}
                      <div style={{
                        padding: 10,
                        background: 'var(--bg-card)',
                        borderRadius: 12,
                        border: '1px solid var(--border-color)',
                      }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 10,
                          borderBottom: '1px solid var(--border-subtle)',
                          paddingBottom: 6,
                          position: 'relative',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Shield size={14} color="var(--accent)" />
                            <h4 style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: 0 }}>
                              3. Core Parameters
                            </h4>
                          </div>
                          <div ref={advancedParamsRef} style={{ position: 'relative' }}>
                            <button
                              type="button"
                              onClick={() => setShowAdvancedParams(!showAdvancedParams)}
                              style={{
                                background: showAdvancedParams ? 'var(--accent-dim)' : 'var(--bg-input)',
                                border: `1px solid ${showAdvancedParams ? 'var(--accent)' : 'var(--border-color)'}`,
                                color: showAdvancedParams ? 'var(--accent)' : 'var(--text-primary)',
                                borderRadius: 6,
                                padding: '4px 8px',
                                fontSize: 10,
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                if (!showAdvancedParams) {
                                  e.currentTarget.style.borderColor = 'var(--accent)';
                                  e.currentTarget.style.color = 'var(--accent)';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!showAdvancedParams) {
                                  e.currentTarget.style.borderColor = 'var(--border-color)';
                                  e.currentTarget.style.color = 'var(--text-primary)';
                                }
                              }}
                            >
                              <Settings size={11} style={{ transform: showAdvancedParams ? 'rotate(45deg)' : 'none', transition: 'transform 0.2s' }} />
                              Advanced Settings
                            </button>
                            {showAdvancedParams && (
                              <div style={{
                                position: 'absolute',
                                top: 'calc(100% + 6px)',
                                right: 0,
                                width: 200,
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 10,
                                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
                                padding: '12px 14px',
                                zIndex: 100,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8,
                                backdropFilter: 'blur(10px)',
                                WebkitBackdropFilter: 'blur(10px)',
                                animation: 'fade-in 0.15s ease',
                              }}>
                                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 4 }}>
                                  Advanced Inputs
                                </div>
                                <div>
                                  <label className="label" style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4, display: 'block' }}>Max Trades / Day</label>
                                  <input
                                    type="number"
                                    className="input"
                                    value={form.max_trades_per_day}
                                    onChange={(e) => setForm({ ...form, max_trades_per_day: e.target.value })}
                                    style={{ height: 30, fontSize: 11, padding: '4px 8px' }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                          <div>
                            <label className="label">Bot Name</label>
                            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                          </div>
                          <div>
                            <label className="label">Strategy</label>
                            <select
                              className="input"
                              value={form.strategy_id}
                              onChange={(e) => {
                                const val = e.target.value;
                                const defaultRR = getDefaultRewardRatio(val);
                                setForm({ ...form, strategy_id: val, reward_ratio: defaultRR, take_profit_rr: defaultRR });
                              }}
                            >
                              {STRATEGY_OPTIONS.map((strategy) => (
                                <option key={strategy.id} value={strategy.id}>{strategy.label}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="label">Trading Mode</label>
                            <select
                              className="input"
                              value={form.mode}
                              disabled={!!activeManageBot}
                              onChange={(e) => setForm({ ...form, mode: e.target.value })}
                            >
                              <option value="paper">📄 Paper Trading</option>
                              <option value="testnet">🧪 Demo Trading (Testnet)</option>
                              <option value="live">🔴 Real Live Trading</option>
                            </select>
                            <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                              Select trading environment for this bot instance
                            </span>
                          </div>
                          <div>
                            <label className="label">Risk % / Trade</label>
                            <input type="number" step="0.1" className="input" value={form.risk_pct}
                              onChange={(e) => setForm({ ...form, risk_pct: e.target.value })} />
                            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>≈ ${riskUsd.toFixed(2)} per trade</span>
                          </div>
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                              <label className="label" style={{ marginBottom: 0 }}>Fund Allocation ($)</label>
                              <button
                                type="button"
                                onClick={() => {
                                  const formattedBal = availableBalance > 0 ? availableBalance.toFixed(8).replace(/\.?0+$/, '') : '0';
                                  setForm({ ...form, fund_allocation: formattedBal });
                                }}
                                style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  color: 'var(--accent)',
                                  background: 'rgba(96, 165, 250, 0.12)',
                                  border: '1px solid rgba(96, 165, 250, 0.25)',
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  transition: 'all 0.15s',
                                  fontFamily: 'var(--font-mono)',
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.background = 'rgba(96, 165, 250, 0.2)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.background = 'rgba(96, 165, 250, 0.12)';
                                }}
                              >
                                ALL
                              </button>
                            </div>
                            <input type="number" className="input" value={form.fund_allocation}
                              onChange={(e) => setForm({ ...form, fund_allocation: e.target.value })} />
                            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Starting balance for the bot</span>
                          </div>
                          <div style={{ display: 'none' }}>
                            <label className="label">Allowed Trading Capital ($)</label>
                            <input type="number" className="input" value={form.allocated_size}
                              onChange={(e) => setForm({ ...form, allocated_size: e.target.value })}
                              placeholder="e.g. 1000 (optional)" />
                            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Required for "Apply relative to Allowed Capital"</span>
                          </div>
                          <div style={{ position: 'relative' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                              <label className="label" style={{ marginBottom: 0, display: 'inline-block', whiteSpace: 'nowrap' }}>Monthly Loss Limit</label>
                              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>·</span>
                              <button
                                type="button"
                                onClick={() => setShowAdvancedLossLimit(!showAdvancedLossLimit)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: showAdvancedLossLimit ? 'var(--accent)' : 'var(--text-muted)',
                                  cursor: 'pointer',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  textTransform: 'uppercase',
                                  padding: 0,
                                  transition: 'all 0.2s',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
                                onMouseLeave={(e) => {
                                  if (!showAdvancedLossLimit) e.currentTarget.style.color = 'var(--text-muted)';
                                }}
                              >
                                <span>Options</span>
                              </button>
                            </div>
                            <div style={{ position: 'relative' }}>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                className="input"
                                style={{ paddingRight: '24px' }}
                                value={form.loss_limit_pct || ''}
                                onChange={(e) => setForm({ ...form, loss_limit_pct: e.target.value })}
                                placeholder="e.g. 20 (optional)"
                              />
                              <span style={{
                                position: 'absolute',
                                right: 10,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                fontSize: 11,
                                color: 'var(--text-muted)',
                                pointerEvents: 'none',
                              }}>
                                %
                              </span>
                            </div>
                            {showAdvancedLossLimit && (
                              <div style={{
                                position: 'absolute',
                                bottom: '100%',
                                left: 0,
                                right: 0,
                                marginBottom: 8,
                                padding: '12px',
                                borderRadius: 8,
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.6)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                                zIndex: 9999,
                              }}>
                                <div>
                                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: 4 }}>Loss Limit Mode</span>
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                    <button
                                      type="button"
                                      onClick={() => setForm({ ...form, loss_limit_type: 'combined' })}
                                      style={{
                                        padding: '6px 8px',
                                        borderRadius: 6,
                                        fontSize: 10,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        background: form.loss_limit_type === 'combined' ? 'var(--accent-dim)' : 'var(--bg-input)',
                                        color: form.loss_limit_type === 'combined' ? 'var(--accent)' : 'var(--text-muted)',
                                        border: `1.5px solid ${form.loss_limit_type === 'combined' ? 'var(--accent)' : 'var(--border-color)'}`,
                                        transition: 'all 0.15s ease',
                                        textAlign: 'center',
                                      }}
                                    >
                                      Option A (Combined Lock)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setForm({ ...form, loss_limit_type: 'individual' })}
                                      style={{
                                        padding: '6px 8px',
                                        borderRadius: 6,
                                        fontSize: 10,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        background: form.loss_limit_type === 'individual' ? 'var(--accent-dim)' : 'var(--bg-input)',
                                        color: form.loss_limit_type === 'individual' ? 'var(--accent)' : 'var(--text-muted)',
                                        border: `1.5px solid ${form.loss_limit_type === 'individual' ? 'var(--accent)' : 'var(--border-color)'}`,
                                        transition: 'all 0.15s ease',
                                        textAlign: 'center',
                                      }}
                                    >
                                      Option B (Individual Reset)
                                    </button>
                                  </div>
                                  <p style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: '1.3' }}>
                                    {form.loss_limit_type === 'combined'
                                      ? '🔒 Option A (Combined Lock): lock trading across all coins for the rest of the month if combined loss is hit.'
                                      : '🔄 Option B (Individual Reset): halt trading for hit coin only. Resume next month with balance-compounded risk size.'}
                                  </p>
                                </div>
                                <div style={{ display: 'none' }}>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer', borderTop: '1px solid var(--border-color)', paddingTop: 8 }}>
                                    <input
                                      type="checkbox"
                                      checked={form.loss_limit_relative_to_allocated || false}
                                      onChange={(e) => setForm({ ...form, loss_limit_relative_to_allocated: e.target.checked })}
                                      style={{ accentColor: 'var(--accent)', cursor: 'pointer' }}
                                    />
                                    <span>Apply relative to Allowed Capital</span>
                                  </label>
                                  <p style={{ fontSize: 9.5, color: 'var(--text-muted)', lineHeight: '1.3' }}>
                                    If checked, limit applies to Allowed Trading Capital. Otherwise, applies to Total Account Capital.
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="label">Direction</label>
                            <select className="input" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
                              <option value="both">Dual Sided (Both)</option>
                              <option value="long">Long Only</option>
                              <option value="short">Short Only</option>
                            </select>
                          </div>
                          <div>
                            <label className="label">Reward : Risk (TP)</label>
                            <input type="number" step="0.5" className="input" value={form.reward_ratio}
                              onChange={(e) => setForm({ ...form, reward_ratio: e.target.value, take_profit_rr: e.target.value })} />
                          </div>
                          {form.market_type === 'futures' && (
                            <>
                              <div>
                                <label className="label">Margin Mode</label>
                                <select className="input" value={form.margin_mode} onChange={(e) => setForm({ ...form, margin_mode: e.target.value })}>
                                  <option value="cross">Cross</option>
                                  <option value="isolated">Isolated</option>
                                </select>
                              </div>
                            </>
                          )}

                          {/* Compounding Option */}
                          <div style={{ position: 'relative' }}>
                            <label className="label">Capital Compounding</label>
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              cursor: 'pointer',
                              background: form.compounding_enabled ? 'var(--accent-dim)' : 'var(--bg-input)',
                              borderColor: form.compounding_enabled ? 'var(--border-accent)' : 'var(--border-color)',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--border-color)',
                              boxShadow: form.compounding_enabled ? '0 0 8px var(--accent-glow)' : 'none',
                              padding: '9px 12px',
                              transition: 'all 0.2s ease',
                            }} onClick={() => setForm({ ...form, compounding_enabled: !form.compounding_enabled })}>
                              <input
                                type="checkbox"
                                checked={!!form.compounding_enabled}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  setForm({ ...form, compounding_enabled: e.target.checked });
                                }}
                                style={{ accentColor: 'var(--accent)', cursor: 'pointer', width: 14, height: 14, margin: 0 }}
                              />
                              <span style={{ fontSize: 10.5, color: form.compounding_enabled ? 'var(--accent)' : 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                {form.compounding_enabled ? 'Enabled' : 'Disabled'}
                              </span>
                            </div>
                          </div>

                          {form.compounding_enabled && (
                            <div
                              onClick={openCompoundingModal}
                              style={{
                                gridColumn: '1 / -1',
                                background: 'rgba(59, 130, 246, 0.04)',
                                border: '1.5px solid rgba(59, 130, 246, 0.25)',
                                borderRadius: '10px',
                                padding: '12px 16px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                transition: 'all 0.2s ease',
                                marginTop: '4px',
                                boxShadow: '0 0 12px rgba(59, 130, 246, 0.05)',
                              }}
                              onMouseEnter={e => {
                                e.currentTarget.style.background = 'rgba(59, 130, 246, 0.08)';
                                e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.45)';
                                e.currentTarget.style.boxShadow = '0 0 15px rgba(59, 130, 246, 0.15)';
                              }}
                              onMouseLeave={e => {
                                e.currentTarget.style.background = 'rgba(59, 130, 246, 0.04)';
                                e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.25)';
                                e.currentTarget.style.boxShadow = '0 0 12px rgba(59, 130, 246, 0.05)';
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{
                                  width: 28,
                                  height: 28,
                                  borderRadius: '50%',
                                  background: 'rgba(59, 130, 246, 0.15)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: 'var(--accent)',
                                }}>
                                  <TrendingUp size={14} />
                                </div>
                                <div style={{ textAlign: 'left' }}>
                                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-bright)' }}>
                                    Capital Compounding Enabled
                                  </div>
                                  <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 2 }}>
                                    Frequency: <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{(form.compounding_frequency || 'monthly').toUpperCase()}</span> · Reinvest: <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{form.compounding_reinvest_pct}%</span>
                                    {form.compounding_cap ? ` · Cap: $${parseFloat(form.compounding_cap).toLocaleString()}` : ''}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>
                                <span>Configure Settings</span>
                                <Settings size={12} />
                              </div>
                            </div>
                          )}

                          {/* Capital Distribution Mode (only displayed for multi-coin selection, positioned below compounding block) */}
                          {selectedCoins.length > 1 && (
                            <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                              <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Capital Distribution Mode
                              </span>
                              <div className="form-grid-2col">
                                {/* Option 1: Divide Equally */}
                                <div
                                  onClick={() => setForm({ ...form, allocation_distribution: 'divide_equally' })}
                                  style={{
                                    padding: '12px 14px',
                                    borderRadius: 10,
                                    background: form.allocation_distribution === 'divide_equally' ? 'rgba(96, 165, 250, 0.04)' : 'var(--bg-secondary)',
                                    border: form.allocation_distribution === 'divide_equally' ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 4,
                                    transition: 'all 0.15s ease',
                                  }}
                                  onMouseEnter={e => {
                                    if (form.allocation_distribution !== 'divide_equally') {
                                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                                    }
                                  }}
                                  onMouseLeave={e => {
                                    if (form.allocation_distribution !== 'divide_equally') {
                                      e.currentTarget.style.borderColor = 'var(--border-color)';
                                    }
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span style={{ fontSize: 11, fontWeight: 800, color: form.allocation_distribution === 'divide_equally' ? '#60a5fa' : 'var(--text-primary)' }}>
                                      Divide Equally
                                    </span>
                                    <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 4, background: 'var(--bg-primary)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                      ${((parseFloat(form.fund_allocation) || 0) / selectedCoins.length).toFixed(0)}/coin
                                    </span>
                                  </div>
                                  <span style={{ fontSize: 9, color: 'var(--text-muted)', lineHeight: '1.3' }}>
                                    Split the total {parseFloat(form.fund_allocation) || 0}$ budget equally. Each coin trades using its own isolated share.
                                  </span>
                                </div>

                                {/* Option 2: Share Total Capital */}
                                <div
                                  onClick={() => setForm({ ...form, allocation_distribution: 'full_allocation_each' })}
                                  style={{
                                    padding: '12px 14px',
                                    borderRadius: 10,
                                    background: form.allocation_distribution === 'full_allocation_each' ? 'rgba(96, 165, 250, 0.04)' : 'var(--bg-secondary)',
                                    border: form.allocation_distribution === 'full_allocation_each' ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 4,
                                    transition: 'all 0.15s ease',
                                  }}
                                  onMouseEnter={e => {
                                    if (form.allocation_distribution !== 'full_allocation_each') {
                                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                                    }
                                  }}
                                  onMouseLeave={e => {
                                    if (form.allocation_distribution !== 'full_allocation_each') {
                                      e.currentTarget.style.borderColor = 'var(--border-color)';
                                    }
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span style={{ fontSize: 11, fontWeight: 800, color: form.allocation_distribution === 'full_allocation_each' ? '#60a5fa' : 'var(--text-primary)' }}>
                                      Share Total Capital
                                    </span>
                                    <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 4, background: 'var(--bg-primary)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                      ${parseFloat(form.fund_allocation) || 0}/coin
                                    </span>
                                  </div>
                                  <span style={{ fontSize: 9, color: 'var(--text-muted)', lineHeight: '1.3' }}>
                                    All selected coins share the same {parseFloat(form.fund_allocation) || 0}$ pool. Position sizes are calculated using the full budget.
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Strategy 4 Exclusive Options */}
                        {form.strategy_id === 'smc_multi_confirmation' && (
                          <div className="smc4-options-container" style={{ marginTop: 14, background: 'var(--bg-primary)' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={smc4HtfBias}
                                onChange={(e) => setSmc4HtfBiasPersist(e.target.checked)}
                                style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                              />
                              <span>Enable HTF Directional Bias</span>
                            </label>

                            <div style={{ display: 'flex', gap: 6, opacity: smc4HtfBias ? 1 : 0.4, pointerEvents: smc4HtfBias ? 'auto' : 'none', transition: 'opacity 0.2s' }}>
                              {['15m', '1h', '4h', '1d'].map((tf) => {
                                const isActive = smc4HtfTimeframes.includes(tf);
                                return (
                                  <button
                                    key={tf}
                                    type="button"
                                    onClick={() => {
                                      setSmc4HtfTimeframesPersist((prev) => {
                                        const next = prev.includes(tf)
                                          ? prev.filter((x) => x !== tf)
                                          : [...prev, tf];
                                        return next.length > 0 ? next : [tf];
                                      });
                                    }}
                                    style={{
                                      padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, cursor: 'pointer',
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

                            <div className="smc4-checkboxes-group">
                              <label className="premium-tooltip-wrapper" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={smc4Sequential}
                                  onChange={(e) => setSmc4SequentialPersist(e.target.checked)}
                                  style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                                />
                                <span>Sequential trades only</span>
                                <span className="premium-info-icon" style={{ fontSize: 10 }}>ⓘ</span>
                                <span className="premium-tooltip-card align-center">
                                  <span className="premium-tooltip-title">Sequential Trades</span>
                                  Only one trade can be open at a time.
                                </span>
                              </label>

                              <label className="premium-tooltip-wrapper" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={smc4DirectionLock}
                                  onChange={(e) => setSmc4DirectionLockPersist(e.target.checked)}
                                  style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                                />
                                <span>Direction Lock</span>
                                <span className="premium-info-icon" style={{ fontSize: 10 }}>ⓘ</span>
                                <span className="premium-tooltip-card align-center">
                                  <span className="premium-tooltip-title">Direction Lock</span>
                                  Allows concurrent trades only in the same direction.
                                </span>
                              </label>

                              <label className="premium-tooltip-wrapper" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={smc4Pyramiding}
                                  onChange={(e) => setSmc4PyramidingPersist(e.target.checked)}
                                  style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
                                />
                                <span>Allow Pyramiding</span>
                                <span className="premium-info-icon" style={{ fontSize: 10 }}>ⓘ</span>
                                <span className="premium-tooltip-card align-right">
                                  <span className="premium-tooltip-title">Pyramiding</span>
                                  Allows opening multiple concurrent trades in the same direction.
                                </span>
                              </label>
                            </div>
                          </div>
                        )}

                      </div>

                      {/* ── Section 4: Risk & Allocation ── */}
                      <div style={{
                        padding: 10,
                        background: 'var(--bg-card)',
                        borderRadius: 12,
                        border: '1px solid var(--border-color)',
                        marginTop: 8,
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                          <TrendingUp size={14} color="var(--accent)" />
                          <h4 style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: 0 }}>
                            4. Risk & Fund Allocation
                          </h4>
                        </div>

                        <div style={{
                          background: 'var(--bg-primary)',
                          border: `1px solid ${modeColors[form.mode] || 'var(--border-color)'}44`,
                          borderRadius: 10, padding: 10, marginBottom: 10,
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-primary)' }}>
                                {selectedExchangeLabel} {form.market_type === 'futures' ? 'Futures Wallet' : 'Spot Wallet'} Balance
                              </span>
                              <span style={{
                                fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 20,
                                background: modeColors[form.mode] ? `${modeColors[form.mode]}22` : 'var(--bg-input)',
                                color: modeColors[form.mode] || 'var(--text-muted)',
                                border: modeColors[form.mode] ? `1px solid ${modeColors[form.mode]}44` : '1px solid var(--border-color)',
                                textTransform: 'uppercase',
                              }}>
                                {form.mode === 'paper' ? 'Paper' : form.mode === 'testnet' ? 'Demo' : 'Live'}
                              </span>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              {deployBalanceLoading ? (
                                <div style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-muted)' }}>
                                  Fetching {selectedExchangeLabel} {form.market_type.toUpperCase()} balance...
                                </div>
                              ) : modeIsConnected ? (
                                <div style={{ fontSize: 18, fontWeight: 900, color: modeColors[form.mode] || 'var(--text-primary)' }}>
                                  ${availableBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                              ) : (
                                <div>
                                  <div style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-muted)' }}>
                                    {balanceIsRecovering ? 'Reconnecting...' : '$0.00'}
                                  </div>
                                  <div style={{
                                    fontSize: 9, fontWeight: 700, marginTop: 2,
                                    color: balanceIsRecovering ? 'var(--accent)' : 'var(--loss)',
                                    display: 'flex', alignItems: 'center', gap: 3, justifyContent: 'flex-end',
                                  }}>
                                    ⚠ {balanceUnavailableMessage}
                                  </div>
                                </div>
                              )}
                              {coinMode === 'manual' && selectedCoins.length > 0 && (
                                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                                  Allocated: <span style={{ color: totalAllocated > availableBalance ? 'var(--loss)' : 'var(--accent)', fontWeight: 700 }}>
                                    ${totalAllocated.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </span>
                                  {' · '}Remaining: <span style={{ color: remainingBalance < 0 ? 'var(--loss)' : 'var(--profit)', fontWeight: 700 }}>
                                    ${remainingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </span>
                                </div>
                              )}

                              {coinMode === 'manual' && selectedCoins.length > 0 && availableBalance > 0 && (
                                <div style={{ marginTop: 14, borderTop: '1px dashed var(--border-color)', paddingTop: 12 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', marginBottom: 5 }}>
                                    <span>Fund Allocation Utilization</span>
                                    <span style={{ fontWeight: 800, color: totalAllocated > availableBalance ? 'var(--loss)' : 'var(--accent)' }}>
                                      {((totalAllocated / availableBalance) * 100).toFixed(1)}% Used
                                    </span>
                                  </div>
                                  {/* Progress Bar Container */}
                                  <div style={{
                                    width: '100%',
                                    height: 6,
                                    borderRadius: 3,
                                    background: 'var(--bg-input)',
                                    overflow: 'hidden',
                                    position: 'relative',
                                  }}>
                                    <div style={{
                                      width: `${Math.min((totalAllocated / availableBalance) * 100, 100)}%`,
                                      height: '100%',
                                      borderRadius: 3,
                                      background: totalAllocated > availableBalance
                                        ? 'linear-gradient(90deg, #EF4444 0%, #F59E0B 100%)'
                                        : 'linear-gradient(90deg, var(--accent) 0%, #3B82F6 100%)',
                                      boxShadow: totalAllocated > availableBalance
                                        ? '0 0 8px rgba(239,68,68,0.5)'
                                        : '0 0 8px rgba(96,165,250,0.4)',
                                      transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                    }} />
                                  </div>
                                  {totalAllocated > availableBalance && (
                                    <div style={{
                                      fontSize: 9, color: 'var(--loss)', fontWeight: 700, marginTop: 6,
                                      display: 'flex', alignItems: 'center', gap: 4,
                                    }}>
                                      ⚠ Warning: Total allocation exceeds available trading balance!
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Detailed Asset Breakdown */}
                          {modeIsConnected && deployBalance?.assets && deployBalance.assets.length > 0 && (
                            <div style={{
                              marginTop: 14,
                              borderTop: '1px solid var(--border-color)',
                              paddingTop: 12,
                              textAlign: 'left',
                            }}>
                              <div style={{
                                fontSize: 10,
                                fontWeight: 800,
                                color: 'var(--text-muted)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                marginBottom: 8,
                              }}>
                                Asset Breakdown in Account
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {deployBalance.assets.map((asset: any) => {
                                  const assetColor = getOriginalCoinColor(asset.name);
                                  return (
                                    <div key={asset.name} style={{
                                      background: `${assetColor}0c`,
                                      border: `1px solid ${assetColor}22`,
                                      borderRadius: 8,
                                      padding: '4px 8px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 4,
                                    }}>
                                      <span style={{ fontSize: 10, fontWeight: 800, color: assetColor }}>
                                        {asset.name}
                                      </span>
                                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
                                        {asset.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 }).replace(/\.?0+$/, '') || '0'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div style={{
                  padding: '16px 24px',
                  borderTop: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {activeManageBot ? (
                      <span>
                        Modifying configuration for bot: <strong style={{ color: 'var(--accent)' }}>{activeManageBot.name}</strong>
                      </span>
                    ) : coinMode === 'manual' ? (
                      deployType === 'individual' ? (
                        <span>
                          Will deploy <strong style={{ color: 'var(--accent)' }}>{selectedCoins.length * form.timeframes.length}</strong> separate bot(s) in bulk.
                        </span>
                      ) : (
                        <span>
                          Will deploy <strong style={{ color: 'var(--accent)' }}>{form.timeframes.length}</strong> single bot instance(s).
                        </span>
                      )
                    ) : (
                      <span>Using matrix config</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={closeDeployForm}>Cancel</button>
                    {activeManageBot ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleManageSave} disabled={manageSaving}>
                        {manageSaving ? 'Saving...' : '💾 Save Settings'}
                      </button>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleCreate} disabled={creating}>
                        {creating ? 'Deploying...' : '🚀 Deploy Bot'}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

          </div>
        </div>,
        document.body
      )}

      {/* ── Compounding Settings Modal Overlay ── */}
      {showCompoundingModal && mounted && (() => {
        const compoundingFrequency = modalCompoundingFrequency;
        const compoundingReinvestPct = modalCompoundingReinvestPct;
        const compoundingCustomDays = modalCompoundingCustomDays;
        const compoundingCap = modalCompoundingCap;
        const reinvestPctFloat = parseFloat(compoundingReinvestPct) || 50;

        return createPortal(
          <div
            onClick={() => {
              setShowCompoundingModal(false);
            }}
            style={{
              position: 'fixed',
              top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(7, 11, 20, 0.85)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              zIndex: 100005,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px 16px',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              pointerEvents: 'auto',
              animation: 'fade-in 0.2s ease',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 12,
                width: '100%',
                maxWidth: 480,
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 0 60px rgba(0, 0, 0, 0.6)',
                overflow: 'hidden',
                outline: 'none',
                height: 'auto',
                maxHeight: 'calc(100vh - 80px)',
                margin: 'auto',
                animation: 'scale-up 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }}
            >
              {/* Modal Header */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 6,
                    background: 'var(--accent-dim)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <RotateCw size={13} color="var(--accent)" />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 13, fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
                      Compounding Settings
                    </h3>
                    <p style={{ fontSize: 9, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                      Configure period-based capital re-investment
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCompoundingModal(false)}
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    borderRadius: '50%',
                    width: 26,
                    height: 26,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    opacity: 0.8,
                    transition: 'opacity 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={e => e.currentTarget.style.opacity = '0.8'}
                >
                  <X size={12} />
                </button>
              </div>

              {/* Modal Body */}
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1, overflowY: 'auto' }}>
                {/* Frequency selection */}
                <div>
                  <label className="label" style={{ marginBottom: 6, display: 'block', fontSize: 11, fontWeight: 700 }}>
                    Compounding Frequency
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                    {(['daily', 'weekly', 'monthly', 'custom_days'] as const).map((freq) => {
                      const active = String(compoundingFrequency).toLowerCase() === String(freq).toLowerCase();
                      return (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => setModalCompoundingFrequency(freq)}
                          style={{
                            padding: '10px 8px',
                            borderRadius: 8,
                            background: active ? 'var(--accent-dim)' : 'var(--bg-secondary)',
                            border: active ? '1px solid var(--border-accent)' : '1px solid var(--border-color)',
                            color: active ? 'var(--accent)' : 'var(--text-secondary)',
                            boxShadow: active ? '0 0 12px var(--accent-glow)' : 'none',
                            fontSize: 10,
                            fontWeight: active ? 800 : 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em',
                            cursor: 'pointer',
                            textAlign: 'center',
                            transition: 'all 0.15s ease',
                            transform: active ? 'scale(1.03)' : 'scale(1)',
                            opacity: active ? 1 : 0.75,
                          }}
                          onMouseEnter={e => {
                            if (!active) {
                              e.currentTarget.style.opacity = '1';
                              e.currentTarget.style.borderColor = 'var(--border-accent)';
                            }
                          }}
                          onMouseLeave={e => {
                            if (!active) {
                              e.currentTarget.style.opacity = '0.75';
                              e.currentTarget.style.borderColor = 'var(--border-color)';
                            }
                          }}
                        >
                          {freq === 'custom_days' ? 'Custom Days' : freq}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Days Input */}
                {compoundingFrequency === 'custom_days' && (
                  <div style={{ animation: 'fade-in 0.15s ease' }}>
                    <label className="label" style={{ marginBottom: 4, display: 'block', fontSize: 11, fontWeight: 700 }}>
                      Number of Custom Days
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      className="input"
                      value={compoundingCustomDays}
                      onChange={(e) => setModalCompoundingCustomDays(e.target.value)}
                      style={{ width: '100%' }}
                    />
                  </div>
                )}

                {/* Reinvestment percentage slider */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="label" style={{ fontSize: 11, fontWeight: 700, margin: 0 }}>
                      Re-investment Ratio (%)
                    </label>
                    <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                      {compoundingReinvestPct}%
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <input
                      type="range"
                      min="1"
                      max="100"
                      step="1"
                      value={reinvestPctFloat}
                      onChange={(e) => setModalCompoundingReinvestPct(parseFloat(e.target.value).toFixed(1))}
                      style={{
                        flex: 1,
                        accentColor: 'var(--accent)',
                        cursor: 'pointer',
                        height: 4,
                        background: 'var(--border-color)',
                        borderRadius: 2,
                      }}
                    />
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="0.1"
                      className="input"
                      value={compoundingReinvestPct}
                      onChange={(e) => setModalCompoundingReinvestPct(e.target.value)}
                      style={{ width: 70, textAlign: 'center', padding: '6px 4px', fontSize: 11 }}
                    />
                  </div>
                  <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 6, margin: 0, lineHeight: '1.3' }}>
                    At the end of each period, {compoundingReinvestPct}% of profits will be added to position sizing, while the remaining {(100 - reinvestPctFloat).toFixed(1)}% will be locked.
                  </p>
                </div>

                {/* Compounding growth cap */}
                <div>
                  <label className="label" style={{ marginBottom: 4, display: 'block', fontSize: 11, fontWeight: 700 }}>
                    Compounding Balance Cap (USD, Optional)
                  </label>
                  <input
                    type="number"
                    placeholder="No limit"
                    className="input"
                    value={compoundingCap}
                    onChange={(e) => setModalCompoundingCap(e.target.value)}
                    style={{ width: '100%' }}
                  />
                  <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4, margin: 0 }}>
                    Growth will be capped once account reaches this balance. Leave blank for unlimited growth.
                  </p>
                </div>
              </div>

              {/* Modal Footer */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 10,
                padding: '12px 20px',
                borderTop: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
              }}>
                <button
                  type="button"
                  onClick={() => setShowCompoundingModal(false)}
                  className="btn btn-secondary"
                  style={{
                    padding: '8px 16px', fontSize: 11, fontWeight: 700, borderRadius: 8, cursor: 'pointer'
                  }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      ...form,
                      compounding_frequency: modalCompoundingFrequency,
                      compounding_reinvest_pct: modalCompoundingReinvestPct,
                      compounding_custom_days: modalCompoundingCustomDays,
                      compounding_cap: modalCompoundingCap,
                    });
                    setShowCompoundingModal(false);
                  }}
                  className="btn btn-primary"
                  style={{
                    padding: '8px 16px', fontSize: 11, fontWeight: 700, borderRadius: 8, cursor: 'pointer'
                  }}
                >
                  Save Settings
                </button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}


      {/* ── Bot Search and Page Limit controls ── */}
      <div style={{
        padding: '10px 18px',
        background: 'var(--bg-primary)',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}>
        {/* Search input */}
        <div style={{ position: 'relative', minWidth: 240, flex: 1 }}>
          <input
            type="text"
            className="input"
            placeholder="Search bots by name, symbol, mode, market..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            style={{
              paddingLeft: 32,
              height: 32,
              fontSize: 12,
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              borderRadius: 6,
            }}
          />
          <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: 10,
              }}
            >
              Clear
            </button>
          )}
        </div>
        <button
          onClick={handleExportBotsCSV}
          disabled={filteredBots.length === 0}
          className="btn btn-ghost btn-sm"
          style={{
            height: 32,
            fontSize: 11,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '0 12px',
            opacity: filteredBots.length === 0 ? 0.5 : 1,
            cursor: filteredBots.length === 0 ? 'not-allowed' : 'pointer',
          }}
        >
          Export CSV
        </button>
        {/* Page Limit selector and summary stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
            Showing {filteredBots.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}-
            {Math.min(currentPage * pageSize, filteredBots.length)} of {filteredBots.length} bots
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>Show</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              style={{
                height: 28,
                padding: '0 8px',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                borderRadius: 6,
                color: 'var(--text-primary)',
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              {[5, 10, 20, 50].map((size) => (
                <option key={size} value={size}>{size} per page</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Bot List (Desktop Table / Mobile Cards) Scroll Wrapper ── */}
      <div className="bot-list-scroll-wrapper" style={{
        maxHeight: '480px',
        overflowY: 'auto',
        borderTop: '1px solid var(--border-color)',
      }}>
        {/* Desktop Table */}
        <div className="desktop-only-table" style={{ overflowX: 'auto', width: '100%' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th onClick={() => handleSort('name')} style={{ cursor: 'pointer', userSelect: 'none' }}>Bot {renderSortIndicator('name')}</th>
                <th onClick={() => handleSort('symbol')} style={{ cursor: 'pointer', userSelect: 'none' }}>Symbol · TF {renderSortIndicator('symbol')}</th>
                <th onClick={() => handleSort('mode')} style={{ cursor: 'pointer', userSelect: 'none' }}>Mode {renderSortIndicator('mode')}</th>
                <th onClick={() => handleSort('market_type')} style={{ cursor: 'pointer', userSelect: 'none' }}>Market {renderSortIndicator('market_type')}</th>
                <th onClick={() => handleSort('status')} style={{ cursor: 'pointer', userSelect: 'none' }}>Status {renderSortIndicator('status')}</th>
                <th style={{ textAlign: 'right', paddingRight: 18 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {renderedBots.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div style={{ textAlign: 'center', padding: '32px 20px', color: 'var(--text-muted)' }}>
                      <Bot size={22} color="var(--border-color)" style={{ marginBottom: 8 }} />
                      <div style={{ fontSize: 12 }}>No bots deployed yet</div>
                      <div style={{ fontSize: 10, marginTop: 4 }}>Click "Deploy Bot" to get started</div>
                    </div>
                  </td>
                </tr>
              )}
              {renderedBots.map((bot: any) => (
                <tr key={bot.id}>
                  {/* Bot Name */}
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                      <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{highlightSearchMatch(bot.name, debouncedSearchTerm)}</div>
                      {bot.isGroup ? (
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 8,
                          fontWeight: 800,
                          padding: '2px 6px',
                          borderRadius: 6,
                          background: 'rgba(99, 102, 241, 0.12)',
                          color: '#818cf8',
                          border: '1px solid rgba(99, 102, 241, 0.25)',
                          letterSpacing: '0.02em',
                          textTransform: 'uppercase',
                          whiteSpace: 'nowrap',
                        }}>
                          <Layers size={9} />
                          <span>{bot.total_count} COINS GROUPED</span>
                        </div>
                      ) : (
                        bot.strategy_settings?.compounding_enabled && (
                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 8,
                            fontWeight: 800,
                            padding: '2px 6px',
                            borderRadius: 6,
                            background: 'rgba(59, 130, 246, 0.12)',
                            color: '#60a5fa',
                            border: '1px solid rgba(59, 130, 246, 0.25)',
                            letterSpacing: '0.02em',
                            textTransform: 'uppercase',
                            whiteSpace: 'nowrap',
                          }}>
                            <span style={{ fontSize: 9 }}>🔄</span>
                            <span>
                              {bot.strategy_settings.compounding_frequency === 'custom_days' ? `${bot.strategy_settings.compounding_custom_days}d` : bot.strategy_settings.compounding_frequency} · {bot.strategy_settings.compounding_reinvest_pct}%
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </td>

                  {/* Symbol + TF combined */}
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {renderSymbols(bot)}
                      {renderTimeframes(bot)}
                    </div>
                  </td>

                  {/* Mode badge */}
                  <td>
                    <span style={{
                      fontSize: 9, fontWeight: 800, padding: '3px 8px', borderRadius: 6,
                      background: bot.mode === 'live' ? 'rgba(239,68,68,0.1)' : bot.mode === 'testnet' ? 'rgba(96,165,250,0.1)' : 'rgba(245,158,11,0.1)',
                      color: bot.mode === 'live' ? 'var(--loss)' : bot.mode === 'testnet' ? 'var(--accent)' : 'var(--warning)',
                      border: `1px solid ${bot.mode === 'live' ? 'rgba(239,68,68,0.25)' : bot.mode === 'testnet' ? 'rgba(96,165,250,0.25)' : 'rgba(245,158,11,0.25)'}`,
                      letterSpacing: '0.04em',
                    }}>
                      {bot.mode === 'paper' ? '📄 Paper' : bot.mode === 'testnet' ? '🧪 Demo' : '🔴 Live'}
                    </span>
                  </td>

                  <td style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                    {bot.market_type || 'futures'}
                  </td>

                  {/* Status */}
                  <td>
                    {(!bot.is_running && bot.strategy_settings?.error) ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{
                            width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                            background: 'var(--loss)',
                            boxShadow: '0 0 8px var(--loss)',
                          }} />
                          <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--loss)', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 3 }}>
                            ⚠️ ERROR
                          </span>
                        </div>
                        {bot.strategy_settings?.error_message && (
                          <span style={{ fontSize: 9, color: 'var(--text-muted)', maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={bot.strategy_settings.error_message}>
                            {bot.strategy_settings.error_message}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{
                          width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                          background: bot.is_running ? 'var(--profit)' : 'var(--border-color)',
                          boxShadow: bot.is_running ? '0 0 8px var(--profit)' : 'none',
                          animation: bot.is_running ? 'pulse-ring 2s ease infinite' : 'none',
                        }} />
                        <span style={{ fontSize: 10, fontWeight: 800, color: bot.is_running ? 'var(--profit)' : 'var(--text-muted)', letterSpacing: '0.04em' }}>
                          {bot.isGroup ? (
                            bot.running_count === bot.total_count ? 'RUNNING' : bot.running_count > 0 ? `RUNNING (${bot.running_count}/${bot.total_count})` : 'STOPPED'
                          ) : (
                            bot.is_running ? 'RUNNING' : 'STOPPED'
                          )}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Actions */}
                  <td>
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center', justifyContent: 'flex-end' }}>
                      {bot.isGroup ? (
                        bot.is_running ? (
                          <button
                            type="button"
                            disabled={actionId === bot.id}
                            onClick={() => handleStopGroup(bot)}
                            title={`Stop all bots in group ${bot.name}`}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                              background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                              border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}>
                            {actionId === bot.id
                              ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              : <Square size={10} />}
                            Stop Group
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={actionId === bot.id}
                            onClick={() => handleStartGroup(bot)}
                            title={`Start all bots in group ${bot.name}`}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                              background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                              border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}>
                            {actionId === bot.id
                              ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              : <Play size={10} />}
                            Start Group
                          </button>
                        )
                      ) : (
                        bot.is_running ? (
                          <button
                            type="button"
                            id={`bot-stop-${bot.id}`}
                            disabled={actionId === bot.id}
                            onClick={() => handleStop(bot.id)}
                            title={`Stop ${bot.name}`}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                              background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                              border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}>
                            {actionId === bot.id
                              ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              : <Square size={10} />}
                            Stop
                          </button>
                        ) : (
                          <button
                            type="button"
                            id={`bot-start-${bot.id}`}
                            disabled={actionId === bot.id}
                            onClick={() => handleStart(bot.id)}
                            title={`Start ${bot.name}`}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                              background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                              border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}>
                            {actionId === bot.id
                              ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              : <Play size={10} />}
                            Start
                          </button>
                        )
                      )}

                      {bot.isGroup ? (
                        bot.is_running && (
                          <button
                            type="button"
                            disabled={restartId === bot.id}
                            onClick={() => handleRestartGroup(bot)}
                            title={`Restart all bots in group ${bot.name}`}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                              background: 'rgba(245,158,11,0.08)', color: 'var(--warning)',
                              border: '1px solid rgba(245,158,11,0.25)', cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}>
                            {restartId === bot.id
                              ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              : <RotateCw size={10} />}
                            Restart
                          </button>
                        )
                      ) : (
                        bot.is_running && (
                          <button
                            type="button"
                            id={`bot-restart-${bot.id}`}
                            disabled={restartId === bot.id}
                            onClick={() => handleRestart(bot.id)}
                            title={`Restart ${bot.name}`}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 4,
                              padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                              background: 'rgba(245,158,11,0.08)', color: 'var(--warning)',
                              border: '1px solid rgba(245,158,11,0.25)', cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}>
                            {restartId === bot.id
                              ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} />
                              : <RotateCw size={10} />}
                            Restart
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => openManageBot(bot)}
                        title="Manage Bot Settings & Portfolio"
                        style={{
                          display: 'flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(59, 130, 246, 0.08)', color: '#60a5fa',
                          border: '1px solid rgba(59, 130, 246, 0.25)', cursor: 'pointer',
                          transition: 'all 0.15s',
                        }}>
                        Manage
                      </button>

                      <button
                        type="button"
                        onClick={() => bot.isGroup ? handleDeleteGroup(bot) : handleDelete(bot.id, bot.mode)}
                        title={bot.isGroup ? `Delete group ${bot.name}` : (bot.mode !== 'paper' ? `Delete ${bot.mode} bot (confirmation required)` : 'Delete bot')}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          width: 28, height: 28, borderRadius: 6,
                          background: 'transparent', color: 'var(--text-muted)',
                          border: '1px solid var(--border-color)', cursor: 'pointer',
                          transition: 'all 0.15s',
                        }}>
                        <Trash2 size={11} />
                      </button>
                    </div>

                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Bot Cards View */}
        <div className="mobile-only-cards">
          {renderedBots.length === 0 && (
            <div style={{ textAlign: 'center', padding: '32px 20px', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: 12, border: '1px solid var(--border-color)' }}>
              <Bot size={22} color="var(--border-color)" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 12 }}>No bots deployed yet</div>
              <div style={{ fontSize: 10, marginTop: 4 }}>Click "Deploy Bot" to get started</div>
            </div>
          )}
          {renderedBots.map((bot: any) => (
            <div key={bot.id} className="mobile-bot-card glass" style={{
              padding: 16,
              borderRadius: 14,
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              background: 'var(--bg-card)',
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--text-primary)' }}>{highlightSearchMatch(bot.name, debouncedSearchTerm)}</span>
                  <span style={{
                    fontSize: 9, fontWeight: 800, padding: '3px 8px', borderRadius: 6,
                    background: bot.mode === 'live' ? 'rgba(239,68,68,0.1)' : bot.mode === 'testnet' ? 'rgba(96,165,250,0.1)' : 'rgba(245,158,11,0.1)',
                    color: bot.mode === 'live' ? 'var(--loss)' : bot.mode === 'testnet' ? 'var(--accent)' : 'var(--warning)',
                    border: `1px solid ${bot.mode === 'live' ? 'rgba(239,68,68,0.25)' : bot.mode === 'testnet' ? 'rgba(96,165,250,0.25)' : 'rgba(245,158,11,0.25)'}`,
                    letterSpacing: '0.04em',
                  }}>
                    {bot.mode === 'paper' ? '📄 Paper' : bot.mode === 'testnet' ? '🧪 Demo' : '🔴 Live'}
                  </span>
                </div>
                {bot.isGroup ? (
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    alignSelf: 'flex-start',
                    gap: 4,
                    fontSize: 8,
                    fontWeight: 800,
                    padding: '2px 6px',
                    borderRadius: 6,
                    background: 'rgba(99, 102, 241, 0.12)',
                    color: '#818cf8',
                    border: '1px solid rgba(99, 102, 241, 0.25)',
                    letterSpacing: '0.02em',
                    textTransform: 'uppercase',
                    marginTop: 2,
                  }}>
                    <Layers size={9} />
                    <span>{bot.total_count} COINS GROUPED</span>
                  </div>
                ) : (
                  bot.strategy_settings?.compounding_enabled && (
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      alignSelf: 'flex-start',
                      gap: 4,
                      fontSize: 8,
                      fontWeight: 800,
                      padding: '2px 6px',
                      borderRadius: 6,
                      background: 'rgba(59, 130, 246, 0.12)',
                      color: '#60a5fa',
                      border: '1px solid rgba(59, 130, 246, 0.25)',
                      letterSpacing: '0.02em',
                      textTransform: 'uppercase',
                      marginTop: 2,
                    }}>
                      <span style={{ fontSize: 9 }}>🔄</span>
                      <span>
                        Compounding: {bot.strategy_settings.compounding_frequency === 'custom_days' ? `${bot.strategy_settings.compounding_custom_days}d` : bot.strategy_settings.compounding_frequency} · {bot.strategy_settings.compounding_reinvest_pct}%
                      </span>
                    </div>
                  )
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, color: 'var(--text-muted)', borderBottom: '1px dashed var(--border-color)', paddingBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600 }}>Assets:</span>
                  {renderSymbols(bot)}
                  {renderTimeframes(bot)}
                </div>
                <div style={{ textTransform: 'uppercase', fontWeight: 700, fontSize: 10, color: 'var(--text-muted)' }}>
                  Market: {bot.market_type || 'futures'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {(!bot.is_running && bot.strategy_settings?.error) ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{
                        width: 7, height: 7, borderRadius: '50%',
                        background: 'var(--loss)',
                        boxShadow: '0 0 8px var(--loss)',
                      }} />
                      <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--loss)', display: 'flex', alignItems: 'center', gap: 3 }}>
                        ⚠️ ERROR
                      </span>
                    </div>
                    {bot.strategy_settings?.error_message && (
                      <span style={{ fontSize: 9, color: 'var(--text-muted)', maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={bot.strategy_settings.error_message}>
                        {bot.strategy_settings.error_message}
                      </span>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{
                      width: 7, height: 7, borderRadius: '50%',
                      background: bot.is_running ? 'var(--profit)' : 'var(--border-color)',
                      boxShadow: bot.is_running ? '0 0 8px var(--profit)' : 'none',
                    }} />
                    <span style={{ fontSize: 10, fontWeight: 800, color: bot.is_running ? 'var(--profit)' : 'var(--text-muted)' }}>
                      {bot.isGroup ? (
                        bot.running_count === bot.total_count ? 'RUNNING' : bot.running_count > 0 ? `RUNNING (${bot.running_count}/${bot.total_count})` : 'STOPPED'
                      ) : (
                        bot.is_running ? 'RUNNING' : 'STOPPED'
                      )}
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                  {bot.isGroup ? (
                    bot.is_running ? (
                      <button
                        type="button"
                        disabled={actionId === bot.id}
                        onClick={() => handleStopGroup(bot)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                          border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                        }}>
                        <Square size={10} /> Stop Group
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionId === bot.id}
                        onClick={() => handleStartGroup(bot)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                          border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer',
                        }}>
                        <Play size={10} /> Start Group
                      </button>
                    )
                  ) : (
                    bot.is_running ? (
                      <button
                        type="button"
                        disabled={actionId === bot.id}
                        onClick={() => handleStop(bot.id)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                          border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                        }}>
                        <Square size={10} /> Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionId === bot.id}
                        onClick={() => handleStart(bot.id)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                          border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer',
                        }}>
                        <Play size={10} /> Start
                      </button>
                    )
                  )}

                  {bot.isGroup ? (
                    bot.is_running && (
                      <button
                        type="button"
                        disabled={restartId === bot.id}
                        onClick={() => handleRestartGroup(bot)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(245,158,11,0.08)', color: 'var(--warning)',
                          border: '1px solid rgba(245,158,11,0.25)', cursor: 'pointer',
                        }}>
                        <RotateCw size={10} /> Restart
                      </button>
                    )
                  ) : (
                    bot.is_running && (
                      <button
                        type="button"
                        disabled={restartId === bot.id}
                        onClick={() => handleRestart(bot.id)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                          background: 'rgba(245,158,11,0.08)', color: 'var(--warning)',
                          border: '1px solid rgba(245,158,11,0.25)', cursor: 'pointer',
                        }}>
                        <RotateCw size={10} /> Restart
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => openManageBot(bot)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                      background: 'rgba(59, 130, 246, 0.08)', color: '#60a5fa',
                      border: '1px solid rgba(59, 130, 246, 0.25)', cursor: 'pointer',
                    }}>
                    Manage
                  </button>

                  <button
                    type="button"
                    onClick={() => bot.isGroup ? handleDeleteGroup(bot) : handleDelete(bot.id, bot.mode)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: 28, height: 28, borderRadius: 6,
                      background: 'transparent', color: 'var(--text-muted)',
                      border: '1px solid var(--border-color)', cursor: 'pointer',
                    }}>
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Pagination Controls ── */}
      {!onlyForm && totalPages > 1 && (
        <div style={{
          padding: '12px 18px',
          background: 'var(--bg-secondary)',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
            Page {currentPage} of {totalPages}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {/* First */}
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              style={{
                padding: '4px 8px',
                borderRadius: 6,
                fontSize: 10,
                fontWeight: 700,
                background: currentPage === 1 ? 'transparent' : 'var(--bg-input)',
                color: currentPage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                border: `1px solid ${currentPage === 1 ? 'var(--border-subtle)' : 'var(--border-color)'}`,
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                opacity: currentPage === 1 ? 0.4 : 1,
                transition: 'all 0.15s',
              }}
            >
              First
            </button>
            {/* Prev */}
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              style={{
                padding: '4px 8px',
                borderRadius: 6,
                fontSize: 10,
                fontWeight: 700,
                background: currentPage === 1 ? 'transparent' : 'var(--bg-input)',
                color: currentPage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                border: `1px solid ${currentPage === 1 ? 'var(--border-subtle)' : 'var(--border-color)'}`,
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                opacity: currentPage === 1 ? 0.4 : 1,
                transition: 'all 0.15s',
              }}
            >
              Prev
            </button>

            {/* Page number buttons */}
            {Array.from({ length: totalPages }).map((_, i) => {
              const p = i + 1;
              const isNear = Math.abs(currentPage - p) <= 2;
              if (!isNear) return null;
              const isActive = currentPage === p;
              return (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 6,
                    fontSize: 10,
                    fontWeight: 700,
                    background: isActive ? 'var(--accent)' : 'var(--bg-input)',
                    color: isActive ? 'var(--bg-primary)' : 'var(--text-primary)',
                    border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border-color)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >
                  {p}
                </button>
              );
            })}

            {/* Next */}
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              style={{
                padding: '4px 8px',
                borderRadius: 6,
                fontSize: 10,
                fontWeight: 700,
                background: currentPage === totalPages ? 'transparent' : 'var(--bg-input)',
                color: currentPage === totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                border: `1px solid ${currentPage === totalPages ? 'var(--border-subtle)' : 'var(--border-color)'}`,
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                opacity: currentPage === totalPages ? 0.4 : 1,
                transition: 'all 0.15s',
              }}
            >
              Next
            </button>
            {/* Last */}
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              style={{
                padding: '4px 8px',
                borderRadius: 6,
                fontSize: 10,
                fontWeight: 700,
                background: currentPage === totalPages ? 'transparent' : 'var(--bg-input)',
                color: currentPage === totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                border: `1px solid ${currentPage === totalPages ? 'var(--border-subtle)' : 'var(--border-color)'}`,
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                opacity: currentPage === totalPages ? 0.4 : 1,
                transition: 'all 0.15s',
              }}
            >
              Last
            </button>
          </div>
        </div>
      )}

      {toast.show && createPortal(
        <div style={{
          position: 'fixed',
          bottom: '24px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'var(--glass)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1.5px solid rgba(16, 185, 129, 0.4)',
          borderRadius: '16px',
          padding: '12px 24px',
          color: '#10B981',
          fontWeight: 800,
          fontSize: '13px',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(16, 185, 129, 0.15)',
          zIndex: 100000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          animation: 'slideUpFadeIn 0.25s ease-out',
        }}>
          <CheckCircle2 size={16} />
          <span>{toast.message}</span>
        </div>,
        document.body
      )}

      <style>{`
        @keyframes slideUpFadeIn {
          from {
            transform: translate(-50%, 20px);
            opacity: 0;
          }
          to {
            transform: translate(-50%, 0);
            opacity: 1;
          }
        }
        .deploy-grid-layout {
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
        }
        @media (min-width: 1024px) {
          .deploy-grid-layout {
            grid-template-columns: 1.1fr 1fr;
          }
        }
        input[type="range"].premium-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          background: transparent;
          cursor: pointer;
        }
        input[type="range"].premium-slider:focus {
          outline: none;
        }
        input[type="range"].premium-slider::-webkit-slider-runnable-track {
          background: rgba(255, 255, 255, 0.05);
          height: 6px;
          border-radius: 3px;
          border: 1px solid rgba(255, 255, 255, 0.01);
        }
        input[type="range"].premium-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          margin-top: -5px;
          background-color: var(--slider-color, var(--accent));
          height: 16px;
          width: 16px;
          border-radius: 50%;
          border: 2px solid var(--bg-card);
          transition: transform 0.1s ease, background-color 0.15s ease;
        }
        input[type="range"].premium-slider::-webkit-slider-thumb:hover {
          transform: scale(1.25);
        }
        input[type="range"].premium-slider::-moz-range-track {
          background: rgba(255, 255, 255, 0.05);
          height: 6px;
          border-radius: 3px;
          border: 1px solid rgba(255, 255, 255, 0.01);
        }
        input[type="range"].premium-slider::-moz-range-thumb {
          border: 2px solid var(--bg-card);
          background-color: var(--slider-color, var(--accent));
          height: 16px;
          width: 16px;
          border-radius: 50%;
          transition: transform 0.1s ease, background-color 0.15s ease;
        }
        input[type="range"].premium-slider::-moz-range-thumb:hover {
          transform: scale(1.25);
        }

        .smc4-options-container {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 16px;
          padding: 12px 18px;
          background: var(--bg-primary);
          border-radius: 10px;
          border: 1px solid var(--border-color);
          margin-bottom: 14px;
        }
        .smc4-checkboxes-group {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          border-left: 1px solid var(--border-color);
          padding-left: 14px;
        }
        .coin-allocation-row {
          display: flex;
          align-items: center;
          gap: 10px;
          background: var(--bg-secondary);
          border-radius: 8px;
          padding: 8px 12px;
          border: 1px solid var(--border-color);
        }
        @media (max-width: 767px) {
          .smc4-options-container {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
            padding: 12px 14px;
            width: 100%;
          }
          .smc4-checkboxes-group {
            border-left: none;
            padding-left: 0;
            flex-direction: column;
            gap: 10px;
            width: 100%;
            border-top: 1px dashed var(--border-color);
            padding-top: 10px;
          }
        }
        @media (max-width: 500px) {
          .coin-allocation-row {
            flex-direction: column;
            align-items: stretch;
            gap: 12px;
            padding: 12px 14px;
          }
          .coin-allocation-row > div {
            min-width: 0 !important;
            text-align: left !important;
            flex: none !important;
          }
          .coin-allocation-row .coin-allocation-risk {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top: 1px dashed var(--border-color);
            padding-top: 8px;
            text-align: left !important;
          }
        }
        @media (min-width: 768px) {
          .desktop-only-table {
            display: block !important;
          }
          .mobile-only-cards {
            display: none !important;
          }
        }
        @media (max-width: 767px) {
          .desktop-only-table {
            display: none !important;
          }
          .mobile-only-cards {
            display: flex !important;
            flex-direction: column;
            gap: 12px;
            padding: 12px 16px;
          }
        }
        .form-grid-2col {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
        @media (max-width: 600px) {
          .form-grid-2col {
            grid-template-columns: 1fr;
            gap: 10px;
          }
        }
        .manage-bot-modal-body {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
        }
        @media (min-width: 768px) {
          .manage-bot-modal-body.split-cols {
            grid-template-columns: 1.2fr 1fr;
          }
        }
      `}</style>
    </div>
  );
}

