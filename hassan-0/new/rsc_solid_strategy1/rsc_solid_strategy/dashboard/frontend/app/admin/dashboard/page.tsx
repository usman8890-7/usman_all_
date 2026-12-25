'use client';

/**
 * CEO / Admin Dashboard
 * Shows: stats, all users (online/offline), active bots, sessions, audit logs.
 * Only accessible to CEO and ADMIN roles.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import type { ImpersonatedUser } from '@/context/AuthContext';
import { hasPermission } from '@/lib/authz';
import { getDefaultRewardRatio } from '@/lib/pairBotConfig';
import { 
  Shield, 
  Users, 
  Bot, 
  Activity, 
  Trash2, 
  Eye, 
  RefreshCw, 
  AlertTriangle, 
  Cpu, 
  Layers, 
  Lock,
  CheckCircle,
  XCircle,
  Terminal,
  Globe,
  ChevronDown,
  ChevronRight,
  StopCircle,
  Zap,
  Settings,
  Database,
  Mail
} from 'lucide-react';
import CandleSyncerAdmin from '@/components/dashboard/CandleSyncerAdmin';

const API = process.env.NEXT_PUBLIC_API_URL || '';

type Stats = {
  total_users: number;
  online_users: number;
  active_bots_db: number;
  active_bots_running: number;
  active_sessions: number;
  total_trades: number;
};

type UserRow = {
  id: number;
  email: string;
  username: string;
  role: string;
  is_active: boolean;
  is_online: boolean;
  last_seen: string | null;
  created_at: string | null;
  avatar?: string | null;
  avatar_x?: number;
  avatar_y?: number;
  avatar_zoom?: number;
  avatar_rotate?: number;
  avatar_brightness?: number;
  avatar_contrast?: number;
  avatar_grayscale?: number;
  avatar_radius?: number;
  avatar_size?: number;
};

type BotRow = {
  id: number;
  name: string;
  symbol: string;
  mode: string;
  market_type: string;
  exchange: string;
  active: boolean;
  is_running: boolean;
  last_heartbeat: string | null;
  owner: string;
};

type StrategySettings = {
  account_size?: string;
  risk_pct?: string;
  reward_ratio?: string;
  leverage?: string;
  strategy_id?: string;
  timeframe?: string;
  [key: string]: any;
};

type BotItem = {
  id: number;
  name: string;
  symbol: string;
  mode: string;
  market_type: string;
  exchange: string;
  active: boolean;
  is_running: boolean;
  strategy_settings: StrategySettings;
  pnl: number;
  last_heartbeat: string | null;
};

type UserBots = {
  user_id: number;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  is_online: boolean;
  total_allocated_funds: number;
  cumulative_pnl: number;
  bots: BotItem[];
  active_count: number;
  paused_count: number;
  avatar?: string | null;
  avatar_x?: number;
  avatar_y?: number;
  avatar_zoom?: number;
  avatar_rotate?: number;
  avatar_brightness?: number;
  avatar_contrast?: number;
  avatar_grayscale?: number;
  avatar_radius?: number;
  avatar_size?: number;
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

const sectionHeaderStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 900,
  color: 'var(--accent)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  marginTop: 18,
  marginBottom: 12,
  paddingBottom: 6,
  borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  display: 'flex',
  alignItems: 'center',
  gap: 6
};

type LogLevel = 'ALL' | 'ERROR' | 'WARN' | 'INFO' | 'DEBUG';

const detectLogLevel = (line: string): Exclude<LogLevel, 'ALL'> | 'OTHER' => {
  if (line.includes('ERROR')) return 'ERROR';
  if (line.includes('WARNING') || line.includes('WARN')) return 'WARN';
  if (line.includes('DEBUG')) return 'DEBUG';
  if (line.includes('INFO')) return 'INFO';
  return 'OTHER';
};

const detectLogSource = (line: string): string => {
  if (line.includes('bot_worker')) return 'bot_worker';
  if (line.includes('Backtest') || line.includes('JobRunner')) return 'backtest';
  if (line.includes('CandleCache')) return 'candle_cache';
  if (line.includes('Worker Reconciliation')) return 'reconciliation';
  if (line.includes('TP/SL Verification')) return 'tp_sl';
  if (line.includes('database')) return 'database';
  if (line.includes('websocket') || line.includes('WebSocket')) return 'websocket';
  return 'system';
};

type AuditRow = {
  id: number;
  username: string;
  action: string;
  resource: string;
  resource_id: string;
  ip_address: string;
  created_at: string | null;
};

type Tab = 'overview' | 'users' | 'bots' | 'audit' | 'permissions' | 'syncer' | 'newsletter';

type RamReductionSettings = {
  intensity: number;
  clearExchangeCaches: boolean;
  workingSet: boolean;
  systemFileCache: boolean;
  modifiedPageList: boolean;
  standbyList: boolean;
  standbyListLowPriority: boolean;
  modifiedFileCache: boolean;
  registryCache: boolean;
  pressureRelease: boolean;
  cleanWhenAboveEnabled: boolean;
  cleanWhenAbovePercent: number;
  cleanEveryEnabled: boolean;
  cleanEveryMinutes: number;
  hotkeyEnabled: boolean;
  hotkey: string;
};

const DEFAULT_RAM_SETTINGS: RamReductionSettings = {
  intensity: 100,
  clearExchangeCaches: true,
  workingSet: true,
  systemFileCache: true,
  modifiedPageList: true,
  standbyList: true,
  standbyListLowPriority: true,
  modifiedFileCache: true,
  registryCache: true,
  pressureRelease: true,
  cleanWhenAboveEnabled: false,
  cleanWhenAbovePercent: 90,
  cleanEveryEnabled: false,
  cleanEveryMinutes: 2,
  hotkeyEnabled: false,
  hotkey: 'Ctrl+F1',
};

const RAM_SETTINGS_KEY = 'ss_admin_ram_reduction_settings';

function loadRamSettings(): RamReductionSettings {
  try {
    const raw = localStorage.getItem(RAM_SETTINGS_KEY);
    if (!raw) return DEFAULT_RAM_SETTINGS;
    return { ...DEFAULT_RAM_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_RAM_SETTINGS;
  }
}

function saveRamSettings(settings: RamReductionSettings) {
  try {
    localStorage.setItem(RAM_SETTINGS_KEY, JSON.stringify(settings));
  } catch { /* ignore */ }
}

function useAdminFetch<T>(url: string, token: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refetch = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData(await res.json());
      setError('');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error fetching admin data');
    } finally {
      setLoading(false);
    }
  }, [url, token]);

  useEffect(() => { refetch(); }, [refetch]);
  return { data, loading, error, refetch };
}

const getCoinColor = (sym: string, isMounted: boolean): string => {
  if (isMounted && typeof document !== 'undefined') {
    const theme = document.documentElement.getAttribute('data-theme');
    if (theme === 'full-white') {
      return '#0B0F19';
    }
  }
  return '#CCCCCC';
};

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

