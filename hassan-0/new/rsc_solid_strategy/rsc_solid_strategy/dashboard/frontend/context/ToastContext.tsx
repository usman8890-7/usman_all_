'use client';

import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextProps {
  toasts: Toast[];
  showToast: (message: string, type?: ToastType) => void;
  removeToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextProps | undefined>(undefined);

let nextId = 0;
let globalShowToast: ((message: string, type?: ToastType) => void) | null = null;
const recentToastTimes = new Map<string, number>();
const TOAST_DEDUPE_MS = 2500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const key = `${type}:${message}`;
    const now = Date.now();
    const lastShown = recentToastTimes.get(key) || 0;
    if (now - lastShown < TOAST_DEDUPE_MS) {
      return;
    }
    recentToastTimes.set(key, now);
    const id = nextId++;
    setToasts((prev) => [...prev.slice(-4), { id, message, type }]);
    
    // Auto-remove toast after 4 seconds
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, [removeToast]);

  // Set the global reference so it can be called outside of React components (e.g. in axios interceptors)
  React.useEffect(() => {
    globalShowToast = showToast;
    return () => {
      globalShowToast = null;
    };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
      {/* Toast Render Portal */}
      <div style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        maxWidth: 380,
        width: '100%',
        pointerEvents: 'none'
      }}>
        {toasts.map((toast) => {
          const typeColors = {
            success: {
              bg: 'rgba(6,78,59,0.9)',
              border: '1px solid rgba(16,185,129,0.3)',
              accent: '#10b981',
              icon: '✓'
            },
            error: {
              bg: 'rgba(127,29,29,0.9)',
              border: '1px solid rgba(239,68,68,0.3)',
              accent: '#ef4444',
              icon: '⚠️'
            },
            warning: {
              bg: 'rgba(120,53,4,0.9)',
              border: '1px solid rgba(245,158,11,0.3)',
              accent: '#f59e0b',
              icon: '⚠️'
            },
            info: {
              bg: 'rgba(30,58,138,0.9)',
              border: '1px solid rgba(59,130,246,0.3)',
              accent: '#3b82f6',
              icon: 'ℹ'
            }
          }[toast.type];

          return (
            <div
              key={toast.id}
              style={{
                background: typeColors.bg,
                border: typeColors.border,
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                borderRadius: 12,
                padding: '14px 18px',
                color: '#fff',
                fontSize: 12,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: 500,
                lineHeight: 1.5,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.4), 0 8px 10px -6px rgba(0,0,0,0.4)',
                pointerEvents: 'auto',
                animation: 'ss-toast-in 0.25s cubic-bezier(0.16,1,0.3,1)',
                transition: 'all 0.2s ease',
              }}
            >
              <span style={{
                color: typeColors.accent,
                fontSize: 14,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.08)'
              }}>
                {typeColors.icon}
              </span>
              <span style={{ flex: 1 }}>{toast.message}</span>
              <button
                onClick={() => removeToast(toast.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255,255,255,0.5)',
                  cursor: 'pointer',
                  fontSize: 14,
                  padding: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'color 0.15s ease'
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
                onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(255,255,255,0.5)'}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
      <style>{`
        @keyframes ss-toast-in {
          from { transform: translateY(12px) scale(0.96); opacity: 0; }
          to { transform: translateY(0) scale(1); opacity: 1; }
        }
      `}</style>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

// Global non-React helper function for Axios interceptors
export function triggerToast(message: string, type: ToastType = 'info') {
  if (globalShowToast) {
    globalShowToast(message, type);
  }
}
