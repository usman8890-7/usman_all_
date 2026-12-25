import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface TradeEntry {
  id: number;
  pair: string;
  side: 'LONG' | 'SHORT';
  entry: string;
  exit: string;
  pnl: string;
  pnlPct: string;
  duration: string;
  date: string;
  note: string;
  tags: string[];
  positive: boolean;
  rating: number;
  quantity: string;
  leverage: string;
  strategy: string;
}

const initialTrades: TradeEntry[] = [
  { id: 1, pair: 'BTC/USDT', side: 'LONG', entry: '$96,420', exit: '$97,842', pnl: '+$355.58', pnlPct: '+1.48%', duration: '4h 12m', date: 'Jul 27', note: 'Clean RSI oversold entry on the 4H. MACD confirmed bullish crossover. Exited at key resistance level $97.8K. Perfect execution — followed the plan exactly.', tags: ['RSI', 'MACD', 'Scalp'], positive: true, rating: 5, quantity: '0.25 BTC', leverage: '3x', strategy: 'BTC Scalper Pro' },
  { id: 2, pair: 'ETH/USDT', side: 'SHORT', entry: '$3,480', exit: '$3,380', pnl: '+$320.00', pnlPct: '+2.87%', duration: '8h 30m', date: 'Jul 26', note: 'Good setup identified by the ETH Swing Bot. Price broke below 50 EMA on 1H. Closed early at $3,380 — price went to $3,310 so left about 2% on the table. Need to trust the strategy more.', tags: ['Swing', 'Bot', 'Lesson'], positive: true, rating: 3, quantity: '3.2 ETH', leverage: '5x', strategy: 'ETH Swing Bot' },
  { id: 3, pair: 'SOL/USDT', side: 'LONG', entry: '$176', exit: '$168', pnl: '-$640.00', pnlPct: '-4.55%', duration: '2h 10m', date: 'Jul 25', note: 'Entered against the trend based on a single RSI divergence signal. Should have waited for multiple confirmations. The overall market was bearish — this was a counter-trend trade. Lesson: Never fight the trend without at least 3 confirming signals.', tags: ['Mistake', 'Lesson', 'FOMO'], positive: false, rating: 1, quantity: '80 SOL', leverage: '4x', strategy: 'Manual' },
  { id: 4, pair: 'XRP/USDT', side: 'LONG', entry: '$2.64', exit: '$2.84', pnl: '+$240.00', pnlPct: '+7.58%', duration: '1d 3h', date: 'Jul 24', note: 'Perfect breakout trade. Identified consolidation triangle on the daily. Waited for volume-confirmed breakout above $2.70. Held through intraday volatility. Exited at measured move target.', tags: ['Breakout', 'Patience', 'Volume'], positive: true, rating: 5, quantity: '4,200 XRP', leverage: '2x', strategy: 'Breakout Hunter' },
  { id: 5, pair: 'DOGE/USDT', side: 'SHORT', entry: '$0.142', exit: '$0.156', pnl: '-$420.00', pnlPct: '-9.86%', duration: '45m', date: 'Jul 23', note: 'Terrible trade. Elon tweeted and DOGE pumped 14% in minutes. No stop loss set. Pure gambling — not trading. This is why we always use stops.', tags: ['Mistake', 'Lesson', 'No Stop Loss'], positive: false, rating: 1, quantity: '30,000 DOGE', leverage: '10x', strategy: 'Manual' },
  { id: 6, pair: 'AVAX/USDT', side: 'LONG', entry: '$28.40', exit: '$30.20', pnl: '+$284.00', pnlPct: '+6.34%', duration: '2d 4h', date: 'Jul 22', note: 'The Mean Reversion strategy caught a nice bounce. AVAX was oversold on the weekly RSI. Patience paid off — held for 2 days through some chop.', tags: ['Mean Reversion', 'Patience', 'Weekly'], positive: true, rating: 4, quantity: '150 AVAX', leverage: '3x', strategy: 'Mean Reversion v2' },
];

