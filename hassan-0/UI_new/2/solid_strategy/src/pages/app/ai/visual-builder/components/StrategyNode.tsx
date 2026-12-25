import { useState, useCallback, useRef, memo, useEffect } from 'react';
import type { StrategyNode as StrategyNodeType } from '../types';

interface StrategyNodeProps {
  node: StrategyNodeType;
  isSelected: boolean;
  isConnecting: boolean;
  connectingFromPort: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onDelete: (id: string) => void;
  onStartConnect: (nodeId: string, port: string) => void;
  onCompleteConnect: (toNodeId: string, toPort: string) => void;
}

const typeColors: Record<string, { bg: string; border: string; glow: string }> = {
  condition: { bg: 'bg-[#4F7CFF]/10', border: 'border-[#4F7CFF]/40', glow: '#4F7CFF' },
  operator: { bg: 'bg-[#FFC107]/10', border: 'border-[#FFC107]/40', glow: '#FFC107' },
  action: { bg: 'bg-[#00E676]/10', border: 'border-[#00E676]/40', glow: '#00E676' },
  config: { bg: 'bg-[#FFC107]/10', border: 'border-[#FFC107]/40', glow: '#FFC107' },
};

function StrategyNode({
  node,
  isSelected,
  isConnecting,
  connectingFromPort,
  onSelect,
  onMove,
  onDelete,
  onStartConnect,
  onCompleteConnect,
}: StrategyNodeProps) {
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; nodeX: number; nodeY: number }>({ startX: 0, startY: 0, nodeX: 0, nodeY: 0 });
  const nodeRef = useRef<{ x: number; y: number }>({ x: node.x, y: node.y });
  
  // Keep node position ref in sync
  nodeRef.current = { x: node.x, y: node.y };

  useEffect(() => {
    if (!dragging) return;
    
    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      onMove(node.id, Math.max(0, dragRef.current.nodeX + dx), Math.max(0, dragRef.current.nodeY + dy));
    };

    const handleMouseUp = () => {
      setDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, node.id, onMove]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('.node-port') || (e.target as HTMLElement).closest('.node-delete')) return;
      e.stopPropagation();
      onSelect(node.id);
      setDragging(true);
      dragRef.current = { startX: e.clientX, startY: e.clientY, nodeX: nodeRef.current.x, nodeY: nodeRef.current.y };
    },
    [node.id, onSelect]
  );

  const handlePortClick = (e: React.MouseEvent, port: string) => {
    e.stopPropagation();
    if (isConnecting && connectingFromPort) {
      onCompleteConnect(node.id, port);
    } else if (port === 'output') {
      onStartConnect(node.id, port);
    }
  };

  const colors = typeColors[node.type] || typeColors.condition;
  const nodeHeight = node.type === 'operator' ? 80 : node.type === 'config' ? 96 : 72;
  const hasInputs = node.type === 'operator';

  const renderPreview = () => {
    const { params } = node;
    switch (node.type) {
      case 'condition': {
        const { indicator, condition, value, timeframe } = params;
        return (
          <span className="text-[10px] text-foreground-600 font-mono">
            {indicator || node.name} {condition} {value}{timeframe ? ` · ${timeframe}` : ''}
          </span>
        );
      }
      case 'action': {
        const { orderType, amount } = params;
        return (
          <span className="text-[10px] text-foreground-600 font-mono">
            {orderType} · {amount}
          </span>
        );
      }
      case 'config': {
        const { riskPercent, takeProfit, stopLoss, trailing } = params;
        return (
          <div className="flex items-center gap-1.5 text-[10px] text-foreground-600 font-mono flex-wrap">
            <span>Risk {riskPercent}%</span>
            <span>·</span>
            <span>TP {takeProfit}%</span>
            <span>·</span>
            <span>SL {stopLoss}%</span>
            {trailing && <span className="text-[#FFC107]">· Trail</span>}
          </div>
        );
      }
      default:
        return <span className="text-[10px] text-foreground-600">Logic gate</span>;
    }
  };

  return (
    <div
      className={`absolute cursor-grab active:cursor-grabbing transition-shadow duration-150 ${
        isSelected ? 'z-20' : 'z-10'
      } ${dragging ? 'z-30 opacity-90' : ''}`}
      style={{ left: node.x, top: node.y, width: 200 }}
      onMouseDown={handleMouseDown}
    >
      {/* Input ports (for operators like AND/OR) */}
      {hasInputs && (
        <>
          <div
            className="node-port absolute -left-[14px] top-[18px] cursor-crosshair group"
            onClick={(e) => handlePortClick(e, 'input-top')}
          >
            <div className={`w-3 h-3 rounded-full border-2 ${colors.border} bg-background-100 transition-all group-hover:scale-125 ${isConnecting ? 'ring-2 ring-primary-500/50 scale-125' : ''}`} />
          </div>
          <div
            className="node-port absolute -left-[14px] bottom-[18px] cursor-crosshair group"
            onClick={(e) => handlePortClick(e, 'input-bottom')}
          >
            <div className={`w-3 h-3 rounded-full border-2 ${colors.border} bg-background-100 transition-all group-hover:scale-125 ${isConnecting ? 'ring-2 ring-primary-500/50 scale-125' : ''}`} />
          </div>
        </>
      )}

      {/* Single input port for non-operator nodes */}
      {!hasInputs && (
        <div
          className="node-port absolute -left-[14px] top-1/2 -translate-y-1/2 cursor-crosshair group"
          onClick={(e) => handlePortClick(e, 'input')}
        >
          <div className={`w-3 h-3 rounded-full border-2 ${colors.border} bg-background-100 transition-all group-hover:scale-125 ${isConnecting ? 'ring-2 ring-primary-500/50 scale-125' : ''}`} />
        </div>
      )}

      {/* Main node card */}
      <div
        className={`rounded-xl border ${colors.border} ${colors.bg} backdrop-blur-sm p-3 transition-all ${
          isSelected ? 'ring-1 ring-white/20' : ''
        }`}
        style={{ minHeight: nodeHeight }}
      >
        <div className="flex items-center gap-2 mb-1">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${colors.glow}20` }}
          >
            <i className={`${node.icon} text-xs`} style={{ color: colors.glow }} />
          </div>
          <span className="text-xs font-semibold text-foreground-200 flex-1 truncate">{node.name}</span>
          {isSelected && (
            <button
              className="node-delete w-5 h-5 rounded-md flex items-center justify-center text-foreground-600 hover:text-red-400 hover:bg-red-400/10 transition-all flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(node.id);
              }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>

        {/* Preview */}
        <div className="ml-8">
          {renderPreview()}
        </div>

        {/* Output port */}
        <div
          className="node-port absolute -right-[14px] top-1/2 -translate-y-1/2 cursor-crosshair group"
          onClick={(e) => handlePortClick(e, 'output')}
        >
          <div className={`w-3 h-3 rounded-full border-2 ${colors.border} bg-background-100 transition-all group-hover:scale-125 ${
            isConnecting && connectingFromPort === 'output' ? 'ring-2 ring-primary-500/50 scale-125' : ''
          }`} />
        </div>
      </div>
    </div>
  );
}

export default memo(StrategyNode);