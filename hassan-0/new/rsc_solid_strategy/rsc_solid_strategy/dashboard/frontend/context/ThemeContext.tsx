'use client';

import {
  createContext, useContext, useEffect, useState, useCallback, ReactNode,
} from 'react';

export type ThemeId = 'full-white' | 'full-dark' | 'ultra-dark';

export interface Theme {
  id: ThemeId;
  name: string;
  preview: string;
  vars: Record<string, string>;
}

export const THEMES: Theme[] = [
  {
    id: 'full-white',
    name: 'Full White',
    preview: '#FFFFFF',
    vars: {
      '--bg-primary': '#F9FAFB',   /* Subtle off-white background, allows cards to stand out */
      '--bg-secondary': '#F4F4F5',   /* Cool zinc sidebar & section header background */
      '--bg-card': '#FFFFFF',   /* Pure white card backgrounds */
      '--bg-card-hover': '#FAFAFC',   /* Faint grey hover state */
      '--bg-input': '#FFFFFF',   /* Inputs background */
      '--bg-elevated': '#FFFFFF',   /* Modals background */
      '--border-color': '#E4E4E7',   /* Thin slate border, matching Ultra Dark's clean lines */
      '--border-accent': '#000000',   /* Solid black focus borders */
      '--border-subtle': '#F4F4F5',
      '--text-primary': '#000000',   /* High contrast pure black text */
      '--text-secondary': '#3F3F46',   /* Deep charcoal secondary text */
      '--text-muted': '#71717A',   /* Muted slate grey text */
      '--text-bright': '#000000',   /* Pure black titles */
      '--accent': '#000000',   /* Solid black accents for primary elements */
      '--accent-hover': '#18181B',   /* Charcoal black hover */
      '--accent-glow': 'rgba(0, 0, 0, 0.04)',
      '--accent-dim': 'rgba(0, 0, 0, 0.02)',
      '--profit': '#10B981',   /* Vibrant emerald green */
      '--profit-dim': 'rgba(16, 185, 129, 0.08)',
      '--loss': '#EF4444',   /* Vibrant crimson red */
      '--loss-dim': 'rgba(239, 68, 68, 0.08)',
      '--warning': '#F59E0B',   /* Amber warning state */
      '--warning-dim': 'rgba(245, 158, 11, 0.08)',
      '--shadow': '0 1px 3px rgba(0,0,0,0.02), 0 4px 12px rgba(0,0,0,0.03)',
      '--shadow-lg': '0 10px 25px -5px rgba(0,0,0,0.04)',
      '--glass': 'rgba(255, 255, 255, 0.85)',
      '--gradient-hero': 'none',
    },
  },
  {
    id: 'ultra-dark',
    name: 'Ultra Dark',
    preview: '#111113',
    vars: {
      '--bg-primary': '#0B0B0C',
      '--bg-secondary': '#111113',
      '--bg-card': '#18181C',
      '--bg-card-hover': '#1E1E24',
      '--bg-input': '#111113',
      '--bg-elevated': '#222228',
      '--border-color': '#26262B',
      '--border-accent': 'rgba(255,255,255,0.45)',
      '--border-subtle': '#1E1E24',
      '--text-primary': '#C8C8CC',
      '--text-secondary': '#8A8A92',
      '--text-muted': '#606068',
      '--text-bright': '#CCCCCC',
      '--accent': '#CCCCCC',
      '--accent-hover': '#DDDDDD',
      '--accent-glow': 'rgba(200,200,204,0.10)',
      '--accent-dim': 'rgba(200,200,204,0.06)',
      '--profit': '#10b981',
      '--profit-dim': 'rgba(16,185,129,0.12)',
      '--loss': '#EF4444',
      '--loss-dim': 'rgba(239,68,68,0.12)',
      '--warning': '#F59E0B',
      '--warning-dim': 'rgba(245,158,11,0.12)',
      '--shadow': '0 2px 16px rgba(0,0,0,0.70)',
      '--shadow-lg': '0 8px 36px rgba(0,0,0,0.85)',
      '--glass': 'rgba(17,17,19,0.96)',
      '--gradient-hero': 'none',
    },
  },
  {
    id: 'full-dark',
    name: 'Full Dark',
    preview: '#2962FF',
    vars: {
      '--bg-primary': '#0C0E16',   /* TradingView-style deep dark */
      '--bg-secondary': '#0F1320',
      '--bg-card': '#131722',   /* TradingView card color */
      '--bg-card-hover': '#181D2E',
      '--bg-input': '#0F1320',
      '--bg-elevated': '#1C2236',
      '--border-color': '#1E2538',
      '--border-accent': '#2962FF',
      '--border-subtle': '#161B2A',
      '--text-primary': '#D1D5DB',
      '--text-secondary': '#8896AE',
      '--text-muted': '#4B5A72',
      '--text-bright': '#F0F2F8',
      '--accent': '#2962FF',   /* vivid professional blue */
      '--accent-hover': '#4285F4',
      '--accent-glow': 'rgba(41,98,255,0.22)',
      '--accent-dim': 'rgba(41,98,255,0.10)',
      '--profit': '#26A69A',   /* TradingView teal-green */
      '--profit-dim': 'rgba(38,166,154,0.14)',
      '--loss': '#EF5350',   /* TradingView red */
      '--loss-dim': 'rgba(239,83,80,0.14)',
      '--warning': '#FFA726',
      '--warning-dim': 'rgba(255,167,38,0.12)',
      '--shadow': '0 2px 12px rgba(0,0,0,0.55)',
      '--shadow-lg': '0 8px 32px rgba(0,0,0,0.70)',
      '--glass': 'rgba(13,16,26,0.95)',
      '--gradient-hero': 'none',
    },
  },
];

