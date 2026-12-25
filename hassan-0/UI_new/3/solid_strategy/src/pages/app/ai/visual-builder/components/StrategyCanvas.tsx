import { useState, useRef, useCallback } from 'react';
import StrategyNodeComponent from './StrategyNode';
import ConnectionLines from './ConnectionLines';
import type { StrategyNode, Connection } from '../types';

interface StrategyCanvasProps {
  nodes: StrategyNode[];
  connections: Connection[];
  selectedNodeId: string | null;
  connectingFrom: { nodeId: string; port: string } | null;
  onSelectNode: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onConnect: (fromNodeId: string, fromPort: string, toNodeId: string, toPort: string) => void;
  onDeleteNode: (id: string) => void;
  onDeleteConnection: (id: string) => void;
  onStartConnecting: (data: { nodeId: string; port: string } | null) => void;
  onCancelConnecting: () => void;
}

export default function StrategyCanvas({
  nodes,
  connections,
  selectedNodeId,
  connectingFrom,
  onSelectNode,
  onMoveNode,
  onConnect,
  onDeleteNode,
  onDeleteConnection,
  onStartConnecting,
  onCancelConnecting,
}: StrategyCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [zoom, setZoom] = useState(1);

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('.node-port') || (e.target as HTMLElement).closest('[style*="cursor: grab"]')) return;
      if ((e.target as HTMLElement).closest('svg')) {
        // Clicked on SVG background
        onSelectNode(null);
        if (connectingFrom) onCancelConnecting();
        return;
      }
      onSelectNode(null);
      if (connectingFrom) onCancelConnecting();
      setIsPanning(true);
      panStart.current = { x: e.clientX, y: e.clientY, ox: canvasOffset.x, oy: canvasOffset.y };
    },
    [onSelectNode, canvasOffset, connectingFrom, onCancelConnecting]
  );

  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning) return;
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      setCanvasOffset({ x: panStart.current.ox + dx, y: panStart.current.oy + dy });
    },
    [isPanning]
  );

  const handleCanvasMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const data = e.dataTransfer.getData('application/json');
      if (!data) return;
      
      try {
        const parsed = JSON.parse(data);
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        
        const x = (e.clientX - rect.left - canvasOffset.x) / zoom - 100;
        const y = (e.clientY - rect.top - canvasOffset.y) / zoom - 36;
        
        // We need to add a node; since we can't access the onAddNode directly,
        // we use a custom event to communicate with the parent
        const event = new CustomEvent('canvas-add-node', {
          detail: { type: parsed.type, name: parsed.name, icon: parsed.icon, defaultParams: parsed.defaultParams, x: Math.max(0, x), y: Math.max(0, y) },
        });
        window.dispatchEvent(event);
      } catch {
        // ignore
      }
    },
    [canvasOffset, zoom]
  );

  const handleCompleteConnect = useCallback(
    (toNodeId: string, toPort: string) => {
      if (connectingFrom) {
        onConnect(connectingFrom.nodeId, connectingFrom.port, toNodeId, toPort);
        onCancelConnecting();
      }
    },
    [connectingFrom, onConnect, onCancelConnecting]
  );

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    setZoom((prev) => Math.min(2, Math.max(0.3, prev + delta)));
  }, []);

  return (
    <div
      ref={canvasRef}
      className="w-full h-full overflow-hidden bg-[#060608] relative"
      onMouseDown={handleCanvasMouseDown}
      onMouseMove={handleCanvasMouseMove}
      onMouseUp={handleCanvasMouseUp}
      onMouseLeave={handleCanvasMouseUp}
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      onWheel={handleWheel}
      style={{ cursor: isPanning ? 'grabbing' : connectingFrom ? 'crosshair' : 'default' }}
    >
      {/* Grid background */}
      <div className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${canvasOffset.x}px ${canvasOffset.y}px`,
        }}
      />

      {/* Connection lines SVG */}
      <div
        style={{
          transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        <ConnectionLines
          nodes={nodes}
          connections={connections}
          selectedNodeId={selectedNodeId}
          onDeleteConnection={onDeleteConnection}
        />
      </div>

      {/* Nodes container */}
      <div
        className="absolute inset-0"
        style={{
          transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {nodes.map((node) => (
          <StrategyNodeComponent
            key={node.id}
            node={node}
            isSelected={selectedNodeId === node.id}
            isConnecting={connectingFrom !== null && connectingFrom.nodeId !== node.id}
            connectingFromPort={connectingFrom?.nodeId ? connectingFrom.port : null}
            onSelect={onSelectNode}
            onMove={onMoveNode}
            onDelete={onDeleteNode}
            onStartConnect={(nodeId, port) => onStartConnecting({ nodeId, port })}
            onCompleteConnect={handleCompleteConnect}
          />
        ))}
      </div>

      {/* Empty state */}
      {nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-background-200/30 flex items-center justify-center mx-auto mb-3">
              <i className="ri-drag-drop-line text-2xl text-foreground-600" />
            </div>
            <p className="text-sm text-foreground-500 font-medium">Drag nodes here to start building</p>
            <p className="text-xs text-foreground-600 mt-1">Or click a node in the left panel</p>
          </div>
        </div>
      )}

      {/* Connecting mode indicator */}
      {connectingFrom && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary-500/20 border border-primary-500/30 backdrop-blur-sm">
            <div className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
            <span className="text-xs text-primary-300 font-medium">Click an input port to connect</span>
            <button
              onClick={onCancelConnecting}
              className="ml-2 px-2 py-0.5 rounded-md text-[10px] text-primary-300 hover:bg-primary-500/20 transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 z-30 flex items-center gap-1">
        <div className="flex items-center bg-background-100/90 backdrop-blur-sm border border-background-200/60 rounded-xl p-1 gap-0.5">
          <button
            onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-foreground-500 hover:text-foreground-200 hover:bg-background-200/50 transition-all"
          >
            <i className="ri-add-line text-sm" />
          </button>
          <span className="text-[10px] text-foreground-500 font-mono w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom((z) => Math.max(0.3, z - 0.1))}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-foreground-500 hover:text-foreground-200 hover:bg-background-200/50 transition-all"
          >
            <i className="ri-subtract-line text-sm" />
          </button>
        </div>
        <button
          onClick={() => { setZoom(1); setCanvasOffset({ x: 0, y: 0 }); }}
          className="w-7 h-7 rounded-xl bg-background-100/90 backdrop-blur-sm border border-background-200/60 flex items-center justify-center text-foreground-500 hover:text-foreground-200 hover:bg-background-200/50 transition-all"
        >
          <i className="ri-fullscreen-line text-xs" />
        </button>
      </div>
    </div>
  );
}