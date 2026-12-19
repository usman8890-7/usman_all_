'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import { ChevronRight, X, AlertCircle } from 'lucide-react';

// --- BUTTON COMPONENT ---
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-medium rounded-sm transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40 active:scale-98 disabled:opacity-50 disabled:pointer-events-none",
          {
            // Primary (Blue Gradient)
            'bg-linear-to-r from-primary to-blue-600 text-white shadow-md shadow-primary/10 hover:shadow-lg hover:shadow-primary/20 hover:brightness-105': variant === 'primary',
            // Secondary (Purple Gradient)
            'bg-linear-to-r from-secondary to-indigo-600 text-white shadow-md shadow-secondary/10 hover:shadow-lg hover:shadow-secondary/20 hover:brightness-105': variant === 'secondary',
            // Outline
            'border border-border-light bg-transparent hover:bg-bg-surface hover:text-primary': variant === 'outline',
            // Ghost
            'bg-transparent hover:bg-border-light hover:text-text-main': variant === 'ghost',
            // Danger
            'bg-linear-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-600/10 hover:shadow-lg hover:brightness-105': variant === 'danger',
            // Success
            'bg-linear-to-r from-emerald-600 to-green-600 text-white shadow-md shadow-green-600/10 hover:shadow-lg hover:brightness-105': variant === 'success',
          },
          {
            'px-3 py-1.5 text-xs font-semibold': size === 'sm',
            'px-4 py-2.5 text-sm': size === 'md',
            'px-6 py-3.5 text-base': size === 'lg',
          },
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

// --- CARD COMPONENT ---
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
}

