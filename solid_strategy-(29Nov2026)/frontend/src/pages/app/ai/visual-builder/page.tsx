import { useState, useCallback, useEffect } from 'react';
import NodePalette from './components/NodePalette';
import StrategyCanvas from './components/StrategyCanvas';
import NodeConfigPanel from './components/NodeConfigPanel';
import ActionBar from './components/ActionBar';
import PaperTradePanel from './components/PaperTradePanel';
import LiveTradeHistory from './components/LiveTradeHistory';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';
import type { StrategyNode, Connection } from './types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

const initialNodes: StrategyNode[] = [
  {
    id: 'node-1',
    type: 'condition',
    name: 'RSI',
    icon: 'ri-pulse-line',
    x: 120,
    y: 100,
    params: { indicator: 'RSI', condition: '<', value: '30', timeframe: '1h' },
  },
  {
    id: 'node-2',
    type: 'operator',
    name: 'AND',
    icon: 'ri-git-merge-line',
    x: 120,
    y: 280,
    params: {},
  },
  {
    id: 'node-3',
    type: 'condition',
    name: 'MACD',
    icon: 'ri-line-chart-line',
    x: 120,
    y: 440,
    params: { condition: 'Bullish Cross', fast: '12', slow: '26', signal: '9' },
  },
  {
    id: 'node-4',
    type: 'action',
    name: 'BUY',
    icon: 'ri-shopping-cart-2-line',
    x: 440,
    y: 270,
    params: { orderType: 'Market', amount: '0.1 BTC' },
  },
  {
    id: 'node-5',
    type: 'config',
    name: 'Risk',
    icon: 'ri-shield-check-line',
    x: 760,
    y: 200,
    params: { riskPercent: '2', takeProfit: '8', stopLoss: '3', trailing: true },
  },
];

const initialConnections: Connection[] = [
  { id: 'conn-1', fromNodeId: 'node-1', fromPort: 'output', toNodeId: 'node-2', toPort: 'input-top' },
  { id: 'conn-2', fromNodeId: 'node-3', fromPort: 'output', toNodeId: 'node-2', toPort: 'input-bottom' },
  { id: 'conn-3', fromNodeId: 'node-2', fromPort: 'output', toNodeId: 'node-4', toPort: 'input' },
  { id: 'conn-4', fromNodeId: 'node-4', fromPort: 'output', toNodeId: 'node-5', toPort: 'input' },
];

