import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Solid Strategy — The Market Hood',
  description:
    'Solid Strategy is a professional algorithmic trading dashboard with real-time Smart Money Concepts analysis, live WebSocket execution, and advanced multi-coin backtesting.',
  keywords:
    'trading, SMC, smart money concepts, backtesting, crypto, algorithmic trading, solid strategy, the market hood',
};

export const viewport: Viewport = {
  themeColor: '#070b14',
  width: 'device-width',
  initialScale: 1.0,
  maximumScale: 1.0,
  userScalable: false,
};

/** Prevent theme flash — runs before any paint */
const THEME_BOOT = `(function(){try{var t=localStorage.getItem('ss_theme');var d=document.documentElement;if(t==='full-white'){d.setAttribute('data-theme','full-white');d.style.colorScheme='light';}else if(t==='terminal-green'){d.setAttribute('data-theme','terminal-green');}else if(t==='full-dark'){d.setAttribute('data-theme','full-dark');d.style.colorScheme='dark';}else{d.setAttribute('data-theme','ultra-dark');d.style.colorScheme='dark';}}catch(e){document.documentElement.setAttribute('data-theme','ultra-dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme="full-dark"
      data-scroll-behavior="smooth"
      style={{ background: '#070b14', colorScheme: 'dark' }}
    >
      <head>
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="dns-prefetch" href="https://fonts.gstatic.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body suppressHydrationWarning style={{ background: '#070b14', color: '#f1f5fc' }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

