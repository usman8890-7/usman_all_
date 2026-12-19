interface HistoryItem {
  id: string;
  title: string;
  preview: string;
  date: string;
  pair: string;
}

interface StrategyHistoryPanelProps {
  items: HistoryItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  collapsed: boolean;
  onToggle: () => void;
}

export default function StrategyHistoryPanel({
  items,
  activeId,
  onSelect,
  onNewChat,
  collapsed,
  onToggle,
}: StrategyHistoryPanelProps) {
  if (collapsed) {
    return (
      <div className="w-12 flex flex-col items-center pt-4 border-r border-background-200 flex-shrink-0">
        <button
          onClick={onToggle}
          className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/50 transition-colors cursor-pointer mb-3"
        >
          <i className="ri-menu-unfold-line text-foreground-400 text-sm" />
        </button>
        <button
          onClick={onNewChat}
          className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center hover:bg-primary-500/25 transition-colors cursor-pointer"
        >
          <i className="ri-add-line text-primary-400" />
        </button>
        <div className="mt-4 space-y-2">
          {items.slice(0, 5).map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                activeId === item.id
                  ? 'bg-primary-500/15 text-primary-400'
                  : 'text-foreground-500 hover:text-foreground-300 hover:bg-background-200/40'
              }`}
              title={item.title}
            >
              <i className="ri-chat-3-line text-sm" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-64 flex flex-col border-r border-background-200 flex-shrink-0">
      {/* Header */}
      <div className="p-4 border-b border-background-200 flex items-center justify-between">
        <h3 className="text-xs font-semibold text-foreground-400 uppercase tracking-wider">History</h3>
        <div className="flex items-center gap-1">
          <button
            onClick={onNewChat}
            className="w-7 h-7 rounded-lg bg-primary-500/15 flex items-center justify-center hover:bg-primary-500/25 transition-colors cursor-pointer"
            title="New Strategy"
          >
            <i className="ri-add-line text-primary-400 text-sm" />
          </button>
          <button
            onClick={onToggle}
            className="w-7 h-7 rounded-lg hover:bg-background-200/40 flex items-center justify-center transition-colors cursor-pointer"
            title="Collapse"
          >
            <i className="ri-menu-fold-line text-foreground-500 text-sm" />
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {items.length === 0 ? (
          <div className="p-4 text-center">
            <div className="w-10 h-10 rounded-xl bg-background-200/60 flex items-center justify-center mx-auto mb-3">
              <i className="ri-magic-line text-foreground-500 text-lg" />
            </div>
            <p className="text-xs text-foreground-500">No saved strategies yet.</p>
            <p className="text-[11px] text-foreground-600 mt-1">Start a new prompt to create one.</p>
          </div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${
                activeId === item.id
                  ? 'bg-primary-500/10 border border-primary-500/15'
                  : 'hover:bg-background-200/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="px-1.5 py-0.5 text-[10px] font-medium bg-background-200 rounded-md text-foreground-400">
                  {item.pair}
                </span>
              </div>
              <p className="text-xs font-medium text-foreground-200 truncate">{item.title}</p>
              <p className="text-[11px] text-foreground-500 truncate mt-0.5">{item.preview}</p>
              <p className="text-[10px] text-foreground-600 mt-1.5">{item.date}</p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}