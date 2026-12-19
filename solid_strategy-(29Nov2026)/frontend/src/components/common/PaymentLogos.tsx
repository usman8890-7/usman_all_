import React from 'react';

// VISA Official Logo Card Badge
export function VisaLogo({ className = "h-5 sm:h-6 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="32" rx="4" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1"/>
      <path fill="#1A1F71" d="M19.5 20.5h-2.8l1.7-10.7h2.8l-1.7 10.7zm11.3-10.5c-.6-.2-1.4-.4-2.5-.4-2.7 0-4.7 1.5-4.7 3.5 0 1.5 1.4 2.4 2.4 2.9 1.1.5 1.4.9 1.4 1.3 0 .7-.9 1.1-1.7 1.1-1.1 0-1.7-.2-2.7-.6l-.4-.2-.4 2.5c.7.3 1.9.6 3.2.6 3 0 4.8-1.4 4.8-3.6 0-1.2-.7-2.1-2.3-2.9-.9-.5-1.5-.8-1.5-1.3 0-.4.5-.9 1.6-.9.9 0 1.5.2 2 .4l.3.1.4-2.5zm7.5 10.5h2.4l-2.1-10.7h-2.2c-.5 0-.9.3-1.1.7l-3.9 10h2.9l.6-1.6h3.6l.3 1.6zm-3.1-3.8l1.5-4 1 4h-2.5zM14.8 9.8L12.1 17l-.3-1.4c-.5-1.7-2.1-3.6-3.9-4.6l2.5 9.5h2.9l4.4-10.7h-2.9z"/>
      <path fill="#F79E1B" d="M9.8 9.8H5.3l-.1.3c3.5.9 5.8 3 6.7 5.6l-1-4.9c-.2-.7-.6-.9-1.2-1z"/>
    </svg>
  );
}

// Mastercard Official Logo Card Badge
export function MastercardLogo({ className = "h-5 sm:h-6 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="32" rx="4" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1"/>
      <g transform="translate(9, 6)">
        <circle cx="10" cy="10" r="8" fill="#EB001B"/>
        <circle cx="20" cy="10" r="8" fill="#F79E1B"/>
        <path d="M15 4.35a7.97 7.97 0 0 1 2.67 5.65c0 2.22-.9 4.23-2.67 5.65a7.97 7.97 0 0 1-2.67-5.65c0-2.22.9-4.23 2.67-5.65z" fill="#FF5F00"/>
      </g>
    </svg>
  );
}

// AMEX Official Logo Card Badge
export function AmexLogo({ className = "h-5 sm:h-6 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="32" rx="4" fill="#006FCF"/>
      <text x="24" y="20.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" fontFamily="Arial Black, Impact, sans-serif" letterSpacing="0.5">AMEX</text>
    </svg>
  );
}

// Discover Official Logo Card Badge
export function DiscoverLogo({ className = "h-5 sm:h-6 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="32" rx="4" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1"/>
      <g transform="translate(3, 10)">
        <text x="1" y="9.5" fill="#231F20" fontSize="7" fontWeight="900" fontFamily="Arial Black, sans-serif" letterSpacing="-0.3">DISC</text>
        <circle cx="20.5" cy="7" r="2.8" fill="#F47216"/>
        <text x="24.5" y="9.5" fill="#231F20" fontSize="7" fontWeight="900" fontFamily="Arial Black, sans-serif" letterSpacing="-0.3">VER</text>
      </g>
    </svg>
  );
}

// JCB Official Logo Card Badge
export function JcbLogo({ className = "h-5 sm:h-6 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="32" rx="4" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1"/>
      <g transform="translate(10, 6)">
        <rect x="0" y="0" width="9" height="20" rx="2" fill="#00479E"/>
        <rect x="9.5" y="0" width="9" height="20" rx="2" fill="#E61F26"/>
        <rect x="19" y="0" width="9" height="20" rx="2" fill="#00873C"/>
        <text x="4.5" y="14" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily="Arial, sans-serif" textAnchor="middle">J</text>
        <text x="14" y="14" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily="Arial, sans-serif" textAnchor="middle">C</text>
        <text x="23.5" y="14" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily="Arial, sans-serif" textAnchor="middle">B</text>
      </g>
    </svg>
  );
}

// UnionPay Official Logo Card Badge
export function UnionPayLogo({ className = "h-5 sm:h-6 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="32" rx="4" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1"/>
      <g transform="translate(5, 6)">
        <path fill="#E21B23" d="M0 0h12L8 20H0z"/>
        <path fill="#00447C" d="M12.5 0h12L16.5 20H8.5z"/>
        <path fill="#007B78" d="M25 0h13L30 20H17z"/>
        <text x="2" y="13" fill="#FFFFFF" fontSize="7.5" fontStyle="italic" fontWeight="900" fontFamily="Arial, sans-serif">UnionPay</text>
      </g>
    </svg>
  );
}

// Google Pay Tab Logo (Capsule ring matching NordVPN reference Image 2)
export function GooglePayTabLogo() {
  return (
    <div className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-white text-gray-900 border border-gray-300 shadow-2xs">
      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
      </svg>
      <span className="font-bold text-[14px] tracking-tight text-gray-800 leading-none font-sans">Pay</span>
    </div>
  );
}

