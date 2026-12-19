import axios from 'axios';
import { triggerToast } from '@/context/ToastContext';


// When NEXT_PUBLIC_API_URL is empty → use relative URL (goes through Next.js proxy → localhost:8000)
// When NEXT_PUBLIC_API_URL is set, use that URL directly
export const getApiBaseUrl = () => {
  const envUrl = (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_API_URL || import.meta.env?.VITE_API_BASE_URL))
    ? String(import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL).replace(/\/api\/?$/, '')
    : (typeof window !== 'undefined' && (window as any).__API_URL__ ? String((window as any).__API_URL__) : 'http://localhost:5000');
  if (typeof window !== 'undefined' && envUrl) {
    const cleanHost = envUrl.replace(/^https?:\/\//, '');
    const isInternalHost = cleanHost.includes('backend') || cleanHost.includes('worker') || cleanHost.includes('postgres') || cleanHost.includes('redis');
    if (isInternalHost) {
      return '';
    }
  }
  return envUrl;
};
const API_BASE_URL = getApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
});

/** Active user profile — sent on every API call so Demo/Live keys stay per-user. */
let activeProfileId = 'default';
let authToken: string | null = null;
let impersonateUserId: number | null = null;

export function setActiveProfileForApi(profileId: string) {
  activeProfileId = profileId || 'default';
}

export function getActiveProfileForApi() {
  return activeProfileId;
}

export function setApiAuthToken(token: string | null) {
  authToken = token;
}

export function setImpersonateUserId(userId: number | null) {
  impersonateUserId = userId;
}

export function getImpersonateUserId() {
  return impersonateUserId;
}

api.interceptors.request.use((config) => {
  if (!config.headers) {
    config.headers = new axios.AxiosHeaders();
  }
  config.headers['X-Profile-Id'] = activeProfileId;
  if (authToken) {
    config.headers['Authorization'] = `Bearer ${authToken}`;
  }
  if (impersonateUserId !== null) {
    config.headers['X-Impersonate-User-Id'] = String(impersonateUserId);
  }
  return config;
});

let lastToastMsg = '';
let lastToastTime = 0;

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (axios.isCancel(err) || err.code === 'ERR_CANCELED') {
      return Promise.reject(err);
    }

    // Never show scary error toasts on 404s (optional state or background polling endpoints)
    if (err.response?.status === 404 || String(err.message || '').includes('404')) {
      return Promise.reject(err);
    }

    const detail = err.response?.data?.detail;
    const msg = typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((d: { msg?: string }) => d.msg || String(d)).join('; ')
        : err.message || 'API Error';

    const now = Date.now();
    if (msg !== lastToastMsg || now - lastToastTime > 3000) {
      lastToastMsg = msg;
      lastToastTime = now;
      triggerToast(msg, 'error');
    }
    return Promise.reject(new Error(msg));
  }
);

// ── API helper functions ──────────────────────────────────────────────────────

export const dashboardApi = {
  getDashboard: () => api.get('/api/v1/dashboard', { timeout: 15000 }),
  getPositions: () => api.get('/api/v1/positions', { timeout: 10000 }),
  closePosition: (id: number, closePrice?: number, force?: boolean) =>
    api.post('/api/v1/positions/close', { trade_id: id, close_price: closePrice, force }),
  closeAllPositions: (mode: string, force?: boolean) =>
    api.post('/api/v1/positions/close-all', { mode, force }),
  modifyPosition: (id: number, sl?: number, tp?: number) =>
    api.post('/api/v1/positions/modify', { trade_id: id, stop_loss: sl, take_profit: tp }),
};

export const botsApi = {
  list: () => api.get('/api/v1/bots'),
  history: () => api.get('/api/v1/bots/history'),
  create: (data: any) => api.post('/api/v1/bots', data),
  delete: (id: number) => api.delete(`/api/v1/bots/${id}`),
  start: (id: number) => api.post(`/api/v1/bots/${id}/start`),
  stop: (id: number) => api.post(`/api/v1/bots/${id}/stop`),
  customize: (id: number, data: any) => api.post(`/api/v1/bots/${id}/customize`, data),
  /** Remove a bot from history completely (owner only). */
  deleteHistory: (id: number) => api.delete(`/api/v1/bots/history/${id}`),
  /** Clear all stopped bots from history. */
  clearHistory: () => api.delete('/api/v1/bots/history'),
  /** Fetch full saved strategy settings by Bot ID. */
  share: (id: number) => api.get(`/api/v1/bots/share/${id}`),
};

