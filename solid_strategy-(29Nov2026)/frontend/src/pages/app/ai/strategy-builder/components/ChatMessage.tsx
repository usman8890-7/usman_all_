import type { ReactNode } from 'react';

interface ChatMessageProps {
  role: 'user' | 'assistant';
  children: ReactNode;
  timestamp?: string;
}

export default function ChatMessage({ role, children, timestamp }: ChatMessageProps) {
  if (role === 'user') {
    return (
      <div className="flex justify-end animate-slide-up">
        <div className="max-w-[80%]">
          <div className="bg-primary-500/10 border border-primary-500/20 rounded-2xl rounded-br-md px-4 py-3">
            <p className="text-sm text-foreground-100 leading-relaxed whitespace-pre-wrap">{children}</p>
          </div>
          {timestamp && (
            <p className="text-[11px] text-foreground-500 mt-1 text-right mr-2">{timestamp}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 animate-slide-up">
      <div className="w-8 h-8 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className="ri-magic-line text-primary-400 text-sm" />
      </div>
      <div className="max-w-[80%]">
        <div className="text-sm text-foreground-100 leading-relaxed whitespace-pre-wrap">{children}</div>
        {timestamp && (
          <p className="text-[11px] text-foreground-500 mt-1">{timestamp}</p>
        )}
      </div>
    </div>
  );
}