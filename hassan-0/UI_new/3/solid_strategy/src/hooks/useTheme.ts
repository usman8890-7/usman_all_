import { useState, useEffect, useCallback } from 'react';

export type ThemeMode = 'amoled' | 'dark' | 'light';

const STORAGE_KEY = 'tradex-theme';

const VALID_THEMES: ThemeMode[] = ['amoled', 'dark', 'light'];

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && VALID_THEMES.includes(stored as ThemeMode)) {
      return stored as ThemeMode;
    }
    return 'amoled';
  });

  const applyTheme = useCallback((t: ThemeMode) => {
    const root = document.documentElement;
    root.classList.remove('theme-amoled', 'theme-dark', 'theme-light', 'amoled', 'dark', 'light');
    root.classList.add(`theme-${t}`, t);
    root.setAttribute('data-theme', t);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme, applyTheme]);

  const setTheme = useCallback((t: ThemeMode) => {
    setThemeState(t);
    localStorage.setItem(STORAGE_KEY, t);
    applyTheme(t);
  }, [applyTheme]);

  return { theme, setTheme };
}