export const settingsApi = {
  get: () => api.get('/api/v1/settings'),
  update: (data: {
    exchange: string;
    api_key?: string;
    secret?: string;
    passphrase?: string;
    mode: string;
    market_type: string;
    account_name?: string;
    delete_account?: string;
    switch_to_account?: string;
  }) =>
    api.post('/api/v1/settings', {
      exchange: data.exchange,
      api_key: data.api_key ?? '',
      secret: data.secret ?? '',
      passphrase: data.passphrase ?? '',
      mode: data.mode,
      market_type: data.market_type,
      profile_id: activeProfileId,
      account_name: data.account_name,
      delete_account: data.delete_account,
      switch_to_account: data.switch_to_account,
    }),
  setDemoBalance: (amount: number, mode?: string, marketType?: string) =>
    api.post(`/api/v1/settings/demo-balance?amount=${amount}${mode ? `&mode=${mode}` : ''}${marketType ? `&market_type=${marketType}` : ''}`),
  reset: () => api.post('/api/v1/settings/reset'),
  resetPaper: () => api.post('/api/v1/settings/reset-paper'),
  resetPaperToAmount: (amount: number, mode?: string, marketType?: string) =>
    api.post(`/api/v1/settings/demo-balance?amount=${amount >= 0 ? amount : 0}${mode ? `&mode=${mode}` : ''}${marketType ? `&market_type=${marketType}` : ''}`),
  resume: () => api.post('/api/v1/settings/resume'),
  markets: (search = '', marketType = 'futures', exchange = '') =>
    api.get('/api/v1/settings/markets', { params: { search, market_type: marketType, exchange: exchange || undefined } }),
  maxLeverage: (symbol: string, marketType = 'futures', exchange = '', mode = '') =>
    api.get('/api/v1/settings/max-leverage', { params: { symbol, market_type: marketType, exchange: exchange || undefined, mode: mode || undefined } }),
  validateSymbol: (symbol: string, marketType = 'futures', exchange = '') =>
    api.get('/api/v1/settings/validate-symbol', {
      params: { symbol, market_type: marketType, exchange: exchange || undefined },
    }),
  getLayout: () => api.get('/api/v1/settings/layout'),
  saveLayout: (layout: any) => api.post('/api/v1/settings/layout', { layout }),
  getMatrixConfig: () => api.get('/api/v1/settings/matrix-config'),
  saveMatrixConfig: (config: any) => api.post('/api/v1/settings/matrix-config', { config }),
  getDeployFactoryConfig: () => api.get('/api/v1/settings/deploy-factory-config'),
  saveDeployFactoryConfig: (config: any) => api.post('/api/v1/settings/deploy-factory-config', { config }),
  deployBalance: (params: { exchange: string; mode: string; market_type: string }) =>
    api.get('/api/v1/settings/deploy-balance', { params }),
  getBranding: () => api.get('/api/v1/settings/branding'),
  saveBranding: (branding: any) => api.post('/api/v1/settings/branding', { branding }),
  getBacktest: (lane: string) => api.get(`/api/v1/settings/backtest/${lane}`),
  saveBacktest: (lane: string, data: { form?: any; results?: any }) => api.post(`/api/v1/settings/backtest/${lane}`, data),
  allConfiguredAccounts: () => api.get('/api/v1/settings/all-configured-accounts'),
  cleanRam: () => api.post('/api/v1/settings/ram-clean'),
};

export const profileApi = {
  getState: () => api.get('/api/v1/profile/state'),
  saveState: (state: any) => api.post('/api/v1/profile/state', { state }),
};

export const universeApi = {
  exchanges: () => api.get('/api/v1/universe/exchanges'),
  marketTypes: (exchange: string) =>
    api.get('/api/v1/universe/market-types', { params: { exchange } }),
  coins: (exchange: string, marketType: string, preset: string) =>
    api.get('/api/v1/universe/coins', { params: { exchange, market_type: marketType, preset } }),
  validate: (symbols: string[], exchange: string, marketType: string) =>
    api.post('/api/v1/universe/validate', { symbols, exchange, market_type: marketType }),
};

export const tradesApi = {
  getAll: (params?: any) => api.get('/api/v1/trades', { params }),
  getMonthly: (params?: { mode?: string; market_type?: string }) =>
    api.get('/api/v1/trades/monthly', { params }),
  getStats: (params?: { mode?: string; market_type?: string }) =>
    api.get('/api/v1/trades/stats', { params }),
  clear: (params?: { mode?: string; market_type?: string; include_open?: boolean }) =>
    api.post('/api/v1/trades/clear', null, { params }),
  delete: (tradeId: number, params?: { include_open?: boolean }) =>
    api.delete(`/api/v1/trades/${tradeId}`, { params }),
};

/** First-time 1m download for 45–90 days can take several minutes. */
const backtestClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 600000,
  headers: { 'Content-Type': 'application/json' },
});

backtestClient.interceptors.request.use((config) => {
  if (!config.headers) {
    config.headers = new axios.AxiosHeaders();
  }
  config.headers['X-Profile-Id'] = activeProfileId;
  if (authToken) {
    config.headers['Authorization'] = `Bearer ${authToken}`;
  }
  if (impersonateUserId !== null) {
    config.headers['X-Impersonate-User-Id'] = String(impersonateUserId);
  }
  return config;
});

backtestClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (axios.isCancel(err) || err.code === 'ERR_CANCELED') {
      return Promise.reject(err);
    }
    if (err.response?.status === 404 || String(err.message || '').includes('404')) {
      return Promise.reject(err);
    }
    const detail = err.response?.data?.detail;
    const msg = typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((d: { msg?: string }) => d.msg || String(d)).join('; ')
        : err.message || 'Backtest API Error';
    triggerToast(msg, 'error');
    return Promise.reject(new Error(msg));
  }
);

export const backtestApi = {
  run: (config: Record<string, unknown>) =>
    backtestClient.post('/api/v1/backtest', config),
  runMulti: (config: Record<string, unknown>) =>
    backtestClient.post('/api/v1/backtest/multi', config),
  getRun: (runId: number) =>
    backtestClient.get(`/api/v1/backtest/${runId}`),
  getHistory: (params?: { market_type?: string; limit?: number }) =>
    backtestClient.get('/api/v1/backtest/history', { params }),
  deleteBatch: (runIds: number[]) =>
    backtestClient.delete('/api/v1/backtest/history/batch', { data: { run_ids: runIds } }),
  clearHistory: (params?: { market_type?: string }) =>
    backtestClient.delete('/api/v1/backtest/history/clear', { params }),
};
