'use client';

import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, Info, X } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
}

interface ConfirmContextProps {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextProps | undefined>(undefined);

let globalConfirm: ((options: ConfirmOptions | string) => Promise<boolean>) | null = null;

interface PendingConfirm {
  id: number;
  options: ConfirmOptions;
  resolve: (result: boolean) => void;
}

let nextConfirmId = 1;

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<PendingConfirm | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const confirm = useCallback((optionsOrMessage: ConfirmOptions | string): Promise<boolean> => {
    const opts: ConfirmOptions = typeof optionsOrMessage === 'string'
      ? { message: optionsOrMessage }
      : optionsOrMessage;

    return new Promise<boolean>((resolve) => {
      setCurrent({
        id: nextConfirmId++,
        options: opts,
        resolve: (val: boolean) => {
          setCurrent(null);
          resolve(val);
        },
      });
    });
  }, []);

  useEffect(() => {
    globalConfirm = confirm;
    return () => {
      globalConfirm = null;
    };
  }, [confirm]);

  const handleCancel = () => {
    if (current) {
      current.resolve(false);
    }
  };

  const handleConfirm = () => {
    if (current) {
      current.resolve(true);
    }
  };

  const opts = current?.options;
  const type = opts?.type || 'danger';
  const title = opts?.title || (type === 'danger' ? 'Confirm Action' : type === 'warning' ? 'Warning' : 'Confirmation');
  const confirmText = opts?.confirmText || (type === 'danger' ? 'Delete' : 'Confirm');
  const cancelText = opts?.cancelText || 'Cancel';

  const typeConfig = {
    danger: {
      accentColor: '#EF4444',
      bgGlow: 'rgba(239, 68, 68, 0.15)',
      borderColor: 'rgba(239, 68, 68, 0.35)',
      btnBg: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
      btnHover: 'linear-gradient(135deg, #F87171 0%, #EF4444 100%)',
      icon: Trash2,
    },
    warning: {
      accentColor: '#F59E0B',
      bgGlow: 'rgba(245, 158, 11, 0.15)',
      borderColor: 'rgba(245, 158, 11, 0.35)',
      btnBg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
      btnHover: 'linear-gradient(135deg, #FBBF24 0%, #F59E0B 100%)',
      icon: AlertTriangle,
    },
    info: {
      accentColor: '#3B82F6',
      bgGlow: 'rgba(59, 130, 246, 0.15)',
      borderColor: 'rgba(59, 130, 246, 0.35)',
      btnBg: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
      btnHover: 'linear-gradient(135deg, #60A5FA 0%, #3B82F6 100%)',
      icon: Info,
    },
  }[type];

  const IconComp = typeConfig.icon;

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {mounted && current && createPortal(
        <div
          onClick={handleCancel}
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(7, 11, 20, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            zIndex: 1000000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            animation: 'ss-modal-fade 0.18s ease-out',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card, #111622)',
              border: `1.5px solid ${typeConfig.borderColor}`,
              borderRadius: 18,
              width: '100%',
              maxWidth: 440,
              boxShadow: `0 24px 60px rgba(0, 0, 0, 0.8), 0 0 35px ${typeConfig.bgGlow}`,
              overflow: 'hidden',
              animation: 'ss-modal-scale 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Header */}
            <div style={{
              padding: '20px 22px 16px',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 12,
              borderBottom: '1px solid var(--border-color, rgba(255,255,255,0.07))',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: typeConfig.bgGlow,
                  border: `1px solid ${typeConfig.borderColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <IconComp size={20} color={typeConfig.accentColor} />
                </div>
                <div>
                  <h3 style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 800,
                    color: 'var(--text-primary, #F1F5FC)',
                    letterSpacing: '-0.01em',
                  }}>
                    {title}
                  </h3>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted, #94A3B8)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Confirmation Required
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCancel}
                style={{
                  background: 'var(--bg-input, rgba(255,255,255,0.05))',
                  border: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                  color: 'var(--text-muted, #94A3B8)',
                  borderRadius: '50%',
                  width: 28,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#FFF';
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.3)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--text-muted, #94A3B8)';
                  e.currentTarget.style.borderColor = 'var(--border-color, rgba(255,255,255,0.1))';
                }}
              >
                <X size={14} />
              </button>
            </div>

            {/* Body */}
            <div style={{
              padding: '20px 22px',
              fontSize: 13,
              lineHeight: 1.6,
              color: 'var(--text-secondary, #CBD5E1)',
              fontWeight: 500,
              background: 'rgba(0,0,0,0.15)',
            }}>
              {opts?.message}
            </div>

            {/* Actions */}
            <div style={{
              padding: '16px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 10,
              background: 'var(--bg-secondary, rgba(15,23,42,0.6))',
              borderTop: '1px solid var(--border-color, rgba(255,255,255,0.07))',
            }}>
              <button
                type="button"
                onClick={handleCancel}
                style={{
                  padding: '9px 18px',
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 700,
                  background: 'var(--bg-input, rgba(255,255,255,0.06))',
                  border: '1px solid var(--border-color, rgba(255,255,255,0.12))',
                  color: 'var(--text-primary, #F1F5FC)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--bg-input, rgba(255,255,255,0.06))';
                }}
              >
                {cancelText}
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                style={{
                  padding: '9px 20px',
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 800,
                  background: typeConfig.btnBg,
                  border: 'none',
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  boxShadow: `0 4px 15px ${typeConfig.bgGlow}`,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = typeConfig.btnHover;
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = typeConfig.btnBg;
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {confirmText}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      <style jsx global>{`
        @keyframes ss-modal-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes ss-modal-scale {
          from { opacity: 0; transform: scale(0.92) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context;
}

/** Global helper function callable anywhere */
export function triggerConfirm(options: ConfirmOptions | string): Promise<boolean> {
  if (globalConfirm) {
    return globalConfirm(options);
  }
  return Promise.resolve(window.confirm(typeof options === 'string' ? options : options.message));
}
