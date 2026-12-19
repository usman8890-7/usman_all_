import { useState } from 'react';
import type { PaletteItem } from '../types';

const paletteCategories = [
  {
    label: 'Conditions',
    items: [
      { type: 'condition' as const, name: 'RSI', icon: 'ri-pulse-line', color: '#4F7CFF', description: 'Relative Strength Index', defaultParams: { indicator: 'RSI', condition: '<', value: '30', timeframe: '1h' } },
      { type: 'condition' as const, name: 'MACD', icon: 'ri-line-chart-line', color: '#4F7CFF', description: 'Moving Average Convergence', defaultParams: { condition: 'Bullish Cross', fast: '12', slow: '26', signal: '9' } },
      { type: 'condition' as const, name: 'EMA', icon: 'ri-overline', color: '#4F7CFF', description: 'Exponential Moving Average', defaultParams: { indicator: 'EMA', condition: 'Cross Above', fast: '9', slow: '21', timeframe: '1h' } },
      { type: 'condition' as const, name: 'Bollinger', icon: 'ri-donut-chart-line', color: '#4F7CFF', description: 'Bollinger Bands', defaultParams: { condition: 'Lower Band Touch', period: '20', deviation: '2', timeframe: '1h' } },
      { type: 'condition' as const, name: 'Volume', icon: 'ri-bar-chart-2-line', color: '#4F7CFF', description: 'Volume Spike Detection', defaultParams: { condition: 'Above Average', multiplier: '2', timeframe: '1h' } },
      { type: 'condition' as const, name: 'Stochastic', icon: 'ri-flow-chart', color: '#4F7CFF', description: 'Stochastic Oscillator', defaultParams: { condition: 'Oversold', k: '14', d: '3', threshold: '20' } },
      { type: 'condition' as const, name: 'Price', icon: 'ri-money-dollar-circle-line', color: '#4F7CFF', description: 'Price Action Pattern', defaultParams: { pattern: 'Breakout', direction: 'Above Resistance', timeframe: '4h' } },
    ],
  },
  {
    label: 'Operators',
    items: [
      { type: 'operator' as const, name: 'AND', icon: 'ri-git-merge-line', color: '#FFC107', description: 'Both conditions must be true', defaultParams: {} },
      { type: 'operator' as const, name: 'OR', icon: 'ri-git-branch-line', color: '#FFC107', description: 'At least one condition true', defaultParams: {} },
      { type: 'operator' as const, name: 'NOT', icon: 'ri-forbid-line', color: '#FFC107', description: 'Invert condition', defaultParams: {} },
    ],
  },
  {
    label: 'Actions',
    items: [
      { type: 'action' as const, name: 'BUY', icon: 'ri-shopping-cart-2-line', color: '#00E676', description: 'Open long position', defaultParams: { orderType: 'Market', amount: '0.1 BTC' } },
      { type: 'action' as const, name: 'SELL', icon: 'ri-shopping-bag-3-line', color: '#FF4D6D', description: 'Close or short position', defaultParams: { orderType: 'Market', amount: '100%' } },
      { type: 'action' as const, name: 'CLOSE', icon: 'ri-close-circle-line', color: '#FF4D6D', description: 'Close all positions', defaultParams: { closeType: 'All', amount: '100%' } },
    ],
  },
  {
    label: 'Config',
    items: [
      { type: 'config' as const, name: 'Risk', icon: 'ri-shield-check-line', color: '#FFC107', description: 'Risk management rules', defaultParams: { riskPercent: '2', takeProfit: '8', stopLoss: '3', trailing: true } },
      { type: 'config' as const, name: 'Schedule', icon: 'ri-time-line', color: '#FFC107', description: 'Trading schedule', defaultParams: { days: 'Mon-Fri', startTime: '09:00', endTime: '17:00' } },
      { type: 'config' as const, name: 'DCA', icon: 'ri-stack-line', color: '#FFC107', description: 'Dollar Cost Average', defaultParams: { entries: '3', interval: '4h', sizePerEntry: '33%' } },
    ],
  },
];

interface NodePaletteProps {
  onAddNode: (type: 'condition' | 'operator' | 'action' | 'config', name: string, icon: string, defaultParams: Record<string, any>) => void;
}

export default function NodePalette({ onAddNode }: NodePaletteProps) {
  const [search, setSearch] = useState('');
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set(['Conditions', 'Operators', 'Actions', 'Config']));

  const toggleCat = (label: string) => {
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const filtered = paletteCategories.map((cat) => ({
    ...cat,
    items: cat.items.filter(
      (item) =>
        !search ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter((cat) => cat.items.length > 0);

  const handleDragStart = (e: React.DragEvent, item: PaletteItem) => {
    e.dataTransfer.setData('application/json', JSON.stringify({
      type: item.type,
      name: item.name,
      icon: item.icon,
      defaultParams: item.defaultParams,
    }));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="w-[220px] flex-shrink-0 bg-background-50/80 border-r border-background-200/60 flex flex-col">
      {/* Search */}
      <div className="p-3 border-b border-background-200/40">
        <div className="relative">
          <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-600 text-xs" />
          <input
            type="text"
            placeholder="Search nodes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-background-200/50 border border-background-300/50 rounded-lg pl-8 pr-3 py-1.5 text-xs text-foreground-200 placeholder:text-foreground-600 outline-none focus:border-primary-500/50 transition-all"
          />
        </div>
      </div>

      {/* Node List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.map((cat) => (
          <div key={cat.label}>
            <button
              onClick={() => toggleCat(cat.label)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] font-semibold text-foreground-500 hover:text-foreground-300 hover:bg-background-200/30 transition-all uppercase tracking-wider"
            >
              <i className={`ri-arrow-down-s-line text-xs transition-transform ${expandedCats.has(cat.label) ? '' : '-rotate-90'}`} />
              {cat.label}
              <span className="ml-auto text-foreground-600">{cat.items.length}</span>
            </button>

            {expandedCats.has(cat.label) && (
              <div className="space-y-0.5 ml-1">
                {cat.items.map((item) => (
                  <div
                    key={item.name}
                    draggable
                    onDragStart={(e) => handleDragStart(e, item)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-grab active:cursor-grabbing hover:bg-background-200/50 transition-all group"
                    onClick={() => onAddNode(item.type, item.name, item.icon, item.defaultParams)}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${item.color}18` }}
                    >
                      <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground-300 whitespace-nowrap">{item.name}</div>
                      <div className="text-[10px] text-foreground-600 truncate">{item.description}</div>
                    </div>
                    <i className="ri-add-line text-xs text-foreground-600 opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Tip */}
      <div className="p-3 border-t border-background-200/40">
        <div className="flex items-start gap-2 text-[10px] text-foreground-600">
          <i className="ri-information-line text-xs flex-shrink-0 mt-0.5" />
          <span>Drag nodes to canvas or click to add. Connect output → input.</span>
        </div>
      </div>
    </div>
  );
}