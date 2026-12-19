-- ====================================================================
-- SOLID STRATEGY — DATABASE MIGRATION SCRIPT (SUPABASE SCHEMA)
-- ====================================================================
-- This file configures the production database tables, references 
-- Supabase Auth, enables Row Level Security (RLS), and sets up triggers
-- to automatically provision accounts for new users.
-- Run this script inside the Supabase SQL Editor.
-- ====================================================================

-- ─── 1. EXTENSIONS & UTILITIES ─────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── 2. USER PROFILES TABLE ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    username TEXT UNIQUE,
    current_plan TEXT DEFAULT 'free',
    account_type TEXT DEFAULT 'individual',
    plan_activated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view their own profile" 
    ON public.profiles FOR SELECT 
    USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
    ON public.profiles FOR UPDATE 
    USING (auth.uid() = id);

-- ─── 3. EXCHANGE CONNECTIONS TABLE ──────────────────────────────────
CREATE TABLE IF NOT EXISTS public.exchange_connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exchange TEXT NOT NULL,
    api_key_encrypted TEXT,
    secret_encrypted TEXT,
    passphrase_encrypted TEXT,
    label TEXT,
    mode TEXT DEFAULT 'live',
    is_active BOOLEAN DEFAULT true,
    permissions TEXT[],
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, exchange, mode)
);

-- Enable RLS on Exchange Connections
ALTER TABLE public.exchange_connections ENABLE ROW LEVEL SECURITY;

-- Exchange Connections Policies
CREATE POLICY "Users can access their own exchange connections" 
    ON public.exchange_connections FOR ALL 
    USING (auth.uid() = user_id);

-- ─── 4. TRADING BOTS TABLE ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.trading_bots (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    strategy_id TEXT,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('paper', 'demo', 'live')),
    exchange TEXT NOT NULL,
    symbol TEXT NOT NULL,
    status TEXT DEFAULT 'stopped' CHECK (status IN ('running', 'paused', 'stopped', 'error')),
    capital_allocation NUMERIC(16,4) DEFAULT 1000.00,
    leverage INT DEFAULT 1,
    stats JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on Trading Bots
ALTER TABLE public.trading_bots ENABLE ROW LEVEL SECURITY;

-- Trading Bots Policies
CREATE POLICY "Users can manage their own trading bots" 
    ON public.trading_bots FOR ALL 
    USING (auth.uid() = user_id);

-- ─── 5. TRADING POSITIONS TABLE ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.trading_positions (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL CHECK (mode IN ('paper', 'demo', 'live')),
    exchange TEXT NOT NULL,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
    quantity NUMERIC(20,8) NOT NULL,
    entry_price NUMERIC(20,8) NOT NULL,
    mark_price NUMERIC(20,8) NOT NULL,
    liquidation_price NUMERIC(20,8),
    leverage INT DEFAULT 1,
    margin_type TEXT DEFAULT 'isolated' CHECK (margin_type IN ('isolated', 'cross')),
    unrealized_pnl NUMERIC(16,4) DEFAULT 0.00,
    realized_pnl NUMERIC(16,4) DEFAULT 0.00,
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'closed', 'liquidated')),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on Trading Positions
ALTER TABLE public.trading_positions ENABLE ROW LEVEL SECURITY;

-- Trading Positions Policies
CREATE POLICY "Users can manage their own trading positions" 
    ON public.trading_positions FOR ALL 
    USING (auth.uid() = user_id);

