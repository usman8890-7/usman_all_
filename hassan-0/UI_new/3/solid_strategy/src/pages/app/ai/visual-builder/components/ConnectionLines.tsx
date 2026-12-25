import { memo, useMemo } from 'react';
import type { StrategyNode, Connection } from '../types';

interface ConnectionLinesProps {
  nodes: StrategyNode[];
  connections: Connection[];
  selectedNodeId: string | null;
  onDeleteConnection: (connectionId: string) => void;
}

interface Point {
  x: number;
  y: number;
}

function getPortPosition(node: StrategyNode, port: string): Point {
  const nodeHeight = node.type === 'operator' ? 80 : node.type === 'config' ? 96 : 72;
  
  switch (port) {
    case 'input':
      return { x: node.x - 14, y: node.y + nodeHeight / 2 };
    case 'input-top':
      return { x: node.x - 14, y: node.y + 18 };
    case 'input-bottom':
      return { x: node.x - 14, y: node.y + nodeHeight - 18 };
    case 'output':
      return { x: node.x + 200 + 14, y: node.y + nodeHeight / 2 };
    default:
      return { x: node.x + 100, y: node.y + nodeHeight / 2 };
  }
}

function buildPath(from: Point, to: Point): string {
  const dx = Math.abs(to.x - from.x) * 0.5;
  const cp1x = from.x + dx;
  const cp1y = from.y;
  const cp2x = to.x - dx;
  const cp2y = to.y;
  return `M ${from.x} ${from.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${to.x} ${to.y}`;
}

const connectionColors: Record<string, string> = {
  condition: '#4F7CFF',
  operator: '#FFC107',
  action: '#00E676',
  config: '#FFC107',
};

function ConnectionLines({ nodes, connections, selectedNodeId, onDeleteConnection }: ConnectionLinesProps) {
  const nodeMap = useMemo(() => {
    const map = new Map<string, StrategyNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const paths = useMemo(() => {
    return connections.map((conn) => {
      const fromNode = nodeMap.get(conn.fromNodeId);
      const toNode = nodeMap.get(conn.toNodeId);
      if (!fromNode || !toNode) return null;

      const from = getPortPosition(fromNode, conn.fromPort);
      const to = getPortPosition(toNode, conn.toPort);
      const path = buildPath(from, to);

      return { ...conn, path, from, to, fromNode };
    }).filter(Boolean);
  }, [connections, nodeMap]);

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      style={{ width: '100%', height: '100%', minWidth: 2000, minHeight: 2000, zIndex: 1 }}
    >
      <defs>
        {['#4F7CFF', '#FFC107', '#00E676', '#FF4D6D'].map((color) => (
          <filter key={color} id={`glow-${color.replace('#', '')}`}>
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        ))}
      </defs>

      {paths.map((p) => {
        if (!p) return null;
        const color = connectionColors[p.fromNode.type] || '#4F7CFF';
        const isHighlighted = selectedNodeId === p.fromNodeId || selectedNodeId === p.toNodeId;
        const glowId = `glow-${color.replace('#', '')}`;

        return (
          <g key={p.id}>
            {/* Invisible wider clickable path */}
            <path
              d={p.path}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              className="pointer-events-auto cursor-pointer"
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDeleteConnection(p.id);
              }}
            />
            {/* Visible connection line */}
            <path
              d={p.path}
              fill="none"
              stroke={color}
              strokeWidth={isHighlighted ? 2.5 : 1.5}
              strokeOpacity={isHighlighted ? 1 : 0.5}
              filter={isHighlighted ? `url(${glowId})` : undefined}
              className={`transition-all duration-200 ${isHighlighted ? '' : ''}`}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDeleteConnection(p.id);
              }}
              style={{ pointerEvents: 'auto' }}
            />
            {/* Arrow at end */}
            <circle
              cx={p.to.x}
              cy={p.to.y}
              r={4}
              fill={color}
              opacity={isHighlighted ? 1 : 0.6}
              className="transition-opacity duration-200"
            />
          </g>
        );
      })}
    </svg>
  );
}

export default memo(ConnectionLines);