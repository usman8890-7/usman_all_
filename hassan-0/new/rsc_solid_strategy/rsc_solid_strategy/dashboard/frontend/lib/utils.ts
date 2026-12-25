// ── Formatting utilities ──────────────────────────────────────────────────────

/**
 * Format number to USD string WITHOUT toLocaleString.
 * toLocaleString is locale-dependent and causes SSR/client hydration mismatches.
 * Manual formatting ensures server (Node.js) and browser produce identical output.
 */
function _usdFormat(v: number, decimals = 2): string {
  if (v == null || isNaN(v) || !isFinite(v)) return '0.' + '0'.repeat(decimals);
  const abs = Math.abs(v);
  const fixed = abs.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${withCommas}.${decPart}` : withCommas;
}

export const fmt = {
  /** +$1,234.56 or -$1,234.56 */
  usd: (v: number, decimals = 2) => {
    const n = (v == null || isNaN(v)) ? 0 : v;
    return `${n >= 0 ? '+' : '-'}$${_usdFormat(Math.abs(n), decimals)}`;
  },
  /** $1,234.56 (no sign) */
  usdPlain: (v: number, decimals = 2) => {
    const n = (v == null || isNaN(v)) ? 0 : v;
    return `$${_usdFormat(Math.abs(n), decimals)}`;
  },
  pct: (v: number) => {
    const n = (v == null || isNaN(v)) ? 0 : v;
    return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
  },
  rr: (v: number) => {
    const n = (v == null || isNaN(v)) ? 0 : v;
    return `${n >= 0 ? '+' : ''}${n.toFixed(3)}R`;
  },
  price: (v: number) => {
    const n = (v == null || isNaN(v)) ? 0 : v;
    return n >= 1000 ? _usdFormat(n, 2) : n.toFixed(6);
  },
  qty: (v: number) => {
    const n = (v == null || isNaN(v)) ? 0 : v;
    return n >= 1 ? n.toFixed(4) : n.toFixed(8);
  },
  ts: (iso: string) => {
    try {
      const cleanStr = iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`;
      const d = new Date(cleanStr);
      const mo = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
      const day = String(d.getDate()).padStart(2, '0');
      const hr  = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${mo} ${day}, ${hr}:${min}`;
    } catch { return iso || ''; }
  },
  date: (iso: string) => {
    try {
      const cleanStr = iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`;
      const d = new Date(cleanStr);
      const mo = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
      return `${mo} ${String(d.getDate()).padStart(2, '0')}, ${d.getFullYear()}`;
    } catch { return iso || ''; }
  },
  duration: (from: string, to: string) => {
    if (!from || !to) return '—';
    const fStr = from.endsWith('Z') || from.includes('+') ? from : `${from}Z`;
    const tStr = to.endsWith('Z') || to.includes('+') ? to : `${to}Z`;
    const ms = new Date(tStr).getTime() - new Date(fStr).getTime();
    if (isNaN(ms) || ms < 0) return '—';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    
    if (h >= 24) {
      const days = Math.floor(h / 24);
      const remHours = h % 24;
      return `${days}d ${remHours}h`;
    }
    if (h > 0) return `${h}h ${m}m`;
    if (m === 0) return '<1m';
    return `${m}m`;
  },
};

// ── Colors ─────────────────────────────────────────────────────────────────────

export const colors = {
  profit: 'var(--profit)',
  loss: 'var(--loss)',
  warning: 'var(--warning)',
  accent: 'var(--accent)',
  muted: 'var(--text-muted)',
  secondary: 'var(--text-secondary)',
  pnl: (v: number) => v > 0 ? 'var(--profit)' : v < 0 ? 'var(--loss)' : 'var(--text-muted)',
};

// ── Misc helpers ──────────────────────────────────────────────────────────────

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const clsx = (...args: (string | boolean | undefined | null)[]): string =>
  args.filter(Boolean).join(' ');

export const SUPPORTED_SYMBOLS = [
  'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT',
  'ADAUSDT', 'DOTUSDT', 'AVAXUSDT', 'POLUSDT', 'LINKUSDT',
  'LTCUSDT', 'DOGEUSDT', 'UNIUSDT', 'ATOMUSDT', 'NEARUSDT',
];

export const TIMEFRAMES = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '3h', '4h', '6h', '8h', '12h', '1d'];
export const EXCHANGES = ['binance', 'bybit', 'okx', 'bitget', 'kucoin', 'gate', 'mexc', 'coinbase'];
