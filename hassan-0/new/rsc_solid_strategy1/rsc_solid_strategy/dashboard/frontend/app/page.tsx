'use client';

import { useEffect } from 'react';

/**
 * Root page — immediately redirects to the static landing page
 * at /index.html (served from /public). This avoids Next.js
 * client-side routing issues while serving the full landing experience.
 */
export default function RootPage() {
  useEffect(() => {
    window.location.replace('/index.html');
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      background: '#070b14',
    }} />
  );
}