// PayPal Official Tab Logo (Double-P Monogram + PayPal brand text matching Image 2)
export function PayPalTabLogo() {
  return (
    <div className="flex items-center justify-center gap-1.5 select-none">
      {/* Official UXWing PayPal Monogram */}
      <svg viewBox="370 140 260 320" width="16" height="20" className="shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill="#001C64" d="M624.1 285.97c-7.23 41.2-40.84 72.34-84.95 72.34h-28c-5.71 0-11.46 5.29-12.37 11.13l-12.26 77.84c-.71 4.43-2.79 5.9-7.28 5.9H434.2c-4.55 0-5.63-1.52-4.95-6.02l5.17-53.82-54.06-2.79c-4.55 0-6.19-2.48-5.55-7.02l36.89-233.89c.71-4.43 3.47-6.33 7.94-6.33h93.55c45.04 0 73.52 30.31 77.01 69.62 26.79 18.1 39.32 42.18 33.9 73.04z"/>
        <path fill="#0070E0" d="M448.13 306.19l-13.7 87.16-8.67 54.68c-.05.36-.08.74-.08 1.12 0 4.08 3.3 7.4 7.39 7.42l47.56.01a9.142 9.142 0 009.01-7.71l12.52-79.44c.7-4.43 4.51-7.69 9-7.7l27.99.01c44.09-.06 81.57-32.21 88.33-75.76 4.85-30.94-10.72-59.1-37.36-73.02a70.51 70.51 0 01-.86 9.83c-6.79 43.53-44.27 75.67-88.32 75.72h-43.82c-4.48 0-8.29 3.26-8.99 7.68z"/>
        <path fill="#003087" d="M434.42 393.35h-55.39c-4.09-.02-7.39-3.35-7.39-7.44 0-.38.03-.75.08-1.12l37.32-236.65c.7-4.43 4.52-7.7 9-7.7h95.1c45.04 0 77.78 32.77 77.01 72.47a83.299 83.299 0 00-38.1-9.24h-79.97c-4.49 0-8.31 3.26-9.01 7.69l-14.94 94.83-13.7 87.16h-.01z"/>
      </svg>
      <span className="font-extrabold italic text-[#003087] dark:text-[#3b82f6] text-[16px] tracking-tight leading-none font-sans">
        Pay<span className="text-[#0079C1] dark:text-[#38bdf8]">Pal</span>
      </span>
    </div>
  );
}

// Crypto Multi-coin Tab Logo (Bitcoin circle + Standalone Shaded 3D Ethereum + Standalone XRP wave matching Image 2, 3, 4)
export function CryptoTabLogo() {
  return (
    <div className="flex items-center justify-center gap-2 select-none">
      {/* 1. Bitcoin (Orange Circle with white B) */}
      <svg width="24" height="24" viewBox="0 0 32 32" className="shrink-0 shadow-2xs" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="16" cy="16" r="16" fill="#F7931A"/>
        <path fill="#FFFFFF" d="M22.3 13.1c.3-2.1-1.3-3.3-3.5-4.1l.7-2.9-1.8-.4-.7 2.8c-.5-.1-.9-.2-1.4-.3l.7-2.8-1.8-.4-.7 2.9c-.4-.1-.8-.2-1.1-.3l-2.4-.6-.5 1.9s1.3.3 1.3.3c.7.2.9.7.8 1l-.8 3.3c0 0 .1 0 .2.1l-.2 0-1.2 4.7c-.1.2-.3.6-.8.4 0 0-1.3-.3-1.3-.3l-.9 2 2.3.6c.4.1.9.2 1.3.3l-.7 2.9 1.8.4.7-2.9c.5.1 1 .3 1.4.4l-.7 2.9 1.8.4.7-2.9c3 .6 5.3.3 6.3-2.4.8-2.2 0-3.5-1.6-4.3 1.2-.3 2-1 2.3-2.6zm-4.1 5.7c-.5 2.2-4.3 1-5.5.7l1-3.9c1.2.3 5.1.9 4.5 3.2zm.6-5.7c-.5 2-3.6 1-4.6.7l.9-3.5c1 .3 4.2.7 3.7 2.8z"/>
      </svg>

      {/* 2. Ethereum (Faceted 3D Shaded Silhouette that auto-adjusts colors dynamically for perfect contrast on light/dark themes) */}
      <svg width="15" height="24" viewBox="0 0 784 1277" className="shrink-0 text-foreground-500 dark:text-foreground-200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M392 0L383.5 28.8V879.3L392 887.8L784 656L392 0Z" fill="currentColor" fillOpacity="0.75"/>
        <path d="M392 0L0 656L392 887.8V475.2V0Z" fill="currentColor" fillOpacity="0.45"/>
        <path d="M392 953.5L387.2 959.3V1268.8L392 1276.5L784 721.7L392 953.5Z" fill="currentColor" fillOpacity="0.75"/>
        <path d="M392 1276.5V953.5L0 721.7L392 1276.5Z" fill="currentColor" fillOpacity="0.45"/>
        <path d="M392 887.8L784 656L392 475.2V887.8Z" fill="currentColor" fillOpacity="0.9"/>
        <path d="M392 475.2L0 656L392 887.8V475.2Z" fill="currentColor" fillOpacity="0.6"/>
      </svg>

      {/* 3. XRP (Official SpotHQ Golden Standard Vector Path cropped to 5.5 7.5 21 17 with size 21px to look perfectly balanced) */}
      <svg width="21" height="21" viewBox="5.5 7.5 21 17" className="shrink-0 text-foreground-500 dark:text-foreground-200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M23.07 8h2.89l-6.015 5.957a5.621 5.621 0 01-7.89 0L6.035 8H8.93l4.57 4.523a3.556 3.556 0 004.996 0L23.07 8z" fill="currentColor"/>
        <path d="M8.895 24h-2.89l6.015-5.957a5.621 5.621 0 017.89 0l6.02 5.957h-2.895l-4.57-4.523a3.556 3.556 0 00-4.996 0L8.895 24z" fill="currentColor"/>
      </svg>
    </div>
  );
}
