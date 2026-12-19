-- ====================================================================
-- SOLID STRATEGY — PASSKEY / WebAuthn + OAUTH SCHEMA MIGRATION
-- ====================================================================
-- Safe to run multiple times (uses IF NOT EXISTS).
-- Run this in the Supabase SQL Editor after supabase_mfa_setup.sql
-- ====================================================================

-- ─── 1. PASSKEY CREDENTIALS TABLE ───────────────────────────────────
-- Stores WebAuthn public key credentials. NEVER stores biometric data.
-- Biometric verification happens entirely on the user's device.
CREATE TABLE IF NOT EXISTS public.passkey_credentials (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    credential_id   TEXT NOT NULL UNIQUE,
    public_key      TEXT NOT NULL,
    sign_count      BIGINT DEFAULT 0 NOT NULL,
    device_name     TEXT DEFAULT 'Unknown Device',
    created_at      TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    last_used_at    TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_passkey_credentials_user_id ON public.passkey_credentials(user_id);
CREATE INDEX IF NOT EXISTS idx_passkey_credentials_credential_id ON public.passkey_credentials(credential_id);

-- Enable RLS
ALTER TABLE public.passkey_credentials ENABLE ROW LEVEL SECURITY;

-- Service role has full access
DROP POLICY IF EXISTS "service_role_passkey_full_access" ON public.passkey_credentials;
CREATE POLICY "service_role_passkey_full_access"
    ON public.passkey_credentials FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Users can only view their own passkeys
DROP POLICY IF EXISTS "users_view_own_passkeys" ON public.passkey_credentials;
CREATE POLICY "users_view_own_passkeys"
    ON public.passkey_credentials FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Users cannot insert/update/delete directly (backend does it via service role)
DROP POLICY IF EXISTS "no_direct_user_passkey_write" ON public.passkey_credentials;
CREATE POLICY "no_direct_user_passkey_write"
    ON public.passkey_credentials FOR INSERT TO authenticated, anon WITH CHECK (false);

-- ─── 2. PASSKEY CHALLENGES TABLE ────────────────────────────────────
-- Temporary table for WebAuthn challenge-response nonces.
-- Challenges expire after 5 minutes and are single-use.
CREATE TABLE IF NOT EXISTS public.passkey_challenges (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    challenge   TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.passkey_challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_challenges_full_access" ON public.passkey_challenges;
CREATE POLICY "service_role_challenges_full_access"
    ON public.passkey_challenges FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "no_direct_user_challenge_access" ON public.passkey_challenges;
CREATE POLICY "no_direct_user_challenge_access"
    ON public.passkey_challenges FOR ALL TO authenticated, anon USING (false);

-- ─── 3. UPGRADE PROFILES TABLE FOR OAUTH ────────────────────────────
-- Add provider column to track sign-in method
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'email';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now());

-- ─── 4. UPGRADE SECURITY EVENTS TABLE ───────────────────────────────
-- Add details column for richer event logging
ALTER TABLE public.security_events ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}'::jsonb;

-- ─── 5. PASSKEY COUNT VIEW ──────────────────────────────────────────
-- Helper view so authenticated users can see their passkey count
DROP VIEW IF EXISTS public.user_passkey_count;
CREATE VIEW public.user_passkey_count AS
SELECT user_id, COUNT(*) as passkey_count
FROM public.passkey_credentials
GROUP BY user_id;

-- Grant access to the view
GRANT SELECT ON public.user_passkey_count TO authenticated;

-- ====================================================================
-- DONE — Run supabase_mfa_setup.sql first if you haven't already
-- ====================================================================
