'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';

function OAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { oauthLogin } = useAuth();
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const processOAuth = async () => {
      try {
        const provider = searchParams.get('provider');
        if (!provider || (provider !== 'google' && provider !== 'facebook')) {
          throw new Error('Invalid OAuth provider specified.');
        }

        // Standard client-side flow sends token in hash fragment (Implicit Flow)
        // e.g. #access_token=... or #id_token=... or #credential=...
        const hash = window.location.hash;
        if (!hash) {
          throw new Error('No authentication details returned from provider.');
        }

        const params = new URLSearchParams(hash.substring(1));
        
        // Google implicit flow returns id_token, facebook returns access_token
        const token = params.get('access_token') || params.get('id_token') || params.get('credential');

        if (!token) {
          throw new Error('OAuth token could not be resolved from response.');
        }

        await oauthLogin(provider, token);
        router.push('/dashboard');
      } catch (err: any) {
        console.error('OAuth Callback Error:', err);
        setError(err.message || 'An error occurred during authentication.');
        setLoading(false);
      }
    };

    processOAuth();
  }, [searchParams, oauthLogin, router]);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes glow { 0%, 100% { box-shadow: 0 0 24px rgba(99,102,241,0.2); } 50% { box-shadow: 0 0 40px rgba(124,58,237,0.4); } }
        .callback-btn {
          padding: 12px 24px;
          border-radius: 10px;
          border: none;
          background: linear-gradient(135deg, #5b5ef4 0%, #7c3aed 100%);
          color: #fff;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }
        .callback-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 20px rgba(91,94,244,0.4);
        }
      `}</style>
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Inter', sans-serif",
        background: '#020510',
        color: '#f0f4ff',
        padding: '24px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Glow Effects */}
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 450, height: 450, borderRadius: '50%', background: 'radial-gradient(circle, rgba(124,58,237,0.1) 0%, transparent 70%)', pointerEvents: 'none' }} />
        
        <div style={{
          position: 'relative',
          zIndex: 10,
          width: '100%',
          maxWidth: '440px',
          background: 'linear-gradient(170deg, #080f20 0%, #050a17 100%)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          borderRadius: '16px',
          padding: '40px',
          textAlign: 'center',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)'
        }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
              <div style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                border: '3.5px solid rgba(255,255,255,0.05)',
                borderTopColor: '#5b5ef4',
                animation: 'spin 1s linear infinite, glow 3s ease-in-out infinite'
              }} />
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 6 }}>Verifying credentials...</h2>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)' }}>Securing connection to Solid Strategy</p>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
              <div style={{
                width: 64,
                height: 64,
                borderRadius: '20px',
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ef4444',
                fontSize: 28
              }}>
                ⚠
              </div>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 8, color: '#fca5a5' }}>Authentication Failed</h2>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, marginBottom: 20 }}>
                  {error || 'We could not sign you in with your social account.'}
                </p>
                <Link href="/auth/login" className="callback-btn">
                  Return to Sign In
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round"/></svg>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#020510',
        color: '#f0f4ff',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        Loading authentication callback...
      </div>
    }>
      <OAuthCallbackContent />
    </Suspense>
  );
}


