import React from 'react';

/**
 * Spaceship-style section heading — "1. Title" large bold left-aligned
 * Usage: <SH num="01" title="Agreement & Acceptance of Terms" />
 */
export function SH({ num, title }: { num: string; title: string }) {
  const n = parseInt(num, 10);
  return (
    <h2 className="text-2xl md:text-3xl font-bold text-foreground-50 font-heading tracking-tight leading-snug mt-10 mb-4">
      {n}. {title}
    </h2>
  );
}

/**
 * Dash bullet list item — Spaceship style "— text"
 * Usage: <Li>Your point here</Li>
 */
export function Li({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-foreground-400 leading-relaxed pl-5 relative before:content-['—'] before:absolute before:left-0 before:text-foreground-600">
      {children}
    </p>
  );
}

/**
 * Numbered step item — "01  text"
 * Usage: <NumLi num={1}>Step text here</NumLi>
 */
export function NumLi({ num, children }: { num: number; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="text-sm font-medium text-foreground-300 shrink-0">{num}.</span>
      <p className="text-sm text-foreground-400 leading-relaxed">{children}</p>
    </div>
  );
}
