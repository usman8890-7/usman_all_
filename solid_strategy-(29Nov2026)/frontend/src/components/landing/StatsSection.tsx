import { useState, useEffect, useRef } from 'react';

const stats = [
  { value: '$2.8B+', label: 'Trading Volume', icon: 'ri-funds-line', delay: '0s' },
  { value: '10,000+', label: 'Active Traders', icon: 'ri-user-star-line', delay: '0.1s' },
  { value: '99.9%', label: 'Uptime SLA', icon: 'ri-cloud-line', delay: '0.2s' },
  { value: '50,000+', label: 'Strategies Deployed', icon: 'ri-brain-line', delay: '0.3s' },
  { value: '24/7', label: 'Automated Trading', icon: 'ri-timer-flash-line', delay: '0.4s' },
];

export default function StatsSection() {
  return (
    <section className="relative py-12 md:py-16 border-y border-background-200/30">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center group animate-fade-in" style={{ animationDelay: stat.delay }}>
              <div className="w-10 h-10 mx-auto mb-3 rounded-3xl bg-background-100 border border-background-200/50 flex items-center justify-center group-hover:border-primary-500/30 transition-colors">
                <i className={`${stat.icon} text-lg text-foreground-400 group-hover:text-primary-400 transition-colors`} />
              </div>
              <div className="text-2xl md:text-3xl font-bold text-foreground-50 font-heading tracking-tight whitespace-nowrap">
                {stat.value}
              </div>
              <div className="text-xs text-foreground-500 mt-1 whitespace-nowrap">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}