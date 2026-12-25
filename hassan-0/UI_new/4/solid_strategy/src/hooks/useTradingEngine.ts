import { useState, useEffect, useCallback, useRef } from 'react';
import supabase from '@/lib/supabase';

// ─── Types ───

export interface TradingOrder {
  id: number;
  user_id: string;
  bot_id: string | null;
  strategy_id: string | null;
  mode: 'paper' | 'demo' | 'live';
  exchange: string;
  exchange_order_id: string | null;
  client_order_id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'MARKET' | 'STOP_LIMIT' | 'OCO' | 'TRAILING_STOP';
  quantity: number;
  price: number | null;
  stop_price: number | null;
  filled_quantity: number;
  avg_fill_price: number;
  status: 'pending' | 'open' | 'partially_filled' | 'filled' | 'canceled' | 'rejected' | 'expired' | 'canceling';
  time_in_force: 'GTC' | 'IOC' | 'FOK' | 'GTD';
  reduce_only: boolean;
  post_only: boolean;
  leverage: number;
  commission: number;
  error_reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  trade_fills?: TradeFill[];
}

export interface TradeFill {
  id: number;
  order_id: number;
  exchange_trade_id: string | null;
  price: number;
  quantity: number;
  commission: number;
  commission_asset: string;
  is_maker: boolean;
  filled_at: string;
}

export interface TradingPosition {
  id: number;
  user_id: string;
  mode: 'paper' | 'demo' | 'live';
  exchange: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  quantity: number;
  entry_price: number;
  mark_price: number;
  liquidation_price: number | null;
  leverage: number;
  margin_type: 'isolated' | 'cross';
  unrealized_pnl: number;
  realized_pnl: number;
  status: 'open' | 'closed' | 'liquidated';
  created_at: string;
  updated_at: string;
}

export interface TradingBot {
  id: number;
  user_id: string;
  strategy_id: string | null;
  name: string;
  mode: 'paper' | 'demo' | 'live';
  exchange: string;
  symbol: string;
  status: 'running' | 'paused' | 'stopped' | 'error';
  capital_allocation: number;
  leverage: number;
  stats: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface PaperAccount {
  user_id: string;
  spot_balance: number;
  futures_balance: number;
  currency: string;
  is_active: boolean;
}

export interface DemoAccount {
  user_id: string;
  spot_balance: number;
  futures_balance: number;
  currency: string;
  is_active: boolean;
}

export interface NewOrderParams {
  mode: 'paper' | 'demo' | 'live';
  exchange?: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'MARKET' | 'STOP_LIMIT' | 'OCO' | 'TRAILING_STOP';
  quantity: number;
  price?: number;
  stop_price?: number;
  time_in_force?: 'GTC' | 'IOC' | 'FOK' | 'GTD';
  reduce_only?: boolean;
  post_only?: boolean;
  leverage?: number;
  bot_id?: string;
  strategy_id?: string;
  metadata?: Record<string, unknown>;
}

// ─── Hook ───

export function useTradingEngine(mode?: 'paper' | 'demo' | 'live') {
  const [orders, setOrders] = useState<TradingOrder[]>([]);
  const [positions, setPositions] = useState<TradingPosition[]>([]);
  const [bots, setBots] = useState<TradingBot[]>([]);
  const [paperAccount, setPaperAccount] = useState<PaperAccount | null>(null);
  const [demoAccount, setDemoAccount] = useState<DemoAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const executeLockRef = useRef(false);

  const fetchOrders = useCallback(async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.access_token) return;

    const token = session.session.access_token;

    const params = new URLSearchParams();
    if (mode) params.set('mode', mode);
    params.set('limit', '100');

    const funcUrl = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/create-order/orders?${params.toString()}`;
    const response = await fetch(funcUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.ok) {
      const result = await response.json();
      setOrders(result.data || []);
    }
  }, [mode]);

  const fetchPositions = useCallback(async () => {
    let query = supabase.from('trading_positions').select('*').order('created_at', { ascending: false });
    if (mode) query = query.eq('mode', mode).eq('status', 'open');

    const { data, error: posError } = await query;
    if (!posError && data) {
      setPositions(data as TradingPosition[]);
    }
  }, [mode]);

  const fetchBots = useCallback(async () => {
    let query = supabase.from('trading_bots').select('*').order('created_at', { ascending: false });
    if (mode) query = query.eq('mode', mode);

    const { data, error: botError } = await query;
    if (!botError && data) {
      setBots(data as TradingBot[]);
    }
  }, [mode]);

  const fetchAccounts = useCallback(async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.user?.id) return;

    const userId = session.session.user.id;

    const { data: paper } = await supabase
      .from('paper_accounts')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (paper) {
      setPaperAccount(paper as PaperAccount);
    } else {
      const { data: newPaper } = await supabase
        .from('paper_accounts')
        .insert({ user_id: userId })
        .select('*')
        .single();

      if (newPaper) setPaperAccount(newPaper as PaperAccount);
    }

    const { data: demo } = await supabase
      .from('demo_accounts')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (demo) {
      setDemoAccount(demo as DemoAccount);
    } else {
      const { data: newDemo } = await supabase
        .from('demo_accounts')
        .insert({ user_id: userId })
        .select('*')
        .single();

      if (newDemo) setDemoAccount(newDemo as DemoAccount);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([fetchOrders(), fetchPositions(), fetchBots(), fetchAccounts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trading data');
    } finally {
      setLoading(false);
    }
  }, [fetchOrders, fetchPositions, fetchBots, fetchAccounts]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ─── Create Order ───
  const createOrder = useCallback(async (params: NewOrderParams): Promise<TradingOrder | null> => {
    setError(null);
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.access_token) {
      setError('Not authenticated');
      return null;
    }

    const token = session.session.access_token;
    const funcUrl = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/create-order/orders`;

    const response = await fetch(funcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    const result = await response.json();

    if (!response.ok) {
      setError(result.error?.message || 'Failed to create order');
      return null;
    }

    await fetchOrders();
    return result.data as TradingOrder;
  }, [fetchOrders]);

