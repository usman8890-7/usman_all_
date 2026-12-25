export interface StrategyNode {
  id: string;
  type: 'condition' | 'operator' | 'action' | 'config';
  name: string;
  icon: string;
  x: number;
  y: number;
  params: Record<string, any>;
}

export interface Connection {
  id: string;
  fromNodeId: string;
  fromPort: string;
  toNodeId: string;
  toPort: string;
}

export interface PaletteItem {
  type: StrategyNode['type'];
  name: string;
  icon: string;
  color: string;
  description: string;
  defaultParams: Record<string, any>;
}

export const NODE_WIDTH = 200;
export const NODE_HEIGHT = 72;
export const PORT_SIZE = 12;