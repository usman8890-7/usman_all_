import { useState } from 'react';
import { faqItems } from '../data';

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="mt-16 md:mt-20">
      <div className="text-center mb-10">
        <h2
          className="text-2xl md:text-3xl font-bold tracking-[-0.02em] mb-3"
          style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}
        >
          Frequently Asked Questions
        </h2>
        <p className="text-sm text-foreground-500 max-w-md mx-auto">
          Everything you need to know about our plans and billing.
        </p>
      </div>

      <div className="max-w-2xl mx-auto space-y-2">
        {faqItems.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={idx}
              className="rounded-xl transition-all duration-200"
              style={{
                background: isOpen ? 'oklch(var(--background-100))' : 'oklch(var(--background-50))',
                border: isOpen
                  ? '1px solid oklch(var(--background-200) / 0.5)'
                  : '1px solid oklch(var(--background-200) / 0.25)',
              }}
            >
              <button
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full flex items-center justify-between px-5 py-4 text-left cursor-pointer"
              >
                <span className="text-sm font-semibold text-foreground-200 pr-4">{item.question}</span>
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300"
                  style={{
                    background: isOpen ? 'oklch(var(--primary-500) / 0.1)' : 'oklch(var(--background-200) / 0.3)',
                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  }}
                >
                  <i className="ri-arrow-down-s-line text-xs" style={{ color: isOpen ? 'oklch(var(--primary-500))' : 'oklch(var(--foreground-400))' }} />
                </div>
              </button>
              <div
                style={{
                  maxHeight: isOpen ? '300px' : '0px',
                  overflow: 'hidden',
                  transition: 'max-height 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <div className="px-5 pb-4">
                  <p className="text-xs leading-relaxed text-foreground-500">{item.answer}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}