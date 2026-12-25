'use client';

import { useEffect, useState } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [canAutoReload, setCanAutoReload] = useState(false);

  useEffect(() => {
    console.error('[GlobalError] Captured app crash:', error);

    // Check if user has not cleared cache (is logged in)
    const loggedIn = typeof window !== 'undefined' && localStorage.getItem('ss_logged_in') === 'true';
    if (loggedIn) {
      const lastReload = sessionStorage.getItem('ss_crash_reload_time');
      const now = Date.now();
      
      // Prevent infinite reload loops (require at least 8 seconds between reloads)
      if (!lastReload || now - parseInt(lastReload, 10) > 8000) {
        sessionStorage.setItem('ss_crash_reload_time', String(now));
        setCanAutoReload(true);
        const timer = setTimeout(() => {
          window.location.reload();
        }, 1500); // 1.5 second delay to show the auto-recovery message
        return () => clearTimeout(timer);
      }
    }
  }, [error]);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      background: '#070b14',
      color: '#f1f5fc',
      fontFamily: 'Inter, system-ui, sans-serif',
      padding: '20px',
      textAlign: 'center'
    }}>
      <div style={{
        background: 'rgba(255,255,255,0.03)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: 20,
        padding: '40px',
        maxWidth: 480,
        width: '100%',
        boxShadow: '0 24px 48px rgba(0,0,0,0.4)'
      }}>
        <div style={{ fontSize: 40, marginBottom: 20 }}>⚠️</div>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 10px', color: '#ff6b6b' }}>
          Application Crash Detected
        </h2>
        <p style={{ fontSize: 13, color: '#94a3b8', margin: '0 0 24px', lineHeight: 1.6 }}>
          Something went wrong while rendering the dashboard. 
          {canAutoReload ? ' Attempting to auto-recover and reload...' : ' Please try reloading manually or clear your browser cache.'}
        </p>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px',
              borderRadius: 8,
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              border: '1px solid rgba(59,130,246,0.4)',
              color: '#fff',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(59,130,246,0.3)'
            }}
          >
            Reload Page
          </button>
          
          <button
            onClick={() => reset()}
            style={{
              padding: '10px 20px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#94a3b8',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Reset State
          </button>
        </div>
      </div>
    </div>
  );
}
