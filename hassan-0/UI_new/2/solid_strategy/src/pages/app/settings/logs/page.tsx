import { useState, useMemo } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface LogEntry {
  id: number;
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
  action: string;
  detail: string;
  ip: string;
  service: string;
}

const allLogs: LogEntry[] = [
  { id: 1, time: '14:32:18', level: 'INFO', action: 'Trade Executed', detail: 'BTC/USDT LONG opened at $97,842.30 via BTC Scalper Pro on Binance', ip: '192.168.1.1', service: 'Trading Engine' },
  { id: 2, time: '14:28:44', level: 'INFO', action: 'Bot Started', detail: 'ETH Swing Bot started on Bybit exchange with 3x leverage', ip: '192.168.1.1', service: 'Bot Manager' },
  { id: 3, time: '14:20:11', level: 'WARN', action: 'Rate Limit Warning', detail: 'Binance API rate limit at 85% capacity (1020/1200 requests per minute)', ip: '10.0.0.1', service: 'Exchange Connector' },
  { id: 4, time: '14:15:40', level: 'DEBUG', action: 'WebSocket Reconnect', detail: 'Bybit WebSocket reconnected after 2.3s — missed 14 ticks recovered', ip: '10.0.0.1', service: 'Market Data' },
  { id: 5, time: '13:54:22', level: 'INFO', action: 'Signal Generated', detail: 'BUY signal on XRP/USDT with 92% confidence — AI model v3.2.1', ip: '10.0.0.1', service: 'AI Engine' },
  { id: 6, time: '13:40:11', level: 'INFO', action: 'Order Placed', detail: 'Stop-limit order: SELL 0.08 BTC at $94,800 (stop: $95,200)', ip: '192.168.1.1', service: 'Order Manager' },
  { id: 7, time: '13:12:05', level: 'WARN', action: 'Drawdown Alert', detail: 'Portfolio drawdown reached -8.4% — approaching -10% threshold', ip: '10.0.0.1', service: 'Risk Engine' },
  { id: 8, time: '12:48:30', level: 'INFO', action: 'Backtest Complete', detail: 'Grid Strategy on SOL/USDT: Sharpe 2.84, Max DD -18.2%, Win Rate 58%', ip: '192.168.1.1', service: 'Backtest Engine' },
  { id: 9, time: '12:18:09', level: 'ERROR', action: 'API Connection Failed', detail: 'KuCoin API: Invalid signature — possible clock sync issue (offset: -342ms)', ip: '10.0.0.2', service: 'Exchange Connector' },
  { id: 10, time: '11:42:38', level: 'INFO', action: 'User Login', detail: 'Successful login — Chrome 126 on macOS (2FA verified)', ip: '192.168.1.1', service: 'Auth Service' },
  { id: 11, time: '11:20:15', level: 'INFO', action: 'Strategy Saved', detail: 'Mean Reversion v2 saved — 8 conditions, 4 indicators, 3 exits', ip: '192.168.1.1', service: 'Strategy Builder' },
  { id: 12, time: '10:55:42', level: 'WARN', action: 'Unusual Activity', detail: '5 failed login attempts from IP 45.33.32.156 (Moscow, RU) — temporarily blocked', ip: '45.33.32.156', service: 'Auth Service' },
  { id: 13, time: '10:22:54', level: 'WARN', action: 'Leverage Exceeded', detail: 'Portfolio leverage 4.2x exceeds 3x safety threshold — auto-deleveraging in 5 min', ip: '10.0.0.1', service: 'Risk Engine' },
  { id: 14, time: '09:45:10', level: 'INFO', action: 'Strategy Published', detail: 'EMA Crossover Pro listed on Marketplace at $29/mo', ip: '192.168.1.1', service: 'Marketplace' },
  { id: 15, time: '09:14:30', level: 'INFO', action: 'Trade Closed', detail: 'ETH/USDT SHORT closed at $3,380 — PnL: +$320.00 (+2.87%)', ip: '10.0.0.1', service: 'Trading Engine' },
  { id: 16, time: '08:30:00', level: 'INFO', action: 'Exchange Sync', detail: 'All balances synced: Binance ($84,291), Bybit ($42,180), OKX ($18,430)', ip: '10.0.0.1', service: 'Exchange Connector' },
  { id: 17, time: '08:15:22', level: 'DEBUG', action: 'Cache Warmup', detail: 'Redis cache warmed — 14,284 keys loaded in 1.8s', ip: '10.0.0.1', service: 'Cache Layer' },
  { id: 18, time: '07:45:00', level: 'INFO', action: 'Daily Report Sent', detail: 'Performance report emailed: +2.4% daily, running bots: 6, open positions: 4', ip: '10.0.0.1', service: 'Notification' },
  { id: 19, time: '02:18:44', level: 'ERROR', action: 'Database Timeout', detail: 'PostgreSQL query timeout after 30s — SELECT on trade_history (14.2M rows)', ip: '10.0.0.1', service: 'Database' },
  { id: 20, time: '01:05:12', level: 'INFO', action: 'Auto-Backup', detail: 'Database backup completed — 2.4GB compressed, stored in S3 (us-east-1)', ip: '10.0.0.1', service: 'Backup' },
];

