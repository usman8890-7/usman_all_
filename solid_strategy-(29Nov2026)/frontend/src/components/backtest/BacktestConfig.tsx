'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { TIMEFRAMES } from '@/lib/utils';
import {
  STRATEGY_OPTIONS,
  getDefaultRewardRatio,
} from '@/lib/pairBotConfig';
import { settingsApi, universeApi } from '@/lib/api';
import { triggerToast } from '@/context/ToastContext';
import { Play, Settings2, Search, X, Plus, CheckCircle, AlertTriangle, XCircle, Loader, RotateCcw, RotateCw, TrendingUp, Settings } from 'lucide-react';
import { useAuthOptional } from '@/context/AuthContext';
import { useAbsoluteRanks } from '@/hooks/useAbsoluteRanks';

// Popular coins — shown as quick suggestions when nothing typed
const QUICK_PICKS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
  'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'MATICUSDT',
];

function cleanSymbol(s: any): string {
  if (!s || typeof s !== 'string') return '';
  let x = s.toUpperCase().trim().replace(/-/g, '');
  if (x.includes(':')) x = x.split(':')[0];
  return x.replace(/\//g, '');
}

const isPresetName = (str: string): string | null => {
  const norm = str.trim().toLowerCase().replace(/[\s_]+/g, '_');
  const presets = ['top_10', 'top_20', 'top_30', 'top_50', 'top_70', 'top_100', 'all'];
  if (presets.includes(norm)) {
    return norm;
  }
  const digitsMatch = norm.match(/^top_?(\d+)$/);
  if (digitsMatch) {
    const num = digitsMatch[1];
    const mapped = `top_${num}`;
    if (presets.includes(mapped)) return mapped;
  }
  return null;
};

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  marginBottom: 6,
  display: 'block',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--border-color)',
  background: 'var(--bg-input)',
  color: 'var(--text-primary)',
  fontSize: 12,
};

interface BacktestConfigProps {
  lane?: 'futures' | 'spot';
  direction?: 'both' | 'long' | 'short';
  onRun: (config: Record<string, unknown>) => void;
  onRunMulti?: (config: Record<string, unknown>) => void;
  loading: boolean;
  onResetAll?: () => void;
}

// Helper: format date as YYYY-MM-DD in local time
function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// BUG FIX: These must be computed client-side (not module-level)
// Module-level computation during SSR gives server's date, not user's local date
// This caused the max date attribute to be wrong, breaking date picker selection
function getTodayStr(): string {
  return toLocalDateStr(new Date());
}
function getFirstOfLastMonthStr(): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  d.setDate(1);
  return toLocalDateStr(d);
}
function get3DaysAgoStr(): string {
  return toLocalDateStr(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000));
}

function getFormLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_form_${lane}`;
}
function getSymbolsLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_symbols_${lane}`;
}
function getMultimodeKey(lane: 'futures' | 'spot') {
  return `ss_bt_multimode_${lane}`;
}
function getSmc4HtfBiasLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_smc4_htfbias_${lane}`;
}
function getSmc4HtfTfsLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_smc4_htftfs_${lane}`;
}
function getSmc4SeqLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_smc4_seq_${lane}`;
}
function getSmc4DirLockLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_smc4_dirlock_${lane}`;
}
function getSmc4PyrLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_smc4_pyr_${lane}`;
}
function getSmc4MinCondLsKey(lane: 'futures' | 'spot') {
  return `ss_bt_smc4_mincond_${lane}`;
}

function loadFormFromLS(defaults: Record<string, unknown>, lane: 'futures' | 'spot'): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(`ss_bt_form_${lane}`);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    // Override key parameters based on lane to prevent UI mix-up
    if (lane === 'spot') {
      saved.market_type = 'spot';
      saved.direction = 'long';
    } else {
      saved.market_type = 'futures';
    }
    return { ...defaults, ...saved };
  } catch { return defaults; }
}

function saveFormToLS(form: Record<string, unknown>, lane: 'futures' | 'spot') {
  try {
    const copy = { ...form };
    if (lane === 'spot') {
      copy.market_type = 'spot';
      copy.direction = 'long';
    } else {
      copy.market_type = 'futures';
    }
    localStorage.setItem(`ss_bt_form_${lane}`, JSON.stringify(copy));
  } catch { /* quota */ }
}

export function BacktestConfig({ lane = 'futures', direction = 'both', onRun, onRunMulti, loading, onResetAll }: BacktestConfigProps) {
  const auth = useAuthOptional();
  const isAuthenticated = auth?.isAuthenticated;
  const authLoading = auth?.isLoading;

  // BUG FIX: todayStr computed client-side to avoid SSR date mismatch
  const [todayStr, setTodayStr] = useState('');

  // Resizable chips container height state (default to 140px for a premium taller view)
  const [containerHeight, setContainerHeight] = useState(140);

  // Restore height from localStorage on mount
  useEffect(() => {
    try {
      const savedHeight = localStorage.getItem(`ss_bt_container_height_${lane}`);
      if (savedHeight) {
        setContainerHeight(parseInt(savedHeight, 10));
      }
    } catch { }
  }, [lane]);

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = containerHeight;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const newHeight = Math.max(80, startHeight + deltaY); // minimum 80px
      setContainerHeight(newHeight);
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      // Persist to localStorage
      try {
        const finalHeight = Math.max(80, startHeight + (upEvent.clientY - startY));
        localStorage.setItem(`ss_bt_container_height_${lane}`, String(finalHeight));
      } catch { }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const FORM_DEFAULTS = {
    symbol: 'BTCUSDT',
    strategy_id: 'liquidity_sweep_reversal',
    timeframe: '1h',
    date_from: getFirstOfLastMonthStr(),
    date_to: getTodayStr(),
    up_to_present: true,
    days: '45',
    account_size: '',
    account_loss_limit_usd: '',
    risk_pct: '1.0',
    reward_ratio: '4.3',
    max_trades_per_day: '',   // '' or '0' = unlimited trades per day
    direction: lane === 'spot' ? 'long' : direction,
    max_concurrent: '',       // '' or '0' = unlimited concurrent positions per coin
    market_type: lane === 'spot' ? 'spot' : 'futures',
    exchange: 'binance',
    maker_fee: '0.001',
    taker_fee: '0.001',
    universe_preset: 'custom',
    allocation_mode: 'per_coin',
    allocated_size: '',
    loss_limit_pct: '',
    loss_limit_type: 'combined' as 'combined' | 'individual',
    loss_limit_relative_to_allocated: true,
    compounding_enabled: false,
    compounding_frequency: 'monthly' as 'daily' | 'weekly' | 'monthly' | 'custom_days',
    compounding_reinvest_pct: '50.0',
    compounding_custom_days: '15',
    compounding_cap: '',
    entry_offset: '0.5',
    use_2x_sl_3_2_rr: false,
    partial_rr: '',
    partial_pct: '50.0',
  };

  // Set to true to show the "Days of History" input field in the UI
  const showDaysOfHistory = false;

  const [form, setFormState] = useState(FORM_DEFAULTS);
  const [showAdvancedLossLimit, setShowAdvancedLossLimit] = useState(false);
  const [showCompoundingModal, setShowCompoundingModal] = useState(false);
  const [modalCompoundingFrequency, setModalCompoundingFrequency] = useState<'daily' | 'weekly' | 'monthly' | 'custom_days'>('monthly');
  const [modalCompoundingReinvestPct, setModalCompoundingReinvestPct] = useState('50.0');
  const [modalCompoundingCustomDays, setModalCompoundingCustomDays] = useState('15');
  const [modalCompoundingCap, setModalCompoundingCap] = useState('');
  const [presetWarning, setPresetWarning] = useState<string>('');

  const [allCoinsFilterMode, setAllCoinsFilterMode] = useState<'mix' | 'cmc' | 'exchange'>('mix');
  const [isAllFilterModalOpen, setIsAllFilterModalOpen] = useState(false);
  const [allFilterModalLoading, setAllFilterModalLoading] = useState(false);
  const [allCoinsCount, setAllCoinsCount] = useState(0);
  const [cmcCoinsCount, setCmcCoinsCount] = useState(0);
  const [exchangeCoinsCount, setExchangeCoinsCount] = useState(0);
  const [allCoinsData, setAllCoinsData] = useState<{
    symbols: string[];
    ranks: Record<string, number>;
    exchange_positions: Record<string, number>;
  }>({ symbols: [], ranks: {}, exchange_positions: {} });
  const [allFilterError, setAllFilterError] = useState('');

  // Guard: prevents saving defaults before localStorage has been loaded
  const [hasMounted, setHasMounted] = useState(false);

  // Persist-aware form setter
  const setForm = useCallback((updater: typeof FORM_DEFAULTS | ((f: typeof FORM_DEFAULTS) => typeof FORM_DEFAULTS)) => {
    setFormState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveFormToLS(next as unknown as Record<string, unknown>, lane);
      return next;
    });
  }, [lane]);

  // Initialize dates on mount
  useEffect(() => {
    const today = getTodayStr();
    setTodayStr(today);
  }, []);

  // Restore multi-mode state
  const [multiMode, setMultiMode] = useState(true);
  const [isCapitalModalOpen, setIsCapitalModalOpen] = useState(false);
  const [isConfirmResetOpen, setIsConfirmResetOpen] = useState(false);
  const [modalAccountSize, setModalAccountSize] = useState('');
  const [modalAllocatedSize, setModalAllocatedSize] = useState('');
  const [modalAllocationMode, setModalAllocationMode] = useState('per_coin');
  const [modalRiskPct, setModalRiskPct] = useState('1.0');
  const [modalValidationError, setModalValidationError] = useState('');

  // Lock background scroll when any modal popup is open
  useEffect(() => {
    if ((!isCapitalModalOpen && !showCompoundingModal && !isAllFilterModalOpen) || typeof window === 'undefined' || typeof document === 'undefined') return;
    const scrollY = window.scrollY;
    const previousBodyPosition = document.body.style.position;
    const previousBodyTop = document.body.style.top;
    const previousBodyWidth = document.body.style.width;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.position = previousBodyPosition;
      document.body.style.top = previousBodyTop;
      document.body.style.width = previousBodyWidth;
      document.body.style.overflow = previousBodyOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [isCapitalModalOpen, showCompoundingModal, isAllFilterModalOpen]);

  // Keep modal states in sync when form loads from localStorage
  useEffect(() => {
    if (form) {
      setModalAccountSize(form.account_size || '');
      setModalAllocatedSize(form.allocated_size || '');
      setModalAllocationMode(form.allocation_mode || 'per_coin');
      setModalRiskPct(form.risk_pct || '1.0');
    }
  }, [form.account_size, form.allocated_size, form.allocation_mode, form.risk_pct]);

  const openCapitalModal = () => {
    setModalAccountSize(form.account_size || '');
    setModalAllocatedSize(form.allocated_size || '');
    setModalAllocationMode(form.allocation_mode || 'per_coin');
    setModalRiskPct(form.risk_pct || '1.0');
    setModalValidationError('');
    setIsCapitalModalOpen(true);
  };

  const openCompoundingModal = () => {
    setModalCompoundingFrequency(form.compounding_frequency || 'monthly');
    setModalCompoundingReinvestPct(form.compounding_reinvest_pct || '50.0');
    setModalCompoundingCustomDays(form.compounding_custom_days || '15');
    setModalCompoundingCap(form.compounding_cap || '');
    setShowCompoundingModal(true);
  };

  const handleApplyCompoundingSettings = () => {
    setForm(f => ({
      ...f,
      compounding_frequency: modalCompoundingFrequency,
      compounding_reinvest_pct: modalCompoundingReinvestPct,
      compounding_custom_days: modalCompoundingCustomDays,
      compounding_cap: modalCompoundingCap,
    }));
    setShowCompoundingModal(false);
  };

  const handleApplyCapitalSettings = () => {
    const total = parseFloat(modalAccountSize);
    const allowed = modalAllocatedSize ? parseFloat(modalAllocatedSize) : null;
    const risk = parseFloat(modalRiskPct);

    if (Number.isNaN(total) || total <= 0) {
      setModalValidationError('Total Account Capital must be a positive number.');
      return;
    }
    if (allowed !== null && (Number.isNaN(allowed) || allowed <= 0)) {
      setModalValidationError('Allowed Trading Capital must be a positive number.');
      return;
    }
    if (allowed !== null && allowed > total) {
      setModalValidationError('Allowed Trading Capital cannot exceed Total Account Capital.');
      return;
    }
    if (Number.isNaN(risk) || risk <= 0) {
      setModalValidationError('Risk percentage must be a positive number.');
      return;
    }

    setForm(prev => ({
      ...prev,
      account_size: modalAccountSize,
      allocated_size: modalAllocatedSize,
      allocation_mode: modalAllocationMode,
      risk_pct: modalRiskPct,
    }));
    setIsCapitalModalOpen(false);
  };

  const [selectedMultiRaw, setSelectedMultiRaw] = useState<string[]>(lane === 'spot' ? ['BTCUSDT'] : ['BTCUSDT', 'ETHUSDT']);
  const selectedMulti = Array.isArray(selectedMultiRaw) ? selectedMultiRaw : [];
  const setSelectedMulti = useCallback((val: string[] | ((prev: string[]) => string[])) => {
    setSelectedMultiRaw(prev => {
      const next = typeof val === 'function' ? val(Array.isArray(prev) ? prev : []) : val;
      return Array.isArray(next) ? next : [];
    });
  }, []);

  const [validationStatuses, setValidationStatuses] = useState<Record<string, { status: string; message: string }>>({})
  const { cmcRanks, exchangePositions } = useAbsoluteRanks(form.exchange, form.market_type);
  const [presetLoading, setPresetLoading] = useState(false);

  // ── Strategy 4 exclusive options ────────────────────────────────────────────
  const [smc4HtfBias, setSmc4HtfBias] = useState(false);
  const [smc4HtfTimeframesRaw, setSmc4HtfTimeframesRaw] = useState<string[]>([]);
  const smc4HtfTimeframes = Array.isArray(smc4HtfTimeframesRaw) ? smc4HtfTimeframesRaw : [];
  const setSmc4HtfTimeframes = useCallback((val: string[] | ((prev: string[]) => string[])) => {
    setSmc4HtfTimeframesRaw(prev => {
      const next = typeof val === 'function' ? val(Array.isArray(prev) ? prev : []) : val;
      return Array.isArray(next) ? next : [];
    });
  }, []);
  const [smc4Sequential, setSmc4Sequential] = useState(false);
  const [smc4DirectionLock, setSmc4DirectionLock] = useState(false);
  const [smc4Pyramiding, setSmc4Pyramiding] = useState(false);
  const [smc4MinConditions, setSmc4MinConditions] = useState(3);

  // When exchange or market_type changes, immediately clear stale validation dots
  // (600ms debounced re-validation will populate them fresh)
  const prevExchangeRef = useRef<string>('');
  const prevMarketTypeRef = useRef<string>('');
  useEffect(() => {
    if (!hasMounted) return;
    const exchangeChanged = prevExchangeRef.current && prevExchangeRef.current !== form.exchange;
    const marketChanged = prevMarketTypeRef.current && prevMarketTypeRef.current !== form.market_type;
    if (exchangeChanged || marketChanged) {
      // Clear stale validation statuses instantly — new ones arrive in ~600ms+API
      setValidationStatuses({});
    }
    prevExchangeRef.current = form.exchange;
    prevMarketTypeRef.current = form.market_type;
  }, [form.exchange, form.market_type, hasMounted]);

  // Dynamic preset loader
  useEffect(() => {
    if (!hasMounted) return;
    const loadPresetCoins = async () => {
      const preset = form.universe_preset || 'custom';
      if (preset === 'custom') {
        setPresetWarning('');
        return;
      }

      setPresetLoading(true);
      try {
        const { data } = await universeApi.coins(form.exchange, form.market_type, preset);
        if (data && data.symbols) {
          let syms = data.symbols;
          if (preset === 'all') {
            const ranks = data.ranks || {};
            if (allCoinsFilterMode === 'cmc') {
              syms = syms.filter((s: string) => ranks[s] !== undefined);
            } else if (allCoinsFilterMode === 'exchange') {
              syms = syms.filter((s: string) => ranks[s] === undefined);
            }
          }
          setSelectedMultiPersist(syms);
          if (syms.length > 0 && !multiMode) {
            set('symbol', syms[0]);
          }
          const match = preset.match(/^top_(\d+)$/);
          if (match) {
            const limit = parseInt(match[1], 10);
            if (syms.length < limit) {
              setPresetWarning(`Only ${syms.length} out of ${limit} requested coins were available and selected because ${form.exchange.toUpperCase()} ${form.market_type.toUpperCase()} does not support more coins.`);
            } else {
              setPresetWarning('');
            }
          } else {
            setPresetWarning('');
          }
        }
      } catch (err) {
        console.warn('Failed to fetch universe coins preset:', err);
      } finally {
        setPresetLoading(false);
      }
    };
    loadPresetCoins();
     
  }, [form.exchange, form.market_type, form.universe_preset, hasMounted, allCoinsFilterMode]);


  // Dynamic symbols validation
  useEffect(() => {
    if (!hasMounted) return;
    const validateSelectedSymbols = async () => {
      const syms = multiMode ? selectedMulti : [form.symbol];
      const validSyms = syms.map(cleanSymbol).filter(Boolean);
      if (validSyms.length === 0) {
        setValidationStatuses({});
        return;
      }
      try {
        const { data } = await universeApi.validate(validSyms, form.exchange, form.market_type);
        if (data && data.results) {
          const statuses: Record<string, { status: string; message: string }> = {};
          const redSymbols: string[] = [];
          data.results.forEach((r: any) => {
            statuses[r.symbol] = { status: r.status, message: r.message };
            if (r.status === 'red') {
              redSymbols.push(r.symbol);
            }
          });
          setValidationStatuses(statuses);

          // Automatically prune delisted, unavailable, or non-compliant red symbols
          if (redSymbols.length > 0 && multiMode) {
            setSelectedMultiPersist(prev => prev.filter(s => !redSymbols.includes(s)));
          }
        }
      } catch (err) {
        console.warn('Symbols validation failed:', err);
      }
    };

    const timer = setTimeout(validateSelectedSymbols, 600); // 600ms debounced validations
    return () => clearTimeout(timer);
  }, [form.exchange, form.market_type, selectedMulti, form.symbol, multiMode, hasMounted]);


  // Unified effect to restore all form values and Strategy 4 configuration from localStorage after mount
  useEffect(() => {
    try {
      const today = getTodayStr();
      const firstOfLastMonth = getFirstOfLastMonthStr();

      // Restore formState
      const restored = loadFormFromLS(FORM_DEFAULTS as unknown as Record<string, unknown>, lane) as unknown as typeof FORM_DEFAULTS;
      
      let finalDateFrom = restored.date_from || firstOfLastMonth;
      let finalDateTo = restored.date_to || today;

      // Automatically update date_to to today if the restored date_to is close to today (within 3 days)
      // suggesting they want to backtest up to the present.
      if (restored.date_to) {
        const restoredDate = new Date(restored.date_to);
        const currentDate = new Date(today);
        if (!Number.isNaN(restoredDate.getTime()) && !Number.isNaN(currentDate.getTime())) {
          const diffDays = Math.ceil((currentDate.getTime() - restoredDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= 3) {
            finalDateTo = today;
          }
        }
      }

      // Automatically validate and expand dates if range < 30 days
      if (finalDateFrom && finalDateTo) {
        const a = new Date(finalDateFrom);
        const b = new Date(finalDateTo);
        if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime())) {
          const diff = Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          if (diff < 30) {
            finalDateFrom = firstOfLastMonth;
            finalDateTo = today;
          }
        }
      }

      setFormState(prev => ({
        ...prev,
        ...restored,
        date_from: finalDateFrom,
        date_to: finalDateTo,
      }));

      // Restore multimode
      const mm = localStorage.getItem(`ss_bt_multimode_${lane}`);
      if (mm !== null) setMultiMode(mm === 'true');

      // Restore symbols list
      const syms = localStorage.getItem(`ss_bt_symbols_${lane}`);
      if (syms) setSelectedMulti(JSON.parse(syms));

      // Restore Strategy 4 parameters
      const hb = localStorage.getItem(`ss_bt_smc4_htfbias_${lane}`);
      if (hb !== null) setSmc4HtfBias(hb === 'true');

      const tfs = localStorage.getItem(`ss_bt_smc4_htftfs_${lane}`);
      if (tfs) setSmc4HtfTimeframes(JSON.parse(tfs));

      const seq = localStorage.getItem(`ss_bt_smc4_seq_${lane}`);
      if (seq !== null) setSmc4Sequential(seq === 'true');

      const dl = localStorage.getItem(`ss_bt_smc4_dirlock_${lane}`);
      if (dl !== null) setSmc4DirectionLock(dl === 'true');

      const pyr = localStorage.getItem(`ss_bt_smc4_pyr_${lane}`);
      if (pyr !== null) setSmc4Pyramiding(pyr === 'true');

      const mc = localStorage.getItem(`ss_bt_smc4_mincond_${lane}`);
      if (mc !== null) setSmc4MinConditions(parseInt(mc, 10));

      const fm = localStorage.getItem(`ss_bt_all_filter_${lane}`);
      if (fm === 'mix' || fm === 'cmc' || fm === 'exchange') setAllCoinsFilterMode(fm);

    } catch (e) {
      console.warn('[BacktestConfig] Failed to restore config from localStorage:', e);
    }

    // Secondary deep background restore from DB (re-populates if cache was cleared)
    const restoreFromDB = async () => {
      if (!isAuthenticated || authLoading) {
        setHasMounted(true);
        return;
      }
      try {
        const localFormKey = getFormLsKey(lane);
        const hasLocalConfig = typeof window !== 'undefined' && localStorage.getItem(localFormKey) !== null;

        const { data } = await settingsApi.getBacktest(lane);
        if (data && data.form) {
          const f = data.form;
          if (f.form && !hasLocalConfig) {
            const cleanForm = { ...f.form };
            if (lane === 'spot') {
              cleanForm.market_type = 'spot';
              cleanForm.direction = 'long';
            } else {
              cleanForm.market_type = 'futures';
            }
            
            // Automatically validate and expand DB dates if range < 30 days
            const today = getTodayStr();
            const firstOfLastMonth = getFirstOfLastMonthStr();
            let finalDateFrom = cleanForm.date_from || firstOfLastMonth;
            let finalDateTo = cleanForm.date_to || today;

            // Automatically update date_to to today if the loaded date_to is close to today (within 3 days)
            // suggesting they want to backtest up to the present.
            if (cleanForm.date_to) {
              const restoredDate = new Date(cleanForm.date_to);
              const currentDate = new Date(today);
              if (!Number.isNaN(restoredDate.getTime()) && !Number.isNaN(currentDate.getTime())) {
                const diffDays = Math.ceil((currentDate.getTime() - restoredDate.getTime()) / (1000 * 60 * 60 * 24));
                if (diffDays <= 3) {
                  finalDateTo = today;
                }
              }
            }

            if (finalDateFrom && finalDateTo) {
              const a = new Date(finalDateFrom);
              const b = new Date(finalDateTo);
              if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime())) {
                const diff = Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                if (diff < 30) {
                  finalDateFrom = firstOfLastMonth;
                  finalDateTo = today;
                }
              }
            }
            cleanForm.date_from = finalDateFrom;
            cleanForm.date_to = finalDateTo;

            setFormState(prev => ({ ...prev, ...cleanForm }));
          }
          if (f.multiMode !== undefined && !hasLocalConfig) setMultiMode(f.multiMode);
          if (f.selectedMulti && !hasLocalConfig) setSelectedMulti(f.selectedMulti);
          if (f.smc4HtfBias !== undefined && !hasLocalConfig) setSmc4HtfBias(f.smc4HtfBias);
          if (f.smc4HtfTimeframes && !hasLocalConfig) setSmc4HtfTimeframes(f.smc4HtfTimeframes);
          if (f.smc4Sequential !== undefined && !hasLocalConfig) setSmc4Sequential(f.smc4Sequential);
          if (f.smc4DirectionLock !== undefined && !hasLocalConfig) setSmc4DirectionLock(f.smc4DirectionLock);
          if (f.smc4Pyramiding !== undefined && !hasLocalConfig) setSmc4Pyramiding(f.smc4Pyramiding);
          if (f.smc4MinConditions !== undefined && !hasLocalConfig) setSmc4MinConditions(f.smc4MinConditions);
          if (f.allCoinsFilterMode !== undefined && !hasLocalConfig) setAllCoinsFilterMode(f.allCoinsFilterMode);
        }
      } catch (err) {
        console.warn('[BacktestConfig] Failed to restore config from DB:', err);
      } finally {
        setHasMounted(true);
      }
    };

    restoreFromDB();
  }, [lane, isAuthenticated, authLoading]);

  useEffect(() => {
    if (!hasMounted) return;

    const saveToDB = async () => {
      try {
        const payload = {
          form,
          multiMode,
          selectedMulti,
          smc4HtfBias,
          smc4HtfTimeframes,
          smc4Sequential,
          smc4DirectionLock,
          smc4Pyramiding,
          smc4MinConditions,
          allCoinsFilterMode,
        };
        await settingsApi.saveBacktest(lane, { form: payload });
      } catch (err) {
        console.warn('Failed to save backtest config to DB:', err);
      }
    };

    // Debounce to 1.5 seconds to avoid database spam
    const timer = setTimeout(saveToDB, 1500);
    return () => clearTimeout(timer);
  }, [
    hasMounted,
    lane,
    form,
    multiMode,
    selectedMulti,
    smc4HtfBias,
    smc4HtfTimeframes,
    smc4Sequential,
    smc4DirectionLock,
    smc4Pyramiding,
    smc4MinConditions,
    allCoinsFilterMode,
  ]);

  // Persist-aware wrappers for multi-mode and coin list
  const setMultiModePersist = useCallback((v: boolean) => {
    setMultiMode(v);
    try {
      localStorage.setItem(getMultimodeKey(lane), String(v));
    } catch { }
  }, [lane]);

  const setAllCoinsFilterModePersist = useCallback((v: 'mix' | 'cmc' | 'exchange') => {
    setAllCoinsFilterMode(v);
    try {
      localStorage.setItem(`ss_bt_all_filter_${lane}`, v);
    } catch { }
  }, [lane]);

  const setSelectedMultiPersist = useCallback((updater: string[] | ((prev: string[]) => string[])) => {
    setSelectedMulti(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(getSymbolsLsKey(lane), JSON.stringify(next));
      } catch { }
      return next;
    });
  }, [lane]);

  const setSmc4HtfBiasPersist = useCallback((v: boolean) => {
    setSmc4HtfBias(v);
    try {
      localStorage.setItem(getSmc4HtfBiasLsKey(lane), String(v));
    } catch { }
  }, [lane]);

  const setSmc4HtfTimeframesPersist = useCallback((updater: string[] | ((prev: string[]) => string[])) => {
    setSmc4HtfTimeframes(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(getSmc4HtfTfsLsKey(lane), JSON.stringify(next));
      } catch { }
      return next;
    });
  }, [lane]);

  const setSmc4SequentialPersist = useCallback((v: boolean) => {
    setSmc4Sequential(v);
    try {
      localStorage.setItem(getSmc4SeqLsKey(lane), String(v));
    } catch { }
  }, [lane]);

  const setSmc4DirectionLockPersist = useCallback((v: boolean) => {
    setSmc4DirectionLock(v);
    try {
      localStorage.setItem(getSmc4DirLockLsKey(lane), String(v));
    } catch { }
  }, [lane]);

  const setSmc4PyramidingPersist = useCallback((v: boolean) => {
    setSmc4Pyramiding(v);
    try {
      localStorage.setItem(getSmc4PyrLsKey(lane), String(v));
    } catch { }
  }, [lane]);

  const setSmcMinConditionsPersist = useCallback((v: number) => {
    setSmc4MinConditions(v);
    try {
      localStorage.setItem(getSmc4MinCondLsKey(lane), String(v));
    } catch { }
  }, [lane]);

  // All fetched symbols for autocomplete (not shown in grid)
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [addError, setAddError] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const lossLimitRef = useRef<HTMLDivElement>(null);

  // When date range changes → auto-calculate Days of History = (date diff) + 10 buffer
  const autoCalcDays = (dateFrom: string, dateTo: string): string => {
    if (!dateFrom || !dateTo) return form.days;
    const a = new Date(dateFrom);
    const b = new Date(dateTo);
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) return form.days;
    const diff = Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return String(diff + 10); // +10 days buffer for warmup
  };

  // Smart setter: when date_from or date_to changes, auto-update days
  const setWithAutodays = (key: string, value: string | boolean | string[]) => {
    if ((key === 'date_from' || key === 'date_to') && typeof value === 'string') {
      const newFrom = key === 'date_from' ? value : form.date_from;
      const newTo = key === 'date_to' ? value : form.date_to;
      const autoDays = autoCalcDays(newFrom, newTo);
      setForm((f) => ({ ...f, [key]: value, days: autoDays }));
      return;
    }
    setForm((f) => ({ ...f, [key]: value }));
  };

  const set = setWithAutodays;

  const dateRangeSet = !!(form.date_from && form.date_to);

  const totalDays = (() => {
    if (form.date_from && form.date_to) {
      const a = new Date(form.date_from);
      const b = new Date(form.date_to);
      if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime()) && b >= a) {
        return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      }
    }
    return parseInt(form.days, 10) || 0;
  })();

  const downloadDays = parseInt(form.days, 10) || totalDays + 10;

  // Debounce ref for search
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch exchange symbols into allSymbols cache (background, silent)
  const fetchAllSymbols = useCallback(async () => {
    try {
      const { data } = await settingsApi.markets('', form.market_type);
      const cleaned: string[] = (data.symbols || [])
        .map(cleanSymbol)
        .filter((s: string) => s.endsWith('USDT'));
      if (cleaned.length) setAllSymbols(cleaned.sort());
    } catch {
      // silently fail
    }
  }, [form.market_type]);

  // Load symbol list once in background (for autocomplete only — NOT displayed)
  useEffect(() => {
    fetchAllSymbols();
  }, [fetchAllSymbols]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close advanced loss limit options dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (lossLimitRef.current && !lossLimitRef.current.contains(e.target as Node)) {
        setShowAdvancedLossLimit(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelectAllPresetTrigger = async () => {
    setIsAllFilterModalOpen(true);
    setAllFilterModalLoading(true);
    setAllFilterError('');
    try {
      const { data } = await universeApi.coins(form.exchange, form.market_type, 'all');
      if (data && data.symbols) {
        const symbols = data.symbols;
        const ranks = data.ranks || {};
        const exchange_positions = data.exchange_positions || {};

        const cmcCount = Object.keys(ranks).length;
        const exchangeCount = symbols.length - cmcCount;

        setAllCoinsCount(symbols.length);
        setCmcCoinsCount(cmcCount);
        setExchangeCoinsCount(exchangeCount);
        setAllCoinsData({ symbols, ranks, exchange_positions });
      } else {
        setAllFilterError('Failed to fetch coin list.');
      }
    } catch (err) {
      console.warn('Error fetching all coins for filter modal:', err);
      setAllFilterError('Error loading coins. Please try again.');
    } finally {
      setAllFilterModalLoading(false);
    }
  };

  const handleApplyAllFilterChoice = (choice: 'mix' | 'cmc' | 'exchange') => {
    setAllCoinsFilterModePersist(choice);

    // Apply choice immediately to the fetched symbols
    let syms = allCoinsData.symbols;
    if (choice === 'cmc') {
      syms = syms.filter(s => allCoinsData.ranks[s] !== undefined);
    } else if (choice === 'exchange') {
      syms = syms.filter(s => allCoinsData.ranks[s] === undefined);
    }

    setSelectedMultiPersist(syms);
    set('universe_preset', 'all');
    setIsAllFilterModalOpen(false);
  };

  // Load preset coins dynamically into the selected multi list
  const loadPreset = async (presetKey: string) => {
    setPresetLoading(true);
    setAddError('');
    try {
      const { data } = await universeApi.coins(form.exchange, form.market_type, presetKey);
      if (data && data.symbols) {
        const syms = data.symbols;
        setSelectedMultiPersist(syms);
        set('universe_preset', presetKey);
        setSymbolSearch('');
        setSuggestions([]);
        setShowDropdown(false);
        const match = presetKey.match(/^top_(\d+)$/);
        if (match) {
          const limit = parseInt(match[1], 10);
          if (syms.length < limit) {
            setPresetWarning(`Only ${syms.length} out of ${limit} requested coins were available and selected because ${form.exchange.toUpperCase()} ${form.market_type.toUpperCase()} does not support more coins.`);
          } else {
            setPresetWarning('');
          }
        } else {
          setPresetWarning('');
        }
      } else {
        setAddError('No symbols returned for this preset');
      }
    } catch (err) {
      console.warn('Failed to load preset coins:', err);
      setAddError('Failed to fetch preset coins from server');
    } finally {
      setPresetLoading(false);
    }
  };

  // Update suggestions as user types (instant local filter with preset matching)
  const handleSearchChange = useCallback((q: string) => {
    setSymbolSearch(q);
    setAddError('');

    // Normalize and match preset options
    const qClean = q.trim().toLowerCase().replace(/[\s_]+/g, '');
    const presetOptions = [
      { id: 'top_10', label: 'Top 10' },
      { id: 'top_20', label: 'Top 20' },
      { id: 'top_30', label: 'Top 30' },
      { id: 'top_50', label: 'Top 50' },
      { id: 'top_70', label: 'Top 70' },
      { id: 'top_100', label: 'Top 100' },
      { id: 'all', label: 'All Coins' },
    ];
    const matchedPresets = qClean
      ? presetOptions
        .filter(p => p.id.replace(/_/g, '').includes(qClean) || p.label.toLowerCase().replace(/\s+/g, '').includes(qClean))
        .map(p => p.label)
      : [];

    const upper = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!upper) {
      // Show quick picks when empty
      setSuggestions(QUICK_PICKS.filter(s => !selectedMulti.includes(s)));
      setShowDropdown(true);
      return;
    }
    // Filter from cached list instantly
    const pool = allSymbols.length > 0 ? allSymbols : QUICK_PICKS;
    const matches = pool.filter(s => s.includes(upper)).slice(0, 12);
    setSuggestions([...matchedPresets, ...matches]);
    setShowDropdown(matchedPresets.length > 0 || matches.length > 0);
    // If nothing found, debounce API call
    if (matches.length === 0 && allSymbols.length === 0) {
      if (searchTimer.current) clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(() => fetchAllSymbols(), 500);
    }
  }, [allSymbols, selectedMulti, fetchAllSymbols]);

  const addSymbol = async (sym: string) => {
    const presetKey = isPresetName(sym);
    if (presetKey) {
      if (presetKey === 'all') {
        handleSelectAllPresetTrigger();
      } else {
        await loadPreset(presetKey);
      }
      return;
    }

    const s = cleanSymbol(sym);
    if (!s) return;
    if (!selectedMulti.includes(s)) setSelectedMultiPersist(p => [...p, s]);
    setSymbolSearch('');
    setSuggestions([]);
    setShowDropdown(false);
    setAddError('');
  };

  const removeSymbol = (sym: string) => {
    setSelectedMultiPersist(prev => prev.filter(s => s !== sym));
  };

  // Add from search box — validate against exchange if not in known list
  const addSymbolFromSearch = async () => {
    const q = symbolSearch.trim();
    if (!q) return;

    const presetKey = isPresetName(q);
    if (presetKey) {
      if (presetKey === 'all') {
        handleSelectAllPresetTrigger();
      } else {
        await loadPreset(presetKey);
      }
      return;
    }

    const s = cleanSymbol(q);
    // If already in allSymbols list, add directly
    if (allSymbols.includes(s) || QUICK_PICKS.includes(s)) {
      addSymbol(s);
      return;
    }
    // Otherwise validate via API
    setAddLoading(true);
    setAddError('');
    try {
      const { data } = await settingsApi.validateSymbol(q, form.market_type, form.exchange);
      if (!data.valid) {
        setAddError(data.message || 'Invalid pair — not found on exchange');
        return;
      }
      const validated = cleanSymbol(data.symbol || q);
      if (!allSymbols.includes(validated)) setAllSymbols(prev => [...prev, validated].sort());
      addSymbol(validated);
    } catch (e: unknown) {
      setAddError(e instanceof Error ? e.message : 'Could not validate symbol');
    } finally {
      setAddLoading(false);
    }
  };

  const handleResetAll = () => {
    setIsConfirmResetOpen(true);
  };

  const doResetAll = async () => {
    setIsConfirmResetOpen(false);
    try {
      // 1. Remove localStorage keys
      const keys = [
        getFormLsKey(lane),
        getSymbolsLsKey(lane),
        getMultimodeKey(lane),
        getSmc4HtfBiasLsKey(lane),
        getSmc4HtfTfsLsKey(lane),
        getSmc4SeqLsKey(lane),
        getSmc4DirLockLsKey(lane),
        getSmc4PyrLsKey(lane),
        getSmc4MinCondLsKey(lane),
      ];
      keys.forEach(k => {
        try { localStorage.removeItem(k); } catch { }
      });

      // 2. Reset React configuration states
      setFormState(FORM_DEFAULTS);
      setSelectedMulti(lane === 'spot' ? ['BTCUSDT'] : ['BTCUSDT', 'ETHUSDT']);
      setSmc4HtfBias(false);
      setSmc4HtfTimeframes([]);
      setSmc4Sequential(false);
      setSmc4DirectionLock(false);
      setSmc4Pyramiding(false);
      setSmc4MinConditions(3);

      // 3. Reset state in the database
      try {
        await settingsApi.saveBacktest(lane, { form: null });
      } catch (err) {
        console.warn('Failed to clear backtest config from database:', err);
      }

      // 4. Call parent callback to reset results and abort active jobs
      if (onResetAll) {
        onResetAll();
      }
    } catch (e) {
      console.warn('Error during Reset All:', e);
    }
  };

  const basePayload = () => ({
    timeframe: form.timeframe,
    strategy_id: form.strategy_id,
    strategy_ids: [form.strategy_id],
    date_from: form.date_from || undefined,
    date_to: form.up_to_present ? undefined : (form.date_to || undefined),
    account_size: parseFloat(form.account_size),
    account_loss_limit_usd: form.account_loss_limit_usd
      ? parseFloat(form.account_loss_limit_usd)
      : undefined,
    risk_pct: parseFloat(form.risk_pct) || 1.0,
    reward_ratio: parseFloat(form.reward_ratio) || parseFloat(getDefaultRewardRatio(form.strategy_id)),
    // 0 = unlimited (empty field, '0', null, undefined → all treated as unlimited)
    max_trades_per_day: (form.max_trades_per_day === '' || form.max_trades_per_day === '0')
      ? 0
      : (parseInt(form.max_trades_per_day, 10) || 0),
    direction: form.direction,
    max_concurrent: (form.max_concurrent === '' || form.max_concurrent === '0')
      ? 999
      : (parseInt(form.max_concurrent, 10) || 999),
    market_type: form.market_type,
    exchange: form.exchange,
    maker_fee: parseFloat(form.maker_fee) || 0.001,
    taker_fee: parseFloat(form.taker_fee) || 0.001,
    days: downloadDays,
    allocation_mode: form.allocation_mode || 'per_coin',
    allocated_size: form.allocated_size ? parseFloat(form.allocated_size) : undefined,
    loss_limit_pct: form.loss_limit_pct ? parseFloat(form.loss_limit_pct) : undefined,
    loss_limit_type: form.loss_limit_type || 'combined',
    loss_limit_relative_to_allocated: true,
    compounding_enabled: !!form.compounding_enabled,
    compounding_frequency: form.compounding_frequency || 'monthly',
    compounding_reinvest_pct: parseFloat(form.compounding_reinvest_pct) || 50.0,
    compounding_custom_days: parseInt(form.compounding_custom_days, 10) || 15,
    compounding_cap: form.compounding_cap ? parseFloat(form.compounding_cap) : undefined,
    // ── Strategy 4 exclusive params (ignored by other strategies) ──────
    ...(form.strategy_id === 'smc_multi_confirmation' ? {
      htf_bias_enabled: smc4HtfBias,
      htf_bias_timeframe: smc4HtfTimeframes.join(','),
      sequential_trades_only: smc4Sequential,
      direction_lock: smc4DirectionLock,
      allow_pyramiding: smc4Pyramiding,
      min_conditions: smc4MinConditions,
    } : {}),
  });


  const handleRun = () => {
    const totalCapital = parseFloat(form.account_size);
    const allowedCapital = form.allocated_size ? parseFloat(form.allocated_size) : totalCapital;
    const riskPct = parseFloat(form.risk_pct);
    if (!Number.isFinite(totalCapital) || totalCapital <= 0) {
      triggerToast('Set Total Account Capital before running. No hidden default capital will be used.', 'warning');
      return;
    }
    if (!Number.isFinite(allowedCapital) || allowedCapital <= 0) {
      triggerToast('Allowed Trading Capital must be positive.', 'warning');
      return;
    }
    if (allowedCapital > totalCapital) {
      triggerToast('Allowed Trading Capital cannot exceed Total Account Capital.', 'warning');
      return;
    }
    if (!Number.isFinite(riskPct) || riskPct <= 0) {
      triggerToast('Risk % / trade must be positive.', 'warning');
      return;
    }

    // 30 days minimum date range validation
    const today = getTodayStr();
    const firstOfLastMonth = getFirstOfLastMonthStr();
    const startStr = form.date_from || firstOfLastMonth;
    const endStr = form.date_to || today;

    if (startStr && endStr) {
      const a = new Date(startStr);
      const b = new Date(endStr);
      if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime())) {
        const diff = Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        if (diff < 30) {
          triggerToast(`At least last 30 days plus per backtest run ho ga. Current range: ${diff} days. (Backtest must span at least 30 days).`, 'warning');
          return;
        }
      }
    }

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (multiMode && onRunMulti) {
      const syms = selectedMulti.map(cleanSymbol).filter(Boolean);
      if (!syms.length) {
        triggerToast('Select at least one coin for multi backtest', 'warning');
        return;
      }
      const invalidCoins = syms.filter(s => validationStatuses[s]?.status === 'red');
      if (invalidCoins.length > 0) {
        triggerToast(`Cannot run backtest: The following coin(s) are not available/valid on ${form.exchange.toUpperCase()} ${form.market_type.toUpperCase()}: ${invalidCoins.join(', ')}`, 'error');
        return;
      }
      onRunMulti({ ...basePayload(), symbols: syms });
      return;
    }
    const sym = cleanSymbol(form.symbol);
    if (!sym) {
      triggerToast('Enter a valid pair e.g. BTCUSDT', 'warning');
      return;
    }
    if (validationStatuses[sym]?.status === 'red') {
      triggerToast(`Cannot run backtest: ${sym} is not available/valid on ${form.exchange.toUpperCase()} ${form.market_type.toUpperCase()} (${validationStatuses[sym]?.message})`, 'error');
      return;
    }
    onRun({ ...basePayload(), symbol: sym });
  };

  const toggleMultiSymbol = (sym: string) => {
    const s = cleanSymbol(sym);
    setSelectedMulti((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  // (legacy — kept for single-coin mode)
  const addSymbolFromSearchLegacy = addSymbolFromSearch;
  void toggleMultiSymbol;
  void addSymbolFromSearchLegacy;

  const riskUsd = (() => {
    const sizeBase = form.allocated_size ? parseFloat(form.allocated_size) : parseFloat(form.account_size);
    const size = Number.isNaN(sizeBase) ? 1000 : sizeBase;
    const pct = parseFloat(form.risk_pct) || 1;
    return (size * pct) / 100;
  })();

  return (
    <>
      <style>{`
        .premium-tooltip-wrapper {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-left: 4px;
          cursor: pointer;
        }
        .premium-tooltip-card {
          visibility: hidden;
          opacity: 0;
          position: absolute;
          bottom: 100%;
          width: 240px;
          background: #111827; /* Rich dark slate bg */
          border: 1px solid #374151; /* Sleek dark border */
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.7);
          border-radius: 8px;
          padding: 10px 12px;
          color: #e5e7eb;
          font-size: 11px;
          line-height: 1.4;
          z-index: 99999;
          pointer-events: none;
          white-space: normal;
          text-align: left;
          transition: opacity 0.15s cubic-bezier(0.4, 0, 0.2, 1), transform 0.15s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.15s ease;
        }
        /* Precise alignments to stay within grid/card boundaries */
        .premium-tooltip-card.align-left {
          left: 0;
          transform: translateY(-4px);
        }
        .premium-tooltip-card.align-center {
          left: 50%;
          transform: translateX(-50%) translateY(-4px);
        }
        .premium-tooltip-card.align-right {
          right: 0;
          left: auto;
          transform: translateY(-4px);
        }
        
        .premium-tooltip-wrapper:hover .premium-tooltip-card.align-left {
          visibility: visible;
          opacity: 1;
          transform: translateY(-10px);
        }
        .premium-tooltip-wrapper:hover .premium-tooltip-card.align-center {
          visibility: visible;
          opacity: 1;
          transform: translateX(-50%) translateY(-10px);
        }
        .premium-tooltip-wrapper:hover .premium-tooltip-card.align-right {
          visibility: visible;
          opacity: 1;
          transform: translateY(-10px);
        }

        .premium-tooltip-title {
          display: block;
          font-weight: 700;
          color: #6366f1; /* Premium Indigo Accent */
          margin-bottom: 4px;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .premium-info-icon {
          color: #9ca3af;
          transition: color 0.15s ease;
        }
        .premium-tooltip-wrapper:hover .premium-info-icon {
          color: #6366f1;
        }

        .premium-coin-chip {
          transition: all 0.2s ease-in-out;
        }
        .premium-coin-chip:hover {
          transform: translateY(-1.5px);
          box-shadow: var(--chip-hover-glow) !important;
          border-color: var(--chip-hover-border) !important;
        }
        .chip-remove-btn {
          transition: all 0.15s ease;
        }
        .chip-remove-btn:hover {
          background: #ef4444 !important;
          color: #ffffff !important;
        }
        @keyframes pulse-glow {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }

        .backtest-config-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
          gap: 14px;
          margin-bottom: 16px;
        }
        @media (max-width: 640px) {
          .backtest-config-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }
        }
        .backtest-config-card {
          padding: 20px;
        }
        @media (max-width: 768px) {
          .backtest-config-card {
            padding: 14px 16px;
          }
        }
        .backtest-config-actions {
          display: flex;
          gap: 12px;
          width: 100%;
        }
        @media (max-width: 600px) {
          .backtest-config-actions {
            flex-direction: column;
            gap: 10px;
          }
          .backtest-config-actions button {
            width: 100% !important;
            flex: none !important;
          }
        }
        
        /* Premium Capital Distribution Mode Cards styling matching Bot Deployment glow animations */
        .capital-select-card {
          text-align: left;
          padding: 16px;
          border-radius: 12px;
          cursor: pointer;
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          display: flex;
          flex-direction: column;
          gap: 6px;
          transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);
          outline: none;
        }
        .capital-select-card:hover {
          border-color: rgba(255, 255, 255, 0.2) !important;
          background: var(--bg-card-hover) !important;
        }
        .capital-select-card.active {
          background: var(--accent-dim) !important;
          border: 1.5px solid var(--accent) !important;
          box-shadow: 0 0 16px var(--accent-glow) !important;
          animation: capital-card-pulse 2s infinite ease-in-out;
        }
        @keyframes capital-card-pulse {
          0%, 100% {
            box-shadow: 0 0 12px var(--accent-glow);
          }
          50% {
            box-shadow: 0 0 24px var(--accent-glow), 0 0 4px var(--accent-glow);
          }
        }

        .all-filter-card {
          text-align: left;
          padding: 16px;
          border-radius: 12px;
          cursor: pointer;
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          gap: 12px;
          transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);
          outline: none;
        }
        .all-filter-card:hover {
          border-color: rgba(255, 255, 255, 0.2) !important;
          background: var(--bg-card-hover) !important;
          transform: translateY(-2px);
        }
        .all-filter-card.active {
          background: var(--accent-dim) !important;
          border: 1.5px solid var(--accent) !important;
          box-shadow: 0 0 16px var(--accent-glow) !important;
          animation: capital-card-pulse 2s infinite ease-in-out;
        }
      `}</style>
      <div className="backtest-period-strip" style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '12px 18px',
        background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.05) 0%, rgba(99, 102, 241, 0.02) 100%)',
        border: '1px solid var(--border-color)',
        borderRadius: 12,
        marginBottom: 16,
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
        width: '100%',
        flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 9.5, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Backtest Period
          </span>
          <span style={{ fontSize: 18, fontWeight: 900, color: 'var(--accent)', fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'baseline', gap: 4 }}>
            {totalDays} <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>days</span>
          </span>
        </div>

        <div style={{ height: 28, width: 1, background: 'var(--border-color)' }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 150 }}>
          <span style={{ fontSize: 9.5, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Date Range
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-bright)' }}>
            {form.date_from && form.date_to ? `${form.date_from} ` : 'Last '}
            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>→</span>
            {form.date_from && form.date_to ? ` ${form.date_to}` : ` ${form.days} days`}
          </span>
        </div>

        {dateRangeSet && (
          <>
            <div style={{ height: 28, width: 1, background: 'var(--border-color)' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 9.5, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Total Download (incl. warmup)
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--profit)', display: 'flex', alignItems: 'center', gap: 4 }}>
                {downloadDays} days <span style={{ fontSize: 9.5, color: 'var(--text-muted)', fontWeight: 500 }}>(+10d warmup)</span>
              </span>
            </div>
          </>
        )}
      </div>

      <div className="card backtest-config-card" style={{
        ['--chip-hover-glow' as any]: lane === 'spot' ? '0 4px 12px rgba(16, 185, 129, 0.25)' : '0 4px 12px rgba(99, 102, 241, 0.25)',
        ['--chip-hover-border' as any]: lane === 'spot' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(99, 102, 241, 0.5)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Settings2 size={14} color="var(--accent)" />
            <span style={{ fontSize: 13, fontWeight: 700 }}>Backtest Configuration</span>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-muted)', cursor: 'pointer' }}>
            <input type="checkbox" checked={multiMode} onChange={(e) => setMultiModePersist(e.target.checked)} />
            Multi-coin backtest
          </label>
        </div>

        <div className="backtest-config-grid">
          <div>
            <label style={labelStyle}>Exchange Source</label>
            <select style={inputStyle} value={form.exchange} onChange={(e) => set('exchange', e.target.value)}>
              <option value="binance">Binance</option>
              <option value="bybit">Bybit</option>
              <option value="okx">OKX</option>
              <option value="bitget">Bitget</option>
              <option value="kucoin">KuCoin</option>
              <option value="gate">Gate.io</option>
              <option value="mexc">MEXC</option>
              {lane === 'spot' && <option value="coinbase">Coinbase</option>}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Market Type</label>
            {lane === 'spot' ? (
              <div style={{
                ...inputStyle,
                height: '35px',
                boxSizing: 'border-box',
                background: 'rgba(99, 102, 241, 0.05)',
                border: '1.5px dashed var(--accent)',
                color: 'var(--accent)',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'not-allowed',
              }}>
                <span>Spot</span>
                <span style={{ fontSize: 9, textTransform: 'uppercase', padding: '2px 6px', borderRadius: 4, background: 'rgba(99, 102, 241, 0.15)', fontWeight: 800 }}>LOCKED</span>
              </div>
            ) : (
              <div style={{
                ...inputStyle,
                height: '35px',
                boxSizing: 'border-box',
                background: 'rgba(99, 102, 241, 0.05)',
                border: '1.5px dashed var(--accent)',
                color: 'var(--accent)',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'not-allowed',
              }}>
                <span>Futures</span>
                <span style={{ fontSize: 9, textTransform: 'uppercase', padding: '2px 6px', borderRadius: 4, background: 'rgba(99, 102, 241, 0.15)', fontWeight: 800 }}>LOCKED</span>
              </div>
            )}
          </div>

          {multiMode && (
            <div>
              <label style={labelStyle}>Coin Universe</label>
              <select
                style={inputStyle}
                value={form.universe_preset}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'all') {
                    handleSelectAllPresetTrigger();
                  } else {
                    set('universe_preset', val);
                  }
                }}
              >
                <option value="custom">Custom Manual Selection</option>
                {form.market_type === 'spot' ? (
                  <>
                    <option value="top_10">Top 10 Spot Coins</option>
                    <option value="top_20">Top 20 Spot Coins</option>
                    <option value="top_30">Top 30 Spot Coins</option>
                    <option value="top_50">Top 50 Spot Coins</option>
                    <option value="top_70">Top 70 Spot Coins</option>
                    <option value="top_100">Top 100 Spot Coins</option>
                    <option value="all">All Spot Coins</option>
                  </>
                ) : (
                  <>
                    <option value="top_10">Top 10 Futures Pairs</option>
                    <option value="top_20">Top 20 Futures Pairs</option>
                    <option value="top_30">Top 30 Futures Pairs</option>
                    <option value="top_50">Top 50 Futures Pairs</option>
                    <option value="top_70">Top 70 Futures Pairs</option>
                    <option value="top_100">Top 100 Futures Pairs</option>
                    <option value="all">All Futures Pairs</option>
                  </>
                )}
              </select>
              {form.universe_preset === 'all' && (
                <div style={{ marginTop: 6, fontSize: 9.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                  <span>
                    Filter: <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {allCoinsFilterMode === 'cmc' ? 'CMC Ranked (#) Only' : allCoinsFilterMode === 'exchange' ? 'Exchange Fallback (~) Only' : 'Mix All'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSelectAllPresetTrigger}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent)',
                      cursor: 'pointer',
                      fontSize: 9.5,
                      fontWeight: 700,
                      textDecoration: 'underline',
                      padding: 0,
                      transition: 'color var(--transition-fast)',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent-hover)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--accent)'; }}
                  >
                    Change
                  </button>
                </div>
              )}
            </div>
          )}

          {!multiMode && (
            <div>
              <label style={labelStyle}>Trading Pair</label>
              <div style={{ position: 'relative' }}>
                <input
                  style={{
                    ...inputStyle,
                    borderColor: validationStatuses[cleanSymbol(form.symbol)]?.status === 'red'
                      ? 'rgba(239, 68, 68, 0.4)'
                      : 'var(--border-color)',
                  }}
                  value={form.symbol}
                  onChange={(e) => set('symbol', cleanSymbol(e.target.value))}
                  placeholder="BTCUSDT"
                />
                {validationStatuses[cleanSymbol(form.symbol)] && (
                  <div style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: validationStatuses[cleanSymbol(form.symbol)].status === 'green' ? 'var(--profit)' : validationStatuses[cleanSymbol(form.symbol)].status === 'yellow' ? 'var(--warning)' : 'var(--loss)',
                  }} title={validationStatuses[cleanSymbol(form.symbol)].status === 'yellow' ? undefined : validationStatuses[cleanSymbol(form.symbol)].message} />
                )}
              </div>
              {validationStatuses[cleanSymbol(form.symbol)] && (
                <p style={{
                  fontSize: 9.5,
                  marginTop: 4,
                  color: validationStatuses[cleanSymbol(form.symbol)].status === 'green' ? 'var(--profit)' : validationStatuses[cleanSymbol(form.symbol)].status === 'yellow' ? 'var(--warning)' : 'var(--loss)',
                  fontWeight: 600,
                }}>
                  {validationStatuses[cleanSymbol(form.symbol)].message}
                </p>
              )}
            </div>
          )}

          <div>
            <label style={labelStyle}>Strategy</label>
            <select
              style={inputStyle}
              value={form.strategy_id}
              onChange={(e) => {
                const val = e.target.value;
                setForm(prev => ({
                  ...prev,
                  strategy_id: val,
                  reward_ratio: getDefaultRewardRatio(val)
                }));
              }}
            >
              {STRATEGY_OPTIONS.map((strategy) => (
                <option key={strategy.id} value={strategy.id}>{strategy.label}</option>
              ))}
            </select>

          </div>

          <div ref={lossLimitRef} style={{ position: 'relative' }}>
            <label style={labelStyle} htmlFor="bt-loss-limit">Monthly Loss Limit (%)</label>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  id="bt-loss-limit"
                  name="loss_limit_pct"
                  style={{ ...inputStyle, paddingRight: '24px' }}
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={form.loss_limit_pct || ''}
                  onChange={(e) => set('loss_limit_pct', e.target.value)}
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

              <button
                type="button"
                onClick={() => setShowAdvancedLossLimit(!showAdvancedLossLimit)}
                style={{
                  background: showAdvancedLossLimit ? 'var(--accent-dim)' : 'var(--bg-input)',
                  border: `1px solid ${showAdvancedLossLimit ? 'var(--accent)' : 'var(--border-color)'}`,
                  borderRadius: 8,
                  width: 35,
                  height: 35,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: showAdvancedLossLimit ? 'var(--accent)' : 'var(--text-muted)',
                  transition: 'all 0.15s ease',
                }}
                title="Advanced Loss Limit Options"
              >
                <Settings size={16} />
              </button>
            </div>

            {/* Smooth expanding advanced panel rendered professionally */}
            {showAdvancedLossLimit && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                width: '280px',
                marginTop: 6,
                padding: '12px',
                borderRadius: 8,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.75)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                zIndex: 99999,
              }}>
                <div>
                  <span style={{ ...labelStyle, marginBottom: 4 }}>Loss Limit Mode</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => set('loss_limit_type', 'combined')}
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
                      onClick={() => set('loss_limit_type', 'individual')}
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
                      onChange={(e) => set('loss_limit_relative_to_allocated', e.target.checked)}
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
            <label style={labelStyle} htmlFor="bt-timeframe">Timeframe</label>
            <select id="bt-timeframe" name="timeframe" style={inputStyle} value={form.timeframe} onChange={(e) => set('timeframe', e.target.value)}>
              {TIMEFRAMES.map((tf) => (
                <option key={tf} value={tf}>{tf}</option>
              ))}
            </select>
          </div>

          {showDaysOfHistory && (
            <div>
              <label style={labelStyle} htmlFor="bt-days-history">
                Days of History
              </label>
              <input
                id="bt-days-history"
                name="days"
                style={{
                  ...inputStyle,
                  background: dateRangeSet ? 'var(--bg-secondary)' : 'var(--bg-input)',
                  color: dateRangeSet ? 'var(--accent)' : 'var(--text-primary)',
                  fontWeight: dateRangeSet ? 700 : 400,
                  cursor: dateRangeSet ? 'not-allowed' : 'text',
                }}
                type="number"
                min="1"
                max="5000"
                value={form.days}
                readOnly={dateRangeSet}
                onChange={(e) => !dateRangeSet && set('days', e.target.value)}
                title={dateRangeSet
                  ? `Auto-calculated: ${totalDays} days (date range) + 10 days (warmup buffer) = ${form.days} days download`
                  : 'How many days of candle data to download — supports up to 13+ years (5000 days)'}
              />
              {dateRangeSet ? (
                <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
                  🔒 Auto from date range · Clear dates to set manually
                </p>
              ) : (
                <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
                  1m candles downloaded then resampled to {form.timeframe}
                </p>
              )}
            </div>
          )}

          <div>
            <label style={{ ...labelStyle, cursor: 'pointer' }} onClick={openCapitalModal} htmlFor="bt-capital">
              Capital ($)
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="bt-capital"
                name="account_size"
                style={{ ...inputStyle, cursor: 'pointer', paddingRight: '30px' }}
                type="text"
                readOnly
                value={`$${parseFloat(form.account_size || '0').toFixed(2)}`}
                onClick={openCapitalModal}
              />
              <Settings2
                size={14}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--accent)',
                  cursor: 'pointer',
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle} htmlFor="bt-risk-pct">Risk % per Trade</label>
            <input id="bt-risk-pct" name="risk_pct" style={inputStyle} type="number" step="0.1" value={form.risk_pct} onChange={(e) => set('risk_pct', e.target.value)} />
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>≈ ${riskUsd.toFixed(2)} risk/trade</span>
          </div>

          <div>
            <label style={labelStyle} htmlFor="bt-reward-ratio">Reward Ratio</label>
            <input
              id="bt-reward-ratio"
              name="reward_ratio"
              style={inputStyle}
              type="number"
              step="0.5"
              value={form.reward_ratio}
              onChange={(e) => set('reward_ratio', e.target.value)}
              title={undefined}
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="bt-max-trades">
              Max Trades / Day
            </label>
            <input
              id="bt-max-trades"
              name="max_trades_per_day"
              style={inputStyle}
              type="number"
              value={form.max_trades_per_day}
              onChange={(e) => set('max_trades_per_day', e.target.value)}
              title="Maximum new entries allowed per day for this pair. Leave empty or set to 0 for unlimited."
              placeholder="Unlimited"
            />
            <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
              Max new entries per pair each day
            </p>
          </div>

          <div>
            <label style={labelStyle} htmlFor="bt-max-concurrent">
              Max Concurrent Trades
            </label>
            <input
              id="bt-max-concurrent"
              name="max_concurrent"
              style={inputStyle}
              type="number"
              min="1"
              value={form.max_concurrent}
              onChange={(e) => set('max_concurrent', e.target.value)}
              title="Maximum active positions allowed at the same time per coin. Leave empty or set to 0 for unlimited."
              placeholder="Unlimited"
            />
            <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
              Max simultaneous trades per coin
            </p>
          </div>

          <div>
            <label style={labelStyle} htmlFor="bt-direction">Direction</label>
            {form.market_type === 'spot' ? (
              <div style={{
                ...inputStyle,
                height: '35px',
                boxSizing: 'border-box',
                background: 'rgba(99, 102, 241, 0.05)',
                border: '1.5px dashed var(--accent)',
                color: 'var(--accent)',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'not-allowed',
              }}>
                <span>Long Only</span>
                <span style={{ fontSize: 9, textTransform: 'uppercase', padding: '2px 6px', borderRadius: 4, background: 'rgba(99, 102, 241, 0.15)', fontWeight: 800 }}>LOCKED</span>
              </div>
            ) : (
              <select id="bt-direction" name="direction" style={inputStyle} value={form.direction} onChange={(e) => set('direction', e.target.value)}>
                <option value="both">Long + Short</option>
                <option value="long">Long Only</option>
                <option value="short">Short Only</option>
              </select>
            )}
          </div>


          <div>
            <label style={labelStyle} htmlFor="bt-date-from">
              Date From
              <span style={{ marginLeft: 6, fontSize: 9, color: 'var(--text-muted)', textTransform: 'none' }}>
                (backtest start)
              </span>
            </label>
            <input
              id="bt-date-from"
              name="date_from"
              style={inputStyle}
              type="date"
              value={form.date_from}
              max={form.date_to || todayStr}
              onChange={(e) => set('date_from', e.target.value)}
            />
          </div>

          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={labelStyle} htmlFor="bt-date-to">
                Date To
                <span style={{ marginLeft: 6, fontSize: 9, color: 'var(--text-muted)', textTransform: 'none' }}>
                  (backtest end)
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9, color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={form.up_to_present}
                  onChange={(e) => set('up_to_present', e.target.checked)}
                  style={{ width: 10, height: 10, margin: 0, cursor: 'pointer' }}
                />
                Up to Present
              </label>
            </div>
            <input
              id="bt-date-to"
              name="date_to"
              style={{
                ...inputStyle,
                opacity: form.up_to_present ? 0.5 : 1,
                pointerEvents: form.up_to_present ? 'none' : 'auto',
              }}
              type="date"
              value={form.up_to_present ? todayStr : form.date_to}
              min={form.date_from}
              max={todayStr}
              onChange={(e) => set('date_to', e.target.value)}
              disabled={form.up_to_present}
            />
          </div>

          <div style={{ position: 'relative' }}>
            <label style={labelStyle} htmlFor="bt-compounding">Capital Compounding</label>
            <div style={{
              ...inputStyle,
              height: '35px',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
              background: form.compounding_enabled ? 'var(--accent-dim)' : 'var(--bg-input)',
              borderColor: form.compounding_enabled ? 'var(--border-accent)' : 'var(--border-color)',
              boxShadow: form.compounding_enabled ? '0 0 8px var(--accent-glow)' : 'none',
              transition: 'all 0.2s ease',
            }} onClick={() => setForm(f => ({ ...f, compounding_enabled: !f.compounding_enabled }))}>
              <input
                id="bt-compounding"
                name="compounding_enabled"
                type="checkbox"
                checked={!!form.compounding_enabled}
                onChange={(e) => {
                  e.stopPropagation();
                  setForm(f => ({ ...f, compounding_enabled: e.target.checked }));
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
        </div>

        {multiMode && (

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>
              Add Coins to Backtest
              <span style={{ marginLeft: 8, fontSize: 9, color: 'var(--text-muted)', textTransform: 'none', fontWeight: 600 }}>
                {selectedMulti.length} selected
              </span>
            </label>

            {/* Search + dropdown */}
            <div ref={searchRef} style={{ position: 'relative', marginBottom: 10 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    style={{ ...inputStyle, paddingLeft: 28 }}
                    value={symbolSearch}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => {
                      setSuggestions(symbolSearch
                        ? (allSymbols.length > 0 ? allSymbols : QUICK_PICKS).filter(s => s.includes(symbolSearch.toUpperCase().replace(/[^A-Z0-9]/g, ''))).slice(0, 12)
                        : QUICK_PICKS.filter(s => !selectedMulti.includes(s)));
                      setShowDropdown(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); addSymbolFromSearch(); }
                      if (e.key === 'Escape') setShowDropdown(false);
                    }}
                    placeholder="Search coin (e.g. BTC, SOL, DOGE)..."
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  onClick={addSymbolFromSearch}
                  disabled={!symbolSearch.trim() || addLoading}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    padding: '8px 14px', borderRadius: 8, border: 'none',
                    background: symbolSearch.trim() ? 'var(--accent)' : 'var(--border-color)',
                    color: '#fff', fontWeight: 700, fontSize: 12,
                    cursor: symbolSearch.trim() ? 'pointer' : 'not-allowed',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={13} />
                  {addLoading ? '...' : 'Add'}
                </button>
              </div>

              {/* Autocomplete dropdown */}
              {showDropdown && suggestions.length > 0 && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
                  background: 'var(--bg-card)', border: '1px solid var(--border-color)',
                  borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                  maxHeight: 220, overflowY: 'auto', marginTop: 4,
                }}>
                  {!symbolSearch && (
                    <div style={{ padding: '6px 12px', fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--border-color)' }}>
                      Popular Coins
                    </div>
                  )}
                  {suggestions.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); addSymbol(sym); }}
                      style={{
                        display: 'block', width: '100%', textAlign: 'left',
                        padding: '8px 12px', background: 'transparent',
                        border: 'none', color: selectedMulti.includes(sym) ? 'var(--accent)' : 'var(--text-primary)',
                        fontSize: 12, fontWeight: selectedMulti.includes(sym) ? 700 : 500,
                        cursor: 'pointer',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-secondary)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      {selectedMulti.includes(sym) ? '✓ ' : '+ '}{sym}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {addError && (
              <p style={{ fontSize: 10, color: 'var(--loss)', marginBottom: 8 }}>⚠ {addError}</p>
            )}

            {/* Selected coins as chips */}
            {presetLoading ? (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                padding: '24px 10px', color: 'var(--accent)', fontSize: 12, fontWeight: 700,
                background: 'var(--bg-secondary)', borderRadius: 8, border: '1px dashed var(--border-color)'
              }}>
                <Loader size={14} style={{ animation: 'spin 2s linear infinite' }} />
                <span>Generating exchange universe preset...</span>
              </div>
            ) : selectedMulti.length > 0 ? (
              <div>
                {presetWarning && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 14px',
                    borderRadius: 8,
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    color: '#fbbf24',
                    fontSize: '11px',
                    fontWeight: 600,
                    marginBottom: 12,
                  }}>
                    <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                    <span>{presetWarning}</span>
                  </div>
                )}
                <div
                  style={{
                    position: 'relative',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    background: 'var(--bg-input)',
                    paddingBottom: '12px', // space for the resize handle
                    overflow: 'hidden',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                    boxShadow: lane === 'spot'
                      ? 'inset 0 1px 3px rgba(34, 197, 94, 0.05)'
                      : 'inset 0 1px 3px rgba(99, 102, 241, 0.05)',
                  }}
                >
                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px 6px',
                    alignContent: 'flex-start', // keeps wrapped rows tightly stacked at the top
                    alignItems: 'center',       // prevents chips from stretching vertically
                    height: `${containerHeight}px`,
                    overflowY: 'auto',
                    padding: '12px 12px 6px 12px',
                    scrollBehavior: 'smooth',
                  }}>
                    {selectedMulti.map((sym) => {
                      const statusObj = validationStatuses[sym];
                      const dotColor = statusObj
                        ? (statusObj.status === 'green' ? 'var(--profit)' : statusObj.status === 'yellow' ? 'var(--warning)' : 'var(--loss)')
                        : 'var(--text-muted)';
                      return (
                        <div
                          key={sym}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '4px 10px',
                            borderRadius: 16,
                            fontSize: 10,
                            fontWeight: 700,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: statusObj?.status === 'red'
                              ? '1px solid rgba(239, 68, 68, 0.4)'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                            color: 'var(--text-primary)',
                            fontFamily: 'var(--font-mono)',
                            letterSpacing: '0.02em',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                            e.currentTarget.style.borderColor = statusObj?.status === 'red' ? 'rgba(239, 68, 68, 0.6)' : 'rgba(255, 255, 255, 0.15)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                            e.currentTarget.style.borderColor = statusObj?.status === 'red' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(255, 255, 255, 0.08)';
                          }}
                          title={statusObj?.status === 'yellow' ? undefined : statusObj?.message}
                        >
                          <span style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: dotColor,
                            display: 'inline-block',
                          }} />
                          <span>
                            {cmcRanks[sym] !== undefined ? (
                              // Real CoinMarketCap rank — bright and prominent
                              <span style={{ color: 'var(--accent)', fontWeight: 800, marginRight: 3 }}>#
                                {cmcRanks[sym]}
                              </span>
                            ) : exchangePositions[sym] !== undefined ? (
                              // Exchange-list position fallback — dimmer, tilded to signal it is not a CMC rank
                              <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontStyle: 'italic', marginRight: 3 }}>~
                                {exchangePositions[sym]}
                              </span>
                            ) : null}
                            {sym}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); removeSymbol(sym); }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.6,
                              transition: 'opacity 0.2s',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                            onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                            title={`Remove ${sym}`}
                          >
                            <X size={10} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Resize Handle at the bottom of the container */}
                  <div
                    onMouseDown={handleResizeMouseDown}
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: '10px',
                      cursor: 'ns-resize',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'var(--bg-secondary)',
                      borderTop: '1px solid var(--border-color)',
                      userSelect: 'none',
                      transition: 'background 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = lane === 'spot'
                        ? 'rgba(34, 197, 94, 0.1)'
                        : 'rgba(99, 102, 241, 0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'var(--bg-secondary)';
                    }}
                  >
                    <div style={{
                      width: '32px',
                      height: '4px',
                      borderRadius: '2px',
                      background: 'var(--text-muted)',
                      opacity: 0.5,
                    }} />
                  </div>
                </div>
                <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: lane === 'spot' ? 'rgba(34,197,94,0.1)' : 'rgba(99,102,241,0.1)',
                      color: lane === 'spot' ? 'var(--profit)' : 'var(--accent)',
                      fontSize: 11,
                      fontWeight: 800,
                      fontFamily: 'var(--font-mono)',
                      border: lane === 'spot' ? '1px solid rgba(34,197,94,0.2)' : '1px solid rgba(99,102,241,0.2)',
                    }}>
                      {selectedMulti.length} Coins
                    </span>
                    <span>
                      selected for <span style={{ textTransform: 'uppercase', fontWeight: 800, color: 'var(--text-primary)' }}>{form.exchange} {form.market_type}</span> backtesting run
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMultiPersist([])}
                    style={{
                      fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                      background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                      border: '1px solid rgba(239,68,68,0.3)', cursor: 'pointer',
                    }}
                  >
                    Clear All
                  </button>
                </div>
              </div>
            ) : (
              <div style={{
                padding: '14px 16px', borderRadius: 8, textAlign: 'center',
                border: '1px dashed var(--border-color)', color: 'var(--text-muted)',
                fontSize: 11,
              }}>
                No coins selected — search above to add coins to your backtest
              </div>
            )}
          </div>
        )}
        {form.strategy_id === 'smc_multi_confirmation' && (
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 16,
            padding: '12px 18px',
            background: 'var(--bg-secondary)',
            borderRadius: 10,
            border: '1px solid var(--border-color)',
            marginBottom: 16,
          }}>
            {/* Enable HTF Directional Bias Checkbox */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={smc4HtfBias}
                onChange={(e) => setSmc4HtfBiasPersist(e.target.checked)}
                style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer' }}
              />
              <span>Enable HTF Directional Bias</span>
            </label>

            {/* Timeframe Bias buttons */}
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
                        return next;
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

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, borderLeft: '1px solid var(--border-color)', paddingLeft: 14 }}>
              {/* Sequential Trades */}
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

              {/* Direction Lock */}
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

              {/* Pyramiding */}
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



        <div className="backtest-config-actions">
          <button
            type="button"
            onClick={handleResetAll}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              flex: '0 0 140px',
              padding: '12px 16px',
              borderRadius: 10,
              border: '1px solid rgba(239, 68, 68, 0.3)',
              background: 'rgba(239, 68, 68, 0.06)',
              color: '#ef4444',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.5)';
              e.currentTarget.style.boxShadow = '0 0 10px rgba(239, 68, 68, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.06)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <RotateCcw size={15} />
            Reset All
          </button>

          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              flex: 1,
              padding: '12px 20px',
              borderRadius: 10,
              border: 'none',
              background: loading ? 'var(--border-color)' : 'var(--accent)',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              if (!loading) {
                e.currentTarget.style.opacity = '0.9';
                e.currentTarget.style.boxShadow = lane === 'spot'
                  ? '0 0 12px rgba(16, 185, 129, 0.4)'
                  : '0 0 12px rgba(99, 102, 241, 0.4)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <Play size={16} />
            {loading ? 'Running Backtest...' : multiMode ? 'Run Multi-Coin Backtest' : 'Run Backtest'}
          </button>
        </div>
      </div>
      {hasMounted && isCapitalModalOpen && createPortal(
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(4, 6, 15, 0.82)',
          backdropFilter: 'blur(22px) saturate(140%)',
          WebkitBackdropFilter: 'blur(22px) saturate(140%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999999,
          padding: '24px',
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 18,
            width: '100%',
            maxWidth: '620px',
            boxShadow: '0 40px 100px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.05)',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: 'calc(100vh - 48px)',
            overflow: 'hidden',
          }}>

            {/* ── Header ── */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '18px 22px 16px',
              borderBottom: '1px solid var(--border-color)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: 'linear-gradient(135deg, rgba(99,102,241,0.25), rgba(99,102,241,0.08))',
                  border: '1px solid rgba(99,102,241,0.35)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="1" x2="12" y2="23"/>
                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                  </svg>
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-bright)', lineHeight: 1.2 }}>Capital & Risk Management</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, fontWeight: 500 }}>Set backtest capital size and per-trade risk</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCapitalModalOpen(false)}
                style={{
                  width: 30, height: 30, borderRadius: 8,
                  background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                  color: 'var(--text-muted)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, lineHeight: 1, flexShrink: 0,
                  transition: 'background 0.15s, color 0.15s',
                }}
              >
                ✕
              </button>
            </div>

            {/* ── Body ── */}
            <div style={{ padding: '20px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

              {/* Distribution Mode — only in multiMode */}
              {multiMode && (() => {
                const numCoins = selectedMulti.length || 1;
                const budget = parseFloat(modalAllocatedSize || modalAccountSize || '0');
                const perCoinShare = (budget / numCoins).toFixed(0);
                return (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>Capital Distribution Mode</div>
                    <div className="capital-fields-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {[
                        {
                          id: 'per_coin' as const,
                          title: 'Divide Equally',
                          badge: `$${perCoinShare}/coin`,
                          desc: `Split the $${budget.toFixed(0)} budget equally. Each coin trades using its own isolated share.`,
                        },
                        {
                          id: 'shared' as const,
                          title: 'Share Total Capital',
                          badge: `$${budget.toFixed(0)}/coin`,
                          desc: `All coins share the same $${budget.toFixed(0)} pool. Position sizes use the full budget.`,
                        },
                      ].map((opt) => {
                        const isActive = modalAllocationMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setModalAllocationMode(opt.id)}
                            style={{
                              textAlign: 'left',
                              padding: '14px 16px',
                              borderRadius: 12,
                              cursor: 'pointer',
                              background: isActive ? 'rgba(99,102,241,0.1)' : 'var(--bg-secondary)',
                              border: isActive ? '1.5px solid rgba(99,102,241,0.55)' : '1px solid var(--border-color)',
                              boxShadow: isActive ? '0 0 18px rgba(99,102,241,0.18)' : 'none',
                              display: 'flex', flexDirection: 'column', gap: 8,
                              transition: 'all 0.18s ease',
                              outline: 'none',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontSize: 13, fontWeight: 800, color: isActive ? '#818cf8' : 'var(--text-primary)' }}>{opt.title}</span>
                              <span style={{
                                fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap',
                                background: isActive ? 'rgba(99,102,241,0.2)' : 'var(--bg-card)',
                                color: isActive ? '#818cf8' : 'var(--text-muted)',
                                border: `1px solid ${isActive ? 'rgba(99,102,241,0.35)' : 'var(--border-color)'}`,
                              }}>{opt.badge}</span>
                            </div>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.55, fontWeight: 400 }}>{opt.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* ── Capital Fields ── */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Capital Settings</div>

                {/* Row 1: Capital + Allowed */}
                <div className="capital-fields-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={labelStyle}>Capital ($)</label>
                    <input
                      style={inputStyle}
                      type="number"
                      value={modalAccountSize}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalAccountSize(val);
                        const numVal = parseFloat(val);
                        const allowedNum = parseFloat(modalAllocatedSize || '0');
                        if (!Number.isNaN(numVal) && !Number.isNaN(allowedNum) && allowedNum > numVal) {
                          setModalAllocatedSize(val);
                        }
                      }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Allowed Trading Capital ($)</label>
                    <input
                      style={inputStyle}
                      type="number"
                      placeholder="Leave blank = full capital"
                      max={modalAccountSize}
                      value={modalAllocatedSize}
                      onChange={(e) => {
                        const val = e.target.value;
                        const numVal = parseFloat(val);
                        const limit = parseFloat(modalAccountSize || '0');
                        if (!Number.isNaN(numVal) && !Number.isNaN(limit) && numVal > limit) {
                          setModalAllocatedSize(modalAccountSize);
                        } else {
                          setModalAllocatedSize(val);
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Row 2: Reserve + Risk % */}
                <div className="capital-fields-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={labelStyle}>Reserve Capital ($) <span style={{ fontWeight: 400, opacity: 0.6 }}>auto</span></label>
                    <div style={{
                      ...inputStyle,
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-muted)',
                      fontWeight: 700,
                      border: '1px solid var(--border-color)',
                      display: 'flex', alignItems: 'center',
                    }}>
                      ${(parseFloat(modalAccountSize || '0') - parseFloat(modalAllocatedSize || modalAccountSize || '0')).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Risk % Per Trade</label>
                    <input
                      style={inputStyle}
                      type="number"
                      step="0.1"
                      value={modalRiskPct}
                      onChange={(e) => setModalRiskPct(e.target.value)}
                    />
                  </div>
                </div>

                {/* Risk Summary Card */}
                <div className="capital-fields-grid" style={{
                  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10,
                  padding: '14px 16px',
                  background: 'linear-gradient(135deg, rgba(16,185,129,0.06), rgba(16,185,129,0.02))',
                  border: '1px solid rgba(16,185,129,0.2)',
                  borderRadius: 12,
                }}>
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Risk Amount / Trade</div>
                    <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--profit)', lineHeight: 1 }}>
                      ${((parseFloat(modalAllocatedSize || modalAccountSize || '0') * parseFloat(modalRiskPct || '0')) / 100).toFixed(2)}
                    </div>
                  </div>
                  <div style={{ borderLeft: '1px solid rgba(16,185,129,0.15)', paddingLeft: 14 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Trading Capital</div>
                    <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--text-bright)', lineHeight: 1 }}>
                      ${parseFloat(modalAllocatedSize || modalAccountSize || '0').toFixed(0)}
                    </div>
                  </div>
                </div>

              </div>

              {/* Warnings */}
              {parseFloat(modalRiskPct) > 10.0 && (
                <div style={{
                  padding: '11px 14px',
                  background: 'rgba(245,158,11,0.07)',
                  border: '1px solid rgba(245,158,11,0.28)',
                  borderRadius: 10, color: '#f59e0b',
                  fontSize: 11.5, lineHeight: 1.55,
                  display: 'flex', alignItems: 'flex-start', gap: 8,
                }}>
                  <span style={{ fontSize: 15, flexShrink: 0, marginTop: 1 }}>⚠</span>
                  <span>Risk per trade is very high (&gt; 10%). This may lead to rapid drawdown and significant account loss.</span>
                </div>
              )}
              {modalValidationError && (
                <div style={{
                  padding: '11px 14px',
                  background: 'rgba(239,68,68,0.07)',
                  border: '1px solid rgba(239,68,68,0.28)',
                  borderRadius: 10, color: 'var(--loss)',
                  fontSize: 11.5, lineHeight: 1.55,
                  display: 'flex', alignItems: 'flex-start', gap: 8,
                }}>
                  <span style={{ fontSize: 15, flexShrink: 0, marginTop: 1 }}>⚠</span>
                  <span>{modalValidationError}</span>
                </div>
              )}

            </div>

            {/* ── Footer Buttons ── */}
            <div style={{
              display: 'flex', gap: 10,
              padding: '14px 22px 18px',
              borderTop: '1px solid var(--border-color)',
              background: 'rgba(0,0,0,0.12)',
            }}>
              <button
                type="button"
                onClick={() => setIsCapitalModalOpen(false)}
                style={{
                  flex: 1, padding: '11px 16px',
                  borderRadius: 10, border: '1px solid var(--border-color)',
                  background: 'transparent', color: 'var(--text-secondary)',
                  fontWeight: 700, cursor: 'pointer', fontSize: 13,
                  transition: 'background 0.15s',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyCapitalSettings}
                style={{
                  flex: 2, padding: '11px 16px',
                  borderRadius: 10,
                  border: '1px solid rgba(99,102,241,0.4)',
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                  color: '#fff', fontWeight: 800, cursor: 'pointer', fontSize: 13,
                  boxShadow: '0 4px 16px rgba(99,102,241,0.35)',
                  letterSpacing: '0.01em',
                }}
              >
                Apply Capital Settings
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}

      {hasMounted && showCompoundingModal && (() => {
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
                      style={inputStyle}
                      value={compoundingCustomDays}
                      onChange={(e) => setModalCompoundingCustomDays(e.target.value)}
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
                      style={{ ...inputStyle, width: 70, textAlign: 'center', padding: '6px 4px', fontSize: 11 }}
                      value={compoundingReinvestPct}
                      onChange={(e) => setModalCompoundingReinvestPct(e.target.value)}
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
                    style={inputStyle}
                    value={compoundingCap}
                    onChange={(e) => setModalCompoundingCap(e.target.value)}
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
                  style={{
                    padding: '8px 16px', fontSize: 11, fontWeight: 700, borderRadius: 8, cursor: 'pointer',
                    background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)'
                  }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleApplyCompoundingSettings}
                  style={{
                    padding: '8px 16px', fontSize: 11, fontWeight: 700, borderRadius: 8, cursor: 'pointer',
                    background: 'var(--accent)', border: 'none', color: '#fff'
                  }}
                >
                  Apply Settings
                </button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {hasMounted && isAllFilterModalOpen && createPortal(
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(7, 11, 20, 0.85)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999999,
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            padding: '24px',
            width: '540px',
            maxWidth: '95%',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            maxHeight: 'calc(100vh - 80px)',
            overflowY: 'auto',
            margin: 'auto',
          }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                All Coins Filter Configuration
              </h3>
              <button
                type="button"
                onClick={() => setIsAllFilterModalOpen(false)}
                style={{
                  background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16
                }}
              >
                ✕
              </button>
            </div>

            {/* Content */}
            {allFilterModalLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '40px 0' }}>
                <Loader size={24} style={{ animation: 'spin 2s linear infinite', color: 'var(--accent)' }} />
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Analyzing exchange coin list...</span>
              </div>
            ) : allFilterError ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '20px 0' }}>
                <p style={{ color: 'var(--loss)', fontSize: 12 }}>{allFilterError}</p>
                <button
                  type="button"
                  onClick={handleSelectAllPresetTrigger}
                  style={{ padding: '8px 16px', borderRadius: 8, background: 'var(--accent)', border: 'none', color: '#fff', fontSize: 11, cursor: 'pointer', fontWeight: 700 }}
                >
                  Retry
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: '1.5', margin: '0 0 4px 0' }}>
                  We found <b style={{ color: 'var(--text-bright)' }}>{allCoinsCount}</b> compliance-screened coins on <b style={{ color: 'var(--accent)', textTransform: 'uppercase' }}>{form.exchange} {form.market_type}</b>. Choose which subset to add to your backtest:
                </p>

                {/* Option 1: CMC Ranked Only */}
                <button
                  type="button"
                  onClick={() => handleApplyAllFilterChoice('cmc')}
                  className={`all-filter-card ${allCoinsFilterMode === 'cmc' ? 'active' : ''}`}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '75%' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: allCoinsFilterMode === 'cmc' ? 'var(--accent)' : 'var(--text-primary)' }}>
                      Only CMC Ranked (<span style={{ color: 'var(--accent)' }}>#</span>)
                    </span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: '1.4' }}>
                      Adds only coins with verified global ranks (e.g. #1 BTC, #29 BNB). Recommended for professional backtesting.
                    </span>
                  </div>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '16px',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-bright)',
                    border: '1px solid var(--border-color)',
                  }}>
                    {cmcCoinsCount} Coins
                  </span>
                </button>

                {/* Option 2: Exchange-only Fallback */}
                <button
                  type="button"
                  onClick={() => handleApplyAllFilterChoice('exchange')}
                  className={`all-filter-card ${allCoinsFilterMode === 'exchange' ? 'active' : ''}`}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '75%' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: allCoinsFilterMode === 'exchange' ? 'var(--accent)' : 'var(--text-primary)' }}>
                      Only Exchange Fallback (<span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>~</span>)
                    </span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: '1.4' }}>
                      Adds only speculative, new, or unranked coins using exchange position ranks (e.g. ~1450 REZ, ~1451 MP).
                    </span>
                  </div>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '16px',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-bright)',
                    border: '1px solid var(--border-color)',
                  }}>
                    {exchangeCoinsCount} Coins
                  </span>
                </button>

                {/* Option 3: Mix All */}
                <button
                  type="button"
                  onClick={() => handleApplyAllFilterChoice('mix')}
                  className={`all-filter-card ${allCoinsFilterMode === 'mix' ? 'active' : ''}`}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '75%' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: allCoinsFilterMode === 'mix' ? 'var(--accent)' : 'var(--text-primary)' }}>
                      Mix All (Ranked + Unranked)
                    </span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: '1.4' }}>
                      Adds every available compliant coin on the exchange, mixing both `#` and `~` ranks.
                    </span>
                  </div>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '16px',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-bright)',
                    border: '1px solid var(--border-color)',
                  }}>
                    {allCoinsCount} Coins
                  </span>
                </button>
              </div>
            )}

            {/* Cancel Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setIsAllFilterModalOpen(false)}
                style={{
                  padding: '10px 20px',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-secondary)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {hasMounted && isConfirmResetOpen && createPortal(
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(7, 11, 20, 0.93)',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999999,
          padding: '24px',
        }}>
          <div style={{
            width: '100%',
            maxWidth: '450px',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            textAlign: 'center',
            position: 'relative',
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Alert Triangle SVG Icon */}
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <AlertTriangle size={42} color="#ef4444" />
              </div>

              {/* Title */}
              <h3 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
                Reset All Settings?
              </h3>

              {/* Message */}
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: '1.6', color: 'rgba(255, 255, 255, 0.6)' }}>
                Are you sure you want to reset all backtest configurations, custom parameters, selected coins, and results? This action cannot be undone.
              </p>

              {/* Buttons */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setIsConfirmResetOpen(false)}
                  style={{
                    padding: '12px 28px',
                    borderRadius: 30,
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                  }}
                >
                  No, Cancel
                </button>
                <button
                  type="button"
                  onClick={doResetAll}
                  style={{
                    padding: '12px 28px',
                    borderRadius: 30,
                    border: 'none',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    boxShadow: '0 4px 15px rgba(239, 68, 68, 0.4)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#dc2626';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(239, 68, 68, 0.6)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#ef4444';
                    e.currentTarget.style.boxShadow = '0 4px 15px rgba(239, 68, 68, 0.4)';
                  }}
                >
                  Yes, Reset All
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
