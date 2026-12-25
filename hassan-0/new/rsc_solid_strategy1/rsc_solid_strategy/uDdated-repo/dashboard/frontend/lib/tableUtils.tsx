import React, { useState, useEffect } from 'react';

// ── Debounce Hook ─────────────────────────────────────────────────────────────
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// ── LocalStorage State Persistence Hook ─────────────────────────────────────────
export function usePersistentTableState<T extends Record<string, any>>(
  key: string,
  initialState: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(initialState);
  const [isLoaded, setIsLoaded] = useState(false);
  const [prevKey, setPrevKey] = useState(key);

  if (key !== prevKey) {
    setPrevKey(key);
    setIsLoaded(false);
    setState(initialState);
  }

  useEffect(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        setState({ ...initialState, ...JSON.parse(stored) });
      }
    } catch {}
    setIsLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state, isLoaded]);

  return [state, setState];
}

// ── CSV Exporter Utility ────────────────────────────────────────────────────────
export function exportTableToCSV(headers: string[], rows: any[][], fileName: string): void {
  const formatCell = (cell: any) => {
    if (cell === null || cell === undefined) return '';
    const str = String(cell);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(formatCell).join(','),
    ...rows.map(row => row.map(formatCell).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ── Regex Escape helper ──
function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ── Highlighter React Component ───────────────────────────────────────────────
export function highlightSearchMatch(text: string, search: string): React.ReactNode {
  if (!text) return '';
  if (!search) return text;
  
  const searchStr = String(search).trim();
  if (!searchStr) return text;

  try {
    const escaped = escapeRegExp(searchStr);
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);

    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === searchStr.toLowerCase() ? (
            <mark
              key={i}
              style={{
                background: 'rgba(245, 158, 11, 0.25)', // warning/amber color background with low opacity
                color: 'var(--accent)',
                fontWeight: 700,
                padding: '1px 3px',
                borderRadius: '3px',
              }}
            >
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    );
  } catch {
    return text;
  }
}
