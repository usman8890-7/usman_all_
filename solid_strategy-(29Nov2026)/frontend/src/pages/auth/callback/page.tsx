import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import supabase from '@/lib/supabase';
import Logo from '@/components/base/Logo';
import { loginUser, extractUserAvatar } from '@/hooks/useUserPlan';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');

  // ⚠️  CRITICAL: Prevent React StrictMode double-invocation from exchanging
  // the PKCE code twice. The code is single-use — a second call returns 400.
  const hasRunRef = useRef(false);

  useEffect(() => {
    // Guard: only run once even in React StrictMode (dev double-invoke)
    if (hasRunRef.current) return;
    hasRunRef.current = true;

    handle();

    async function handle() {
      try {
        const code    = searchParams.get('code');
        const errCode = searchParams.get('error');

        // 1. OAuth provider sent back an error (user cancelled, access denied, etc.)
        if (errCode) {
          const desc = searchParams.get('error_description') || 'OAuth sign-in was cancelled.';
          navigate('/auth/login?error=' + encodeURIComponent(desc), { replace: true });
          return;
        }

        // 2. No code in URL — user navigated here directly
        if (!code) {
          const { data: { session: existing } } = await supabase.auth.getSession();
          if (!existing) {
            navigate('/auth/login', { replace: true });
            return;
          }
          // Has a valid session already — fall through to MFA check
        }

        // 3. Exchange the PKCE code for a Supabase session (single use)
        if (code) {
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) {
            // If the code was already consumed (e.g. hot-reload), try to use existing session
            const { data: { session: fallbackSession } } = await supabase.auth.getSession();
            if (!fallbackSession) throw exchangeErr;
            // else — session exists (previous exchange succeeded), continue
          }
        }

        // 4. Get the established session
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('Authentication failed. Please try signing in again.');

        const user = session.user;
        const meta = user.user_metadata || {};

        // Comprehensive extraction across user_metadata and all linked identities (LinkedIn, Google, GitHub, etc.)
        const platformAvatar = extractUserAvatar(user);

        // 5. Upsert profile row (creates on first OAuth login, updates on subsequent)
        const fallbackEmail = user.email || meta.email || user.identities?.[0]?.identity_data?.email || `${meta.preferred_username || meta.user_name || user.id}@oauth.user`;
        const displayName = meta.full_name || meta.name || user.identities?.[0]?.identity_data?.full_name || user.identities?.[0]?.identity_data?.name || meta.preferred_username || meta.user_name || 'Trader';

        const profilePayload: any = {
          id:         user.id,
          email:      fallbackEmail,
          full_name:  displayName,
          provider:   user.app_metadata?.provider || 'oauth',
          updated_at: new Date().toISOString(),
        };
        if (platformAvatar) {
          profilePayload.avatar_url = platformAvatar;
        }

        await supabase.from('profiles').upsert(profilePayload, { onConflict: 'id', ignoreDuplicates: false });

        // 6. Check MFA (Authenticator Assurance Level)
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

        const customRedirect = searchParams.get('redirect');
        const targetDest = customRedirect ? decodeURIComponent(customRedirect) : '/app/dashboard';

        if (aal?.currentLevel === 'aal1' && aal?.nextLevel === 'aal2') {
          // MFA is enabled but not yet verified — route to 2FA page
          const provider = user.app_metadata?.provider || '';
          navigate(
            `/auth/two-factor?redirect=${encodeURIComponent(targetDest)}&source=oauth&provider=${provider}`,
            { replace: true }
          );
          return;
        }

        // 7. Fully authenticated — sync app state and go to target destination
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name,current_plan,account_type,avatar_url')
          .eq('id', user.id)
          .single();

        const resolvedAvatar = profile?.avatar_url || platformAvatar || null;

        loginUser(
          user.email || fallbackEmail,
          profile?.full_name || displayName,
          (profile?.current_plan || 'free') as any,
          (profile?.account_type || 'individual') as any,
          resolvedAvatar
        );

        navigate(targetDest, { replace: true });

      } catch (err: any) {
        console.error('[AuthCallback]', err);
        setError(err.message || 'Authentication failed. Please try again.');
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Error state ──────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6"
        style={{ background: 'oklch(var(--background-50))' }}>
        <div className="text-center max-w-sm">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'oklch(var(--danger-500)/0.1)', border: '1px solid oklch(var(--danger-500)/0.2)' }}>
            <i className="ri-error-warning-line text-xl text-danger-400" />
          </div>
          <h2 className="text-lg font-bold text-foreground-50 mb-2">Sign-in Failed</h2>
          <p className="text-sm text-foreground-400 mb-5 leading-relaxed">{error}</p>
          <button
            onClick={() => navigate('/auth/login', { replace: true })}
            className="px-6 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))', color: '#fff' }}>
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  // ── Loading / processing state ───────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-6"
      style={{ background: 'oklch(var(--background-50))' }}>
      <Logo size="md" />
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
        style={{ background: 'oklch(var(--primary-500)/0.08)', border: '1px solid oklch(var(--primary-500)/0.2)' }}>
        <i className="ri-loader-4-line animate-spin text-2xl text-primary-400" />
      </div>
      <div className="text-center">
        <p className="text-base font-semibold text-foreground-100 mb-1">Completing sign-in…</p>
        <p className="text-sm text-foreground-400">Verifying your identity and checking security settings.</p>
      </div>
    </div>
  );
}