-- ─── 6. PAPER TRADING ACCOUNTS ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.paper_accounts (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    spot_balance NUMERIC(16,4) DEFAULT 50000.00,
    futures_balance NUMERIC(16,4) DEFAULT 100000.00,
    currency TEXT DEFAULT 'USDT',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on Paper Accounts
ALTER TABLE public.paper_accounts ENABLE ROW LEVEL SECURITY;

-- Paper Accounts Policies
CREATE POLICY "Users can manage their own paper accounts" 
    ON public.paper_accounts FOR ALL 
    USING (auth.uid() = user_id);

-- ─── 7. DEMO TRADING ACCOUNTS ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.demo_accounts (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    spot_balance NUMERIC(16,4) DEFAULT 100000.00,
    futures_balance NUMERIC(16,4) DEFAULT 200000.00,
    currency TEXT DEFAULT 'USDT',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on Demo Accounts
ALTER TABLE public.demo_accounts ENABLE ROW LEVEL SECURITY;

-- Demo Accounts Policies
CREATE POLICY "Users can manage their own demo accounts" 
    ON public.demo_accounts FOR ALL 
    USING (auth.uid() = user_id);

-- ─── 8. EMAIL LOGS TABLE ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    event TEXT NOT NULL,
    recipient TEXT NOT NULL,
    sender TEXT NOT NULL,
    subject TEXT NOT NULL,
    message_id TEXT,
    status TEXT DEFAULT 'sent',
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on Email Logs
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

-- Email Logs Policies
CREATE POLICY "Users can view their own email logs" 
    ON public.email_logs FOR SELECT 
    USING (auth.uid() = user_id);

-- ─── 9. AUTH SIGNUP TRIGGERS ───────────────────────────────────────
-- Automatically provision profiles, paper accounts, and demo accounts 
-- when a new user registers in Supabase Auth.

CREATE OR REPLACE FUNCTION public.handle_new_user_signup()
RETURNS TRIGGER AS $$
BEGIN
    -- Provision profile
    INSERT INTO public.profiles (id, full_name, username, current_plan, account_type, plan_activated_at)
    VALUES (
        new.id,
        coalesce(new.raw_user_meta_data->>'full_name', new.email),
        coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
        coalesce(new.raw_user_meta_data->>'current_plan', 'free'),
        coalesce(new.raw_user_meta_data->>'account_type', 'individual'),
        timezone('utc'::text, now())
    ) ON CONFLICT (id) DO NOTHING;

    -- Provision paper account
    INSERT INTO public.paper_accounts (user_id, spot_balance, futures_balance, currency, is_active)
    VALUES (new.id, 50000.00, 100000.00, 'USDT', true)
    ON CONFLICT (user_id) DO NOTHING;

    -- Provision demo account
    INSERT INTO public.demo_accounts (user_id, spot_balance, futures_balance, currency, is_active)
    VALUES (new.id, 100000.00, 200000.00, 'USDT', true)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_signup();

-- ─── 10. QUANTITATIVE SIGNALS PERSISTENCE TABLE ─────────────────────
CREATE TABLE IF NOT EXISTS public.signals (
    id TEXT PRIMARY KEY,
    pair TEXT NOT NULL,
    symbol TEXT NOT NULL,
    type TEXT NOT NULL,
    timeframe TEXT NOT NULL,
    category TEXT NOT NULL,
    market_cap TEXT NOT NULL,
    volume_24h TEXT NOT NULL,
    entry_price NUMERIC(20,8) NOT NULL,
    target_price NUMERIC(20,8) NOT NULL,
    stop_loss_price NUMERIC(20,8) NOT NULL,
    target_gain TEXT NOT NULL,
    stop_loss_pct TEXT NOT NULL,
    risk_reward TEXT NOT NULL,
    confidence INT NOT NULL,
    macro_driver TEXT,
    technical_driver TEXT,
    fail_safe TEXT,
    indicators TEXT[],
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'target_hit', 'stop_loss', 'breakeven')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    closed_at TIMESTAMPTZ,
    exit_price NUMERIC(20,8),
    realized_pnl TEXT,
    is_profit BOOLEAN,
    hold_duration TEXT
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.signals ENABLE ROW LEVEL SECURITY;

-- Allow public read and write access for easy sandbox testing
CREATE POLICY "Allow public read access" ON public.signals FOR SELECT USING (true);
CREATE POLICY "Allow public write access" ON public.signals FOR ALL USING (true) WITH CHECK (true);

