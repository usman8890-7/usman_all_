import React from 'react';

interface SolidSpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  label?: string;
  sublabel?: string;
  fullPage?: boolean;
  overlay?: boolean;
  className?: string;
}

const sizeConfig = {
  xs: {
    container: 'w-6 h-6',
    ring: 'w-6 h-6 border',
    logo: 'w-3 h-3',
    glow: 'w-5 h-5',
    sparkle: 'hidden',
    text: 'text-[10px]',
    subtext: 'text-[8px]',
  },
  sm: {
    container: 'w-12 h-12',
    ring: 'w-12 h-12 border-[1.5px]',
    logo: 'w-5 h-5',
    glow: 'w-10 h-10',
    sparkle: 'w-1 h-1 -translate-y-0.5',
    text: 'text-xs',
    subtext: 'text-[10px]',
  },
  md: {
    container: 'w-20 h-20',
    ring: 'w-20 h-20 border-2',
    logo: 'w-9 h-9',
    glow: 'w-16 h-16',
    sparkle: 'w-1.5 h-1.5 -translate-y-1',
    text: 'text-sm font-bold',
    subtext: 'text-xs',
  },
  lg: {
    container: 'w-28 h-28',
    ring: 'w-28 h-28 border-[2.5px]',
    logo: 'w-12 h-12',
    glow: 'w-22 h-22',
    sparkle: 'w-2 h-2 -translate-y-1',
    text: 'text-base font-extrabold',
    subtext: 'text-xs font-mono',
  },
  xl: {
    container: 'w-36 h-36',
    ring: 'w-36 h-36 border-3',
    logo: 'w-16 h-16',
    glow: 'w-28 h-28',
    sparkle: 'w-2 h-2 -translate-y-1.5',
    text: 'text-lg font-black',
    subtext: 'text-xs font-mono',
  },
};

/**
 * SolidSpinner - Universal Global Branded Animated Loader for Solid Strategy
 * Features high-tech dual orbital glowing spinner rings with authentic pulsing Solid Strategy S logo mark.
 */
export default function SolidSpinner({
  size = 'md',
  label,
  sublabel,
  fullPage = false,
  overlay = false,
  className = '',
}: SolidSpinnerProps) {
  const cfg = sizeConfig[size] || sizeConfig.md;

  const spinnerCore = (
    <div className={`flex flex-col items-center justify-center gap-3 text-center select-none ${className}`}>
      {/* Orbital Animated Logo & Spinner Rings Container */}
      <div className={`relative flex items-center justify-center ${cfg.container}`}>
        
        {/* Ambient Radial Glow in the background */}
        <div
          className={`absolute rounded-full bg-gradient-to-tr from-primary-500/30 via-accent-500/25 to-primary-600/30 blur-md animate-pulse pointer-events-none ${cfg.glow}`}
        />

        {/* Outer Rotating Glowing Ring */}
        <div
          className={`absolute rounded-full border-t-primary-400 border-r-accent-400 border-b-transparent border-l-transparent animate-spin ${cfg.ring}`}
          style={{ animationDuration: '1.1s' }}
        />

        {/* Counter-Rotating Secondary Micro Ring */}
        <div
          className={`absolute rounded-full border-b-primary-500/60 border-l-accent-400/60 border-t-transparent border-r-transparent animate-spin ${cfg.ring}`}
          style={{ animationDuration: '1.9s', animationDirection: 'reverse', transform: 'scale(0.82)' }}
        />

        {/* Inner Solid Strategy S Mark with Native Gradient & Breathing Pulse */}
        <div className="relative z-10 flex items-center justify-center transition-transform duration-300 pointer-events-none select-none">
          <img
            src="/logo-gradient.png"
            alt="Solid Strategy"
            className={`${cfg.logo} object-contain drop-shadow-[0_0_14px_rgba(59,130,246,0.7)] animate-pulse`}
            draggable={false}
          />
        </div>

        {/* Micro-sparkle Orbit Dot */}
        {cfg.sparkle !== 'hidden' && (
          <div className="absolute inset-0 flex items-start justify-center animate-spin" style={{ animationDuration: '2.5s' }}>
            <span className={`rounded-full bg-accent-300 shadow-[0_0_6px_rgba(52,211,153,0.9)] ${cfg.sparkle}`} />
          </div>
        )}
      </div>

      {/* Optional Animated Text & Subtitle */}
      {(label || sublabel) && (
        <div className="space-y-1 animate-fade-in max-w-sm px-4">
          {label && (
            <p className={`text-foreground-50 tracking-tight flex items-center justify-center gap-2 ${cfg.text}`}>
              <span>{label}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-ping" />
            </p>
          )}
          {sublabel && (
            <p className={`text-foreground-400 leading-relaxed ${cfg.subtext}`}>
              {sublabel}
            </p>
          )}
        </div>
      )}
    </div>
  );

  // Mode 1: Full-Viewport Modal Overlay
  if (fullPage) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background-900/80 backdrop-blur-md animate-fade-in p-4">
        <div className="p-6 rounded-3xl bg-background-100/90 border border-background-200/80 shadow-2xl shadow-black/80 flex flex-col items-center">
          {spinnerCore}
        </div>
      </div>
    );
  }

  // Mode 2: Container-level Absolute Overlay
  if (overlay) {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-background-950/60 backdrop-blur-sm rounded-2xl animate-fade-in p-4">
        {spinnerCore}
      </div>
    );
  }

  // Mode 3: Inline Standalone
  return spinnerCore;
}
