'use client';

import { Undo2 } from 'lucide-react';
import { useTheme, THEMES, type ThemeId } from '@/context/ThemeContext';

const SHORT_LABELS: Record<ThemeId, string> = {
  'full-white':     'White',
  'full-dark':      'Dark',
  'ultra-dark':     'Ultra Dark',
};


export function ThemeSwitcher() {
  const { themeId, setTheme, canUndo, undoTheme } = useTheme();

  return (
    <div className="theme-switcher-wrap">
      <div className="theme-switcher" role="group" aria-label="Layout theme">
        {THEMES.map(t => {
          const isActive = themeId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={t.name}
              title={t.name}
              className={`theme-switcher-btn${isActive ? ' active' : ''}`}
              onClick={() => setTheme(t.id)}
            >
              <span
                className="theme-switcher-swatch"
                style={{
                  background: t.preview,
                  boxShadow: isActive ? `0 0 8px ${t.preview}` : 'none',
                }}
              />
              <span className="theme-switcher-label">{SHORT_LABELS[t.id]}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className={`theme-undo-btn${canUndo ? ' visible' : ''}`}
        onClick={undoTheme}
        disabled={!canUndo}
        aria-label="Undo theme change"
        title="Revert to previous theme"
      >
        <Undo2 size={14} />
      </button>
    </div>
  );
}
