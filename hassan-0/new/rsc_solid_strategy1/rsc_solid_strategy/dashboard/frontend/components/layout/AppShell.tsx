'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { canAccessPath, getDefaultAuthedPath } from '@/lib/authz';

// ─── Premium Offline / Reconnecting Screen ───────────────────────────────────
function OfflineScreen({ refreshToken }: { refreshToken: () => Promise<string | null> }) {
  const [attempts, setAttempts] = useState(0);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const attemptsRef = useRef(0);

  // Increment attempt counter every 5 seconds to show live activity
  useEffect(() => {
    const id = setInterval(() => {
      attemptsRef.current += 1;
      setAttempts(attemptsRef.current);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const handleReconnect = useCallback(async () => {
    if (isReconnecting) return;
    setIsReconnecting(true);
    try {
      await refreshToken();
    } finally {
      setIsReconnecting(false);
    }
  }, [isReconnecting, refreshToken]);

  const statusRows = [
    { label: 'Auth Service', ok: false },
    { label: 'Market Data Feed', ok: false },
    { label: 'Session State', ok: true },
  ];

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(30,58,138,0.18) 0%, #070b14 70%)',
      color: '#f1f5fc',
      fontFamily: 'Inter, system-ui, sans-serif',
      padding: '20px',
      textAlign: 'center',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Ambient glow blobs */}
      <div style={{
        position: 'absolute', top: '-120px', left: '50%', transform: 'translateX(-50%)',
        width: 500, height: 500,
        background: 'radial-gradient(circle, rgba(59,130,246,0.07) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', bottom: '-80px', left: '30%',
        width: 300, height: 300,
        background: 'radial-gradient(circle, rgba(99,102,241,0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Triple-ring spinner */}
      <div style={{ position: 'relative', width: 120, height: 120, marginBottom: 32 }}>
        {/* Outer glow pulse ring */}
        <div style={{
          position: 'absolute', inset: -8,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)',
          animation: 'ss-pulse 2.5s ease-in-out infinite',
        }} />
        {/* Outer track ring */}
        <div style={{
          position: 'absolute', inset: 0,
          borderRadius: '50%',
          border: '2px solid rgba(59,130,246,0.12)',
        }} />
        {/* Outer spinning arc – fast */}
        <div style={{
          position: 'absolute', inset: 0,
          borderRadius: '50%',
          border: '2.5px solid transparent',
          borderTopColor: '#3b82f6',
          borderRightColor: 'rgba(59,130,246,0.3)',
          animation: 'ss-spin 1.2s cubic-bezier(0.4,0,0.6,1) infinite',
        }} />
        {/* Middle track ring */}
        <div style={{
          position: 'absolute', inset: 18,
          borderRadius: '50%',
          border: '2px solid rgba(99,102,241,0.1)',
        }} />
        {/* Middle spinning arc – slow, counter-clockwise */}
        <div style={{
          position: 'absolute', inset: 18,
          borderRadius: '50%',
          border: '2.5px solid transparent',
          borderBottomColor: '#6366f1',
          borderLeftColor: 'rgba(99,102,241,0.3)',
          animation: 'ss-spin-reverse 2s linear infinite',
        }} />
        {/* Inner track ring */}
        <div style={{
          position: 'absolute', inset: 36,
          borderRadius: '50%',
          border: '1.5px solid rgba(59,130,246,0.15)',
        }} />
        {/* Inner spinning arc – medium */}
        <div style={{
          position: 'absolute', inset: 36,
          borderRadius: '50%',
          border: '1.5px solid transparent',
          borderTopColor: 'rgba(96,165,250,0.7)',
          animation: 'ss-spin 0.8s linear infinite',
        }} />
        {/* Center icon */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 28,
          animation: 'ss-pulse-icon 2s ease-in-out infinite',
        }}>⚡</div>
      </div>

      {/* Glassmorphism card */}
      <div style={{
        background: 'rgba(255,255,255,0.03)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: 20,
        padding: '32px 40px',
        maxWidth: 420,
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 20,
        boxShadow: '0 24px 48px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}>
        {/* Badge */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: 'rgba(59,130,246,0.1)',
          border: '1px solid rgba(59,130,246,0.2)',
          borderRadius: 999, padding: '4px 12px',
          fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
          color: '#60a5fa', textTransform: 'uppercase',
        }}>
          <span style={{
            width: 6, height: 6, borderRadius: '50%',
            background: '#60a5fa',
            animation: 'ss-blink 1s step-start infinite',
            display: 'inline-block',
          }} />
          Auto-Reconnecting
        </div>

        {/* Heading */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{
            fontSize: 22, fontWeight: 700, margin: 0,
            letterSpacing: '-0.03em', color: '#f8fafc',
            lineHeight: 1.2,
          }}>
            System Connection Lost
          </h2>
          <p style={{
            fontSize: 13, color: '#94a3b8', margin: 0,
            lineHeight: 1.65, maxWidth: 320,
          }}>
            The trading system is restarting or under heavy load.
            Your session is preserved — we are reconnecting automatically.
          </p>
        </div>

        {/* Status rows */}
        <div style={{
          width: '100%',
          display: 'flex', flexDirection: 'column', gap: 8,
          padding: '14px 16px',
          background: 'rgba(0,0,0,0.2)',
          borderRadius: 12,
          border: '1px solid rgba(255,255,255,0.05)',
        }}>
          {statusRows.map(({ label, ok }) => (
            <div key={label} style={{
              display: 'flex', alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12,
            }}>
              <span style={{ color: '#94a3b8', fontWeight: 500 }}>{label}</span>
              <span style={{
                display: 'flex', alignItems: 'center', gap: 6,
                color: ok ? '#34d399' : '#f59e0b',
                fontWeight: 600, fontSize: 11,
              }}>
                <span style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: ok ? '#34d399' : '#f59e0b',
                  animation: ok ? 'none' : 'ss-blink 1.2s step-start infinite',
                  display: 'inline-block',
                }} />
                {ok ? 'Preserved' : 'Awaiting...'}
              </span>
            </div>
          ))}
        </div>

        {/* Attempt counter */}
        <p style={{ fontSize: 11, color: '#475569', margin: 0, fontVariantNumeric: 'tabular-nums' }}>
          Reconnect attempt{attempts !== 1 ? 's' : ''}:{' '}
          <span style={{ color: '#64748b', fontWeight: 600 }}>{attempts}</span>
        </p>

        {/* Reconnect button */}
        <button
          id="offline-reconnect-btn"
          onClick={handleReconnect}
          disabled={isReconnecting}
          style={{
            width: '100%',
            padding: '12px 24px',
            borderRadius: 10,
            background: isReconnecting
              ? 'rgba(59,130,246,0.3)'
              : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
            border: '1px solid rgba(59,130,246,0.4)',
            color: '#fff',
            fontSize: 13, fontWeight: 700,
            cursor: isReconnecting ? 'not-allowed' : 'pointer',
            boxShadow: isReconnecting ? 'none' : '0 4px 20px rgba(59,130,246,0.35)',
            transition: 'all 0.15s ease',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}
          onMouseEnter={(e) => { if (!isReconnecting) e.currentTarget.style.transform = 'translateY(-1px)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
          onMouseDown={(e) => { if (!isReconnecting) e.currentTarget.style.transform = 'scale(0.98)'; }}
          onMouseUp={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
        >
          {isReconnecting ? (
            <>
              <span style={{
                width: 12, height: 12, borderRadius: '50%',
                border: '2px solid rgba(255,255,255,0.3)',
                borderTopColor: '#fff',
                animation: 'ss-spin 0.7s linear infinite',
                display: 'inline-block', flexShrink: 0,
              }} />
              Reconnecting...
            </>
          ) : '⟳  Reconnect Now'}
        </button>
      </div>

      {/* Tagline */}
      <p style={{
        marginTop: 24, fontSize: 11,
        color: '#1e293b', fontWeight: 500, letterSpacing: '0.05em',
      }}>
        SOLID STRATEGY · SESSION PROTECTED
      </p>

      <style>{`
        @keyframes ss-spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes ss-spin-reverse {
          from { transform: rotate(360deg); }
          to   { transform: rotate(0deg); }
        }
        @keyframes ss-pulse {
          0%, 100% { opacity: 0.5; transform: scale(1); }
          50%       { opacity: 1;   transform: scale(1.08); }
        }
        @keyframes ss-pulse-icon {
          0%, 100% { opacity: 0.7; }
          50%       { opacity: 1; }
        }
        @keyframes ss-blink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0; }
        }
      `}</style>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading, isServerOffline, refreshToken } = useAuth();
  const pathname = usePathname() || '';
  const router = useRouter();

  const isAuthPage = pathname.startsWith('/auth/');
  const isLandingPage = pathname === '/';
  const isPublicPage = isAuthPage || isLandingPage;
  const hasRouteAccess = isPublicPage || canAccessPath(user, pathname);

  useEffect(() => {
    // Skip auth redirect for public pages (landing '/' and auth pages)
    if (!isLoading && !isAuthenticated && !isPublicPage && !isServerOffline) {
      const nextPath = typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : pathname;
      router.replace(`/auth/login?next=${encodeURIComponent(nextPath)}`);
      return;
    }
    if (!isLoading && isAuthenticated && !hasRouteAccess) {
      const fallbackPath = getDefaultAuthedPath(user);
      if (pathname !== fallbackPath) {
        router.replace(fallbackPath);
      }
    }
  }, [hasRouteAccess, isAuthenticated, isLoading, isPublicPage, isServerOffline, pathname, router, user]);

  useEffect(() => {
    if (typeof window === 'undefined' || isPublicPage) return;
    let cancelled = false;

    const checkDeployVersion = async () => {
      try {
        const res = await fetch(`/deploy-version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const version = String(data.version || '');
        if (!version || cancelled) return;
        const key = 'ss_deploy_version';
        const reloadKey = 'ss_deploy_reload_version';
        const previous = window.localStorage.getItem(key);
        window.localStorage.setItem(key, version);
        if (previous && previous !== version && window.sessionStorage.getItem(reloadKey) !== version) {
          window.sessionStorage.setItem(reloadKey, version);
          window.location.reload();
        }
      } catch {
        // Version polling is best-effort; never block the trading UI.
      }
    };

    checkDeployVersion();
    const id = window.setInterval(checkDeployVersion, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [isAuthPage]);

  // Show a sleek, premium dark-themed spinner while authentication resolves
  if (isLoading && !isPublicPage) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: '#070b14',
        color: 'var(--accent)',
        gap: 12,
      }}>
        <div style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          border: '3px solid var(--border-color)',
          borderTopColor: 'var(--accent)',
          animation: 'spin-anim 1s linear infinite',
        }} />
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
          SECURE LOAD...
        </span>
        <style>{`
          @keyframes spin-anim {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // Show a beautiful, professional offline screen if the server connection is lost
  if (isServerOffline && !isPublicPage) {
    return (
      <OfflineScreen refreshToken={refreshToken} />
    );
  }

  // Render a clean black backdrop while redirecting unauthenticated guests
  if (!isAuthenticated && !isPublicPage) {
    return <div style={{ minHeight: '100vh', background: '#070b14' }} />;
  }

  if (isAuthenticated && !hasRouteAccess && !isPublicPage) {
    return <div style={{ minHeight: '100vh', background: '#070b14' }} />;
  }

  // Render public pages (landing, login/signup) standalone without sidebar/topbar wrappers
  if (isPublicPage) {
    return (
      <div style={{ minHeight: '100vh', background: '#070b14' }}>
        {children}
      </div>
    );
  }

  return (
    <div className="app-layout-wrapper">
      <Sidebar />
      <div className="app-content-wrapper">
        <TopBar />
        <main className="app-main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
