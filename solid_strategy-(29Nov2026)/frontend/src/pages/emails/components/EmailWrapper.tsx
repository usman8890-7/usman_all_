import type { ReactNode } from 'react';
import EmailHeader from './EmailHeader';
import EmailFooter from './EmailFooter';

interface EmailWrapperProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  preview?: string;
}

export default function EmailWrapper({ title, subtitle, children, preview }: EmailWrapperProps) {
  return (
    <div className="min-h-screen flex flex-col items-center py-10 px-4 md:px-6" style={{ background: 'oklch(var(--background-50))' }}>
      {/* Preview Banner */}
      <div
        className="w-full max-w-[640px] mb-8 px-4 py-2.5 rounded-xl flex items-center justify-between"
        style={{ background: 'oklch(var(--primary-500) / 0.1)', border: '1px solid oklch(var(--primary-500) / 0.2)' }}
      >
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full animate-pulse-dot" style={{ background: 'oklch(var(--primary-500))' }} />
          <span className="text-xs font-medium" style={{ color: 'oklch(var(--primary-400))' }}>Email Preview</span>
        </div>
        <span className="text-xs font-mono" style={{ color: 'oklch(var(--foreground-500))' }}>
          {preview || 'Inbox View'}
        </span>
      </div>

      {/* Email Card */}
      <div
        className="w-full max-w-[640px] rounded-2xl p-8 md:p-10"
        style={{
          background: 'oklch(var(--background-100))',
          border: '1px solid oklch(var(--background-200) / 0.4)',
        }}
      >
        <EmailHeader />

        {title && (
          <div className="mb-6 text-center">
            <h2
              className="text-2xl md:text-3xl font-bold mb-2"
              style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-sm md:text-base" style={{ color: 'oklch(var(--foreground-400))' }}>
                {subtitle}
              </p>
            )}
          </div>
        )}

        {/* Divider */}
        <div className="mb-6" style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }} />

        {/* Content */}
        <div>{children}</div>

        <EmailFooter />
      </div>

      {/* Info Footer */}
      <p className="mt-6 text-xs text-center" style={{ color: 'oklch(var(--foreground-600))' }}>
        This is an email template preview. Set up Resend to enable live sending.
      </p>
    </div>
  );
}