export const Card: React.FC<CardProps> = ({ className, hoverEffect = false, children, ...props }) => {
  return (
    <div
      className={cn(
        "bg-bg-surface border border-border-light rounded-md p-5 shadow-xs transition-all duration-300",
        hoverEffect && "hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

// --- INPUT & TEXTAREA COMPONENTS ---
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <div className="w-full">
        <input
          ref={ref}
          className={cn(
            "w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200",
            error && "border-red-500 focus:border-red-500 focus:ring-red-500/20",
            className
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <div className="w-full">
        <textarea
          ref={ref}
          className={cn(
            "w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-sm text-text-main placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 resize-none min-h-[80px]",
            error && "border-red-500 focus:border-red-500 focus:ring-red-500/20",
            className
          )}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

// --- BADGE COMPONENT ---
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
}

export const Badge: React.FC<BadgeProps> = ({ className, variant = 'neutral', children, ...props }) => {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide border",
        {
          'bg-blue-500/10 text-blue-500 border-blue-500/20': variant === 'primary',
          'bg-purple-500/10 text-purple-500 border-purple-500/20': variant === 'secondary',
          'bg-cyan-500/10 text-cyan-500 border-cyan-500/20': variant === 'accent',
          'bg-emerald-500/10 text-emerald-500 border-emerald-500/20': variant === 'success',
          'bg-amber-500/10 text-amber-500 border-amber-500/20': variant === 'warning',
          'bg-rose-500/10 text-rose-500 border-rose-500/20': variant === 'danger',
          'bg-slate-500/10 text-text-muted border-border-light': variant === 'neutral',
        },
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};

// --- AVATAR COMPONENT ---
interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({ src, name, size = 'md', online, className }) => {
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
  };

  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className={cn("relative inline-block", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className={cn("rounded-full object-cover border border-border-light", sizeClasses[size])}
        />
      ) : (
        <div
          className={cn(
            "rounded-full bg-linear-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-800 text-text-main flex items-center justify-center font-bold border border-border-light",
            sizeClasses[size]
          )}
        >
          {initials}
        </div>
      )}
      {online && (
        <span className="absolute bottom-0 right-0 block w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-bg-surface" />
      )}
    </div>
  );
};

// --- BREADCRUMB COMPONENT ---
interface BreadcrumbItem {
  label: string;
  href?: string;
  active?: boolean;
}

export const Breadcrumb: React.FC<{ items: BreadcrumbItem[] }> = ({ items }) => {
  return (
    <nav className="flex items-center space-x-1.5 text-xs text-text-muted">
      {items.map((item, index) => (
        <React.Fragment key={index}>
          {index > 0 && <ChevronRight className="w-3.5 h-3.5" />}
          {item.active ? (
            <span className="font-semibold text-text-main">{item.label}</span>
          ) : (
            <a href={item.href || '#'} className="hover:text-primary transition-colors">
              {item.label}
            </a>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};

// --- ACCORDION COMPONENT ---
interface AccordionItem {
  id: string;
  title: string;
  content: string;
}

export const Accordion: React.FC<{ items: AccordionItem[] }> = ({ items }) => {
  const [openId, setOpenId] = React.useState<string | null>(null);

  const toggle = (id: string) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="border border-border-light rounded-sm overflow-hidden bg-bg-surface">
            <button
              onClick={() => toggle(item.id)}
              className="w-full px-4 py-3.5 text-left font-medium text-sm text-text-main flex items-center justify-between hover:bg-bg-base/40 transition-colors"
            >
              <span>{item.title}</span>
              <span className={cn("transform transition-transform duration-200 text-text-muted", isOpen && "rotate-180")}>
                ▼
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="px-4 pb-4 pt-1 text-sm text-text-muted leading-relaxed border-t border-border-light bg-bg-base/20">
                    {item.content}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};

// --- TABS COMPONENT ---
interface TabOption {
  id: string;
  label: string;
}

interface TabsProps {
  tabs: TabOption[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div className={cn("border-b border-border-light flex space-x-6 overflow-x-auto", className)}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              "pb-3.5 text-sm font-medium relative hover:text-text-main transition-all cursor-pointer whitespace-nowrap",
              isActive ? "text-primary font-semibold" : "text-text-muted"
            )}
          >
            {tab.label}
            {isActive && (
              <motion.div
                layoutId="activeTabIndicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
};

// --- MODAL COMPONENT ---
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 15 }}
            transition={{ type: 'spring', duration: 0.4 }}
            className="relative w-full max-w-lg bg-bg-surface border border-border-light rounded-md shadow-xl z-10 overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-border-light flex items-center justify-between bg-bg-base/30">
              <h3 className="font-semibold text-text-main text-base">{title}</h3>
              <button onClick={onClose} className="p-1 hover:bg-border-light rounded-full text-text-muted hover:text-text-main transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            {/* Body */}
            <div className="p-5 max-h-[80vh] overflow-y-auto">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// --- TOOLTIP COMPONENT ---
export const Tooltip: React.FC<{ content: string; children: React.ReactNode }> = ({ content, children }) => {
  const [visible, setVisible] = React.useState(false);
  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <div className="absolute z-40 bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2.5 py-1 text-xs text-white bg-slate-900 border border-slate-800 rounded-sm shadow-md whitespace-nowrap">
          {content}
        </div>
      )}
    </div>
  );
};

// --- SKELETON COMPONENT ---
export const Skeleton: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div className={cn("animate-pulse bg-slate-200 dark:bg-slate-800 rounded-sm", className)} />
  );
};

// --- SPINNER COMPONENT ---
export const LoadingSpinner: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({ size = 'md', className }) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-7 h-7 border-2.5',
    lg: 'w-12 h-12 border-3',
  };
  return (
    <div
      className={cn(
        "rounded-full border-t-primary border-r-transparent border-b-primary border-l-transparent animate-spin",
        sizeClasses[size],
        className
      )}
    />
  );
};

// --- EMPTY & ERROR STATE COMPONENTS ---
interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, icon, actionLabel, onAction }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center border-2 border-dashed border-border-light rounded-md bg-bg-surface/50">
      {icon && <div className="p-3 bg-bg-base rounded-full mb-3 text-text-muted">{icon}</div>}
      <h4 className="font-semibold text-text-main text-sm mb-1">{title}</h4>
      <p className="text-xs text-text-muted max-w-xs mb-4">{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

export const ErrorState: React.FC<{ message: string; retry?: () => void }> = ({ message, retry }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center border border-red-500/20 bg-red-500/5 rounded-md">
      <AlertCircle className="w-8 h-8 text-red-500 mb-3" />
      <h4 className="font-semibold text-red-700 dark:text-red-400 text-sm mb-1">An Error Occurred</h4>
      <p className="text-xs text-red-600 dark:text-red-300 max-w-xs mb-4">{message}</p>
      {retry && (
        <Button size="sm" variant="danger" onClick={retry}>
          Retry Ingestion
        </Button>
      )}
    </div>
  );
};
