import { useState } from 'react';
import { plans, comparisonRows } from '../data';

export default function ComparisonTable() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-8">
      <div className="text-center mb-4">
        <button
          onClick={() => setExpanded(!expanded)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[11px] font-semibold uppercase tracking-[0.06em] transition-all duration-200 cursor-pointer whitespace-nowrap"
          style={{
            color: 'oklch(var(--foreground-400))',
            background: 'oklch(var(--background-100))',
            border: '1px solid oklch(var(--background-200) / 0.5)',
          }}
        >
          <i className={expanded ? 'ri-arrow-up-s-line text-sm' : 'ri-arrow-down-s-line text-sm'} />
          {expanded ? 'Hide' : 'Compare all features'}
        </button>
      </div>

      <div
        style={{
          maxHeight: expanded ? '3000px' : '0px',
          overflow: 'hidden',
          transition: 'max-height 0.8s cubic-bezier(0.22, 1, 0.36, 1)',
          marginTop: expanded ? '16px' : '0',
        }}
      >
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: 'oklch(var(--background-100))',
            border: '1px solid oklch(var(--background-200) / 0.4)',
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr style={{ borderBottom: '1px solid oklch(var(--background-200) / 0.4)' }}>
                  <th className="py-3.5 px-4 text-[10px] font-bold uppercase tracking-[0.1em] text-foreground-400 whitespace-nowrap sticky left-0 z-10"
                    style={{ background: 'oklch(var(--background-100))' }}>
                    Feature
                  </th>
                  {plans.map((p) => (
                    <th
                      key={p.id}
                      className={`py-3.5 px-3 text-[10px] font-bold uppercase tracking-[0.1em] whitespace-nowrap text-center min-w-[80px] ${
                        p.highlight ? 'text-primary-400' : 'text-foreground-400'
                      }`}
                      style={p.highlight ? { background: 'oklch(var(--primary-500) / 0.04)' } : {}}
                    >
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row, idx) => (
                  <tr
                    key={row.feature}
                    style={{
                      borderBottom: idx < comparisonRows.length - 1 ? '1px solid oklch(var(--background-200) / 0.2)' : 'none',
                    }}
                  >
                    <td
                      className="py-3 px-4 text-[11px] font-medium text-foreground-400 whitespace-nowrap sticky left-0 z-10"
                      style={{ background: 'oklch(var(--background-100))' }}
                    >
                      {row.feature}
                    </td>
                    <td className="py-3 px-3 text-center text-[11px] font-medium text-foreground-500 whitespace-nowrap">{row.free}</td>
                    <td className="py-3 px-3 text-center text-[11px] font-medium text-foreground-500 whitespace-nowrap">{row.basic}</td>
                    <td className="py-3 px-3 text-center text-[11px] font-medium text-foreground-500 whitespace-nowrap">{row.starter}</td>
                    <td
                      className="py-3 px-3 text-center text-[11px] font-semibold text-foreground-300 whitespace-nowrap"
                      style={{ background: 'oklch(var(--primary-500) / 0.03)' }}
                    >
                      {row.pro}
                    </td>
                    <td className="py-3 px-3 text-center text-[11px] font-medium text-foreground-500 whitespace-nowrap">{row.business}</td>
                    <td className="py-3 px-3 text-center text-[11px] font-medium text-foreground-500 whitespace-nowrap">{row.elite}</td>
                    <td className="py-3 px-3 text-center text-[11px] font-medium text-foreground-500 whitespace-nowrap">{row.enterprise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}