const renderSymbols = (bot: any, isMounted: boolean) => {
  if (bot.isGroup) {
    const symbols = Array.from(new Set(bot.bots.map((b: any) => b.symbol)));
    if (symbols.length === 0) return <span style={{ color: 'var(--text-muted)' }}>No pairs</span>;
    return (
      <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 4 }}>
        {symbols.slice(0, 2).map((sym: any) => {
          const color = getCoinColor(sym, isMounted);
          return (
            <span key={sym} style={{
              fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
              background: `${color}15`, color: color, border: `1px solid ${color}35`,
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}>
              {sym}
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
  const color = getCoinColor(bot.symbol, isMounted);
  return (
    <span style={{
      fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
      background: `${color}15`, color: color, border: `1px solid ${color}35`,
      fontFamily: 'var(--font-mono)'
    }}>
      {bot.symbol}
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

const ROLE_COLORS: Record<string, string> = {
  FOUNDER: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
  CO_FOUNDER: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
  CEO: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
  ADMIN: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
  MANAGER: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
  USER: 'rgba(255, 255, 255, 0.08)',
  VISITOR: 'rgba(255, 255, 255, 0.04)',
};

const ROLE_TEXT: Record<string, string> = {
  FOUNDER: '#ffffff',
  CO_FOUNDER: '#ffffff',
  CEO: '#ffffff',
  ADMIN: '#ffffff',
  MANAGER: '#ffffff',
  USER: '#94a3b8',
  VISITOR: '#64748b',
};

export default function AdminDashboard() {
  const { user, accessToken, isLoading, startImpersonating } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview');
  const [mounted, setMounted] = useState(false);
  const canOpenAdmin = hasPermission(user, 'can_access_admin');
  const canUseMemoryTools = user?.role === 'FOUNDER' || user?.role === 'CO_FOUNDER' || user?.role === 'CEO';
  useEffect(() => {
    setMounted(true);
  }, []);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const [globalStopping, setGlobalStopping] = useState(false);
  const [globalRestarting, setGlobalRestarting] = useState(false);
  const [governanceMsg, setGovernanceMsg] = useState('');
  
  // Realtime performance metrics from backend
  const [cpuLoad, setCpuLoad] = useState(0);
  const [cpuCores, setCpuCores] = useState(1);
  const [memUsage, setMemUsage] = useState(0);
  const [memTotal, setMemTotal] = useState(8.0);
  const [memPercent, setMemPercent] = useState(0);
  const [apiLatency, setApiLatency] = useState(0);
  const [dbPoolActive, setDbPoolActive] = useState(0);
  const [wsStreamsCount, setWsStreamsCount] = useState(0);
  const [wsClientsCount, setWsClientsCount] = useState(0);
  
  // Real logs state
  const [simulatedLogs, setSimulatedLogs] = useState<string[]>([]);
  const [logLevelFilter, setLogLevelFilter] = useState<LogLevel>('ALL');
  const [logSourceFilter, setLogSourceFilter] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [logsPaused, setLogsPaused] = useState(false);
  const [autoScrollLogs, setAutoScrollLogs] = useState(true);
  const [logStreamConnected, setLogStreamConnected] = useState(false);
  const [lastLogAt, setLastLogAt] = useState<string | null>(null);
  const pendingLogsRef = useRef<string[]>([]);
  const logAbortRef = useRef<AbortController | null>(null);
  const logTerminalRef = useRef<HTMLDivElement | null>(null);
  const logsPausedRef = useRef(false);
  const autoScrollLogsRef = useRef(true);

  // RAM Reduction States
  const [showRamModal, setShowRamModal] = useState(false);
  const [ramSettings, setRamSettings] = useState<RamReductionSettings>(DEFAULT_RAM_SETTINGS);
  const [reducingRam, setReducingRam] = useState(false);
  const lastAutoCleanRef = useRef(0);

  useEffect(() => {
    setRamSettings(loadRamSettings());
  }, []);

  const refreshSystemMetrics = useCallback(async () => {
    if (!accessToken) return;
    const metricsRes = await fetch(`${API}/api/v1/admin/system-metrics`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (metricsRes.ok) {
      const metrics = await metricsRes.json();
      setCpuLoad(metrics.cpu_percent);
      setCpuCores(metrics.cpu_cores);
      setMemUsage(metrics.ram_used);
      setMemTotal(metrics.ram_total);
      setMemPercent(metrics.ram_percent);
      setDbPoolActive(metrics.db_pool_active);
      setWsStreamsCount(metrics.ws_streams);
      setWsClientsCount(metrics.ws_clients);
    }
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || tab !== 'overview') return;

    const fetchMetricsAndLogs = async () => {
      const startTime = Date.now();
      try {
        // Fetch metrics
        const metricsRes = await fetch(`${API}/api/v1/admin/system-metrics`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (metricsRes.ok) {
          const metrics = await metricsRes.json();
          setCpuLoad(metrics.cpu_percent);
          setCpuCores(metrics.cpu_cores);
          setMemUsage(metrics.ram_used);
          setMemTotal(metrics.ram_total);
          setMemPercent(metrics.ram_percent);
          setDbPoolActive(metrics.db_pool_active);
          setWsStreamsCount(metrics.ws_streams);
          setWsClientsCount(metrics.ws_clients);
        }
        
        // Calculate Latency
        const latency = Date.now() - startTime;
        setApiLatency(latency);

      } catch (err) {
        console.warn('Failed to fetch system metrics or logs:', err);
      }
    };

    // Initial fetch
    fetchMetricsAndLogs();

    // Poll every 10 seconds
    const interval = setInterval(fetchMetricsAndLogs, 10000);

    return () => clearInterval(interval);
  }, [accessToken, tab]);

  useEffect(() => {
    logsPausedRef.current = logsPaused;
    if (!logsPaused && pendingLogsRef.current.length > 0) {
      const buffered = pendingLogsRef.current.splice(0);
      setSimulatedLogs(prev => [...prev, ...buffered].slice(-250));
      setLastLogAt(new Date().toLocaleTimeString());
    }
  }, [logsPaused]);

  useEffect(() => {
    autoScrollLogsRef.current = autoScrollLogs;
    if (autoScrollLogs && logTerminalRef.current) {
      logTerminalRef.current.scrollTop = logTerminalRef.current.scrollHeight;
    }
  }, [autoScrollLogs, simulatedLogs.length]);

  useEffect(() => {
    if (!accessToken || tab !== 'overview') return;

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const appendLine = (line: string) => {
      if (!line) return;
      if (logsPausedRef.current) {
        pendingLogsRef.current = [...pendingLogsRef.current, line].slice(-250);
        return;
      }
      setSimulatedLogs(prev => [...prev, line].slice(-250));
      setLastLogAt(new Date().toLocaleTimeString());
    };

    const connect = async () => {
      logAbortRef.current?.abort();
      const controller = new AbortController();
      logAbortRef.current = controller;

      try {
        const res = await fetch(`${API}/api/v1/admin/system-logs/stream?limit=50`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Log stream failed (${res.status})`);
        }

        setLogStreamConnected(true);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const dataLine = rawEvent.split('\n').find(line => line.startsWith('data: '));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(6));
              if (payload.type === 'line' || payload.type === 'error') {
                appendLine(String(payload.line || ''));
              }
            } catch {
              // Ignore malformed stream chunks; the next event will resync.
            }
          }
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== 'AbortError') {
          appendLine(`[${new Date().toISOString()}] WARN admin_log_stream: disconnected; reconnecting...`);
        }
      } finally {
        setLogStreamConnected(false);
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      logAbortRef.current?.abort();
      logAbortRef.current = null;
      setLogStreamConnected(false);
    };
  }, [accessToken, tab]);

  const handleMemoryReduction = useCallback(async () => {
    if (!accessToken) return;
    if (!canUseMemoryTools) {
      setGovernanceMsg('Access denied: RAM reduction is only available to Founder and Co-Founder.');
      return;
    }
    setReducingRam(true);
    setGovernanceMsg('');
    try {
      const res = await fetch(`${API}/api/v1/admin/memory-reduction`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          reduction_percentage: ramSettings.intensity,
          clear_exchange_caches: ramSettings.clearExchangeCaches,
          working_set: ramSettings.workingSet,
          system_file_cache: ramSettings.systemFileCache,
          modified_page_list: ramSettings.modifiedPageList,
          standby_list: ramSettings.standbyList,
          standby_list_low_priority: ramSettings.standbyListLowPriority,
          modified_file_cache: ramSettings.modifiedFileCache,
          registry_cache: ramSettings.registryCache,
          pressure_release: ramSettings.pressureRelease,
        }),
      });
      if (res.ok) {
        const result = await res.json();
        const details = result.system_freed_mb !== undefined
          ? `System +${result.system_freed_mb}MB available, process ${result.process_freed_mb}MB freed`
          : `Used: ${result.before_mb}MB → ${result.after_mb}MB`;
        setGovernanceMsg(`✓ RAM clean complete. ${details}`);
        
        // Trigger refetch of system metrics immediately
        try {
          await refreshSystemMetrics();
        } catch {}
      } else {
        const err = await res.json().catch(() => ({}));
        setGovernanceMsg(`Failed to optimize memory: ${err.detail || 'API rejected'}`);
      }
    } catch {
      setGovernanceMsg('Network error optimizing memory.');
    } finally {
      setReducingRam(false);
    }
  }, [accessToken, canUseMemoryTools, ramSettings, refreshSystemMetrics]);

  const updateRamSettings = (next: RamReductionSettings) => {
    setRamSettings(next);
    saveRamSettings(next);
  };

  useEffect(() => {
    if (!canUseMemoryTools || !accessToken || tab !== 'overview') return;
    if (!ramSettings.cleanWhenAboveEnabled && !ramSettings.cleanEveryEnabled) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const intervalMs = Math.max(1, ramSettings.cleanEveryMinutes || 2) * 60 * 1000;
      const thresholdHit = ramSettings.cleanWhenAboveEnabled && memPercent >= ramSettings.cleanWhenAbovePercent;
      const intervalHit = ramSettings.cleanEveryEnabled && now - lastAutoCleanRef.current >= intervalMs;
      if (!reducingRam && (thresholdHit || intervalHit)) {
        lastAutoCleanRef.current = now;
        handleMemoryReduction();
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [
    accessToken,
    canUseMemoryTools,
    handleMemoryReduction,
    memPercent,
    ramSettings.cleanEveryEnabled,
    ramSettings.cleanEveryMinutes,
    ramSettings.cleanWhenAboveEnabled,
    ramSettings.cleanWhenAbovePercent,
    reducingRam,
    tab,
  ]);

  useEffect(() => {
    if (!canUseMemoryTools || !ramSettings.hotkeyEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const wanted = ramSettings.hotkey.replace(/\s/g, '').toLowerCase();
      const pressed = `${event.ctrlKey ? 'ctrl+' : ''}${event.shiftKey ? 'shift+' : ''}${event.altKey ? 'alt+' : ''}${event.key.toLowerCase()}`;
      if (pressed === wanted) {
        event.preventDefault();
        handleMemoryReduction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUseMemoryTools, handleMemoryReduction, ramSettings.hotkey, ramSettings.hotkeyEnabled]);

  const logSources = ['ALL', ...Array.from(new Set(simulatedLogs.map(detectLogSource))).sort()];
  const visibleLogs = simulatedLogs.filter(log => {
    const levelOk = logLevelFilter === 'ALL' || detectLogLevel(log) === logLevelFilter;
    const sourceOk = logSourceFilter === 'ALL' || detectLogSource(log) === logSourceFilter;
    const searchOk = !logSearch.trim() || log.toLowerCase().includes(logSearch.trim().toLowerCase());
    return levelOk && sourceOk && searchOk;
  });
  const logStats = simulatedLogs.reduce(
    (acc, log) => {
      const level = detectLogLevel(log);
      if (level === 'ERROR') acc.errors += 1;
      if (level === 'WARN') acc.warns += 1;
      if (level === 'INFO') acc.info += 1;
      return acc;
    },
    { errors: 0, warns: 0, info: 0 }
  );

  const handleGlobalStopAll = async () => {
    if (!accessToken) return;
    if (!confirm("⚠️ CAUTION: Are you sure you want to stop ALL active bots globally across ALL platform users? This is an emergency action!")) return;
    setGlobalStopping(true);
    setGovernanceMsg('');
    try {
      const res = await fetch(`${API}/api/v1/bots/stop-all`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setGovernanceMsg('✓ Emergency STOP ALL command executed successfully.');
        refetchStats();
        refetchUsersBots();
      } else {
        const err = await res.json().catch(() => ({}));
        setGovernanceMsg(`✗ Failed: ${err.detail || 'API rejected request'}`);
      }
    } catch {
      setGovernanceMsg('✗ Network error executing emergency stop.');
    } finally {
      setGlobalStopping(false);
      setTimeout(() => setGovernanceMsg(''), 5000);
    }
  };

  const handleGlobalRestartAll = async () => {
    if (!accessToken) return;
    if (!confirm("Are you sure you want to restart/re-sync all deployed bots on the platform?")) return;
    setGlobalRestarting(true);
    setGovernanceMsg('');
    try {
      const res = await fetch(`${API}/api/v1/bots/restart-all`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setGovernanceMsg('✓ Restart/Re-sync command executed successfully.');
        refetchStats();
        refetchUsersBots();
      } else {
        const err = await res.json().catch(() => ({}));
        setGovernanceMsg(`✗ Failed: ${err.detail || 'API rejected request'}`);
      }
    } catch {
      setGovernanceMsg('✗ Network error executing restart command.');
    } finally {
      setGlobalRestarting(false);
      setTimeout(() => setGovernanceMsg(''), 5000);
    }
  };

  const canManageUser = useCallback((targetRole: string, targetId: number) => {
    if (!user) return false;
    if (user.id === targetId) return false;

    const roleWeights: Record<string, number> = {
      FOUNDER: 100,
      CO_FOUNDER: 90,
      CEO: 80,
      ADMIN: 60,
      MANAGER: 40,
      USER: 20,
      VISITOR: 10
    };

    const opRole = user.role.toUpperCase();
    const tgRole = targetRole.toUpperCase();

    const hasManageUserPerm = opRole === 'FOUNDER' || (user.permissions && !!(user.permissions as any).can_manage_users);
    if (!hasManageUserPerm) return false;

    const opWeight = roleWeights[opRole] || 0;
    const tgWeight = roleWeights[tgRole] || 0;
    return opWeight > tgWeight;
  }, [user]);

  const getAssignableRoles = useCallback(() => {
    if (!user) return [];
    const roleWeights: Record<string, number> = {
      FOUNDER: 100,
      CO_FOUNDER: 90,
      CEO: 80,
      ADMIN: 60,
      MANAGER: 40,
      USER: 20,
      VISITOR: 10
    };
    const opRole = user.role.toUpperCase();
    const opWeight = roleWeights[opRole] || 0;

    return Object.keys(roleWeights).filter(r => roleWeights[r] < opWeight);
  }, [user]);

  const [permissions, setPermissions] = useState<any[]>([]);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);

  const fetchPermissions = useCallback(async () => {
    if (!accessToken) return;
    setPermissionsLoading(true);
    try {
      const res = await fetch(`${API}/api/v1/admin/permissions`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setPermissions(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setPermissionsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (tab === 'permissions') {
      fetchPermissions();
    }
  }, [tab, fetchPermissions]);

  const handleSavePermissions = async () => {
    if (!accessToken) return;
    setSavingPermissions(true);
    try {
      const res = await fetch(`${API}/api/v1/admin/permissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(permissions),
      });
      if (res.ok) {
        alert('Permission Matrix saved successfully! Changes are active in real-time.');
        fetchPermissions();
      } else {
        const err = await res.json().catch(() => ({ detail: 'Failed to save permission matrix' }));
        alert(err.detail || 'Failed to save permission matrix');
      }
    } catch {
      alert('Network error saving permissions');
    } finally {
      setSavingPermissions(false);
    }
  };

  // Expanded users in collapsed list
  const [expandedUsers, setExpandedUsers] = useState<Record<number, boolean>>({});
  const [expandedGroupBots, setExpandedGroupBots] = useState<Record<string, boolean>>({});
  
  // Customize modal states
  const [customizingBot, setCustomizingBot] = useState<any | null>(null);
  const [customizingOwnerId, setCustomizingOwnerId] = useState<number | null>(null);
  const [editBotName, setEditBotName] = useState('');
  const [editBotSymbol, setEditBotSymbol] = useState('');
  const [editBotExchange, setEditBotExchange] = useState('binance');
  const [editBotMarketType, setEditBotMarketType] = useState('futures');
  const [editBotMode, setEditBotMode] = useState('paper');
  const [editBotFunds, setEditBotFunds] = useState('');
  const [editBotRisk, setEditBotRisk] = useState('1.0');
  const [editBotRewardRatio, setEditBotRewardRatio] = useState(getDefaultRewardRatio('smc_holy_combo'));
  const [editBotLeverage, setEditBotLeverage] = useState('1');
  const [editBotStrategy, setEditBotStrategy] = useState('smc_holy_combo');
  const [editBotTimeframe, setEditBotTimeframe] = useState('1h');
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  // Additional Strategy Settings & Balance States
  const [editBotDirection, setEditBotDirection] = useState('both');
  const [editBotStopLossPct, setEditBotStopLossPct] = useState('');
  const [editBotTakeProfitRr, setEditBotTakeProfitRr] = useState('4.0');
  const [editBotMaxTradesPerDay, setEditBotMaxTradesPerDay] = useState('3');
  const [editBotMaxConcurrent, setEditBotMaxConcurrent] = useState('1');
  const [editBotMarginMode, setEditBotMarginMode] = useState('cross');
  const [editBotCompoundingEnabled, setEditBotCompoundingEnabled] = useState(false);
  const [editBotCompoundingReinvestPct, setEditBotCompoundingReinvestPct] = useState('50.0');
  const [editBotCompoundingCap, setEditBotCompoundingCap] = useState('');
  const [editBotCompoundingFrequency, setEditBotCompoundingFrequency] = useState('monthly');
  const [editBotCompoundingCustomDays, setEditBotCompoundingCustomDays] = useState('15');
  const [editBotAccountLossLimitUsd, setEditBotAccountLossLimitUsd] = useState('');

  const [modalBalance, setModalBalance] = useState<any>(null);
  const [modalBalanceLoading, setModalBalanceLoading] = useState(false);
  const [modalBalanceError, setModalBalanceError] = useState('');

  // Fetch impersonated user balance
  useEffect(() => {
    if (!accessToken || !customizingBot || customizingOwnerId === null) {
      setModalBalance(null);
      setModalBalanceError('');
      return;
    }

    let isSubscribed = true;
    const fetchBalance = async () => {
      setModalBalanceLoading(true);
      setModalBalanceError('');
      try {
        const exchange = editBotExchange.toLowerCase().trim();
        const mode = editBotMode.toLowerCase();
        const marketType = editBotMarketType.toLowerCase();

        const url = `${API}/api/v1/settings/deploy-balance?exchange=${exchange}&mode=${mode}&market_type=${marketType}`;
        const headers: any = {
          Authorization: `Bearer ${accessToken}`,
          'X-Impersonate-User-Id': String(customizingOwnerId),
        };

        const res = await fetch(url, { headers });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ detail: 'Failed to fetch balance' }));
          if (isSubscribed) {
            setModalBalanceError(err.detail || 'Failed to fetch balance');
            setModalBalance(null);
          }
        } else {
          const data = await res.json();
          if (isSubscribed) {
            setModalBalance(data);
          }
        }
      } catch (err: any) {
        if (isSubscribed) {
          setModalBalanceError(err.message || 'Error fetching balance');
          setModalBalance(null);
        }
      } finally {
        if (isSubscribed) {
          setModalBalanceLoading(false);
        }
      }
    };

    fetchBalance();

    return () => {
      isSubscribed = false;
    };
  }, [accessToken, customizingBot, customizingOwnerId, editBotExchange, editBotMode, editBotMarketType]);

  // Handle "View Workspace" — impersonate target user and go to their dashboard
  const handleViewWorkspace = (u: UserRow) => {
    const target: ImpersonatedUser = {
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role as 'USER' | 'ADMIN' | 'CEO' | 'CO_FOUNDER' | 'FOUNDER',
    };
    startImpersonating(target);
    router.push('/dashboard');
  };

  useEffect(() => {
    if (!isLoading && user && !canOpenAdmin) {
      router.replace('/dashboard');
    }
  }, [canOpenAdmin, user, isLoading, router]);

  const { data: stats, refetch: refetchStats } = useAdminFetch<Stats>(`${API}/api/v1/admin/stats`, accessToken);
  const { data: users, refetch: refetchUsers } = useAdminFetch<UserRow[]>(`${API}/api/v1/admin/users`, accessToken);
  const { data: usersBots, refetch: refetchUsersBots } = useAdminFetch<UserBots[]>(`${API}/api/v1/admin/users-bots`, accessToken);
  const { data: auditLogs, refetch: refetchAuditLogs } = useAdminFetch<AuditRow[]>(`${API}/api/v1/admin/audit-logs?limit=50`, accessToken);
  const { data: newsletterSubscribers, refetch: refetchNewsletterSubscribers } = useAdminFetch<any[]>(`${API}/api/v1/admin/newsletter-subscribers`, accessToken);

  // Auto-refresh data every 15 seconds
  useEffect(() => {
    const i = setInterval(() => {
      refetchStats();
      refetchUsers();
      refetchUsersBots();
      refetchAuditLogs();
      refetchNewsletterSubscribers();
    }, 15000);
    return () => clearInterval(i);
  }, [refetchStats, refetchUsers, refetchUsersBots, refetchAuditLogs, refetchNewsletterSubscribers]);

  const doAction = async (path: string, userId: number) => {
    if (!accessToken) return;
    setActionLoading(userId);
    try {
      const res = await fetch(`${API}/api/v1/admin/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Action failed');
      }
      refetchUsers();
      refetchStats();
    } catch { 
      alert('Network error executing user action');
    } finally {
      setActionLoading(null);
    }
  };

  const doDeleteUser = async (userId: number) => {
    if (!accessToken) return;
    setActionLoading(userId);
    try {
      const res = await fetch(`${API}/api/v1/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Cascading delete failed');
      } else {
        refetchUsers();
        refetchStats();
      }
    } catch (e: any) {
      alert(e.message || 'Delete operation encountered an error');
    } finally {
      setActionLoading(null);
    }
  };

  const doDeleteNewsletterSubscriber = async (subscriberId: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/newsletter-subscribers/${subscriberId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Delete failed');
      } else {
        refetchNewsletterSubscribers();
      }
    } catch (e: any) {
      alert(e.message || 'Delete operation encountered an error');
    }
  };

  const doChangeRole = async (userId: number, newRole: string) => {
    if (!accessToken) return;
    setActionLoading(userId);
    try {
      const res = await fetch(`${API}/api/v1/admin/users/${userId}/set-role?role=${newRole}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Role update failed');
      } else {
        refetchUsers();
      }
    } catch (e: any) {
      alert(e.message || 'Role change encountered an error');
    } finally {
      setActionLoading(null);
    }
  };

  const forceFullRefresh = () => {
    refetchStats();
    refetchUsers();
    refetchUsersBots();
    refetchAuditLogs();
  };

  // ── ADMIN BOT ACTION EVENT HANDLERS ───────────────────────────────────────
  const handleStartBot = async (botId: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/bots/${botId}/start`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to start bot');
      } else {
        refetchUsersBots();
        refetchStats();
      }
    } catch {
      alert('Network error starting bot');
    }
  };

  const handleStopBot = async (botId: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/bots/${botId}/stop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to stop bot');
      } else {
        refetchUsersBots();
        refetchStats();
      }
    } catch {
      alert('Network error stopping bot');
    }
  };

  const handleRestartBot = async (botId: number) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/bots/${botId}/restart`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to restart bot');
      } else {
        refetchUsersBots();
        alert('Bot restarted successfully!');
      }
    } catch {
      alert('Network error restarting bot');
    }
  };

  const handleResetBot = async (botId: number) => {
    if (!accessToken) return;
    if (!confirm('Are you sure you want to RESET this bot? This will stop the bot, clear its signal cache, and reset trades recovery history so it evaluates fresh signals from scratch.')) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/bots/${botId}/reset`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to reset bot');
      } else {
        refetchUsersBots();
        alert('Bot signal cache & history reset successfully!');
      }
    } catch {
      alert('Network error resetting bot');
    }
  };

  const handleDeleteBot = async (botId: number) => {
    if (!accessToken) return;
    if (!confirm('⚠️ WARNING: Permanently delete this bot configuration? This action cannot be undone.')) return;
    try {
      const res = await fetch(`${API}/api/v1/admin/bots/${botId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to delete bot');
      } else {
        refetchUsersBots();
        refetchStats();
      }
    } catch {
      alert('Network error deleting bot');
    }
  };

  const handleStopAllForUser = async (ub: UserBots) => {
    if (!accessToken) return;
    const runningBots = ub.bots.filter((b) => b.active || b.is_running);
    if (runningBots.length === 0) return;
    if (!confirm(`Are you sure you want to stop all ${runningBots.length} running bots for user ${ub.username}?`)) return;

    try {
      await Promise.all(
        runningBots.map(async (bot) => {
          await fetch(`${API}/api/v1/admin/bots/${bot.id}/stop`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}` },
          });
        })
      );
      refetchUsersBots();
      refetchStats();
      alert(`Successfully stopped all running bots for ${ub.username}.`);
    } catch {
      alert('Error stopping some or all bots');
    }
  };

  const handleStartGroup = async (groupBot: any) => {
    if (!accessToken) return;
    const inactiveBots = groupBot.bots.filter((b: any) => !b.active);
    if (inactiveBots.length === 0) return;

    try {
      await Promise.all(
        inactiveBots.map(async (b: any) => {
          await fetch(`${API}/api/v1/admin/bots/${b.id}/start`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}` },
          });
        })
      );
      refetchUsersBots();
      refetchStats();
    } catch {
      alert('Error starting group bots');
    }
  };

  const handleStopGroup = async (groupBot: any) => {
    if (!accessToken) return;
    const activeBots = groupBot.bots.filter((b: any) => b.active || b.is_running);
    if (activeBots.length === 0) return;

    try {
      await Promise.all(
        activeBots.map(async (b: any) => {
          await fetch(`${API}/api/v1/admin/bots/${b.id}/stop`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}` },
          });
        })
      );
      refetchUsersBots();
      refetchStats();
    } catch {
      alert('Error stopping group bots');
    }
  };

  const handleRestartGroup = async (groupBot: any) => {
    if (!accessToken) return;
    const botsToRestart = groupBot.bots;
    if (botsToRestart.length === 0) return;

    try {
      await Promise.all(
        botsToRestart.map(async (b: any) => {
          await fetch(`${API}/api/v1/admin/bots/${b.id}/restart`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}` },
          });
        })
      );
      refetchUsersBots();
      alert('Group restarted successfully!');
    } catch {
      alert('Error restarting some group bots');
    }
  };

  const handleDeleteGroup = async (groupBot: any) => {
    if (!accessToken) return;
    if (!confirm(`⚠️ WARNING: Permanently delete all ${groupBot.bots.length} bot configurations in this group? This action cannot be undone.`)) return;

    try {
      await Promise.all(
        groupBot.bots.map(async (b: any) => {
          await fetch(`${API}/api/v1/admin/bots/${b.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${accessToken}` },
          });
        })
      );
      refetchUsersBots();
      refetchStats();
      alert('Group deleted successfully!');
    } catch {
      alert('Error deleting some group bots');
    }
  };

  const openCustomizeModal = (bot: any, ownerId: number) => {
    setCustomizingBot(bot);
    setCustomizingOwnerId(ownerId);
    setEditBotName(bot.name);
    setEditBotSymbol(bot.isGroup ? '' : bot.symbol);
    setEditBotExchange(bot.exchange);
    setEditBotMarketType(bot.market_type);
    setEditBotMode(bot.mode);
    
    const s = bot.strategy_settings || {};
    setEditBotFunds(s.account_size !== undefined ? String(s.account_size) : '');
    setEditBotRisk(s.risk_pct !== undefined ? String(s.risk_pct) : '1.0');
    const strategyId = s.strategy_id || 'smc_holy_combo';
    const defaultRR = getDefaultRewardRatio(strategyId);
    setEditBotRewardRatio(s.reward_ratio !== undefined ? String(s.reward_ratio) : defaultRR);
    setEditBotLeverage(s.leverage !== undefined ? String(s.leverage) : '1');
    setEditBotStrategy(strategyId);
    setEditBotTimeframe(bot.timeframe || '1h');

    // Load new parameters
    setEditBotDirection(s.direction || 'both');
    setEditBotStopLossPct(s.stop_loss_pct !== undefined ? String(s.stop_loss_pct) : '');
    setEditBotTakeProfitRr(s.take_profit_rr !== undefined ? String(s.take_profit_rr) : (s.reward_ratio !== undefined ? String(s.reward_ratio) : defaultRR));
    setEditBotMaxTradesPerDay(s.max_trades_per_day !== undefined ? String(s.max_trades_per_day) : '');  // '' = unlimited
    setEditBotMaxConcurrent(s.max_concurrent !== undefined ? String(s.max_concurrent) : '1');
    setEditBotMarginMode(s.margin_mode || 'cross');
    setEditBotCompoundingEnabled(!!s.compounding_enabled);
    setEditBotCompoundingReinvestPct(s.compounding_reinvest_pct !== undefined ? String(s.compounding_reinvest_pct) : '50.0');
    setEditBotCompoundingCap(s.compounding_cap !== undefined ? String(s.compounding_cap) : '');
    setEditBotCompoundingFrequency(s.compounding_frequency || 'monthly');
    setEditBotCompoundingCustomDays(s.compounding_custom_days !== undefined ? String(s.compounding_custom_days) : '15');
    setEditBotAccountLossLimitUsd(s.account_loss_limit_usd !== undefined ? String(s.account_loss_limit_usd) : '');
  };

  const handleSaveCustomize = async () => {
    if (!accessToken || !customizingBot) return;
    setIsSavingCustom(true);
    try {
      if (customizingBot.isGroup) {
        let allSuccess = true;
        let errors: string[] = [];

        await Promise.all(
          customizingBot.bots.map(async (b: any) => {
            const payload = {
              name: editBotName,
              symbol: b.symbol.toUpperCase(),
              exchange: editBotExchange.toLowerCase(),
              mode: editBotMode,
              market_type: editBotMarketType,
              strategy_settings: {
                ...b.strategy_settings,
                account_size: editBotFunds,
                risk_pct: editBotRisk,
                reward_ratio: editBotRewardRatio,
                leverage: editBotLeverage,
                strategy_id: editBotStrategy,
                strategy_ids: [editBotStrategy],
                direction: editBotMarketType === 'spot' ? 'long' : editBotDirection,
                market_type: editBotMarketType,
                exchange: editBotExchange.toLowerCase(),
                stop_loss_pct: editBotStopLossPct ? parseFloat(editBotStopLossPct) : undefined,
                take_profit_rr: parseFloat(editBotTakeProfitRr) || parseFloat(editBotRewardRatio) || parseFloat(getDefaultRewardRatio(editBotStrategy)),
                max_trades_per_day: (editBotMaxTradesPerDay === '' || editBotMaxTradesPerDay === '0') ? 0 : (parseInt(editBotMaxTradesPerDay, 10) || 0),
                max_concurrent: parseInt(editBotMaxConcurrent, 10) || 1,
                margin_mode: editBotMarginMode,
                compounding_enabled: editBotCompoundingEnabled,
                compounding_frequency: editBotCompoundingFrequency,
                compounding_reinvest_pct: parseFloat(editBotCompoundingReinvestPct) || 50.0,
                compounding_custom_days: parseInt(editBotCompoundingCustomDays, 10) || 15,
                compounding_cap: editBotCompoundingCap ? parseFloat(editBotCompoundingCap) : undefined,
                account_loss_limit_usd: editBotAccountLossLimitUsd ? parseFloat(editBotAccountLossLimitUsd) : undefined,
              }
            };

            try {
              const res = await fetch(`${API}/api/v1/admin/bots/${b.id}/customize`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify(payload),
              });
              if (!res.ok) {
                allSuccess = false;
                const err = await res.json().catch(() => ({}));
                errors.push(`Bot #${b.id} (${b.symbol}): ${err.detail || 'Failed'}`);
              }
            } catch {
              allSuccess = false;
              errors.push(`Bot #${b.id} (${b.symbol}): Network error`);
            }
          })
        );

        if (allSuccess) {
          alert('Group settings customized successfully! All bots in group updated and restarted.');
        } else {
          alert(`Some updates failed:\n${errors.join('\n')}`);
        }
        setCustomizingBot(null);
        refetchUsersBots();
        return;
      }

      const payload = {
        name: editBotName,
        symbol: editBotSymbol.toUpperCase().replace(/\//g, ''),
        exchange: editBotExchange.toLowerCase(),
        mode: editBotMode,
        market_type: editBotMarketType,
        strategy_settings: {
          ...customizingBot.strategy_settings,
          account_size: editBotFunds,
          risk_pct: editBotRisk,
          reward_ratio: editBotRewardRatio,
          leverage: editBotLeverage,
          strategy_id: editBotStrategy,
          strategy_ids: [editBotStrategy],
          direction: editBotMarketType === 'spot' ? 'long' : editBotDirection,
          market_type: editBotMarketType,
          exchange: editBotExchange.toLowerCase(),
          stop_loss_pct: editBotStopLossPct ? parseFloat(editBotStopLossPct) : undefined,
          take_profit_rr: parseFloat(editBotTakeProfitRr) || parseFloat(editBotRewardRatio) || parseFloat(getDefaultRewardRatio(editBotStrategy)),
          max_trades_per_day: (editBotMaxTradesPerDay === '' || editBotMaxTradesPerDay === '0') ? 0 : (parseInt(editBotMaxTradesPerDay, 10) || 0),
          max_concurrent: parseInt(editBotMaxConcurrent, 10) || 1,
          margin_mode: editBotMarginMode,
          compounding_enabled: editBotCompoundingEnabled,
          compounding_frequency: editBotCompoundingFrequency,
          compounding_reinvest_pct: parseFloat(editBotCompoundingReinvestPct) || 50.0,
          compounding_custom_days: parseInt(editBotCompoundingCustomDays, 10) || 15,
          compounding_cap: editBotCompoundingCap ? parseFloat(editBotCompoundingCap) : undefined,
          account_loss_limit_usd: editBotAccountLossLimitUsd ? parseFloat(editBotAccountLossLimitUsd) : undefined,
        }
      };

      const res = await fetch(`${API}/api/v1/admin/bots/${customizingBot.id}/customize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Failed to save customizations');
      } else {
        const data = await res.json();
        if (data.restart_success === false) {
          alert(`Settings saved, but failed to restart bot: ${data.restart_error}`);
        } else {
          alert('Settings customized successfully! User notified, and bot restarted with new parameters.');
        }
        setCustomizingBot(null);
        refetchUsersBots();
      }
    } catch {
      alert('Network error saving customizations');
    } finally {
      setIsSavingCustom(false);
    }
  };

  if (isLoading || !user || !canOpenAdmin) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 16, fontFamily: 'var(--font-display), sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="pulse-dot" style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 10px var(--accent-glow)' }} />
          <span>Authenticating Admin Core Control Panel...</span>
        </div>
      </div>
    );
  }

  const tabStyle = (t: Tab): React.CSSProperties => ({
    padding: '12px 24px',
    borderRadius: 12,
    border: `1px solid ${tab === t ? 'var(--accent)' : 'var(--border-color)'}`,
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 700,
    background: tab === t ? 'var(--accent-dim)' : 'var(--bg-input)',
    color: tab === t ? 'var(--accent)' : 'var(--text-secondary)',
    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: tab === t ? '0 4px 15px var(--accent-glow)' : 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  });

  const statCard = (label: string, value: number | string, color: string, icon: React.ReactNode, gradient: string) => (
    <div 
      className="admin-stat-card"
      style={{
        background: 'var(--bg-card)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid var(--border-color)',
        borderRadius: 18, 
        padding: '24px', 
        flex: '1 1 220px',
        position: 'relative', 
        overflow: 'hidden',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        boxShadow: 'var(--shadow)',
      }}
    >
      <div style={{
        position: 'absolute', top: '-30%', right: '-30%', width: 140, height: 140,
        background: gradient, borderRadius: '50%', filter: 'blur(45px)', opacity: 0.28,
        pointerEvents: 'none'
      }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{label}</span>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: 'var(--bg-input)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16, border: '1px solid var(--border-color)',
          color: color,
        }}>{icon}</div>
      </div>
      <div style={{ 
        fontSize: 34, fontWeight: 900, 
        background: `linear-gradient(135deg, #ffffff 40%, ${color} 100%)`,
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-mono), monospace',
        letterSpacing: '-0.03em'
      }}>{value}</div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontFamily: 'var(--font-display), sans-serif', padding: '0 0 40px 0' }}>
      
      {/* Dynamic Animated Glow Effect on Top */}
      <div style={{
        position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: '80%', height: 2,
        background: 'linear-gradient(90deg, transparent, var(--accent-glow), transparent)',
        filter: 'blur(3px)',
        zIndex: 1
      }} />

      {/* Header Container */}
      <div style={{ 
        background: 'var(--bg-secondary)', 
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--border-color)', 
        padding: '24px 32px', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 20
      }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 900, margin: 0, color: 'var(--text-bright)', letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ 
              background: user.role === 'FOUNDER' ? 'linear-gradient(135deg, #ec4899, #8b5cf6)' : 'linear-gradient(135deg, #fbbf24, #d97706)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              fontSize: 26,
              lineHeight: 1
            }}>👑</span> 
            <span>
              {user.role === 'FOUNDER' 
                ? 'Founder Command Core' 
                : user.role === 'CEO' 
                  ? 'CEO Core Command' 
                  : 'Admin Control Panel'}
            </span>
          </h1>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '6px 0 0', fontWeight: 500 }}>
            Platform Governance · Multi-User Authorization Core · Active Operator: <strong style={{ color: 'var(--accent)' }}>{user.username}</strong>
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button 
            onClick={forceFullRefresh}
            style={{
              padding: '10px 16px', borderRadius: 10, background: 'var(--bg-input)',
              color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700, border: '1px solid var(--border-color)',
              cursor: 'pointer', transition: 'all 0.2s', display: 'inline-flex', alignItems: 'center', gap: 8,
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-color)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
          >
            <RefreshCw size={14} /> Refresh Panel
          </button>
          <a href="/dashboard" style={{
            padding: '10px 20px', borderRadius: 10, background: 'var(--accent)',
            color: 'var(--bg-primary)', fontSize: 12, fontWeight: 800, textDecoration: 'none', border: '1.5px solid var(--accent)',
            transition: 'all 0.2s', display: 'inline-flex', alignItems: 'center', gap: 8,
            boxShadow: '0 4px 15px var(--accent-glow)'
          }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-primary)'; e.currentTarget.style.color = 'var(--accent)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--accent)'; e.currentTarget.style.color = 'var(--bg-primary)'; }}
          >
            ← Back to App
          </a>
        </div>
      </div>

      <div style={{ padding: '32px', maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 28 }}>

        {/* System Status Indicators Bar */}
        <div style={{
          background: 'var(--bg-secondary)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid var(--border-color)',
          borderRadius: 16,
          padding: '16px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
          boxShadow: 'var(--shadow)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.15em', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Cpu size={12} style={{ color: 'var(--profit)' }} /> Realtime Engine Health:
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--profit-dim)', border: '1px solid rgba(34, 197, 94, 0.2)', padding: '4px 12px', borderRadius: 20 }}>
              <span className="pulse-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--profit)', display: 'inline-block', boxShadow: '0 0 10px var(--profit)' }} />
              <span style={{ fontSize: 10, color: 'var(--profit)', fontWeight: 900, letterSpacing: '0.05em' }}>SECURED & ONLINE</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <Globe size={13} style={{ color: 'var(--accent)' }} />
              <span style={{ color: 'var(--text-secondary)' }}>Proxy Gateway: <strong style={{ color: 'var(--text-primary)' }}>Port 3004</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <Terminal size={13} style={{ color: '#8b5cf6' }} />
              <span style={{ color: 'var(--text-secondary)' }}>FastAPI Engine: <strong style={{ color: 'var(--text-primary)' }}>Port 8080</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <Layers size={13} style={{ color: '#0ea5e9' }} />
              <span style={{ color: 'var(--text-secondary)' }}>SMC Core Analyzer: <strong style={{ color: 'var(--text-primary)' }}>Online</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <Activity size={13} style={{ color: '#ec4899' }} />
              <span style={{ color: 'var(--text-secondary)' }}>Live Price Feed: <strong style={{ color: 'var(--text-primary)' }}>Active</strong></span>
            </div>
          </div>
        </div>

        {/* Custom Responsive Tab Navigation */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', borderBottom: '1px solid var(--border-color)', paddingBottom: 18 }}>
          {(['overview', 'users', 'bots', 'audit', 'permissions', 'syncer', 'newsletter'] as Tab[]).map(t => {
            const pendingCount = t === 'users' && users ? users.filter(u => !u.is_active).length : 0;
            return (
              <button key={t} onClick={() => setTab(t)} style={tabStyle(t)}>
                {t === 'overview' && <Activity size={16} />}
                {t === 'users' && <Users size={16} />}
                {t === 'bots' && <Bot size={16} />}
                {t === 'audit' && <Shield size={16} />}
                {t === 'permissions' && <Shield size={16} style={{ color: 'var(--accent)' }} />}
                {t === 'syncer' && <Database size={16} />}
                {t === 'newsletter' && <Mail size={16} />}
                
                {t === 'overview' && 'System Overview'}
                {t === 'users' && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>User Management</span>
                    {pendingCount > 0 && (
                      <span style={{
                        background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                        color: '#ffffff',
                        fontSize: 10,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        fontWeight: 900,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 0 8px rgba(239, 68, 68, 0.4)',
                        marginLeft: 4,
                      }}>
                        {pendingCount}
                      </span>
                    )}
                  </span>
                )}
                {t === 'bots' && 'Active Deployed Bots'}
                {t === 'audit' && 'System Audit Trail'}
                {t === 'permissions' && 'Workspace Permissions'}
                {t === 'syncer' && 'Candle Warehouse'}
                {t === 'newsletter' && 'Newsletter Subscribers'}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              {statCard('Total Users', stats?.total_users ?? '…', '#3b82f6', <Users size={18} />, 'radial-gradient(circle, #3b82f6 0%, transparent 80%)')}
              {statCard('Online Now', stats?.online_users ?? '…', '#10b981', <Activity size={18} />, 'radial-gradient(circle, #10b981 0%, transparent 80%)')}
              {statCard('Active Deployed Bots', stats?.active_bots_running ?? '…', '#f59e0b', <Bot size={18} />, 'radial-gradient(circle, #f59e0b 0%, transparent 80%)')}
              {statCard('Live Browser Sessions', stats?.active_sessions ?? '…', '#a78bfa', <Lock size={18} />, 'radial-gradient(circle, #a78bfa 0%, transparent 80%)')}
              {statCard('Trades Executed', stats?.total_trades ?? '…', '#14b8a6', <Layers size={18} />, 'radial-gradient(circle, #14b8a6 0%, transparent 80%)')}
            </div>

            {/* 👑 Realtime Governance Console & Log Streamer */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 20,
            }} className="dashboard-layout-container">
              {/* Left Column: Governance & System Metrics */}
              <div className="dashboard-widget-item widget-span-6" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="card" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18, background: 'var(--bg-card)', height: '100%' }}>
                  <h3 style={{ fontSize: 13, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.12em', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Cpu size={16} style={{ color: 'var(--accent)' }} /> Engine Control & Metrics Console
                  </h3>
                  
                  {/* Realtime Performance progress bars */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '16px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                      <span>Core CPU Load ({cpuCores} Cores)</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-bright)' }}>{cpuLoad}%</span>
                    </div>
                    <div style={{ width: '100%', height: 6, background: 'var(--border-color)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${cpuLoad}%`, height: '100%', background: cpuLoad > 75 ? 'var(--loss)' : 'var(--profit)', transition: 'width 1s ease' }} />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginTop: 4 }}>
                      <span>RAM Allocation</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-bright)' }}>{memUsage} GB / {memTotal} GB</span>
                    </div>
                    <div style={{ width: '100%', height: 6, background: 'var(--border-color)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${(memUsage / memTotal) * 100}%`, height: '100%', background: 'var(--accent)', transition: 'width 1s ease' }} />
                    </div>

                    {/* Diagnostic Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 8, borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
                      <div>
                        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>API Ping</div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--profit)', fontFamily: 'var(--font-mono)' }}>{apiLatency}ms</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>DB Conn Pool</div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>{dbPoolActive}/20 Active</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>WS Streams</div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>{wsStreamsCount} Active</div>
                      </div>
                    </div>
                  </div>

                  {/* Governance buttons */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto' }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        onClick={handleGlobalStopAll}
                        disabled={globalStopping}
                        style={{
                          flex: '1 1 110px', padding: '12px 14px', borderRadius: 10,
                          background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.3)',
                          color: 'var(--loss)', fontSize: 11, fontWeight: 800, cursor: 'pointer',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.16)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)'}
                      >
                        <StopCircle size={14} /> Emergency Pause
                      </button>
                      <button
                        onClick={handleGlobalRestartAll}
                        disabled={globalRestarting}
                        style={{
                          flex: '1 1 110px', padding: '12px 14px', borderRadius: 10,
                          background: 'rgba(34, 197, 94, 0.08)', border: '1px solid rgba(34, 197, 94, 0.3)',
                          color: 'var(--profit)', fontSize: 11, fontWeight: 800, cursor: 'pointer',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(34, 197, 94, 0.16)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(34, 197, 94, 0.08)'}
                      >
                        <RefreshCw size={13} /> Global Re-sync
                      </button>
                      {canUseMemoryTools && (
                        <div style={{ flex: '1 1 140px', display: 'flex', gap: 6 }}>
                          <button
                            onClick={handleMemoryReduction}
                            disabled={reducingRam}
                            style={{
                              flex: 1, padding: '12px 14px', borderRadius: 10,
                              background: 'rgba(14, 165, 233, 0.08)', border: '1px solid rgba(14, 165, 233, 0.3)',
                              color: 'var(--accent)', fontSize: 11, fontWeight: 800,
                              cursor: reducingRam ? 'not-allowed' : 'pointer',
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s'
                            }}
                            onMouseEnter={e => { if (!reducingRam) e.currentTarget.style.background = 'rgba(14, 165, 233, 0.16)'; }}
                            onMouseLeave={e => e.currentTarget.style.background = 'rgba(14, 165, 233, 0.08)'}
                            title="Run RAM reduction now"
                          >
                            {reducingRam ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Zap size={14} />}
                            {reducingRam ? 'Cleaning...' : 'RAM Reduct'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowRamModal(true)}
                            style={{
                              width: 42, padding: 0, borderRadius: 10,
                              background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                              color: 'var(--text-secondary)', cursor: 'pointer',
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                            }}
                            title="RAM reduction settings"
                          >
                            <Settings size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {governanceMsg && (
                      <div style={{
                        padding: '10px 14px', borderRadius: 8,
                        background: governanceMsg.startsWith('✓') ? 'var(--profit-dim)' : 'var(--loss-dim)',
                        border: `1px solid ${governanceMsg.startsWith('✓') ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
                        color: governanceMsg.startsWith('✓') ? 'var(--profit)' : 'var(--loss)',
                        fontSize: 11, fontWeight: 700, textAlign: 'center'
                      }}>
                        {governanceMsg}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Operations Log Stream */}
              <div className="dashboard-widget-item widget-span-6" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="card" style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--bg-card)', height: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <h3 style={{ fontSize: 13, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.12em', display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Terminal size={16} style={{ color: '#8b5cf6' }} /> Live Operations Log Stream
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="pulse-dot" style={{
                        width: 6,
                        height: 6,
                        background: logStreamConnected ? '#22c55e' : '#f59e0b',
                        boxShadow: `0 0 8px ${logStreamConnected ? '#22c55e' : '#f59e0b'}`
                      }} />
                      <span style={{ fontSize: 9, color: logStreamConnected ? 'var(--profit)' : '#f59e0b', fontWeight: 800, letterSpacing: '0.06em' }}>
                        {logStreamConnected ? 'SSE LIVE' : 'RECONNECTING'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLogsPaused(prev => !prev)}
                        style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid var(--border-color)', background: logsPaused ? 'rgba(251,191,36,0.12)' : 'var(--bg-input)', color: logsPaused ? '#fbbf24' : 'var(--text-secondary)', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}
                      >
                        {logsPaused ? 'Resume' : 'Pause'}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Lines</div>
                      <div style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>{simulatedLogs.length}</div>
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Errors</div>
                      <div style={{ fontSize: 14, fontWeight: 900, color: logStats.errors ? '#f87171' : 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>{logStats.errors}</div>
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Warnings</div>
                      <div style={{ fontSize: 14, fontWeight: 900, color: logStats.warns ? '#fbbf24' : 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>{logStats.warns}</div>
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Last Event</div>
                      <div style={{ fontSize: 12, fontWeight: 900, color: 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>{lastLogAt || '--'}</div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 130px 145px auto', gap: 8, alignItems: 'center' }}>
                    <input
                      value={logSearch}
                      onChange={e => setLogSearch(e.target.value)}
                      placeholder="Search live logs..."
                      style={{ ...inputStyle, height: 34, fontFamily: 'var(--font-mono), monospace' }}
                    />
                    <select value={logLevelFilter} onChange={e => setLogLevelFilter(e.target.value as LogLevel)} style={{ ...inputStyle, height: 34 }}>
                      {(['ALL', 'ERROR', 'WARN', 'INFO', 'DEBUG'] as LogLevel[]).map(level => (
                        <option key={level} value={level}>{level}</option>
                      ))}
                    </select>
                    <select value={logSourceFilter} onChange={e => setLogSourceFilter(e.target.value)} style={{ ...inputStyle, height: 34 }}>
                      {logSources.map(source => (
                        <option key={source} value={source}>{source}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAutoScrollLogs(prev => !prev)}
                      style={{ height: 34, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: autoScrollLogs ? 'rgba(16,185,129,0.12)' : 'var(--bg-input)', color: autoScrollLogs ? 'var(--profit)' : 'var(--text-secondary)', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}
                    >
                      Auto-scroll
                    </button>
                  </div>

                  {/* Terminal Window */}
                  <div 
                    ref={el => {
                      logTerminalRef.current = el;
                      if (el && autoScrollLogsRef.current) el.scrollTop = el.scrollHeight;
                    }}
                    style={{
                      flex: 1,
                      minHeight: 210,
                      maxHeight: 280,
                      background: '#09090b',
                      border: '1px solid #27272a',
                      borderRadius: 12,
                      padding: '16px',
                      fontFamily: 'var(--font-mono), monospace',
                      fontSize: 10,
                      color: '#a1a1aa',
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.8)'
                    }}
                  >
                    {visibleLogs.map((log, idx) => {
                      let color = '#a1a1aa';
                      if (log.includes('INFO')) color = '#38bdf8'; // sky blue info
                      if (log.includes('DEBUG')) color = '#a78bfa'; // purple debug
                      if (log.includes('WARNING') || log.includes('WARN')) color = '#fbbf24'; // amber warning
                      if (log.includes('ERROR')) color = '#f87171'; // red error

                      return (
                        <div key={idx} style={{ color, whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>
                          {log}
                        </div>
                      );
                    })}
                    {visibleLogs.length === 0 && (
                      <div style={{ color: 'var(--text-muted)', fontSize: 11, padding: 8 }}>
                        No log lines match the current filters.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CEO Activation Quick-Action Grid card */}
            {users && users.filter(u => !u.is_active).length > 0 && (
              <div style={{
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.05) 0%, rgba(239, 68, 68, 0.03) 100%)',
                border: '1px solid rgba(245, 158, 11, 0.2)',
                borderRadius: 18,
                padding: '24px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                boxShadow: '0 10px 40px rgba(0,0,0,0.4)',
              }}>
                <h3 style={{ fontSize: 14, fontWeight: 900, margin: 0, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <AlertTriangle size={18} /> Pending Accounts Awaiting CEO Approval ({users.filter(u => !u.is_active).length})
                </h3>
                <p style={{ fontSize: 12, color: '#b8c9e8', margin: 0, fontWeight: 500, lineHeight: 1.5 }}>
                  The following users have registered and are locked from platform access. Click "Approve Account" to enable database roles and notify them immediately via email.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 6 }}>
                  {users.filter(u => !u.is_active).map(u => (
                    <div key={u.id} style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '16px 20px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 14,
                      flexWrap: 'wrap',
                      gap: 12,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{
                          width: 38,
                          height: 38,
                          borderRadius: `${u.avatar_radius !== undefined ? u.avatar_radius : 50}%`,
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-input)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                          position: 'relative',
                          flexShrink: 0,
                          boxShadow: '0 0 8px var(--accent-glow)',
                        }}>
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt={u.username}
                              draggable={false}
                              style={{
                                position: 'absolute',
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                transform: `translate(${(u.avatar_x || 0) * (38 / 150)}px, ${(u.avatar_y || 0) * (38 / 150)}px) scale(${u.avatar_zoom || 1.0}) rotate(${u.avatar_rotate || 0}deg)`,
                                filter: `brightness(${u.avatar_brightness !== undefined ? u.avatar_brightness : 1.0}) contrast(${u.avatar_contrast !== undefined ? u.avatar_contrast : 1.0}) grayscale(${u.avatar_grayscale !== undefined ? u.avatar_grayscale : 0.0})`,
                                pointerEvents: 'none',
                                userSelect: 'none',
                              }}
                            />
                          ) : (
                            <span style={{ fontSize: 13, fontWeight: 900, color: 'var(--accent)' }}>
                              {u.username.substring(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-bright)' }}>{u.username}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>{u.email} · Account ID: #{u.id}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button
                          onClick={() => doAction(`users/${u.id}/activate`, u.id)}
                          disabled={actionLoading === u.id}
                          style={{
                            fontSize: 12, padding: '8px 18px', borderRadius: 8,
                            border: '1px solid rgba(34,197,94,0.3)',
                            cursor: 'pointer', background: 'rgba(34,197,94,0.08)',
                            color: '#22c55e', fontWeight: 800,
                            boxShadow: '0 2px 10px rgba(34,197,94,0.05)', transition: 'all 0.2s'
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(34,197,94,0.2)'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'rgba(34,197,94,0.08)'; }}
                        >
                          {actionLoading === u.id ? 'Activating...' : '🟢 Approve Account'}
                        </button>
                        <button
                          onClick={() => { if(confirm(`Confirm cascading deletion of "${u.username}" (ID: ${u.id})? This action is permanent.`)) doDeleteUser(u.id); }}
                          disabled={actionLoading === u.id}
                          style={{
                            fontSize: 12, padding: '8px 18px', borderRadius: 8,
                            border: '1px solid rgba(239,68,68,0.3)',
                            cursor: 'pointer', background: 'rgba(239,68,68,0.08)',
                            color: '#f87171', fontWeight: 800,
                            transition: 'all 0.2s'
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Sessions Overview */}
            <div style={{ 
              background: 'var(--bg-card)', 
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid var(--border-color)', 
              borderRadius: 18, padding: 24,
              boxShadow: 'var(--shadow)'
            }}>
              <h3 style={{ fontSize: 13, fontWeight: 900, margin: '0 0 20px', color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.12em', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--profit)', boxShadow: '0 0 8px var(--profit)' }} /> Active Operator Sessions
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {(users || []).filter(u => u.is_online).map(u => (
                  <div key={u.id} style={{ 
                    display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', 
                    background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', 
                    borderRadius: 12, boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.02)'
                  }}>
                    <span style={{ fontSize: 14 }}>🟢</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-bright)' }}>{u.username}</span>
                    <span style={{ fontSize: 9, padding: '2px 8px', borderRadius: 4, background: ROLE_COLORS[u.role] || 'rgba(255,255,255,0.08)', color: ROLE_TEXT[u.role] || '#fff', fontWeight: 900 }}>{u.role}</span>
                  </div>
                ))}
                {(users || []).filter(u => u.is_online).length === 0 && (
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>No online sessions active on server right now.</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* USERS TAB */}
        {tab === 'users' && (
          <div style={{ 
            background: 'var(--bg-card)', 
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid var(--border-color)', 
            borderRadius: 18, overflow: 'hidden',
            boxShadow: 'var(--shadow)'
          }}>
            <div style={{ padding: '24px 28px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: 14, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>All Registered Accounts ({users?.length ?? 0})</h3>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 800 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                    {['ID', 'User Profile', 'Email Address', 'Security Role', 'Activity Status', 'Last Activity', 'Governance Tools'].map(h => (
                      <th key={h} style={{ padding: '16px 20px', textAlign: 'left', fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(users || []).map(u => (
                    <tr key={u.id} style={{ borderBottom: '1px solid var(--border-color)', transition: 'background 0.2s' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                      <td style={{ padding: '16px 20px', fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono), monospace' }}>#{u.id}</td>
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: u.is_online ? 'var(--profit)' : 'var(--border-color)', flexShrink: 0, boxShadow: u.is_online ? '0 0 8px var(--profit)' : 'none' }} />
                          
                          {/* Mini Avatar */}
                          <div style={{
                            width: 26,
                            height: 26,
                            borderRadius: `${u.avatar_radius !== undefined ? u.avatar_radius : 50}%`,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            position: 'relative',
                            flexShrink: 0,
                          }}>
                            {u.avatar ? (
                              <img
                                src={u.avatar}
                                alt={u.username}
                                draggable={false}
                                style={{
                                  position: 'absolute',
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'cover',
                                  transform: `translate(${(u.avatar_x || 0) * (26 / 150)}px, ${(u.avatar_y || 0) * (26 / 150)}px) scale(${u.avatar_zoom || 1.0}) rotate(${u.avatar_rotate || 0}deg)`,
                                  filter: `brightness(${u.avatar_brightness !== undefined ? u.avatar_brightness : 1.0}) contrast(${u.avatar_contrast !== undefined ? u.avatar_contrast : 1.0}) grayscale(${u.avatar_grayscale !== undefined ? u.avatar_grayscale : 0.0})`,
                                  pointerEvents: 'none',
                                  userSelect: 'none',
                                }}
                              />
                            ) : (
                              <span style={{ fontSize: 9, fontWeight: 900, color: 'var(--text-muted)' }}>
                                {u.username.substring(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          
                          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-bright)' }}>{u.username}</span>
                        </div>
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: 12, color: 'var(--text-secondary)' }}>{u.email}</td>
                      <td style={{ padding: '16px 20px' }}>
                        <span style={{ fontSize: 9, padding: '4px 9px', borderRadius: 6, background: ROLE_COLORS[u.role] || 'rgba(255,255,255,0.08)', color: ROLE_TEXT[u.role] || '#fff', fontWeight: 900, border: '1px solid var(--border-color)' }}>{u.role}</span>
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        {!u.is_active ? (
                          <span style={{ fontSize: 9, padding: '3px 8px', borderRadius: 5, background: 'rgba(245,158,11,0.08)', color: '#f59e0b', fontWeight: 900, border: '1px solid rgba(245,158,11,0.2)' }}>
                            PENDING APPROVAL
                          </span>
                        ) : (
                          <span style={{ fontSize: 11, fontWeight: 900, color: u.is_online ? 'var(--profit)' : 'var(--text-muted)' }}>
                            {u.is_online ? 'ONLINE' : 'OFFLINE'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono), monospace' }}>
                        {u.last_seen ? new Date(u.last_seen).toLocaleString() : '—'}
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                          
                          {/* View Workspace — available for all non-self users */}
                          {u.id !== user.id && (
                            <button
                              onClick={() => handleViewWorkspace(u)}
                              style={{
                                fontSize: 11, padding: '6px 14px', borderRadius: 8, border: '1px solid var(--accent-glow)',
                                cursor: 'pointer', background: 'var(--accent-dim)',
                                color: 'var(--accent)', fontWeight: 800, transition: 'all 0.2s',
                                display: 'inline-flex', alignItems: 'center', gap: 6
                              }}
                              onMouseEnter={e => { e.currentTarget.style.background = 'var(--accent)'; e.currentTarget.style.color = 'var(--bg-primary)'; }}
                              onMouseLeave={e => { e.currentTarget.style.background = 'var(--accent-dim)'; e.currentTarget.style.color = 'var(--accent)'; }}
                            >
                              <Eye size={12} /> View Workspace
                            </button>
                          )}

                          {/* Suspend / Activate / Delete / Set-Role — Enforced via dynamic weights hierarchy */}
                          {canManageUser(u.role, u.id) && (
                            <>
                              {u.is_active ? (
                                <button onClick={() => doAction(`users/${u.id}/suspend`, u.id)} disabled={actionLoading === u.id}
                                  style={{ 
                                    fontSize: 11, padding: '6px 14px', borderRadius: 8, 
                                    border: '1px solid rgba(239,68,68,0.3)', cursor: 'pointer', 
                                    background: 'rgba(239,68,68,0.06)', color: '#ef4444', fontWeight: 800,
                                    transition: 'all 0.2s'
                                  }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.06)'; }}
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button onClick={() => doAction(`users/${u.id}/activate`, u.id)} disabled={actionLoading === u.id}
                                  style={{
                                    fontSize: 11, padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(34,197,94,0.4)',
                                    cursor: 'pointer', background: 'rgba(34,197,94,0.06)', color: '#22c55e', fontWeight: 800,
                                    transition: 'all 0.2s'
                                  }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(34,197,94,0.2)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(34,197,94,0.06)'; }}
                                >
                                  🟢 Approve Account
                                </button>
                              )}

                              {/* Cascading user permanent deletion */}
                              <button 
                                onClick={() => { if(confirm(`⚠️ WARNING: Permanently delete user "${u.username}"? This will delete all associated bots, trades, and audit sessions.`)) doDeleteUser(u.id); }} 
                                disabled={actionLoading === u.id}
                                style={{
                                  fontSize: 11, padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.4)',
                                  cursor: 'pointer', background: 'rgba(239,68,68,0.06)', color: '#f87171', fontWeight: 800, transition: 'all 0.2s',
                                  display: 'inline-flex', alignItems: 'center', gap: 6
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = '#ef4444'; e.currentTarget.style.color = '#ffffff'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.06)'; e.currentTarget.style.color = '#f87171'; }}
                              >
                                <Trash2 size={12} /> Delete
                              </button>

                              {/* Dynamic role change selector */}
                              <select
                                value={u.role}
                                onChange={(e) => doChangeRole(u.id, e.target.value)}
                                disabled={actionLoading === u.id}
                                style={{
                                  fontSize: 11, padding: '5px 10px', borderRadius: 8,
                                  background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                                  color: 'var(--text-primary)', fontWeight: 700, cursor: 'pointer', outline: 'none'
                                }}
                              >
                                {Array.from(new Set([u.role, ...getAssignableRoles()])).map(r => (
                                  <option key={r} value={r}>{r}</option>
                                ))}
                              </select>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BOTS TAB */}
        {tab === 'bots' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Header Description Info card */}
            <div style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              padding: '16px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-bright)', letterSpacing: '0.05em' }}>
                COIN MATRIX USER BOTS PERSISTENT LEDGER
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Click on any user below to expand and manage their active bots dynamically
              </span>
            </div>

            {usersBots && usersBots.map((ub) => {
              const isExpanded = !!expandedUsers[ub.user_id];
              const pnlColor = ub.cumulative_pnl > 0 ? 'var(--profit)' : ub.cumulative_pnl < 0 ? 'var(--loss)' : 'var(--text-secondary)';
              const pnlSign = ub.cumulative_pnl > 0 ? '+' : '';

              return (
                <div
                  key={ub.user_id}
                  style={{
                    background: 'var(--bg-card)',
                    border: `1.5px solid ${isExpanded ? 'var(--accent)' : 'var(--border-color)'}`,
                    borderRadius: 16,
                    overflow: 'hidden',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: isExpanded ? '0 10px 30px var(--accent-glow)' : 'var(--shadow)',
                  }}
                >
                  {/* Collapsed Header Accordion Trigger */}
                  <div
                    onClick={() => setExpandedUsers(prev => ({ ...prev, [ub.user_id]: !prev[ub.user_id] }))}
                    style={{
                      padding: '20px 24px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 16,
                      background: isExpanded ? 'rgba(99, 102, 241, 0.03)' : 'transparent',
                      borderBottom: isExpanded ? '1px solid var(--border-color)' : 'none',
                      userSelect: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{
                        width: 40,
                        height: 40,
                        borderRadius: `${ub.avatar_radius !== undefined ? ub.avatar_radius : 50}%`,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        position: 'relative',
                        flexShrink: 0,
                        boxShadow: ub.is_online ? '0 0 10px var(--profit-glow)' : 'none'
                      }}>
                        {ub.avatar ? (
                          <img
                            src={ub.avatar}
                            alt={ub.username}
                            draggable={false}
                            style={{
                              position: 'absolute',
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              transform: `translate(${(ub.avatar_x || 0) * (40 / 150)}px, ${(ub.avatar_y || 0) * (40 / 150)}px) scale(${ub.avatar_zoom || 1.0}) rotate(${ub.avatar_rotate || 0}deg)`,
                              filter: `brightness(${ub.avatar_brightness !== undefined ? ub.avatar_brightness : 1.0}) contrast(${ub.avatar_contrast !== undefined ? ub.avatar_contrast : 1.0}) grayscale(${ub.avatar_grayscale !== undefined ? ub.avatar_grayscale : 0.0})`,
                              pointerEvents: 'none',
                              userSelect: 'none',
                            }}
                          />
                        ) : (
                          <span style={{ fontSize: 13, fontWeight: 900, color: 'var(--accent)' }}>
                            {ub.username.substring(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-bright)' }}>{ub.username}</span>
                          <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: ub.is_online ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.05)', color: ub.is_online ? 'var(--profit)' : 'var(--text-muted)', fontWeight: 900 }}>
                            {ub.is_online ? 'ONLINE' : 'OFFLINE'}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{ub.email}</div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                      {ub.user_id === user?.id && (
                      <>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ display: 'block', fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Bots Summary</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-bright)' }}>
                          {ub.bots.length} Deployed ({ub.active_count} Active · {ub.paused_count} Paused)
                        </span>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <span style={{ display: 'block', fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total Bot Funds</span>
                        <span style={{ fontSize: 13, fontWeight: 900, color: 'var(--accent)' }}>
                          ${ub.total_allocated_funds.toFixed(2)}
                        </span>
                      </div>

                      <div style={{ textAlign: 'right', minWidth: 100 }}>
                        <span style={{ display: 'block', fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Cumulative PNL</span>
                        <span style={{ fontSize: 14, fontWeight: 900, color: pnlColor }}>
                          {pnlSign}${ub.cumulative_pnl.toFixed(2)}
                        </span>
                      </div>
                      </>
                      )}

                      {/* Expand / Collapse Indicator */}
                      <div style={{
                        fontSize: 12,
                        fontWeight: 900,
                        color: isExpanded ? 'var(--accent)' : 'var(--text-muted)',
                        padding: '6px 12px',
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-color)',
                        transition: 'transform 0.2s',
                        transform: isExpanded ? 'rotate(180deg)' : 'none',
                      }}>
                        ▼
                      </div>
                    </div>
                  </div>

                  {/* Expanded Accordion Panel Details */}
                  {isExpanded && (
                    <div style={{ padding: '24px 28px', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column', gap: 16 }}>
                      {ub.bots.length === 0 ? (
                        <div style={{
                          padding: '30px', textAlign: 'center', border: '1px dashed var(--border-color)',
                          borderRadius: 12, color: 'var(--text-muted)', fontSize: 12, fontWeight: 500
                        }}>
                          No bots deployed by this user.
                        </div>
                      ) : (
                        <>
                          {/* Table Header Controls */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '14px 20px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 12,
                            boxShadow: 'var(--shadow)',
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 32, height: 32, borderRadius: 8,
                                background: 'rgba(99,102,241,0.12)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}>
                                <Bot size={16} color="var(--accent)" />
                              </div>
                              <div>
                                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                                  Bot Deployment
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3, fontWeight: 600 }}>
                                  <span style={{ color: 'var(--profit)', fontWeight: 800 }}>
                                    {ub.bots.filter((b: any) => b.active || b.is_running).length} running
                                  </span>{' '}
                                  · {ub.bots.length} total
                                </div>
                              </div>
                            </div>
                            
                            {ub.bots.filter((b: any) => b.active || b.is_running).length > 0 && (
                              <button
                                onClick={() => handleStopAllForUser(ub)}
                                style={{
                                  display: 'flex', alignItems: 'center', gap: 6,
                                  padding: '6px 14px', borderRadius: 8, fontSize: 11, fontWeight: 800,
                                  background: 'transparent', color: '#ef4444',
                                  border: '1px solid rgba(239, 68, 68, 0.4)', cursor: 'pointer',
                                  transition: 'all 0.2s',
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                              >
                                <StopCircle size={12} /> Stop All ({ub.bots.filter((b: any) => b.active || b.is_running).length})
                              </button>
                            )}
                          </div>

                          {/* Table Display */}
                          <div style={{ overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: 12, background: 'var(--bg-card)', boxShadow: 'var(--shadow)' }}>
                            <table className="data-table" style={{ fontSize: 12 }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                                  <th style={{ padding: '12px 16px', textAlign: 'left', color: 'var(--text-muted)', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Bot</th>
                                  <th style={{ padding: '12px 16px', textAlign: 'left', color: 'var(--text-muted)', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Symbol · TF</th>
                                  <th style={{ padding: '12px 16px', textAlign: 'left', color: 'var(--text-muted)', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mode</th>
                                  <th style={{ padding: '12px 16px', textAlign: 'left', color: 'var(--text-muted)', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Market</th>
                                  <th style={{ padding: '12px 16px', textAlign: 'left', color: 'var(--text-muted)', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</th>
                                  <th style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--text-muted)', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', paddingRight: 18 }}>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {getGroupedBots(ub.bots).map((bot: any) => {
                                  const isGroupExpanded = !!expandedGroupBots[bot.id];
                                  return (
                                    <React.Fragment key={bot.id}>
                                      {/* Main Bot Row */}
                                      <tr style={{ borderBottom: '1px solid var(--border-color)', background: bot.isGroup ? 'rgba(99, 102, 241, 0.015)' : 'transparent' }}>
                                        {/* Name / Collapse trigger */}
                                        <td 
                                          onClick={() => {
                                            if (bot.isGroup) {
                                              setExpandedGroupBots(prev => ({ ...prev, [bot.id]: !prev[bot.id] }));
                                            }
                                          }}
                                          style={{ padding: '14px 16px', cursor: bot.isGroup ? 'pointer' : 'default' }}
                                        >
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            {bot.isGroup && (
                                              <button
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setExpandedGroupBots(prev => ({ ...prev, [bot.id]: !prev[bot.id] }));
                                                }}
                                                style={{
                                                  background: 'transparent', border: 'none', cursor: 'pointer',
                                                  color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: 0
                                                }}
                                              >
                                                {isGroupExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                              </button>
                                            )}
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                              <span style={{ fontWeight: 800, color: 'var(--text-bright)' }}>{bot.name}</span>
                                              {bot.isGroup && (
                                                <span style={{
                                                  alignSelf: 'flex-start',
                                                  fontSize: 8, fontWeight: 900, padding: '2px 6px', borderRadius: 4,
                                                  background: 'rgba(99, 102, 241, 0.12)', color: '#818cf8',
                                                  border: '1px solid rgba(99, 102, 241, 0.25)',
                                                  letterSpacing: '0.04em', textTransform: 'uppercase',
                                                }}>
                                                  {bot.total_count} COINS GROUPED
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </td>
                                        {/* Symbols & Timeframes */}
                                        <td 
                                          onClick={() => {
                                            if (bot.isGroup) {
                                              setExpandedGroupBots(prev => ({ ...prev, [bot.id]: !prev[bot.id] }));
                                            }
                                          }}
                                          style={{ padding: '14px 16px', cursor: bot.isGroup ? 'pointer' : 'default' }}
                                        >
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                            {renderSymbols(bot, mounted)}
                                            {renderTimeframes(bot)}
                                          </div>
                                        </td>
                                        <td style={{ padding: '14px 16px' }}>
                                          <span style={{
                                            fontSize: 9, fontWeight: 800, padding: '3px 8px', borderRadius: 6,
                                            background: bot.mode === 'live' ? 'rgba(168, 85, 247, 0.1)' : bot.mode === 'testnet' ? 'rgba(14, 165, 233, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                                            color: bot.mode === 'live' ? '#c084fc' : bot.mode === 'testnet' ? '#38bdf8' : '#fbbf24',
                                            border: `1px solid ${bot.mode === 'live' ? 'rgba(168, 85, 247, 0.25)' : bot.mode === 'testnet' ? 'rgba(14, 165, 233, 0.25)' : 'rgba(245, 158, 11, 0.25)'}`,
                                            letterSpacing: '0.04em',
                                          }}>
                                            {bot.mode === 'paper' ? '📄 Paper' : bot.mode === 'testnet' ? '🧪 Demo' : '🟣 Live'}
                                          </span>
                                        </td>
                                        {/* Market Type */}
                                        <td style={{ padding: '14px 16px', fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                                          {bot.market_type || 'futures'}
                                        </td>
                                        {/* Status */}
                                        <td style={{ padding: '14px 16px' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                            <div style={{
                                              width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                                              background: bot.is_running ? 'var(--profit)' : 'var(--border-color)',
                                              boxShadow: bot.is_running ? '0 0 8px var(--profit)' : 'none',
                                            }} />
                                            <span style={{ fontSize: 10, fontWeight: 800, color: bot.is_running ? 'var(--profit)' : 'var(--text-muted)', letterSpacing: '0.04em' }}>
                                              {bot.isGroup ? (
                                                bot.running_count === bot.total_count ? 'RUNNING' : bot.running_count > 0 ? `RUNNING (${bot.running_count}/${bot.total_count})` : 'STOPPED'
                                              ) : (
                                                bot.is_running ? 'RUNNING' : 'STOPPED'
                                              )}
                                            </span>
                                          </div>
                                        </td>
                                        {/* Actions */}
                                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                                          <div style={{ display: 'flex', gap: 5, alignItems: 'center', justifyContent: 'flex-end' }}>
                                            {bot.isGroup ? (
                                              <>
                                                {bot.is_running ? (
                                                  <button
                                                    onClick={() => handleStopGroup(bot)}
                                                    style={{
                                                      display: 'flex', alignItems: 'center', gap: 4,
                                                      padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                      background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                                                      border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                                                    }}
                                                  >
                                                    Stop Group
                                                  </button>
                                                ) : (
                                                  <button
                                                    onClick={() => handleStartGroup(bot)}
                                                    style={{
                                                      display: 'flex', alignItems: 'center', gap: 4,
                                                      padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                      background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                                                      border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer',
                                                    }}
                                                  >
                                                    Start Group
                                                  </button>
                                                )}
                                                <button
                                                  onClick={() => handleRestartGroup(bot)}
                                                  style={{
                                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                    background: 'rgba(245,158,11,0.06)', color: '#f59e0b',
                                                    border: '1px solid rgba(245,158,11,0.25)', cursor: 'pointer',
                                                  }}
                                                >
                                                  Restart
                                                </button>
                                                <button
                                                  onClick={() => openCustomizeModal(bot, ub.user_id)}
                                                  style={{
                                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                    background: 'var(--bg-input)', color: 'var(--text-primary)',
                                                    border: '1px solid var(--border-color)', cursor: 'pointer',
                                                  }}
                                                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                                                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                                                >
                                                  Customize
                                                </button>
                                                <button
                                                  onClick={() => handleDeleteGroup(bot)}
                                                  style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    width: 28, height: 28, borderRadius: 6,
                                                    background: 'transparent', color: 'var(--text-muted)',
                                                    border: '1px solid var(--border-color)', cursor: 'pointer',
                                                  }}
                                                >
                                                  <Trash2 size={11} />
                                                </button>
                                              </>
                                            ) : (
                                              <>
                                                {bot.active ? (
                                                  <button
                                                    onClick={() => handleStopBot(bot.id)}
                                                    style={{
                                                      padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                      background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                                                      border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer',
                                                    }}
                                                  >
                                                    Stop
                                                  </button>
                                                ) : (
                                                  <button
                                                    onClick={() => handleStartBot(bot.id)}
                                                    style={{
                                                      padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                      background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                                                      border: '1px solid rgba(34,197,94,0.25)', cursor: 'pointer',
                                                    }}
                                                  >
                                                    Start
                                                  </button>
                                                )}
                                                <button
                                                  onClick={() => handleRestartBot(bot.id)}
                                                  style={{
                                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                    background: 'rgba(245,158,11,0.06)', color: '#f59e0b',
                                                    border: '1px solid rgba(245,158,11,0.25)', cursor: 'pointer',
                                                  }}
                                                >
                                                  Restart
                                                </button>
                                                <button
                                                  onClick={() => handleResetBot(bot.id)}
                                                  style={{
                                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                    background: 'rgba(167,139,250,0.06)', color: '#a78bfa',
                                                    border: '1px solid rgba(167,139,250,0.25)', cursor: 'pointer',
                                                  }}
                                                >
                                                  Reset
                                                </button>
                                                <button
                                                  onClick={() => openCustomizeModal(bot, ub.user_id)}
                                                  style={{
                                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                                                    background: 'var(--bg-input)', color: 'var(--text-primary)',
                                                    border: '1px solid var(--border-color)', cursor: 'pointer',
                                                  }}
                                                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                                                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                                                >
                                                  Customize
                                                </button>
                                                <button
                                                  onClick={() => handleDeleteBot(bot.id)}
                                                  style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    width: 28, height: 28, borderRadius: 6,
                                                    background: 'transparent', color: 'var(--text-muted)',
                                                    border: '1px solid var(--border-color)', cursor: 'pointer',
                                                  }}
                                                >
                                                  <Trash2 size={11} />
                                                </button>
                                              </>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                      
                                      {/* Sub-rows for Group Elements */}
                                      {bot.isGroup && isGroupExpanded && bot.bots.map((subBot: any) => {
                                        const sPnlColor = subBot.pnl > 0 ? 'var(--profit)' : subBot.pnl < 0 ? 'var(--loss)' : 'var(--text-secondary)';
                                        const sPnlSign = subBot.pnl > 0 ? '+' : '';
                                        return (
                                          <tr key={subBot.id} style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.12)' }}>
                                            <td style={{ padding: '10px 16px 10px 32px' }}>
                                              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                                                ↳ Bot ID #{subBot.id}
                                              </span>
                                            </td>
                                            <td style={{ padding: '10px 16px' }}>
                                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                {renderSymbols(subBot, mounted)}
                                                {renderTimeframes(subBot)}
                                              </div>
                                            </td>
                                            <td style={{ padding: '10px 16px' }}>
                                              <span style={{
                                                fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 6,
                                                background: subBot.mode === 'live' ? 'rgba(168, 85, 247, 0.08)' : subBot.mode === 'testnet' ? 'rgba(14, 165, 233, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                                                color: subBot.mode === 'live' ? '#c084fc' : subBot.mode === 'testnet' ? '#38bdf8' : '#fbbf24',
                                                border: `1px solid ${subBot.mode === 'live' ? 'rgba(168, 85, 247, 0.2)' : subBot.mode === 'testnet' ? 'rgba(14, 165, 233, 0.2)' : 'rgba(245, 158, 11, 0.2)'}`,
                                                letterSpacing: '0.04em',
                                              }}>
                                                {subBot.mode === 'paper' ? '📄 Paper' : subBot.mode === 'testnet' ? '🧪 Demo' : '🟣 Live'}
                                              </span>
                                            </td>
                                            <td style={{ padding: '10px 16px', fontSize: 11, color: 'var(--text-secondary)' }}>
                                              {subBot.market_type}
                                            </td>
                                            <td style={{ padding: '10px 16px' }}>
                                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                <div style={{
                                                  width: 5, height: 5, borderRadius: '50%',
                                                  background: subBot.active ? 'var(--profit)' : 'var(--border-color)',
                                                }} />
                                                <span style={{ fontSize: 9, fontWeight: 800, color: subBot.active ? 'var(--profit)' : 'var(--text-muted)' }}>
                                                  {subBot.active ? 'RUNNING' : 'STOPPED'}
                                                </span>
                                              </div>
                                            </td>
                                            <td style={{ padding: '10px 16px', textAlign: 'right', paddingRight: 18 }}>
                                              <div style={{ display: 'flex', gap: 5, alignItems: 'center', justifyContent: 'flex-end' }}>
                                                <span style={{ fontSize: 10, fontWeight: 800, color: sPnlColor, marginRight: 8, fontFamily: 'var(--font-mono)' }}>
                                                  {sPnlSign}${subBot.pnl.toFixed(2)}
                                                </span>
                                                {subBot.active ? (
                                                  <button
                                                    onClick={() => handleStopBot(subBot.id)}
                                                    style={{
                                                      padding: '3px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800,
                                                      background: 'rgba(239,68,68,0.1)', color: 'var(--loss)',
                                                      border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer',
                                                    }}
                                                  >
                                                    Stop
                                                  </button>
                                                ) : (
                                                  <button
                                                    onClick={() => handleStartBot(subBot.id)}
                                                    style={{
                                                      padding: '3px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800,
                                                      background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                                                      border: '1px solid rgba(34,197,94,0.2)', cursor: 'pointer',
                                                    }}
                                                  >
                                                    Start
                                                  </button>
                                                )}
                                                <button
                                                  onClick={() => handleRestartBot(subBot.id)}
                                                  style={{
                                                    padding: '3px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800,
                                                    background: 'rgba(245,158,11,0.05)', color: '#f59e0b',
                                                    border: '1px solid rgba(245,158,11,0.2)', cursor: 'pointer',
                                                  }}
                                                >
                                                  Restart
                                                </button>
                                                <button
                                                  onClick={() => handleResetBot(subBot.id)}
                                                  style={{
                                                    padding: '3px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800,
                                                    background: 'rgba(167,139,250,0.05)', color: '#a78bfa',
                                                    border: '1px solid rgba(167,139,250,0.2)', cursor: 'pointer',
                                                  }}
                                                >
                                                  Reset
                                                </button>
                                                <button
                                                  onClick={() => openCustomizeModal(subBot, ub.user_id)}
                                                  style={{
                                                    padding: '3px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800,
                                                    background: 'rgba(59, 130, 246, 0.06)', color: '#60a5fa',
                                                    border: '1px solid rgba(59, 130, 246, 0.2)', cursor: 'pointer',
                                                  }}
                                                >
                                                  Edit
                                                </button>
                                                <button
                                                  onClick={() => handleDeleteBot(subBot.id)}
                                                  style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    width: 22, height: 22, borderRadius: 4,
                                                    background: 'transparent', color: 'var(--text-muted)',
                                                    border: '1px solid var(--border-color)', cursor: 'pointer',
                                                  }}
                                                >
                                                  <Trash2 size={9} />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </React.Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {(!usersBots || usersBots.length === 0) && (
              <div style={{
                background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16,
                padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, fontWeight: 500
              }}>
                No users or bots registered on the server.
              </div>
            )}
          </div>
        )}

        {/* AUDIT LOGS TAB */}
        {tab === 'audit' && (
          <div style={{ 
            background: 'var(--bg-card)', 
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid var(--border-color)', 
            borderRadius: 18, overflow: 'hidden',
            boxShadow: 'var(--shadow)'
          }}>
            <div style={{ padding: '24px 28px', borderBottom: '1px solid var(--border-color)' }}>
              <h3 style={{ fontSize: 14, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Immutable Security Audit Trail (Last 50 Logs)</h3>
            </div>
            <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {(auditLogs || []).map(log => (
                <div key={log.id} style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', transition: 'background 0.2s' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.015)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 80, fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-mono), monospace' }}>#{log.id}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', minWidth: 120 }}>{log.username}</span>
                  <span style={{ fontSize: 11, padding: '4px 12px', borderRadius: 6, background: 'var(--bg-input)', color: 'var(--text-bright)', fontWeight: 800, border: '1px solid var(--border-color)' }}>{log.action}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{log.resource} {log.resource_id ? `#${log.resource_id}` : ''}</span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto', fontFamily: 'var(--font-mono), monospace' }}>{log.ip_address} · {log.created_at ? new Date(log.created_at).toLocaleString() : ''}</span>
                </div>
              ))}
              {(auditLogs || []).length === 0 && (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No system audit actions captured.</div>
              )}
            </div>
          </div>
        )}

        {/* ROLE PERMISSIONS CUSTOMIZER TAB */}
        {tab === 'permissions' && (
          <div style={{
            background: 'var(--bg-card)', 
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid var(--border-color)', 
            borderRadius: 18, overflow: 'hidden',
            boxShadow: 'var(--shadow)',
            padding: '24px 28px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 14 }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 8 }}>
                  🛡️ Dynamic Access & Workspace Governance Matrix
                </h3>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '6px 0 0', fontWeight: 500 }}>
                  Founder dashboard: Toggles dynamic RBAC workspace permissions across all system modules in real-time.
                </p>
              </div>
              {user.role === 'FOUNDER' && (
                <button
                  onClick={handleSavePermissions}
                  disabled={savingPermissions || permissionsLoading}
                  style={{
                    padding: '10px 24px', borderRadius: 10,
                    background: 'linear-gradient(135deg, var(--accent) 0%, #818cf8 100%)',
                    color: 'var(--bg-primary)', fontSize: 12, fontWeight: 800, border: 'none',
                    cursor: 'pointer', transition: 'all 0.2s', display: 'inline-flex', alignItems: 'center', gap: 8,
                    boxShadow: '0 4px 15px var(--accent-glow)'
                  }}
                >
                  {savingPermissions ? 'Saving Matrix…' : 'Save Permission Matrix'}
                </button>
              )}
            </div>

            {permissionsLoading ? (
              <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, fontWeight: 700 }}>
                Loading RBAC Permissions configuration...
              </div>
            ) : (
              <div style={{ overflowX: 'auto', marginTop: 14 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 800 }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-bright)' }}>
                      <th style={{ padding: '14px 16px', fontSize: 11, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.1em' }}>System Module / Feature Area</th>
                      {permissions.map(p => (
                        <th key={p.role} style={{ padding: '14px 16px', fontSize: 11, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.1em', textAlign: 'center' }}>
                          <span style={{
                            padding: '4px 10px', borderRadius: 6,
                            background: ROLE_COLORS[p.role] || 'rgba(255,255,255,0.05)',
                            color: ROLE_TEXT[p.role] || 'var(--text-primary)',
                            fontSize: 10, fontWeight: 800
                          }}>{p.role}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { key: 'can_view_dashboard', label: 'Live Dashboard View', desc: 'Allows access to live trades, positions, and active stats charts.' },
                      { key: 'can_run_backtest', label: 'Strategy Backtesting', desc: 'Allows running 15m/1h/4h/1d bias strategy backtests.' },
                      { key: 'can_spot_backtest', label: 'Spot Long-Only Backtesting', desc: 'Allows running long-only spot historical simulations.' },
                      { key: 'can_access_admin', label: 'Admin Core Access', desc: 'Allows opening the Admin Panel and statistics tracking.' },
                      { key: 'can_manage_bots', label: 'Bot Lifecycle Controls', desc: 'Allows creating, resuming, pausing, and deleting bot scripts.' },
                      { key: 'can_modify_settings', label: 'Exchange API Settings', desc: 'Allows saving, clearing, or resetting trade credentials.' },
                      { key: 'can_manage_users', label: 'User Suspension & Roles', desc: 'Allows activating users and changing platform authority.' },
                    ].map(feat => (
                      <tr key={feat.key} style={{ borderBottom: '1px solid var(--border-color)', transition: 'background 0.2s' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.015)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                        <td style={{ padding: '16px' }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-bright)' }}>{feat.label}</div>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{feat.desc}</div>
                        </td>
                        {permissions.map(p => {
                          const isFounder = p.role === 'FOUNDER';
                          const isChecked = isFounder ? true : !!p[feat.key];
                          return (
                            <td key={p.role} style={{ padding: '16px', textAlign: 'center' }}>
                              {isFounder ? (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#f472b6', fontSize: 11, fontWeight: 800 }}>
                                  👑 Locked
                                </div>
                              ) : (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={user.role !== 'FOUNDER'}
                                  onChange={(e) => {
                                    const next = [...permissions];
                                    const match = next.find(item => item.role === p.role);
                                    if (match) {
                                      match[feat.key] = e.target.checked;
                                      setPermissions(next);
                                    }
                                  }}
                                  style={{
                                    width: 18, height: 18, borderRadius: 4, accentColor: 'var(--accent)', cursor: user.role === 'FOUNDER' ? 'pointer' : 'not-allowed'
                                  }}
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* CANDLE WAREHOUSE SYNCER TAB */}
        {tab === 'syncer' && accessToken && (
          <CandleSyncerAdmin accessToken={accessToken} API={API} />
        )}

        {/* NEWSLETTER SUBSCRIBERS TAB */}
        {tab === 'newsletter' && (
          <div style={{ 
            background: 'var(--bg-card)', 
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid var(--border-color)', 
            borderRadius: 18, overflow: 'hidden',
            boxShadow: 'var(--shadow)'
          }}>
            <div style={{ padding: '24px 28px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: 14, fontWeight: 900, margin: 0, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Newsletter Subscribers ({newsletterSubscribers?.length ?? 0})</h3>
              <button 
                onClick={() => refetchNewsletterSubscribers()} 
                style={{ 
                  background: 'var(--bg-input)', 
                  border: '1px solid var(--border-color)', 
                  color: 'var(--text-bright)', 
                  padding: '6px 12px', 
                  borderRadius: 8, 
                  fontSize: 12, 
                  fontWeight: 700, 
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <RefreshCw size={12} />
                Refresh
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 600 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                    {['ID', 'Email Address', 'Subscribed Date', 'Actions'].map(h => (
                      <th key={h} style={{ padding: '16px 20px', textAlign: 'left', fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(newsletterSubscribers || []).map(s => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-color)', transition: 'background 0.2s' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                      <td style={{ padding: '16px 20px', fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono), monospace' }}>#{s.id}</td>
                      <td style={{ padding: '16px 20px', fontSize: 13, fontWeight: 600, color: 'var(--text-bright)' }}>{s.email}</td>
                      <td style={{ padding: '16px 20px', fontSize: 12, color: 'var(--text-secondary)' }}>
                        {s.subscribed_at ? new Date(s.subscribed_at).toLocaleString() : ''}
                      </td>
                      <td style={{ padding: '16px 20px' }}>
                        <button 
                          onClick={() => { if(confirm(`Permanently delete subscriber "${s.email}"?`)) doDeleteNewsletterSubscriber(s.id); }}
                          style={{
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.2)',
                            color: '#ef4444',
                            padding: '6px 12px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4
                          }}
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(newsletterSubscribers || []).length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No newsletter subscribers found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── CUSTOMIZE BOT MODAL POPUP DIALOG ──────────────────────────────────── */}
      {customizingBot && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100000,
          background: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
        }}>
          <div style={{
            background: 'var(--bg-card)', border: '2px solid var(--accent)',
            borderRadius: 20, width: '100%', maxWidth: 550, maxHeight: '90vh',
            overflowY: 'auto', padding: '28px 32px', boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
            position: 'relative'
          }}>
            <button
              onClick={() => setCustomizingBot(null)}
              style={{
                position: 'absolute', top: 20, right: 20, background: 'transparent',
                border: 'none', color: 'var(--text-muted)', fontSize: 18, cursor: 'pointer'
              }}
            >
              ✕
            </button>

            <h3 style={{ fontSize: 18, fontWeight: 900, margin: '0 0 6px', color: 'var(--text-bright)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>⚙ Parameter Customization Console</span>
            </h3>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '0 0 20px', fontWeight: 500 }}>
              Modifying: <strong style={{ color: 'var(--accent)' }}>{customizingBot.name}</strong> · {customizingBot.isGroup ? `${customizingBot.total_count} bots grouped` : `Bot ID #${customizingBot.id}`}
            </p>

            {/* Live Exchange Balance Card */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0.01) 100%)',
              border: '1px solid var(--border-color)',
              borderRadius: 14,
              padding: '14px 18px',
              marginBottom: 20,
              boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.05)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  🔑 Impersonated Live Exchange Balance
                </span>
                <span style={{
                  fontSize: 8, fontWeight: 900, padding: '2px 6px', borderRadius: 4,
                  background: editBotMode === 'live' ? 'rgba(168, 85, 247, 0.12)' : editBotMode === 'testnet' ? 'rgba(14, 165, 233, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                  color: editBotMode === 'live' ? '#c084fc' : editBotMode === 'testnet' ? '#38bdf8' : '#fbbf24',
                  border: `1px solid ${editBotMode === 'live' ? 'rgba(168, 85, 247, 0.25)' : editBotMode === 'testnet' ? 'rgba(14, 165, 233, 0.25)' : 'rgba(245, 158, 11, 0.25)'}`,
                  letterSpacing: '0.04em', textTransform: 'uppercase'
                }}>
                  {editBotMode} · {editBotExchange}
                </span>
              </div>

              {modalBalanceLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Fetching live exchange balance...</span>
                </div>
              ) : modalBalanceError ? (
                <div style={{ color: 'var(--loss)', fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                  ⚠️ <span style={{ color: 'var(--text-secondary)' }}>{modalBalanceError}</span>
                </div>
              ) : modalBalance ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 4 }}>
                  <div>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Total Balance</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--text-bright)', fontFamily: 'var(--font-mono)' }}>
                      ${typeof modalBalance.total_balance === 'number' ? modalBalance.total_balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Free / Available</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--profit)', fontFamily: 'var(--font-mono)' }}>
                      ${typeof modalBalance.free_balance === 'number' ? modalBalance.free_balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  No balance data available. Check API key configuration.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Section 1: Core Configuration */}
              <div>
                <div style={sectionHeaderStyle}>
                  <span>🎛️ 1. Core Configuration</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={labelStyle}>Bot Identifier Name</label>
                    <input
                      style={inputStyle}
                      value={editBotName}
                      onChange={(e) => setEditBotName(e.target.value)}
                      placeholder="e.g. SMC Futures Bot"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: customizingBot.isGroup ? '1fr' : '1fr 1fr', gap: 14 }}>
                    {!customizingBot.isGroup && (
                      <div>
                        <label style={labelStyle}>Trading Pair</label>
                        <input
                          style={inputStyle}
                          value={editBotSymbol}
                          onChange={(e) => setEditBotSymbol(e.target.value.toUpperCase())}
                          placeholder="e.g. BTCUSDT"
                        />
                      </div>
                    )}
                    <div>
                      <label style={labelStyle}>Exchange Source</label>
                      <select style={inputStyle} value={editBotExchange} onChange={(e) => setEditBotExchange(e.target.value)}>
                        <option value="binance">Binance</option>
                        <option value="bybit">Bybit</option>
                        <option value="okx">OKX</option>
                        <option value="bitget">Bitget</option>
                        <option value="kucoin">KuCoin</option>
                        <option value="gate">Gate.io</option>
                        <option value="mexc">MEXC</option>
                        <option value="coinbase">Coinbase</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Market Type</label>
                      <select style={inputStyle} value={editBotMarketType} onChange={(e) => setEditBotMarketType(e.target.value)}>
                        <option value="spot">Spot</option>
                        <option value="futures">Futures</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Execution Mode</label>
                      <select style={inputStyle} value={editBotMode} onChange={(e) => setEditBotMode(e.target.value)}>
                        <option value="paper">Paper (Simulated)</option>
                        <option value="testnet">Testnet (Demo)</option>
                        <option value="live">Live (Real Capital)</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Strategy Model</label>
                      <select
                        style={inputStyle}
                        value={editBotStrategy}
                        onChange={(e) => {
                          const val = e.target.value;
                          const defaultRR = getDefaultRewardRatio(val);
                          setEditBotStrategy(val);
                          setEditBotRewardRatio(defaultRR);
                          setEditBotTakeProfitRr(defaultRR);
                        }}
                      >
                        <option value="smc_holy_combo">Strategy 1 - SMC Holy Combo</option>
                        <option value="liquidity_sweep_reversal">Strategy 2 - Liquidity Sweep Reversal</option>
                        <option value="mean_reversion">Strategy 3 - Mean Reversion</option>
                        <option value="smc_multi_confirmation">Strategy 4 - SMC Multi-Confirmation</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Base Timeframe</label>
                      <select style={inputStyle} value={editBotTimeframe} onChange={(e) => setEditBotTimeframe(e.target.value)}>
                        <option value="1m">1m</option>
                        <option value="3m">3m</option>
                        <option value="5m">5m</option>
                        <option value="15m">15m</option>
                        <option value="30m">30m</option>
                        <option value="1h">1h</option>
                        <option value="4h">4h</option>
                        <option value="1d">1d</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Risk & Capital */}
              <div>
                <div style={sectionHeaderStyle}>
                  <span>🛡️ 2. Risk & Capital Settings</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Allocated Capital ($)</label>
                      <input
                        style={inputStyle}
                        type="number"
                        value={editBotFunds}
                        onChange={(e) => setEditBotFunds(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Risk % per Trade</label>
                      <input
                        style={inputStyle}
                        type="number"
                        step="0.1"
                        value={editBotRisk}
                        onChange={(e) => setEditBotRisk(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Leverage (Futures Only)</label>
                      <input
                        style={inputStyle}
                        type="number"
                        min="1"
                        max="125"
                        disabled={editBotMarketType === 'spot'}
                        value={editBotMarketType === 'spot' ? '1' : editBotLeverage}
                        onChange={(e) => setEditBotLeverage(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Margin Mode (Futures Only)</label>
                      <select 
                        style={inputStyle} 
                        disabled={editBotMarketType === 'spot'}
                        value={editBotMarketType === 'spot' ? 'cross' : editBotMarginMode} 
                        onChange={(e) => setEditBotMarginMode(e.target.value)}
                      >
                        <option value="cross">Cross Margin</option>
                        <option value="isolated">Isolated Margin</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Account Loss Limit ($) (Optional)</label>
                    <input
                      style={inputStyle}
                      type="number"
                      placeholder="e.g. 500 (Leave blank for no limit)"
                      value={editBotAccountLossLimitUsd}
                      onChange={(e) => setEditBotAccountLossLimitUsd(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Execution Settings */}
              <div>
                <div style={sectionHeaderStyle}>
                  <span>⚡ 3. Execution Settings</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Trading Direction</label>
                      <select 
                        style={inputStyle}
                        disabled={editBotMarketType === 'spot'}
                        value={editBotMarketType === 'spot' ? 'long' : editBotDirection}
                        onChange={(e) => setEditBotDirection(e.target.value)}
                      >
                        <option value="both">Both (Long & Short)</option>
                        <option value="long">Long Only</option>
                        <option value="short">Short Only</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Stop Loss % (Optional)</label>
                      <input
                        style={inputStyle}
                        type="number"
                        step="0.05"
                        placeholder="e.g. 1.5 (Blank for dynamic)"
                        value={editBotStopLossPct}
                        onChange={(e) => setEditBotStopLossPct(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Take Profit R:R</label>
                      <input
                        style={inputStyle}
                        type="number"
                        step="0.1"
                        value={editBotTakeProfitRr}
                        onChange={(e) => setEditBotTakeProfitRr(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Reward Ratio</label>
                      <input
                        style={inputStyle}
                        type="number"
                        step="0.5"
                        value={editBotRewardRatio}
                        onChange={(e) => setEditBotRewardRatio(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Max Trades Per Day</label>
                      <input
                        style={inputStyle}
                        type="number"
                        min="1"
                        value={editBotMaxTradesPerDay}
                        onChange={(e) => setEditBotMaxTradesPerDay(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Max Concurrent Positions</label>
                      <input
                        style={inputStyle}
                        type="number"
                        min="1"
                        value={editBotMaxConcurrent}
                        onChange={(e) => setEditBotMaxConcurrent(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Reinvestment & Compounding */}
              <div>
                <div style={sectionHeaderStyle}>
                  <span>📈 4. Reinvestment & Compounding</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-color)' }}>
                    <input
                      type="checkbox"
                      id="editCompoundingEnabled"
                      checked={editBotCompoundingEnabled}
                      onChange={(e) => setEditBotCompoundingEnabled(e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--accent)', cursor: 'pointer' }}
                    />
                    <label htmlFor="editCompoundingEnabled" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-bright)', cursor: 'pointer', userSelect: 'none' }}>
                      Enable Capital Compounding
                    </label>
                  </div>

                  {editBotCompoundingEnabled && (
                    <div style={{
                      display: 'flex', flexDirection: 'column', gap: 12,
                      background: 'rgba(255,255,255,0.01)', padding: '14px', borderRadius: 12,
                      border: '1px solid rgba(255,255,255,0.03)',
                      transition: 'all 0.3s ease-in-out',
                    }}>
                      <div style={{ display: 'grid', gridTemplateColumns: editBotCompoundingFrequency === 'custom_days' ? '1fr 1fr' : '1fr', gap: 14 }}>
                        <div>
                          <label style={labelStyle}>Compounding Frequency</label>
                          <select 
                            style={inputStyle} 
                            value={editBotCompoundingFrequency} 
                            onChange={(e) => setEditBotCompoundingFrequency(e.target.value)}
                          >
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="custom_days">Custom Days Interval</option>
                          </select>
                        </div>
                        {editBotCompoundingFrequency === 'custom_days' && (
                          <div>
                            <label style={labelStyle}>Custom Days Interval</label>
                            <input
                              style={inputStyle}
                              type="number"
                              min="1"
                              value={editBotCompoundingCustomDays}
                              onChange={(e) => setEditBotCompoundingCustomDays(e.target.value)}
                            />
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                        <div>
                          <label style={labelStyle}>Reinvest Percentage (%)</label>
                          <input
                            style={inputStyle}
                            type="number"
                            min="1"
                            max="100"
                            step="0.5"
                            value={editBotCompoundingReinvestPct}
                            onChange={(e) => setEditBotCompoundingReinvestPct(e.target.value)}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Compounding Cap ($) (Optional)</label>
                          <input
                            style={inputStyle}
                            type="number"
                            placeholder="e.g. 5000"
                            value={editBotCompoundingCap}
                            onChange={(e) => setEditBotCompoundingCap(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 28 }}>
              <button
                onClick={() => setCustomizingBot(null)}
                style={{
                  flex: 1, padding: '10px 16px', borderRadius: 10, background: 'var(--bg-input)',
                  color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700, border: '1px solid var(--border-color)',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCustomize}
                disabled={isSavingCustom || !editBotName || (!customizingBot.isGroup && !editBotSymbol)}
                style={{
                  flex: 1.5, padding: '10px 20px', borderRadius: 10, background: 'var(--accent)',
                  color: 'var(--bg-primary)', fontSize: 12, fontWeight: 800, border: 'none',
                  cursor: (isSavingCustom || !editBotName || (!customizingBot.isGroup && !editBotSymbol)) ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 15px var(--accent-glow)'
                }}
              >
                {isSavingCustom ? 'Applying changes...' : 'Save & Restart Bot'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RAM Reduction Settings Modal */}
      {showRamModal && canUseMemoryTools && (
        <div 
          onClick={() => setShowRamModal(false)}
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
            padding: 16,
            animation: 'fade-in 0.2s ease',
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              width: '100%',
              maxWidth: 520,
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
            }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  RAM Reduction Settings
                </h3>
                <p style={{ fontSize: 9.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                  Saved defaults for one-click RAM Reduct
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRamModal(false)}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  borderRadius: '50%',
                  width: 28,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 10,
                  fontWeight: 800,
                }}
              >
                ✕
              </button>
            </div>

            {/* Content Body */}
            <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
              <div>
                <label style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
                  Reduction Target Intensity: {ramSettings.intensity}%
                </label>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={ramSettings.intensity}
                  onChange={(e) => updateRamSettings({ ...ramSettings, intensity: parseInt(e.target.value, 10) })}
                  style={{
                    width: '100%',
                    height: 6,
                    background: 'var(--border-color)',
                    borderRadius: 3,
                    outline: 'none',
                    accentColor: 'var(--accent)',
                    cursor: 'pointer',
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 9, color: 'var(--text-muted)', fontWeight: 600 }}>
                  <span>20% (Light GC)</span>
                  <span>60% (Medium Clean)</span>
                  <span>100% (Full Reclaim)</span>
                </div>
              </div>

              <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Memory regions to be cleaned
              </div>

              {[
                { key: 'workingSet' as const, label: 'Working set', desc: 'Trims active process working sets for Python, Node, browser helpers, and same-user processes.' },
                { key: 'systemFileCache' as const, label: 'System file cache', desc: 'Attempts Windows file-cache trimming through system cache APIs.' },
                { key: 'modifiedPageList' as const, label: 'Modified page list', desc: 'Requests modified page list flush using native memory-list APIs when permissions allow.' },
                { key: 'standbyList' as const, label: 'Standby list', desc: 'Purges standby memory list through native Windows memory-list APIs.' },
                { key: 'standbyListLowPriority' as const, label: 'Standby list without priority', desc: 'Purges low-priority standby list for a lighter clean pass.' },
                { key: 'modifiedFileCache' as const, label: 'Modified file cache', desc: 'Runs additional file-cache and garbage-collection passes.' },
                { key: 'registryCache' as const, label: 'Registry cache', desc: 'Best-effort registry/cache pressure pass; Windows may deny kernel cache trims.' },
                { key: 'clearExchangeCaches' as const, label: 'Trading/exchange caches', desc: 'Flushes exchange metadata and stale runtime references before cleaning.' },
                { key: 'pressureRelease' as const, label: 'Deep pressure release', desc: 'Temporarily applies memory pressure based on intensity, then releases it.' },
              ].map(option => (
                <label
                  key={option.key}
                  style={{
                    display: 'flex',
                    gap: 10,
                    alignItems: 'flex-start',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={ramSettings[option.key]}
                    onChange={(e) => updateRamSettings({ ...ramSettings, [option.key]: e.target.checked })}
                    style={{ marginTop: 2, accentColor: 'var(--accent)' }}
                  />
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-primary)' }}>{option.label}</span>
                    <span style={{ fontSize: 9.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>{option.desc}</span>
                  </span>
                </label>
              ))}

              <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Memory management
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 10, alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 11, fontWeight: 800, color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={ramSettings.cleanWhenAboveEnabled}
                    onChange={(e) => updateRamSettings({ ...ramSettings, cleanWhenAboveEnabled: e.target.checked })}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Clean when above (%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={99}
                  value={ramSettings.cleanWhenAbovePercent}
                  onChange={(e) => updateRamSettings({ ...ramSettings, cleanWhenAbovePercent: Math.max(50, Math.min(99, Number(e.target.value) || 90)) })}
                  style={inputStyle}
                />
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 11, fontWeight: 800, color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={ramSettings.cleanEveryEnabled}
                    onChange={(e) => updateRamSettings({ ...ramSettings, cleanEveryEnabled: e.target.checked })}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Clean every (min.)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={ramSettings.cleanEveryMinutes}
                  onChange={(e) => updateRamSettings({ ...ramSettings, cleanEveryMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 2)) })}
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10, alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 11, fontWeight: 800, color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={ramSettings.hotkeyEnabled}
                    onChange={(e) => updateRamSettings({ ...ramSettings, hotkeyEnabled: e.target.checked })}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Clean memory hotkey
                </label>
                <input
                  type="text"
                  value={ramSettings.hotkey}
                  onChange={(e) => updateRamSettings({ ...ramSettings, hotkey: e.target.value || 'Ctrl+F1' })}
                  style={inputStyle}
                />
              </div>

              <div style={{
                background: 'rgba(14, 165, 233, 0.05)',
                border: '1px solid rgba(14, 165, 233, 0.15)',
                borderRadius: 10,
                padding: '12px 14px',
                fontSize: 10.5,
                color: 'var(--text-secondary)',
                lineHeight: 1.5,
              }}>
                <strong>System Assurance:</strong> One-click RAM Reduct uses these saved settings. Run state, database pools, and active bot processes are not intentionally stopped.
              </div>
            </div>

            {/* Footer */}
            <div style={{
              padding: '12px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
            }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => updateRamSettings(DEFAULT_RAM_SETTINGS)}
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowRamModal(false)}
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              >
                Done
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleMemoryReduction}
                disabled={reducingRam}
                style={{ background: 'var(--accent)', border: '1px solid var(--accent)', color: '#fff' }}
              >
                {reducingRam ? 'Clearing...' : 'Run Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