const levelColors: Record<string, string> = {
  INFO: 'text-primary-400 bg-primary-500/10',
  WARN: 'text-secondary-400 bg-secondary-500/10',
  ERROR: 'text-danger-400 bg-danger-500/10',
  DEBUG: 'text-foreground-400 bg-background-300/60',
};

export default function LogsPage() {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<string>('24h');
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);

  const services = useMemo(() => {
    const unique = new Set(allLogs.map((l) => l.service));
    return Array.from(unique).sort();
  }, []);

  const filteredLogs = useMemo(() => {
    return allLogs.filter((log) => {
      if (levelFilter !== 'all' && log.level !== levelFilter) return false;
      if (serviceFilter !== 'all' && log.service !== serviceFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          log.action.toLowerCase().includes(q) ||
          log.detail.toLowerCase().includes(q) ||
          log.service.toLowerCase().includes(q) ||
          log.ip.includes(q)
        );
      }
      return true;
    });
  }, [search, levelFilter, serviceFilter]);

  const stats = useMemo(() => {
    const total = allLogs.length;
    const errors = allLogs.filter((l) => l.level === 'ERROR').length;
    const warnings = allLogs.filter((l) => l.level === 'WARN').length;
    return { total, errors, warnings };
  }, []);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Audit Logs</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Complete system activity — searchable & exportable</p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
            <i className="ri-download-line text-sm" />Export Logs
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button onClick={() => { setLevelFilter('all'); setSearch(''); }} className={`bg-background-100 rounded-2xl p-4 flex items-center gap-3 hover:bg-background-200/40 transition-all cursor-pointer text-left ${levelFilter === 'all' && !search ? 'ring-1 ring-primary-500/30' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-background-200/60 flex items-center justify-center"><i className="ri-file-list-3-line text-foreground-400" /></div>
            <div><p className="text-[11px] text-foreground-500">Total Events</p><p className="text-lg font-bold text-foreground-50">{stats.total}</p></div>
          </button>
          <button onClick={() => setLevelFilter(levelFilter === 'INFO' ? 'all' : 'INFO')} className={`bg-background-100 rounded-2xl p-4 flex items-center gap-3 hover:bg-background-200/40 transition-all cursor-pointer text-left ${levelFilter === 'INFO' ? 'ring-1 ring-primary-500/30' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-primary-500/10 flex items-center justify-center"><i className="ri-information-line text-primary-400" /></div>
            <div><p className="text-[11px] text-foreground-500">Info</p><p className="text-lg font-bold text-primary-400">{stats.total - stats.errors - stats.warnings}</p></div>
          </button>
          <button onClick={() => setLevelFilter(levelFilter === 'WARN' ? 'all' : 'WARN')} className={`bg-background-100 rounded-2xl p-4 flex items-center gap-3 hover:bg-background-200/40 transition-all cursor-pointer text-left ${levelFilter === 'WARN' ? 'ring-1 ring-secondary-500/30' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-secondary-500/10 flex items-center justify-center"><i className="ri-alert-line text-secondary-400" /></div>
            <div><p className="text-[11px] text-foreground-500">Warnings</p><p className="text-lg font-bold text-secondary-400">{stats.warnings}</p></div>
          </button>
          <button onClick={() => setLevelFilter(levelFilter === 'ERROR' ? 'all' : 'ERROR')} className={`bg-background-100 rounded-2xl p-4 flex items-center gap-3 hover:bg-background-200/40 transition-all cursor-pointer text-left ${levelFilter === 'ERROR' ? 'ring-1 ring-danger-500/30' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-danger-500/10 flex items-center justify-center"><i className="ri-error-warning-line text-danger-400" /></div>
            <div><p className="text-[11px] text-foreground-500">Errors</p><p className="text-lg font-bold text-danger-400">{stats.errors}</p></div>
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="flex-1 min-w-[200px] relative">
            <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-500 text-sm" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search logs by action, detail, service, or IP..."
              className="w-full bg-background-100 border border-background-200/60 rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-500 hover:text-foreground-200 cursor-pointer">
                <i className="ri-close-line text-sm" />
              </button>
            )}
          </div>

          {/* Level Filter */}
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="all">All Levels</option>
            <option value="INFO">Info</option>
            <option value="WARN">Warning</option>
            <option value="ERROR">Error</option>
            <option value="DEBUG">Debug</option>
          </select>

          {/* Service Filter */}
          <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="all">All Services</option>
            {services.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          {/* Time Filter */}
          <select value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="1h">Last Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="all">All Time</option>
          </select>
        </div>

        {/* Active Filters Display */}
        {(levelFilter !== 'all' || serviceFilter !== 'all' || search) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-foreground-500">Active filters:</span>
            {levelFilter !== 'all' && (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-500/10 text-primary-400 text-[11px] font-medium">
                {levelFilter}
                <button onClick={() => setLevelFilter('all')} className="cursor-pointer"><i className="ri-close-line text-xs" /></button>
              </span>
            )}
            {serviceFilter !== 'all' && (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent-500/10 text-accent-400 text-[11px] font-medium">
                {serviceFilter}
                <button onClick={() => setServiceFilter('all')} className="cursor-pointer"><i className="ri-close-line text-xs" /></button>
              </span>
            )}
            {search && (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-foreground-800/20 text-foreground-400 text-[11px] font-medium">
                &ldquo;{search}&rdquo;
                <button onClick={() => setSearch('')} className="cursor-pointer"><i className="ri-close-line text-xs" /></button>
              </span>
            )}
            <span className="text-[11px] text-foreground-600">{filteredLogs.length} results</span>
          </div>
        )}

        {/* Logs Table */}
        <div className="bg-background-100 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60 bg-background-200/20">
                  <th className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap w-[90px]">Time</th>
                  <th className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap w-[80px]">Level</th>
                  <th className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap w-[130px]">Service</th>
                  <th className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap w-[180px]">Action</th>
                  <th className="p-4 text-left font-medium text-foreground-500">Detail</th>
                  <th className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap w-[120px]">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/20">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                    className={`hover:bg-background-200/30 transition-colors cursor-pointer ${
                      selectedLog?.id === log.id ? 'bg-primary-500/5' : ''
                    }`}
                  >
                    <td className="p-4 font-mono text-foreground-400 whitespace-nowrap">{log.time}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${levelColors[log.level]}`}>{log.level}</span>
                    </td>
                    <td className="p-4 text-foreground-400 whitespace-nowrap font-medium">{log.service}</td>
                    <td className="p-4 font-semibold text-foreground-200 whitespace-nowrap">{log.action}</td>
                    <td className="p-4 text-foreground-400 max-w-[400px]">
                      <span className="line-clamp-1">{log.detail}</span>
                    </td>
                    <td className="p-4 font-mono text-foreground-500 whitespace-nowrap">{log.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredLogs.length === 0 && (
            <div className="text-center py-12">
              <div className="w-12 h-12 rounded-2xl bg-background-200/60 flex items-center justify-center mx-auto mb-3">
                <i className="ri-search-line text-xl text-foreground-500" />
              </div>
              <p className="text-sm text-foreground-400">No logs match your filters</p>
              <p className="text-xs text-foreground-500 mt-1">Try adjusting your search or filter criteria</p>
            </div>
          )}
        </div>

        {/* Selected Log Detail */}
        {selectedLog && (
          <div className="bg-background-100 rounded-2xl p-5 animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground-200">Log Detail</h3>
              <button onClick={() => setSelectedLog(null)} className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center cursor-pointer">
                <i className="ri-close-line text-foreground-400 text-sm" />
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-[10px] text-foreground-500 mb-1">Timestamp</p>
                <p className="text-xs font-semibold text-foreground-200 font-mono">{selectedLog.time}</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-[10px] text-foreground-500 mb-1">Level</p>
                <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${levelColors[selectedLog.level]}`}>{selectedLog.level}</span>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-[10px] text-foreground-500 mb-1">Service</p>
                <p className="text-xs font-semibold text-foreground-200">{selectedLog.service}</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-[10px] text-foreground-500 mb-1">Source IP</p>
                <p className="text-xs font-semibold text-foreground-200 font-mono">{selectedLog.ip}</p>
              </div>
            </div>
            <div className="mt-3 bg-background-200/40 rounded-xl p-4">
              <p className="text-[10px] text-foreground-500 mb-1">Action</p>
              <p className="text-sm font-semibold text-foreground-100">{selectedLog.action}</p>
            </div>
            <div className="mt-3 bg-background-200/40 rounded-xl p-4">
              <p className="text-[10px] text-foreground-500 mb-1">Detail</p>
              <p className="text-sm text-foreground-300 leading-relaxed">{selectedLog.detail}</p>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}