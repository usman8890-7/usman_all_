import { useState, useEffect, useCallback } from 'react';

export type ThemeMode = 'amoled' | 'dark' | 'light';

const STORAGE_KEY = 'tradex-theme';
const VALID_THEMES: ThemeMode[] = ['amoled', 'dark', 'light'];
const THEME_CHANGE_EVENT = 'tradex-theme-change';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  
  // 1. Check if user previously saved a manual preference on this site
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && VALID_THEMES.includes(stored as ThemeMode)) {
    return stored as ThemeMode;
  }
  
  // 2. First-time visitor: Check OS / Device preference
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'; // Device OS is in Dark Mode
  }
  
  // 3. Default to Light Mode (white background)
  return 'light';
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  const applyTheme = useCallback((t: ThemeMode) => {
    const root = document.documentElement;
    root.classList.add('theme-transition-disable');
    root.classList.remove('theme-amoled', 'theme-dark', 'theme-light', 'amoled', 'dark', 'light');
    root.classList.add(`theme-${t}`, t);
    root.setAttribute('data-theme', t);

    // Re-enable transitions on next animation frame to prevent color/border flashing
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('theme-transition-disable');
      });
    });
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme, applyTheme]);

  useEffect(() => {
    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<ThemeMode>;
      if (customEvent.detail && VALID_THEMES.includes(customEvent.detail)) {
        setThemeState(customEvent.detail);
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue && VALID_THEMES.includes(e.newValue as ThemeMode)) {
        setThemeState(e.newValue as ThemeMode);
      }
    };

    // Listen for OS media query changes if no manual preference is saved
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) {
        const newTheme = e.matches ? 'dark' : 'light';
        setThemeState(newTheme);
        applyTheme(newTheme);
      }
    };

    window.addEventListener(THEME_CHANGE_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleMediaChange);
    }

    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleMediaChange);
      }
    };
  }, [applyTheme]);

  const setTheme = useCallback((t: ThemeMode) => {
    if (!VALID_THEMES.includes(t)) return;
    setThemeState(t);
    localStorage.setItem(STORAGE_KEY, t);
    applyTheme(t);
    window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_CHANGE_EVENT, { detail: t }));
  }, [applyTheme]);

  return { theme, setTheme };
}