/**
 * recoveryEngine.ts — Auto-save & restore trading state across refreshes,
 * crashes, reconnects and session expiry.
 *
 * Works for: Paper Trading, Demo Trading, Live Trading, Backtesting, Multi-user profiles.
 * No duplicate trades: deduplication IDs stored per-trade.
 */

// ── Types ──────────────────────────────────────────────────────────────────────

export interface RecoverySnapshot {
  version: number;
  savedAt: number;
  mode: string;
  profileId: string;
  paper: ModeSnapshot;
  demo: ModeSnapshot;
  live: ModeSnapshot;
  backtest: BacktestSnapshot | null;
  uiState: UIStateSnapshot;
}

export interface ModeSnapshot {
  balance: number;
  positions: unknown[];
  pnl: number;
  activeTrades: string[];     // trade IDs
  logs: string[];
  strategyState: unknown;
  sessionId: string;
}

export interface BacktestSnapshot {
  status: string;
  symbols: string[];
  completedCount: number;
  totalCount: number;
  config: unknown;
  startTime: number | null;
}

export interface UIStateSnapshot {
  activePage: string;
  activeMode: string;
  sidebarCollapsed: boolean;
}

const RECOVERY_VERSION = 2;
const LS_RECOVERY_KEY  = 'ss_recovery_snapshot';
const AUTO_SAVE_INTERVAL_MS = 30_000; // 30 seconds

// ── Singleton auto-save timer ──────────────────────────────────────────────────

let _autoSaveTimer: ReturnType<typeof setInterval> | null = null;
let _snapshotGetter: (() => Partial<RecoverySnapshot>) | null = null;

/** Register a callback that returns the current state to snapshot */
export function registerSnapshotGetter(fn: () => Partial<RecoverySnapshot>) {
  _snapshotGetter = fn;
}

/** Start auto-saving every 30 seconds */
export function startAutoSave() {
  if (_autoSaveTimer) return; // already running
  _autoSaveTimer = setInterval(() => {
    if (_snapshotGetter) {
      const partial = _snapshotGetter();
      saveSnapshot(partial);
    }
  }, AUTO_SAVE_INTERVAL_MS);
}

/** Stop auto-saving */
export function stopAutoSave() {
  if (_autoSaveTimer) {
    clearInterval(_autoSaveTimer);
    _autoSaveTimer = null;
  }
}

// ── Snapshot helpers ───────────────────────────────────────────────────────────

const DEFAULT_MODE_SNAPSHOT: ModeSnapshot = {
  balance: 0,
  positions: [],
  pnl: 0,
  activeTrades: [],
  logs: [],
  strategyState: null,
  sessionId: generateSessionId(),
};

function generateSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function makeDefaultSnapshot(): RecoverySnapshot {
  return {
    version: RECOVERY_VERSION,
    savedAt: Date.now(),
    mode: 'paper',
    profileId: 'default',
    paper: { ...DEFAULT_MODE_SNAPSHOT, sessionId: generateSessionId() },
    demo:  { ...DEFAULT_MODE_SNAPSHOT, sessionId: generateSessionId() },
    live:  { ...DEFAULT_MODE_SNAPSHOT, sessionId: generateSessionId() },
    backtest: null,
    uiState: {
      activePage: '/dashboard',
      activeMode: 'paper',
      sidebarCollapsed: false,
    },
  };
}

// ── Public API ─────────────────────────────────────────────────────────────────

/** Save a full or partial snapshot to localStorage */
export function saveSnapshot(partial: Partial<RecoverySnapshot>) {
  try {
    const existing = loadSnapshot() ?? makeDefaultSnapshot();
    const merged: RecoverySnapshot = {
      ...existing,
      ...partial,
      version: RECOVERY_VERSION,
      savedAt: Date.now(),
    };
    // Keep logs small — max 200 entries per mode
    (['paper', 'demo', 'live'] as const).forEach(m => {
      if (merged[m]?.logs?.length > 200) {
        merged[m].logs = merged[m].logs.slice(-200);
      }
    });
    localStorage.setItem(LS_RECOVERY_KEY, JSON.stringify(merged));
  } catch { /* storage full — silently ignore */ }
}

/** Load the latest snapshot from localStorage */
export function loadSnapshot(): RecoverySnapshot | null {
  try {
    const raw = localStorage.getItem(LS_RECOVERY_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as RecoverySnapshot;
    // Version check — discard old incompatible snapshots
    if (!snap.version || snap.version < 1) return null;
    return snap;
  } catch { return null; }
}

/** Clear all recovery data (manual reset only) */
export function clearSnapshot(profileId?: string) {
  try {
    if (!profileId) {
      localStorage.removeItem(LS_RECOVERY_KEY);
      return;
    }
    const snap = loadSnapshot();
    if (snap && snap.profileId === profileId) {
      localStorage.removeItem(LS_RECOVERY_KEY);
    }
  } catch { /* ignore */ }
}

/** Check if a previous interrupted session exists */
export function hasPreviousSession(): boolean {
  const snap = loadSnapshot();
  if (!snap) return false;
  const age = Date.now() - snap.savedAt;
  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  return age < ONE_WEEK_MS; // ignore snapshots older than 7 days
}

/** Update a specific mode's snapshot fields */
export function updateModeSnapshot(
  mode: 'paper' | 'demo' | 'live',
  updates: Partial<ModeSnapshot>
) {
  const snap = loadSnapshot() ?? makeDefaultSnapshot();
  snap[mode] = { ...snap[mode], ...updates };
  snap.savedAt = Date.now();
  try {
    localStorage.setItem(LS_RECOVERY_KEY, JSON.stringify(snap));
  } catch { /* ignore */ }
}

/** Detect if a trade ID has already been executed (prevents duplicates) */
export function isTradeAlreadyExecuted(tradeId: string, mode: 'paper' | 'demo' | 'live'): boolean {
  const snap = loadSnapshot();
  if (!snap) return false;
  return snap[mode]?.activeTrades?.includes(tradeId) ?? false;
}

/** Mark a trade as executed */
export function markTradeExecuted(tradeId: string, mode: 'paper' | 'demo' | 'live') {
  updateModeSnapshot(mode, {
    activeTrades: [
      ...(loadSnapshot()?.[mode]?.activeTrades ?? []).filter(id => id !== tradeId),
      tradeId,
    ].slice(-500), // keep max 500 trade IDs
  });
}
