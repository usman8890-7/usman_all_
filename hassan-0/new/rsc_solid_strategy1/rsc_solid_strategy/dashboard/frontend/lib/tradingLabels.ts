/** Human-readable trading mode labels for UI. */
export function modeLabel(mode?: string): string {
  switch ((mode || 'paper').toLowerCase()) {
    case 'paper':
      return 'Paper Trading';
    case 'testnet':
      return 'Demo Trading';
    case 'live':
      return 'Real Live Trading';
    default:
      return mode || 'Paper Trading';
  }
}

export const MODE_OPTIONS = [
  { value: 'paper' as const, label: 'Paper Trading', icon: '📄' },
  { value: 'testnet' as const, label: 'Demo Trading', icon: '🧪' },
  { value: 'live' as const, label: 'Real Live Trading', icon: '🟢' },
];