export default function VisualStrategyBuilder() {
  const [nodes, setNodes] = useState<StrategyNode[]>(initialNodes);
  const [connections, setConnections] = useState<Connection[]>(initialConnections);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<{ nodeId: string; port: string } | null>(null);
  const [strategyName, setStrategyName] = useState('RSI + MACD Scalping Strategy');
  const [paperTradeOpen, setPaperTradeOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'builder' | 'history'>('builder');
  const { isActive: paperTradeActive, startPaperTrading, stopPaperTrading } = usePaperTradeStore();

  // Listen for canvas-drop events
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const newNode: StrategyNode = {
        id: generateId(),
        type: detail.type,
        name: detail.name,
        icon: detail.icon,
        x: detail.x || 400 + Math.random() * 120,
        y: detail.y || 150 + Math.random() * 400,
        params: detail.defaultParams || {},
      };
      setNodes((prev) => [...prev, newNode]);
    };
    window.addEventListener('canvas-add-node', handler);
    return () => window.removeEventListener('canvas-add-node', handler);
  }, []);

  const handleAddNode = useCallback(
    (nodeType: StrategyNode['type'], name: string, icon: string, defaultParams: Record<string, any> = {}) => {
      const newNode: StrategyNode = {
        id: generateId(),
        type: nodeType,
        name,
        icon,
        x: 400 + Math.random() * 120,
        y: 150 + Math.random() * 400,
        params: defaultParams,
      };
      setNodes((prev) => [...prev, newNode]);
    },
    []
  );

  const handleMoveNode = useCallback((nodeId: string, x: number, y: number) => {
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, x, y } : n)));
  }, []);

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setConnections((prev) => prev.filter((c) => c.fromNodeId !== nodeId && c.toNodeId !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [selectedNodeId]
  );

  const handleConnect = useCallback(
    (fromNodeId: string, fromPort: string, toNodeId: string, toPort: string) => {
      const exists = connections.some(
        (c) =>
          c.fromNodeId === fromNodeId &&
          c.fromPort === fromPort &&
          c.toNodeId === toNodeId &&
          c.toPort === toPort
      );
      if (!exists && fromNodeId !== toNodeId) {
        setConnections((prev) => [...prev, { id: generateId(), fromNodeId, fromPort, toNodeId, toPort }]);
      }
    },
    [connections]
  );

  const handleDeleteConnection = useCallback((connectionId: string) => {
    setConnections((prev) => prev.filter((c) => c.id !== connectionId));
  }, []);

  const handleUpdateNodeParams = useCallback((nodeId: string, params: Record<string, any>) => {
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, params } : n)));
  }, []);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <div className="h-full flex flex-col bg-background-50">
      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-background-200/60">
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.history.back()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-foreground-500 hover:text-foreground-200 hover:bg-background-200/50 transition-all"
          >
            <i className="ri-arrow-left-line" />
          </button>
          <div>
            <input
              type="text"
              value={strategyName}
              onChange={(e) => setStrategyName(e.target.value)}
              className="bg-transparent text-foreground-50 font-semibold text-base border-none outline-none hover:bg-background-200/40 rounded-lg px-2 py-1 transition-all focus:bg-background-200/60 w-[300px]"
            />
            <div className="flex items-center gap-2 text-xs text-foreground-500">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
                Draft
              </span>
              <span>·</span>
              <span>{nodes.length} nodes</span>
              <span>·</span>
              <span>{connections.length} connections</span>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-background-200/40">
          <button
            onClick={() => setActiveTab('builder')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'builder' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
            }`}
          >
            <i className="ri-node-tree text-sm" />
            Strategy Builder
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'history' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
            }`}
          >
            <i className="ri-rocket-2-line text-sm" />
            Live Trade History
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[10px] text-foreground-600">
            <kbd className="px-1.5 py-0.5 rounded-md bg-background-200/60 font-mono">Ctrl+S</kbd> save
          </span>
          <span className="text-[10px] text-foreground-600">
            <kbd className="px-1.5 py-0.5 rounded-md bg-background-200/60 font-mono">Scroll</kbd> zoom
          </span>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'history' ? (
        <LiveTradeHistory />
      ) : (
        <>
          {/* Main Content */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left — Node Palette */}
            <NodePalette onAddNode={handleAddNode} />

            {/* Center — Canvas */}
            <div className="flex-1 relative">
              <StrategyCanvas
                nodes={nodes}
                connections={connections}
                selectedNodeId={selectedNodeId}
                connectingFrom={connectingFrom}
                onSelectNode={setSelectedNodeId}
                onMoveNode={handleMoveNode}
                onConnect={handleConnect}
                onDeleteNode={handleDeleteNode}
                onDeleteConnection={handleDeleteConnection}
                onStartConnecting={setConnectingFrom}
                onCancelConnecting={() => setConnectingFrom(null)}
              />
            </div>

            {/* Right — Config Panel */}
            <NodeConfigPanel
              node={selectedNode}
              onUpdateParams={handleUpdateNodeParams}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>

          {/* Bottom — Action Bar */}
          <ActionBar
            strategyName={strategyName}
            nodes={nodes}
            connections={connections}
            onPaperTrade={() => setPaperTradeOpen(true)}
          />

          {/* Paper Trade Panel */}
          <PaperTradePanel
            isOpen={paperTradeOpen}
            onClose={() => setPaperTradeOpen(false)}
            onStart={(sid, sname) => {
              startPaperTrading(sid, sname);
            }}
            onStop={stopPaperTrading}
            strategyId="vb-current"
            strategyName={strategyName}
          />
        </>
      )}
    </div>
  );
}