'use client';

import React, { createContext, useContext, useState, ReactNode, useCallback, useMemo } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
  title?: string;
}

export interface ToastContextProps {
  toasts: Toast[];
  showToast: (message: string, type?: ToastType, title?: string) => void;
  removeToast: (id: number) => void;
  toast: {
    success: (message: string, title?: string) => void;
    error: (message: string, title?: string) => void;
    warning: (message: string, title?: string) => void;
    info: (message: string, title?: string) => void;
  };
}

const ToastContext = createContext<ToastContextProps | undefined>(undefined);

let nextId = 0;
let globalShowToast: ((message: string, type?: ToastType, title?: string) => void) | null = null;
const recentToastTimes = new Map<string, number>();
const TOAST_DEDUPE_MS = 1800;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info', title?: string) => {
    const key = `${type}:${message}`;
    const now = Date.now();
    const lastShown = recentToastTimes.get(key) || 0;
    if (now - lastShown < TOAST_DEDUPE_MS) {
      return;
    }
    recentToastTimes.set(key, now);
    const id = nextId++;
    setToasts((prev) => [...prev.slice(-3), { id, message, type, title }]);
    
    // Auto-remove toast after 3.8 seconds
    setTimeout(() => {
      removeToast(id);
    }, 3800);
  }, [removeToast]);

  const toast = useMemo(() => ({
    success: (message: string, title?: string) => showToast(message, 'success', title),
    error: (message: string, title?: string) => showToast(message, 'error', title),
    warning: (message: string, title?: string) => showToast(message, 'warning', title),
    info: (message: string, title?: string) => showToast(message, 'info', title),
  }), [showToast]);

  // Set the global reference for non-React call sites
  React.useEffect(() => {
    globalShowToast = showToast;
    return () => {
      globalShowToast = null;
    };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast, toast }}>
      {children}

      {/* UNIVERSAL SOLID STRATEGY FLOATING TOAST PORTAL */}
      <div 
        className="fixed top-5 right-5 sm:top-6 sm:right-6 z-[99999] flex flex-col gap-3 max-w-sm w-full pointer-events-none select-none"
        style={{ perspective: 1000 }}
      >
        {toasts.map((t) => {
          const typeTheme = {
            success: {
              border: 'border-accent-500/40 dark:border-accent-500/50',
              bg: 'bg-background-100/95 dark:bg-[#121418]/95',
              glow: 'shadow-accent-500/10',
              iconBg: 'bg-accent-500/15 border-accent-500/30 text-accent-500 dark:text-accent-400',
              icon: 'ri-checkbox-circle-fill',
              defaultTitle: 'Success',
              bar: 'bg-accent-500',
            },
            error: {
              border: 'border-danger-500/40 dark:border-danger-500/50',
              bg: 'bg-background-100/95 dark:bg-[#121418]/95',
              glow: 'shadow-danger-500/10',
              iconBg: 'bg-danger-500/15 border-danger-500/30 text-danger-500 dark:text-danger-400',
              icon: 'ri-error-warning-fill',
              defaultTitle: 'Attention',
              bar: 'bg-danger-500',
            },
            warning: {
              border: 'border-amber-500/40 dark:border-amber-500/50',
              bg: 'bg-background-100/95 dark:bg-[#121418]/95',
              glow: 'shadow-amber-500/10',
              iconBg: 'bg-amber-500/15 border-amber-500/30 text-amber-500 dark:text-amber-400',
              icon: 'ri-alert-fill',
              defaultTitle: 'Warning',
              bar: 'bg-amber-500',
            },
            info: {
              border: 'border-primary-500/40 dark:border-primary-500/50',
              bg: 'bg-background-100/95 dark:bg-[#121418]/95',
              glow: 'shadow-primary-500/10',
              iconBg: 'bg-primary-500/15 border-primary-500/30 text-primary-500 dark:text-primary-400',
              icon: 'ri-information-fill',
              defaultTitle: 'Notification',
              bar: 'bg-primary-500',
            },
          }[t.type];

          return (
            <div
              key={t.id}
              className={`pointer-events-auto overflow-hidden rounded-2xl border ${typeTheme.border} ${typeTheme.bg} backdrop-blur-xl shadow-2xl ${typeTheme.glow} p-3.5 transition-all duration-300 animate-slide-in-right flex items-start gap-3`}
              style={{
                boxShadow: '0 20px 35px -10px rgba(0,0,0,0.5), 0 8px 16px -6px rgba(0,0,0,0.4)',
              }}
            >
              {/* Left Accent Icon */}
              <div className={`w-8 h-8 rounded-xl border flex items-center justify-center flex-shrink-0 text-base shadow-sm ${typeTheme.iconBg}`}>
                <i className={typeTheme.icon} />
              </div>

              {/* Message Content */}
              <div className="flex-1 min-w-0 pt-0.5">
                <h5 className="text-xs font-bold text-foreground-50 leading-tight">
                  {t.title || typeTheme.defaultTitle}
                </h5>
                <p className="text-[11px] text-foreground-300 leading-relaxed mt-0.5 break-words">
                  {t.message}
                </p>
              </div>

              {/* Dismiss Button */}
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="w-6 h-6 rounded-lg text-foreground-400 hover:text-foreground-100 hover:bg-background-200/60 flex items-center justify-center text-sm transition-colors cursor-pointer shrink-0"
                title="Dismiss"
              >
                <i className="ri-close-line" />
              </button>
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(30px) scale(0.95); opacity: 0; }
          to { transform: translateX(0) scale(1); opacity: 1; }
        }
        .animate-slide-in-right {
          animation: slideInRight 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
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

// Global non-React helper function for Axios / Event handlers
export function triggerToast(message: string, type: ToastType = 'info', title?: string) {
  if (globalShowToast) {
    globalShowToast(message, type, title);
  }
}
