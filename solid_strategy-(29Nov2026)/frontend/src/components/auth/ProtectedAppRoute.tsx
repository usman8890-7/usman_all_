import { useEffect, useState } from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import supabase from '@/lib/supabase';
import { loginUser, logoutUser, extractUserAvatar } from '@/hooks/useUserPlan';

interface AuthCache {
  authenticated: boolean;
  mfaRequired: boolean;
  timestamp: number;
}

// Global in-memory cache to eliminate loading delay between page transitions
let cachedAuth: AuthCache | null = null;

export default function ProtectedAppRoute() {
  const location = useLocation();
  const hasCache = !!cachedAuth && (Date.now() - cachedAuth.timestamp < 300000); // 5 minutes cache

  const [loading, setLoading] = useState(!hasCache);
  const [authenticated, setAuthenticated] = useState(hasCache ? cachedAuth!.authenticated : false);
  const [mfaRequired, setMfaRequired] = useState(hasCache ? cachedAuth!.mfaRequired : false);

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      try {
        // 1. Check for active Supabase session
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          cachedAuth = { authenticated: false, mfaRequired: false, timestamp: Date.now() };
          if (active) {
            setAuthenticated(false);
            setLoading(false);
          }
          return;
        }

        // 2. Check Authenticator Assurance Level (MFA status)
        const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalError) throw aalError;

        if (aal.currentLevel === 'aal1' && aal.nextLevel === 'aal2') {
          // Check if MFA has been bypassed (e.g. via recovery code verify)
          const isBypassed = sessionStorage.getItem('ss_mfa_bypassed') === 'true';
          if (!isBypassed) {
            cachedAuth = { authenticated: true, mfaRequired: true, timestamp: Date.now() };
            if (active) {
              setMfaRequired(true);
              setAuthenticated(true);
              setLoading(false);
            }
            return;
          }
        }

        // 3. Fully authenticated (AAL2 or AAL1 without MFA enabled)
        // Non-blocking profile sync for instant page renders
        supabase
          .from('profiles')
          .select('full_name, current_plan, account_type, avatar_url')
          .eq('id', session.user.id)
          .single()
          .then(({ data: profile }) => {
            const platformAvatar = extractUserAvatar(session.user);
            const resolvedAvatar = profile?.avatar_url || platformAvatar || null;
            const email = session.user.email || session.user.user_metadata?.email || session.user.identities?.[0]?.identity_data?.email || '';
            const name = profile?.full_name || session.user.user_metadata?.full_name || session.user.user_metadata?.name || 'Trader';

            loginUser(
              email,
              name,
              (profile?.current_plan || session.user.user_metadata?.current_plan || 'free') as any,
              (profile?.account_type || session.user.user_metadata?.account_type || 'individual') as any,
              resolvedAvatar
            );

            // If profile in database did not have avatar_url but platform has one, backfill it
            if (!profile?.avatar_url && platformAvatar) {
              supabase
                .from('profiles')
                .update({ avatar_url: platformAvatar, updated_at: new Date().toISOString() })
                .eq('id', session.user.id)
                .then(() => {});
            }
          })
          .catch(() => {});

        cachedAuth = { authenticated: true, mfaRequired: false, timestamp: Date.now() };

        if (active) {
          setMfaRequired(false);
          setAuthenticated(true);
          setLoading(false);
        }
      } catch (err) {
        console.error('[ProtectedAppRoute] Error checking session:', err);
        cachedAuth = { authenticated: false, mfaRequired: false, timestamp: Date.now() };
        if (active) {
          setAuthenticated(false);
          setLoading(false);
        }
      }
    }

    checkAuth();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        cachedAuth = null;
        logoutUser();
        if (active) {
          setAuthenticated(false);
          setMfaRequired(false);
        }
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        checkAuth();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background-50 flex flex-col items-center justify-center gap-3">
        <i className="ri-loader-4-line animate-spin text-3xl text-primary-500" />
        <span className="text-xs font-semibold text-foreground-400">Loading your session...</span>
      </div>
    );
  }

  // 1. If not logged in, redirect to login page with the redirect return path
  if (!authenticated) {
    return <Navigate to={`/auth/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  // 2. If logged in but MFA challenge is not completed, redirect to the two-factor challenge screen
  if (mfaRequired) {
    return <Navigate to={`/auth/two-factor?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  // 3. Fully authenticated - render children routes instantly
  return <Outlet />;
}