  // ─── Execute Order ───
  const executeOrder = useCallback(async (orderId: number) => {
    setError(null);
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.access_token) {
      setError('Not authenticated');
      return null;
    }

    const token = session.session.access_token;
    const funcUrl = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/execution-engine/execute`;

    const response = await fetch(funcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderId }),
    });

    const result = await response.json();

    if (!response.ok) {
      setError(result.error?.message || 'Execution failed');
      return null;
    }

    await Promise.all([fetchOrders(), fetchPositions()]);
    return result.data;
  }, [fetchOrders, fetchPositions]);

  // ─── Batch Execute ───
  const batchExecute = useCallback(async (targetMode?: string, botId?: string) => {
    if (executeLockRef.current) return;
    executeLockRef.current = true;

    setError(null);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) {
        setError('Not authenticated');
        return null;
      }

      const token = session.session.access_token;
      const funcUrl = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/execution-engine/batch-execute`;

      const response = await fetch(funcUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: targetMode || mode, botId }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error?.message || 'Batch execution failed');
        return null;
      }

      await Promise.all([fetchOrders(), fetchPositions()]);
      return result.data;
    } finally {
      executeLockRef.current = false;
    }
  }, [mode, fetchOrders, fetchPositions]);

  // ─── Cancel Order ───
  const cancelOrder = useCallback(async (orderId: number) => {
    setError(null);
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.access_token) {
      setError('Not authenticated');
      return null;
    }

    const token = session.session.access_token;
    const funcUrl = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/create-order/orders/${orderId}/cancel`;

    const response = await fetch(funcUrl, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
    });

    const result = await response.json();

    if (!response.ok) {
      setError(result.error?.message || 'Cancel failed');
      return null;
    }

    await fetchOrders();
    return result.data;
  }, [fetchOrders]);

  // ─── Create Bot ───
  const createBot = useCallback(async (params: {
    name: string;
    mode: 'paper' | 'demo' | 'live';
    exchange?: string;
    symbol: string;
    strategy_id?: string;
    capital_allocation?: number;
    leverage?: number;
  }): Promise<TradingBot | null> => {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.user?.id) {
      setError('Not authenticated');
      return null;
    }

    const { data, error: insertErr } = await supabase
      .from('trading_bots')
      .insert({
        user_id: session.session.user.id,
        name: params.name,
        mode: params.mode,
        exchange: params.exchange || 'binance',
        symbol: params.symbol.toUpperCase(),
        strategy_id: params.strategy_id || null,
        capital_allocation: params.capital_allocation || 1000,
        leverage: params.leverage || 1,
        status: 'stopped',
      })
      .select('*')
      .single();

    if (insertErr) {
      setError(insertErr.message);
      return null;
    }

    await fetchBots();
    return data as TradingBot;
  }, [fetchBots]);

  // ─── Update Bot Status ───
  const updateBotStatus = useCallback(async (botId: number, status: 'running' | 'paused' | 'stopped') => {
    const { error: updateErr } = await supabase
      .from('trading_bots')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', botId);

    if (updateErr) {
      setError(updateErr.message);
      return null;
    }

    await fetchBots();
    return true;
  }, [fetchBots]);

  // ─── Update Paper Account Balance ───
  const updatePaperBalance = useCallback(async (spotBalance?: number, futuresBalance?: number) => {
    const { data: session } = await supabase.auth.getSession();
    if (!session?.session?.user?.id) return;

    const updates: Record<string, number> = {};
    if (spotBalance !== undefined) updates.spot_balance = spotBalance;
    if (futuresBalance !== undefined) updates.futures_balance = futuresBalance;
    updates.updated_at = new Date().toISOString() as unknown as number;

    await supabase
      .from('paper_accounts')
      .update(updates)
      .eq('user_id', session.session.user.id);

    await fetchAccounts();
  }, [fetchAccounts]);

  // ─── Full Order Lifecycle: Create → Execute ───
  const submitAndExecute = useCallback(async (params: NewOrderParams) => {
    const order = await createOrder(params);
    if (!order) return null;

    const result = await executeOrder(order.id);
    return result;
  }, [createOrder, executeOrder]);

  return {
    orders,
    positions,
    bots,
    paperAccount,
    demoAccount,
    loading,
    error,
    refreshAll,
    createOrder,
    executeOrder,
    batchExecute,
    cancelOrder,
    createBot,
    updateBotStatus,
    updatePaperBalance,
    submitAndExecute,
    fetchOrders,
    fetchPositions,
    fetchBots,
  };
}

export default useTradingEngine;