const allTags = ['RSI', 'MACD', 'Scalp', 'Swing', 'Bot', 'Lesson', 'FOMO', 'Breakout', 'Patience', 'Volume', 'Mistake', 'No Stop Loss', 'Mean Reversion', 'Weekly', 'Overtrading', 'Manual'];

function StarRating({ rating, onChange }: { rating: number; onChange?: (r: number) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          onClick={() => onChange?.(s)}
          className={`${onChange ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'}`}
        >
          <i className={`text-xs ${s <= rating ? 'ri-star-fill text-secondary-400' : 'ri-star-line text-foreground-600'}`} />
        </button>
      ))}
    </div>
  );
}

export default function JournalPage() {
  const [trades, setTrades] = useState<TradeEntry[]>(initialTrades);
  const [selected, setSelected] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [filterTag, setFilterTag] = useState<string>('all');
  const [filterSide, setFilterSide] = useState<string>('all');
  const [filterResult, setFilterResult] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [form, setForm] = useState({
    pair: '', side: 'LONG' as 'LONG' | 'SHORT', entry: '', exit: '', pnl: '', pnlPct: '',
    duration: '', date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    note: '', tags: [] as string[], rating: 3, quantity: '', leverage: '1x', strategy: '',
  });

  const filteredTrades = trades.filter((t) => {
    if (filterTag !== 'all' && !t.tags.includes(filterTag)) return false;
    if (filterSide !== 'all' && t.side !== filterSide) return false;
    if (filterResult === 'win' && !t.positive) return false;
    if (filterResult === 'loss' && t.positive) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return t.pair.toLowerCase().includes(q) || t.note.toLowerCase().includes(q) || t.strategy.toLowerCase().includes(q) || t.tags.some((tag) => tag.toLowerCase().includes(q));
    }
    return true;
  });

  const toggleTag = (tag: string) => {
    setForm((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }));
  };

  const resetForm = () => {
    setForm({
      pair: '', side: 'LONG', entry: '', exit: '', pnl: '', pnlPct: '',
      duration: '', date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      note: '', tags: [], rating: 3, quantity: '', leverage: '1x', strategy: '',
    });
  };

  const handleAdd = () => {
    if (!form.pair || !form.entry || !form.exit) return;
    const isPositive = !form.pnl.startsWith('-') && form.pnl !== '$0';
    const newTrade: TradeEntry = {
      id: Date.now(),
      ...form,
      positive: isPositive,
    };
    setTrades((prev) => [newTrade, ...prev]);
    resetForm();
    setShowAdd(false);
  };

  const handleEdit = (id: number) => {
    const trade = trades.find((t) => t.id === id);
    if (!trade) return;
    setForm({
      pair: trade.pair, side: trade.side, entry: trade.entry, exit: trade.exit,
      pnl: trade.pnl, pnlPct: trade.pnlPct, duration: trade.duration, date: trade.date,
      note: trade.note, tags: trade.tags, rating: trade.rating, quantity: trade.quantity,
      leverage: trade.leverage, strategy: trade.strategy,
    });
    setEditingId(id);
  };

  const handleSaveEdit = () => {
    if (editingId === null) return;
    const isPositive = !form.pnl.startsWith('-') && form.pnl !== '$0';
    setTrades((prev) => prev.map((t) => t.id === editingId ? { ...t, ...form, positive: isPositive } : t));
    setEditingId(null);
    resetForm();
  };

  const handleDelete = (id: number) => {
    setTrades((prev) => prev.filter((t) => t.id !== id));
    setDeleteId(null);
  };

  const stats = {
    total: trades.length,
    wins: trades.filter((t) => t.positive).length,
    losses: trades.filter((t) => !t.positive).length,
    avgRating: (trades.reduce((sum, t) => sum + t.rating, 0) / trades.length).toFixed(1),
  };

  const renderForm = () => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Trading Pair</label>
          <input value={form.pair} onChange={(e) => setForm((f) => ({ ...f, pair: e.target.value }))} placeholder="BTC/USDT" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/40" />
        </div>
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Side</label>
          <select value={form.side} onChange={(e) => setForm((f) => ({ ...f, side: e.target.value as 'LONG' | 'SHORT' }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none cursor-pointer">
            <option value="LONG">LONG</option>
            <option value="SHORT">SHORT</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Entry Price</label>
          <input value={form.entry} onChange={(e) => setForm((f) => ({ ...f, entry: e.target.value }))} placeholder="$96,420" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/40" />
        </div>
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Exit Price</label>
          <input value={form.exit} onChange={(e) => setForm((f) => ({ ...f, exit: e.target.value }))} placeholder="$97,842" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/40" />
        </div>
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">PnL</label>
          <input value={form.pnl} onChange={(e) => setForm((f) => ({ ...f, pnl: e.target.value }))} placeholder="+$355.58" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/40" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Quantity</label>
          <input value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} placeholder="0.25 BTC" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/40" />
        </div>
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Leverage</label>
          <select value={form.leverage} onChange={(e) => setForm((f) => ({ ...f, leverage: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none cursor-pointer">
            {['1x','2x','3x','5x','10x','20x'].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[11px] text-foreground-500 mb-1 block">Strategy Used</label>
          <input value={form.strategy} onChange={(e) => setForm((f) => ({ ...f, strategy: e.target.value }))} placeholder="BTC Scalper Pro" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/40" />
        </div>
      </div>
      <div>
        <label className="text-[11px] text-foreground-500 mb-1 block">Notes & Reflection</label>
        <textarea value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} rows={3} placeholder="What went well? What could be improved? What did you learn?" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-100 placeholder-foreground-600 focus:outline-none focus:border-primary-500/40 resize-none" />
      </div>
      <div>
        <label className="text-[11px] text-foreground-500 mb-2 block">Tags</label>
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((tag) => (
            <button key={tag} onClick={() => toggleTag(tag)} className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-all cursor-pointer whitespace-nowrap ${form.tags.includes(tag) ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30' : 'bg-background-200/60 text-foreground-500 border border-transparent hover:border-background-300/50'}`}>
              {tag}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <label className="text-[11px] text-foreground-500">Rating:</label>
        <StarRating rating={form.rating} onChange={(r) => setForm((f) => ({ ...f, rating: r }))} />
      </div>
    </div>
  );

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Trade Journal</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Document, analyze & learn from every trade</p>
          </div>
          <button onClick={() => { resetForm(); setShowAdd(true); }} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-add-line" />New Entry
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Entries', value: stats.total.toString(), icon: 'ri-book-open-line', color: 'text-foreground-50' },
            { label: 'Wins', value: stats.wins.toString(), icon: 'ri-arrow-up-circle-line', color: 'text-accent-400' },
            { label: 'Losses', value: stats.losses.toString(), icon: 'ri-arrow-down-circle-line', color: 'text-danger-400' },
            { label: 'Avg Rating', value: `${stats.avgRating} ★`, icon: 'ri-star-line', color: 'text-secondary-400' },
          ].map((s) => (
            <div key={s.label} className="bg-background-100 rounded-2xl p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-background-200/60 flex items-center justify-center flex-shrink-0">
                <i className={`${s.icon} ${s.color}`} />
              </div>
              <div>
                <p className="text-[11px] text-foreground-500">{s.label}</p>
                <p className={`text-lg font-bold mt-0.5 ${s.color}`}>{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-500 text-sm" />
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search pairs, notes, strategies..." className="w-full bg-background-100 border border-background-200/60 rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40" />
          </div>
          <select value={filterSide} onChange={(e) => setFilterSide(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="all">All Sides</option>
            <option value="LONG">Long Only</option>
            <option value="SHORT">Short Only</option>
          </select>
          <select value={filterResult} onChange={(e) => setFilterResult(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="all">All Results</option>
            <option value="win">Wins Only</option>
            <option value="loss">Losses Only</option>
          </select>
          <select value={filterTag} onChange={(e) => setFilterTag(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="all">All Tags</option>
            {allTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </select>
        </div>

        {/* Trade Cards */}
        <div className="space-y-3">
          {filteredTrades.map((t) => (
            <div key={t.id} className="bg-background-100 rounded-2xl p-5 cursor-pointer hover:bg-background-200/30 transition-all" onClick={() => setSelected(selected === t.id ? null : t.id)}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${t.side === 'LONG' ? 'bg-accent-500/15' : 'bg-danger-500/15'}`}>
                    <i className={`${t.side === 'LONG' ? 'ri-arrow-up-line text-accent-400' : 'ri-arrow-down-line text-danger-400'} text-lg`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground-100">{t.pair}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${t.side === 'LONG' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>{t.side}</span>
                      <span className="text-[11px] text-foreground-500">{t.leverage}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-foreground-500">
                      <span>{t.date} · {t.duration}</span>
                      <span>{t.strategy}</span>
                      <StarRating rating={t.rating} />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className={`text-base font-bold ${t.positive ? 'text-accent-400' : 'text-danger-400'}`}>{t.pnl}</p>
                    <p className={`text-xs ${t.positive ? 'text-accent-500' : 'text-danger-500'}`}>{t.pnlPct}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={(e) => { e.stopPropagation(); handleEdit(t.id); }} className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 cursor-pointer">
                      <i className="ri-edit-line text-foreground-400 text-xs" />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); setDeleteId(t.id); }} className="w-7 h-7 rounded-lg bg-danger-500/10 flex items-center justify-center hover:bg-danger-500/20 cursor-pointer">
                      <i className="ri-delete-bin-line text-danger-400 text-xs" />
                    </button>
                  </div>
                </div>
              </div>

              {selected === t.id && (
                <div className="mt-4 pt-4 border-t border-background-200/40 animate-slide-down space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-background-200/40 rounded-xl p-2.5">
                      <p className="text-[10px] text-foreground-500">Entry</p>
                      <p className="text-xs font-semibold text-foreground-200 mt-0.5">{t.entry}</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5">
                      <p className="text-[10px] text-foreground-500">Exit</p>
                      <p className="text-xs font-semibold text-foreground-200 mt-0.5">{t.exit}</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5">
                      <p className="text-[10px] text-foreground-500">Size</p>
                      <p className="text-xs font-semibold text-foreground-200 mt-0.5">{t.quantity}</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5">
                      <p className="text-[10px] text-foreground-500">PnL</p>
                      <p className={`text-xs font-semibold mt-0.5 ${t.positive ? 'text-accent-400' : 'text-danger-400'}`}>{t.pnl} ({t.pnlPct})</p>
                    </div>
                  </div>
                  <div className="bg-background-200/30 rounded-xl p-3">
                    <p className="text-[11px] text-foreground-400 leading-relaxed">{t.note}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {t.tags.map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded-md text-[10px] bg-primary-500/10 text-primary-400">{tag}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          {filteredTrades.length === 0 && (
            <div className="text-center py-12">
              <div className="w-12 h-12 rounded-2xl bg-background-200/60 flex items-center justify-center mx-auto mb-3">
                <i className="ri-book-open-line text-xl text-foreground-500" />
              </div>
              <p className="text-sm text-foreground-400">No entries found</p>
              <p className="text-xs text-foreground-500 mt-1">Try adjusting filters or add a new trade entry</p>
            </div>
          )}
        </div>

        {/* Add/Edit Modal */}
        {(showAdd || editingId !== null) && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-lg mx-4 p-6 animate-scale-in max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">{editingId !== null ? 'Edit Entry' : 'New Journal Entry'}</h3>
                <button onClick={() => { setShowAdd(false); setEditingId(null); resetForm(); }} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              {renderForm()}
              <div className="flex gap-3 mt-5">
                <button onClick={() => { setShowAdd(false); setEditingId(null); resetForm(); }} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={editingId !== null ? handleSaveEdit : handleAdd} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
                  {editingId !== null ? 'Save Changes' : 'Add Entry'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirm */}
        {deleteId && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-delete-bin-line text-xl text-danger-400" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Delete Entry?</h3>
              <p className="text-xs text-foreground-500 mb-5">This trade journal entry will be permanently removed.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => handleDelete(deleteId)} className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}