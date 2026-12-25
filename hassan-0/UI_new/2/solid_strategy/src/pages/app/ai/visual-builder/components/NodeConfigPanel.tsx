import { useCallback } from 'react';
import type { StrategyNode } from '../types';

interface NodeConfigPanelProps {
  node: StrategyNode | null;
  onUpdateParams: (nodeId: string, params: Record<string, any>) => void;
  onClose: () => void;
}

export default function NodeConfigPanel({ node, onUpdateParams, onClose }: NodeConfigPanelProps) {
  const handleChange = useCallback(
    (key: string, value: any) => {
      if (node) {
        onUpdateParams(node.id, { ...node.params, [key]: value });
      }
    },
    [node, onUpdateParams]
  );

  if (!node) {
    return (
      <div className="w-[280px] flex-shrink-0 bg-background-50/80 border-l border-background-200/60 flex items-center justify-center">
        <div className="text-center px-6">
          <div className="w-12 h-12 rounded-xl bg-background-200/30 flex items-center justify-center mx-auto mb-3">
            <i className="ri-mouse-line text-xl text-foreground-600" />
          </div>
          <p className="text-xs text-foreground-600 font-medium">Select a node to configure</p>
          <p className="text-[10px] text-foreground-700 mt-1">Click any node on the canvas</p>
        </div>
      </div>
    );
  }

  const typeColors: Record<string, string> = {
    condition: '#4F7CFF',
    operator: '#FFC107',
    action: '#00E676',
    config: '#FFC107',
  };

  const color = typeColors[node.type] || '#4F7CFF';

  const renderFields = () => {
    const { params } = node;

    switch (node.name) {
      case 'RSI':
        return (
          <>
            <Field label="Condition" value={params.condition} onChange={(v) => handleChange('condition', v)} type="select" options={['<', '>', 'Cross Above', 'Cross Below']} />
            <Field label="Value" value={params.value} onChange={(v) => handleChange('value', v)} type="text" />
            <Field label="Timeframe" value={params.timeframe} onChange={(v) => handleChange('timeframe', v)} type="select" options={['1m', '5m', '15m', '1h', '4h', '1D', '1W']} />
          </>
        );
      case 'MACD':
        return (
          <>
            <Field label="Condition" value={params.condition} onChange={(v) => handleChange('condition', v)} type="select" options={['Bullish Cross', 'Bearish Cross', 'Above Zero', 'Below Zero']} />
            <Field label="Fast EMA" value={params.fast} onChange={(v) => handleChange('fast', v)} type="text" />
            <Field label="Slow EMA" value={params.slow} onChange={(v) => handleChange('slow', v)} type="text" />
            <Field label="Signal" value={params.signal} onChange={(v) => handleChange('signal', v)} type="text" />
          </>
        );
      case 'EMA':
      case 'Bollinger':
      case 'Volume':
      case 'Stochastic':
      case 'Price':
        return (
          <>
            {Object.entries(params).map(([key, val]) => {
              if (typeof val === 'boolean') {
                return <Toggle key={key} label={key} value={val as boolean} onChange={(v) => handleChange(key, v)} />;
              }
              return <Field key={key} label={key} value={String(val)} onChange={(v) => handleChange(key, v)} type="text" />;
            })}
          </>
        );
      case 'AND':
      case 'OR':
      case 'NOT':
        return (
          <div className="text-xs text-foreground-600 p-3 bg-background-200/30 rounded-lg">
            {node.name === 'AND' && 'Both input conditions must be true for this operator to pass.'}
            {node.name === 'OR' && 'At least one input condition must be true for this operator to pass.'}
            {node.name === 'NOT' && 'Inverts the input condition. True becomes False and vice versa.'}
          </div>
        );
      case 'BUY':
      case 'SELL':
      case 'CLOSE':
        return (
          <>
            <Field label="Order Type" value={params.orderType} onChange={(v) => handleChange('orderType', v)} type="select" options={['Market', 'Limit', 'Stop']} />
            <Field label="Amount" value={params.amount} onChange={(v) => handleChange('amount', v)} type="text" />
          </>
        );
      case 'Risk':
        return (
          <>
            <Field label="Risk %" value={params.riskPercent} onChange={(v) => handleChange('riskPercent', v)} type="text" />
            <Field label="Take Profit %" value={params.takeProfit} onChange={(v) => handleChange('takeProfit', v)} type="text" />
            <Field label="Stop Loss %" value={params.stopLoss} onChange={(v) => handleChange('stopLoss', v)} type="text" />
            <Toggle label="Trailing Stop" value={params.trailing} onChange={(v) => handleChange('trailing', v)} />
          </>
        );
      case 'Schedule':
      case 'DCA':
      default:
        return (
          <>
            {Object.entries(params).map(([key, val]) => {
              if (typeof val === 'boolean') {
                return <Toggle key={key} label={key} value={val as boolean} onChange={(v) => handleChange(key, v)} />;
              }
              return <Field key={key} label={key} value={String(val)} onChange={(v) => handleChange(key, v)} type="text" />;
            })}
          </>
        );
    }
  };

  return (
    <div className="w-[280px] flex-shrink-0 bg-background-50/80 border-l border-background-200/60 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-background-200/40">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: `${color}20` }}>
            <i className={`${node.icon} text-xs`} style={{ color }} />
          </div>
          <span className="text-xs font-semibold text-foreground-200">{node.name}</span>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-md flex items-center justify-center text-foreground-600 hover:text-foreground-300 hover:bg-background-200/40 transition-all"
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Fields */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Node info */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-background-200/20">
          <span
            className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider"
            style={{ backgroundColor: `${color}20`, color }}
          >
            {node.type}
          </span>
          <span className="text-[10px] text-foreground-600 font-mono">ID: {node.id.substring(0, 8)}</span>
        </div>

        {renderFields()}

        {/* Delete */}
        <div className="pt-4 border-t border-background-200/40">
          <button
            onClick={() => {
              // handled by canvas
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-400/10 transition-all border border-red-400/20"
          >
            <i className="ri-delete-bin-line" />
            Delete Node
          </button>
        </div>
      </div>
    </div>
  );
}

// Field component
function Field({
  label,
  value,
  onChange,
  type,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type: 'text' | 'select';
  options?: string[];
}) {
  return (
    <div>
      <label className="text-[10px] font-medium text-foreground-500 uppercase tracking-wider block mb-1">{label}</label>
      {type === 'select' && options ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-background-200/50 border border-background-300/50 rounded-lg px-2.5 py-1.5 text-xs text-foreground-200 outline-none focus:border-primary-500/50 transition-all appearance-none cursor-pointer"
        >
          {options.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-background-200/50 border border-background-300/50 rounded-lg px-2.5 py-1.5 text-xs text-foreground-200 font-mono outline-none focus:border-primary-500/50 transition-all"
        />
      )}
    </div>
  );
}

// Toggle component
function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <label className="text-[10px] font-medium text-foreground-500 uppercase tracking-wider">{label}</label>
      <button
        onClick={() => onChange(!value)}
        className={`relative w-8 h-4.5 rounded-full transition-all ${
          value ? 'bg-[#00E676]/40' : 'bg-background-300'
        }`}
      >
        <div
          className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all ${
            value ? 'left-4' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  );
}