const LS_THEME_KEY = 'ss_theme';


interface ThemeContextValue {
  theme: Theme;
  themeId: ThemeId;
  previousThemeId: ThemeId | null;
  canUndo: boolean;
  setTheme: (id: ThemeId) => void;
  undoTheme: () => void;
  cycleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.setAttribute('data-theme', theme.id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.vars['--bg-primary'] ?? '#000000');
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>('ultra-dark');
  const [previousThemeId, setPreviousThemeId] = useState<ThemeId | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_THEME_KEY) as ThemeId | null;
      if (saved && THEMES.find(t => t.id === saved)) setThemeId(saved);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const theme = THEMES.find(t => t.id === themeId) ?? THEMES.find(t => t.id === 'ultra-dark') ?? THEMES[1];
    applyTheme(theme);
  }, [themeId]);

  const setTheme = useCallback((id: ThemeId) => {
    setThemeId(current => {
      if (current === id) return current;
      setPreviousThemeId(current);
      try { localStorage.setItem(LS_THEME_KEY, id); } catch { /* ignore */ }
      return id;
    });
  }, []);

  const undoTheme = useCallback(() => {
    setPreviousThemeId(prev => {
      if (!prev) return null;
      setThemeId(prev);
      try { localStorage.setItem(LS_THEME_KEY, prev); } catch { /* ignore */ }
      return null;
    });
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeId(current => {
      const idx = THEMES.findIndex(t => t.id === current);
      const next = THEMES[(idx + 1) % THEMES.length];
      setPreviousThemeId(current);
      try { localStorage.setItem(LS_THEME_KEY, next.id); } catch { /* ignore */ }
      return next.id;
    });
  }, []);

  const theme = THEMES.find(t => t.id === themeId) ?? THEMES.find(t => t.id === 'ultra-dark') ?? THEMES[1];

  return (
    <ThemeContext.Provider value={{
      theme,
      themeId,
      previousThemeId,
      canUndo: previousThemeId !== null,
      setTheme,
      undoTheme,
      cycleTheme,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export function useThemeOptional(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
