import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useStrategyStore, type SavedStrategy } from '@/hooks/useStrategyStore';
import ReviewModal from './components/ReviewModal';
import StarRating from './components/StarRating';

const mockMarketReviews: Record<number, { id: string; user: string; rating: number; comment: string; date: string }[]> = {
  1: [
    { id: 'r1', user: 'CryptoSage', rating: 5, comment: 'Best scalping bot ever! Consistently profitable, well worth the subscription.', date: '2026-07-20' },
    { id: 'r2', user: 'TraderJane', rating: 5, comment: 'Amazing returns. Running it for 3 months now with zero issues.', date: '2026-07-15' },
    { id: 'r3', user: 'BlockchainBoy', rating: 4, comment: 'Great bot but needs better risk management settings.', date: '2026-07-10' },
  ],
  2: [
    { id: 'r4', user: 'SwingLord', rating: 5, comment: 'Swing Master makes ETH trading so easy. Love the EMA signals!', date: '2026-07-18' },
    { id: 'r5', user: 'CryptoKid', rating: 4, comment: 'Good strategy, took a few weeks to understand fully.', date: '2026-07-12' },
  ],
  3: [
    { id: 'r6', user: 'DeFiQueen', rating: 5, comment: 'Yield generation is insane! Best DeFi bot in the marketplace.', date: '2026-07-22' },
    { id: 'r7', user: 'YieldFarmer', rating: 5, comment: 'Passive income machine. Highly recommend!', date: '2026-07-19' },
    { id: 'r8', user: 'NFTrader', rating: 3, comment: 'Decent but gas fees eat into profits on some chains.', date: '2026-07-08' },
  ],
  4: [
    { id: 'r9', user: 'RSIMaster', rating: 5, comment: 'Free and profitable — what more could you ask for?', date: '2026-07-25' },
    { id: 'r10', user: 'SignalHunter', rating: 4, comment: 'Great signals! A few false positives but overall very solid.', date: '2026-07-21' },
    { id: 'r11', user: 'TrendSpotter', rating: 5, comment: 'Best free signal provider in the market. Period.', date: '2026-07-17' },
    { id: 'r12', user: 'NewTrader101', rating: 4, comment: 'Easy to follow even for beginners. Love it!', date: '2026-07-14' },
  ],
  5: [
    { id: 'r13', user: 'VolTrader', rating: 4, comment: 'Interesting indicator. Works well in high volatility.', date: '2026-07-16' },
    { id: 'r14', user: 'CryptoAnalyst', rating: 3, comment: 'Good but needs more customization options.', date: '2026-07-11' },
  ],
  6: [
    { id: 'r15', user: 'BTCWhale', rating: 5, comment: 'Breakout detection is almost psychic-level! Incredible bot.', date: '2026-07-23' },
    { id: 'r16', user: 'AltcoinKing', rating: 5, comment: 'Best BTC bot! AI breakout prediction is spot on.', date: '2026-07-20' },
    { id: 'r17', user: 'DayTraderD', rating: 4, comment: 'Solid returns. Wish it supported more pairs though.', date: '2026-07-13' },
  ],
};

const marketplaceItems = [
  { id: 1, name: 'Alpha Scalper Pro', type: 'Bot', creator: 'AlphaWolf', rating: 4.9, reviews: 284, price: '$29/mo', users: '2.4K', returns: '+142%', tags: ['BTC', 'Scalping', 'AI'], featured: true },
  { id: 2, name: 'Swing Master EA', type: 'Strategy', creator: 'CryptoSage', rating: 4.7, reviews: 156, price: '$19/mo', users: '1.8K', returns: '+98%', tags: ['ETH', 'Swing', 'EMA'], featured: false },
  { id: 3, name: 'DeFi Yield Bot', type: 'Bot', creator: 'QuantKing', rating: 4.5, reviews: 94, price: '$49/mo', users: '840', returns: '+68%', tags: ['DeFi', 'Yield', 'Multi'], featured: true },
  { id: 4, name: 'RSI Master Signal', type: 'Signal', creator: 'TradeMaster', rating: 4.8, reviews: 412, price: 'Free', users: '5.2K', returns: '+84%', tags: ['RSI', 'Multi-pair', 'AI'], featured: false },
  { id: 5, name: 'Volatility Edge', type: 'Indicator', creator: 'SwingLord', rating: 4.3, reviews: 68, price: '$9/mo', users: '620', returns: '+55%', tags: ['Volatility', 'Custom'], featured: false },
  { id: 6, name: 'BTC Breakout AI', type: 'Bot', creator: 'BullRunner', rating: 4.6, reviews: 188, price: '$39/mo', users: '1.2K', returns: '+124%', tags: ['BTC', 'Breakout', 'AI'], featured: false },
];

const typeColors: Record<string, string> = {
  Bot: 'bg-primary-500/10 text-primary-400',
  Strategy: 'bg-accent-500/10 text-accent-400',
  Signal: 'bg-secondary-500/10 text-secondary-400',
  Indicator: 'bg-foreground-600/20 text-foreground-400',
};

const nodeTypeIcons: Record<string, string> = {
  condition: 'ri-pulse-line',
  operator: 'ri-git-merge-line',
  action: 'ri-shopping-cart-2-line',
  config: 'ri-shield-check-line',
};

const nodeTypeColors: Record<string, string> = {
  condition: 'bg-[#FF6B6B]/10 text-[#FF6B6B]',
  operator: 'bg-[#FFC107]/10 text-[#FFC107]',
  action: 'bg-[#00E676]/10 text-[#00E676]',
  config: 'bg-[#4FC3F7]/10 text-[#4FC3F7]',
};

function StrategyPreviewCard({ strategy, onPublish, onUnpublish, onReview }: {
  strategy: SavedStrategy;
  onPublish: (id: string) => void;
  onUnpublish: (id: string) => void;
  onReview: (id: string) => void;
}) {
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [price, setPrice] = useState('$19/mo');
  const reviews = strategy.reviews || [];
  const avgRating = reviews.length > 0 ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : 0;

  return (
    <>
      <div className={`glass-card p-5 hover:bg-background-200/40 transition-all group ${strategy.published ? 'border border-accent-500/30' : ''}`}>
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
              <i className="ri-node-tree text-primary-400" />
            </div>
            <div className="min-w-0">
              <a
                href={`/app/community/marketplace/${strategy.id}`}
                className="text-sm font-bold text-foreground-100 truncate hover:text-accent-400 transition-colors cursor-pointer"
              >
                {strategy.name}
              </a>
              <p className="text-[11px] text-foreground-500">
                {new Date(strategy.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                {strategy.published && (
                  <span className="ml-2 px-1.5 py-0.5 rounded-md bg-accent-500/10 text-accent-400 text-[10px] font-medium">Published</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Node Visual Preview */}
        <div className="bg-background-200/40 rounded-xl p-3 mb-3 space-y-2">
          {strategy.nodes.slice(0, 5).map((node, i) => (
            <div key={node.id || i} className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${nodeTypeColors[node.type] || 'bg-background-300 text-foreground-400'}`}>
                <i className={`${nodeTypeIcons[node.type] || 'ri-question-line'} text-[10px]`} />
              </div>
              <span className="text-xs text-foreground-300 flex-1">{node.name}</span>
              {i < strategy.nodes.length - 1 && i < 4 && (
                <div className="flex items-center gap-0.5">
                  <div className="w-1.5 h-0.5 rounded-full bg-foreground-600" />
                </div>
              )}
            </div>
          ))}
          {strategy.nodes.length > 5 && (
            <p className="text-[10px] text-foreground-500 pl-8">+{strategy.nodes.length - 5} more nodes</p>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="bg-background-200/40 rounded-xl p-2 text-center">
            <p className="text-sm font-bold text-foreground-100">{strategy.nodes.length}</p>
            <p className="text-[10px] text-foreground-500">Nodes</p>
          </div>
          <div className="bg-background-200/40 rounded-xl p-2 text-center">
            <p className="text-sm font-bold text-foreground-100">{strategy.connections.length}</p>
            <p className="text-[10px] text-foreground-500">Links</p>
          </div>
          {strategy.backtestResults ? (
            <div className="bg-background-200/40 rounded-xl p-2 text-center">
              <p className="text-sm font-bold text-accent-400">{strategy.backtestResults.totalReturn}</p>
              <p className="text-[10px] text-foreground-500">Return</p>
            </div>
          ) : (
            <div className="bg-background-200/40 rounded-xl p-2 text-center">
              <p className="text-sm font-bold text-foreground-500">—</p>
              <p className="text-[10px] text-foreground-500">No Data</p>
            </div>
          )}
        </div>

        {/* Rating Display */}
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <i
                  key={star}
                  className={`text-[11px] ${avgRating >= star ? 'ri-star-fill text-[#FFC107]' : avgRating >= star - 0.5 ? 'ri-star-half-fill text-[#FFC107]' : 'ri-star-fill text-foreground-700/40'}`}
                />
              ))}
            </div>
            <span className="text-[11px] font-semibold text-foreground-300">{avgRating > 0 ? avgRating.toFixed(1) : '—'}</span>
          </div>
          <button
            onClick={() => setShowReviews(!showReviews)}
            className="text-[10px] text-foreground-500 hover:text-accent-400 transition-colors cursor-pointer flex items-center gap-0.5"
          >
            <i className="ri-chat-3-line" />
            {reviews.length} review{reviews.length !== 1 ? 's' : ''}
          </button>
        </div>

        {/* Expandable Reviews */}
        {showReviews && (
          <div className="mb-3 space-y-2 animate-slide-up">
            {reviews.length > 0 ? (
              reviews.map((r) => (
                <div key={r.id} className="bg-background-200/30 rounded-xl p-2.5 border border-background-300/30">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-foreground-300">{r.userName}</span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <i key={s} className={`text-[9px] ${r.rating >= s ? 'ri-star-fill text-[#FFC107]' : 'ri-star-fill text-foreground-700/40'}`} />
                      ))}
                    </div>
                  </div>
                  {r.comment && <p className="text-[10px] text-foreground-500 leading-relaxed">{r.comment}</p>}
                </div>
              ))
            ) : (
              <div className="bg-background-200/30 rounded-xl p-2.5 border border-background-300/30 text-center">
                <p className="text-[10px] text-foreground-500">No reviews yet. Be the first!</p>
              </div>
            )}
            <button
              onClick={() => onReview(strategy.id)}
              className="w-full py-1.5 rounded-lg bg-primary-500/10 text-primary-400 text-[10px] font-semibold hover:bg-primary-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-edit-line mr-1" />
              Write a Review
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-3 border-t border-background-200/50">
          {strategy.published ? (
            <button
              onClick={() => onUnpublish(strategy.id)}
              className="flex-1 py-2 rounded-xl bg-secondary-500/10 text-secondary-400 text-xs font-semibold hover:bg-secondary-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-eye-off-line mr-1" />
              Unpublish
            </button>
          ) : (
            <button
              onClick={() => setShowPublishModal(true)}
              className="flex-1 py-2 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold hover:bg-accent-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-upload-line mr-1" />
              Publish
            </button>
          )}
          <a
            href="/app/ai/visual-builder"
            className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
            title="Edit in Visual Builder"
          >
            <i className="ri-edit-line" />
          </a>
          {strategy.backtestResults && (
            <a
              href={`/app/ai/backtesting?strategyId=${strategy.id}`}
              className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
              title="View Backtest Results"
            >
              <i className="ri-history-line" />
            </a>
          )}
        </div>
      </div>

      {/* Publish Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
          <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold text-foreground-50">Publish to Marketplace</h3>
              <button onClick={() => setShowPublishModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                <i className="ri-close-line text-foreground-400" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-background-200/40 border border-background-300/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center">
                    <i className="ri-node-tree text-primary-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground-100">{strategy.name}</p>
                    <p className="text-xs text-foreground-500">
                      {strategy.nodes.length} nodes · {strategy.connections.length} connections
                    </p>
                  </div>
                </div>
              </div>
              <div>
                <label className="text-xs text-foreground-400 mb-1.5 block">Price</label>
                <select
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                >
                  <option>Free</option>
                  <option>$9/mo</option>
                  <option>$19/mo</option>
                  <option>$29/mo</option>
                  <option>$49/mo</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-foreground-400 mb-1.5 block">Description (optional)</label>
                <textarea
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40 resize-none h-20"
                  placeholder="Describe your strategy..."
                  maxLength={500}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowPublishModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
              <button
                onClick={() => {
                  onPublish(strategy.id);
                  setShowPublishModal(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-upload-line mr-1.5" />
                Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MarketplaceItemCard({ item, onReviewClick }: {
  item: Omit<typeof marketplaceItems[0], 'id'> & { id: string | number; isUserStrategy?: boolean; strategyData?: SavedStrategy };
  onReviewClick: (itemId: string | number) => void;
}) {
  const [showReviews, setShowReviews] = useState(false);
  const itemReviews = typeof item.id === 'number' ? (mockMarketReviews[item.id] || []) : [];
  const avgRating = item.rating || 0;

  return (
    <div className={`glass-card p-5 hover:bg-background-200/40 transition-all group ${item.featured ? 'border border-secondary-500/30' : ''}`}>
      {item.featured && (
        <div className="flex items-center gap-1 mb-3">
          <i className="ri-star-fill text-secondary-400 text-xs" />
          <span className="text-[11px] font-semibold text-secondary-400">Featured</span>
        </div>
      )}
      <div className="flex items-start justify-between mb-3">
        <div>
          <a
            href={`/app/community/marketplace/${item.id}`}
            className="text-sm font-bold text-foreground-100 hover:text-accent-400 transition-colors cursor-pointer"
          >
            {item.name}
          </a>
          <p className="text-xs text-foreground-500 mt-0.5">by {item.creator}</p>
        </div>
        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${typeColors[item.type] || 'bg-foreground-600/20 text-foreground-400'}`}>{item.type}</span>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-background-200/40 rounded-xl p-2 text-center">
          <p className="text-sm font-bold text-accent-400">{item.returns}</p>
          <p className="text-[10px] text-foreground-500 mt-0.5">Return</p>
        </div>
        <div className="bg-background-200/40 rounded-xl p-2 text-center">
          <div className="flex items-center justify-center gap-0.5">
            <StarRating rating={avgRating} />
          </div>
          <p className="text-[10px] text-foreground-500 mt-0.5">Rating</p>
        </div>
        <div className="bg-background-200/40 rounded-xl p-2 text-center">
          <p className="text-sm font-bold text-foreground-100">{item.users}</p>
          <p className="text-[10px] text-foreground-500 mt-0.5">Users</p>
        </div>
      </div>

      {/* Rating + Reviews */}
      <div className="flex items-center justify-between mb-3 px-1">
        <StarRating rating={avgRating} reviewCount={item.reviews} size="sm" />
        <button
          onClick={() => setShowReviews(!showReviews)}
          className="text-[10px] text-foreground-500 hover:text-accent-400 transition-colors cursor-pointer flex items-center gap-0.5"
        >
          <i className="ri-chat-3-line" />
          {itemReviews.length} review{itemReviews.length !== 1 ? 's' : ''}
        </button>
      </div>

      {/* Expandable Reviews */}
      {showReviews && (
        <div className="mb-3 space-y-2 animate-slide-up">
          {itemReviews.map((r) => (
            <div key={r.id} className="bg-background-200/30 rounded-xl p-2.5 border border-background-300/30">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-foreground-300">{r.user}</span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <i key={s} className={`text-[9px] ${r.rating >= s ? 'ri-star-fill text-[#FFC107]' : 'ri-star-fill text-foreground-700/40'}`} />
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-foreground-500 leading-relaxed">{r.comment}</p>
              <p className="text-[9px] text-foreground-600 mt-1">{r.date}</p>
            </div>
          ))}
          <button
            onClick={() => onReviewClick(item.id)}
            className="w-full py-1.5 rounded-lg bg-primary-500/10 text-primary-400 text-[10px] font-semibold hover:bg-primary-500/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-edit-line mr-1" />
            Write a Review
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1 mb-4">
        {item.tags.map((tag: string) => (
          <span key={tag} className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{tag}</span>
        ))}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-background-200/50">
        <div>
          <span className="text-base font-bold text-foreground-50">{item.price}</span>
          <span className="text-[11px] text-foreground-500 ml-1">· {item.reviews} reviews</span>
        </div>
        <button className="px-4 py-2 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
          {item.price === 'Free' ? 'Add Free' : 'Subscribe'}
        </button>
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  const { strategies, publishStrategy, unpublishStrategy, addReview } = useStrategyStore();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [reviewTarget, setReviewTarget] = useState<{ type: 'strategy' | 'market'; id: string | number; name: string } | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<Set<string | number>>(new Set());

  const handlePublish = (id: string) => {
    publishStrategy(id, '$19/mo');
  };

  const handleReviewSubmit = (rating: number, comment: string) => {
    if (!reviewTarget) return;
    if (reviewTarget.type === 'strategy' && typeof reviewTarget.id === 'string') {
      addReview(reviewTarget.id, {
        userName: 'You',
        rating,
        comment,
      });
    }
  };

  const toggleCompare = (id: string | number) => {
    setCompareIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        if (next.size === 0) setCompareMode(false);
      } else {
        if (next.size >= 3) return prev; // Max 3 for comparison
        next.add(id);
        if (next.size >= 2) setCompareMode(true);
      }
      return next;
    });
  };

  const compareItems = Array.from(compareIds).map((id) => {
    const strat = strategies.find((s) => s.id === String(id));
    if (strat) return { label: strat.name, returns: parseFloat(strat.backtestResults?.totalReturn || '0'), winRate: parseFloat(strat.backtestResults?.winRate || '0'), sharpe: parseFloat(strat.backtestResults?.sharpeRatio || '0'), drawdown: parseFloat((strat.backtestResults?.maxDrawdown || '0').replace('-', '')), trades: strat.backtestResults?.totalTrades || 0, nodes: strat.nodes.length, type: 'vb' as const };
    const mItem = marketplaceItems.find((m) => m.id === Number(id));
    if (mItem) return { label: mItem.name, returns: parseFloat(mItem.returns), winRate: 0, sharpe: 0, drawdown: 0, trades: 0, nodes: 0, type: 'market' as const };
    return null;
  }).filter(Boolean) as { label: string; returns: number; winRate: number; sharpe: number; drawdown: number; trades: number; nodes: number; type: 'vb' | 'market' }[];

  const publishedUserStrategies = strategies.filter((s) => s.published);
  const unpublishCount = strategies.filter((s) => !s.published).length;

  const allItems = [
    ...publishedUserStrategies.map((s) => ({
      id: s.id,
      name: s.name,
      type: 'Strategy',
      creator: 'You',
      rating: 0,
      reviews: s.reviews ? s.reviews.length : 0,
      price: '$19/mo',
      users: 'New',
      returns: s.backtestResults?.totalReturn || 'N/A',
      tags: ['Visual Builder', 'Custom'],
      featured: true,
      isUserStrategy: true,
      strategyData: s,
    })),
    ...marketplaceItems,
  ];

  const filtered = allItems.filter((i) => {
    if (filter !== 'all' && i.type.toLowerCase() !== filter) return false;
    if (search && !i.name.toLowerCase().includes(search.toLowerCase()) && !i.creator.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Marketplace</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Discover strategies, bots, signals &amp; indicators</p>
          </div>
          <a
            href="/app/ai/visual-builder"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line" />
            Create Strategy
          </a>
        </div>

        {/* My Strategies Section */}
        {strategies.length > 0 && (
          <div className="glass-card p-5 border border-primary-500/20 bg-primary-500/3">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <i className="ri-node-tree text-primary-400" />
                <h3 className="text-sm font-semibold text-foreground-100">My Visual Builder Strategies</h3>
                <span className="px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-400 text-[11px] font-medium">
                  {strategies.length}
                </span>
              </div>
              {unpublishCount > 0 && (
                <span className="text-xs text-foreground-500">{unpublishCount} unpublished</span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {strategies.map((s) => (
                <StrategyPreviewCard
                  key={s.id}
                  strategy={s}
                  onPublish={handlePublish}
                  onUnpublish={unpublishStrategy}
                  onReview={(id) => {
                    const strat = strategies.find((st) => st.id === id);
                    setReviewTarget({ type: 'strategy', id, name: strat?.name || 'Strategy' });
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Filters + Search */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-foreground-500 text-sm" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search marketplace..." className="bg-background-200/60 border border-background-300/50 rounded-xl pl-8 pr-3 py-2 text-xs text-foreground-200 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40 w-48" />
          </div>
          {['all', 'bot', 'strategy', 'signal', 'indicator'].map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all capitalize whitespace-nowrap ${filter === f ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'}`}>{f === 'all' ? 'All' : f + 's'}</button>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const itemId = 'isUserStrategy' in item && item.isUserStrategy && item.strategyData ? item.strategyData.id : item.id;
            const isCompared = compareIds.has(String(itemId));
            if ('isUserStrategy' in item && item.isUserStrategy && item.strategyData) {
              return (
                <div key={String(itemId)} className="relative group/card">
                  {/* Compare checkbox */}
                  <button
                    onClick={(e) => { e.preventDefault(); toggleCompare(String(itemId)); }}
                    className={`absolute top-3 right-3 z-10 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer ${
                      isCompared ? 'bg-accent-500 border-accent-500 text-white' : 'border-background-300 bg-background-200/60 hover:border-accent-400 opacity-0 group-hover/card:opacity-100'
                    } ${compareIds.size > 0 ? 'opacity-100' : ''}`}
                  >
                    {isCompared ? <i className="ri-check-line text-[10px]" /> : null}
                  </button>
                  <StrategyPreviewCard
                    key={String(itemId)}
                    strategy={item.strategyData}
                    onPublish={handlePublish}
                    onUnpublish={unpublishStrategy}
                    onReview={(id) => {
                      const strat = strategies.find((st) => st.id === id);
                      setReviewTarget({ type: 'strategy', id, name: strat?.name || 'Strategy' });
                    }}
                  />
                </div>
              );
            }
            return (
              <div key={itemId} className="relative group/card">
                <button
                  onClick={(e) => { e.preventDefault(); toggleCompare(itemId); }}
                  className={`absolute top-3 right-3 z-10 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer ${
                    isCompared ? 'bg-accent-500 border-accent-500 text-white' : 'border-background-300 bg-background-200/60 hover:border-accent-400 opacity-0 group-hover/card:opacity-100'
                  } ${compareIds.size > 0 ? 'opacity-100' : ''}`}
                >
                  {isCompared ? <i className="ri-check-line text-[10px]" /> : null}
                </button>
                <MarketplaceItemCard
                  item={item}
                  onReviewClick={(itemId2) => {
                    const mItem = marketplaceItems.find((m) => m.id === itemId2);
                    setReviewTarget({ type: 'market', id: itemId2, name: mItem?.name || 'Item' });
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Empty State */}
        {filtered.length === 0 && (
          <div className="glass-card p-10 text-center">
            <div className="w-16 h-16 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-4">
              <i className="ri-store-2-line text-2xl text-foreground-500" />
            </div>
            <p className="text-sm font-semibold text-foreground-300">No items found</p>
            <p className="text-xs text-foreground-500 mt-1">Try adjusting your filters</p>
          </div>
        )}

        {/* Comparison Panel */}
        {compareMode && compareItems.length >= 2 && (
          <div className="fixed bottom-0 left-0 right-0 z-40 animate-slide-up">
            <div className="glass-card mx-4 md:mx-auto mb-4 p-5 border border-accent-500/30 bg-background-50/95 backdrop-blur-xl shadow-2xl max-w-5xl">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <i className="ri-scales-3-line text-accent-400 text-lg" />
                  <h3 className="text-sm font-bold text-foreground-50">Strategy Comparison</h3>
                  <span className="text-xs text-foreground-500">({compareItems.length} selected)</span>
                </div>
                <button
                  onClick={() => { setCompareMode(false); setCompareIds(new Set()); }}
                  className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer"
                >
                  <i className="ri-close-line text-foreground-400 text-sm" />
                </button>
              </div>

              {/* Labels */}
              <div className="flex items-end gap-4 mb-4">
                <div className="w-28 flex-shrink-0" />
                {compareItems.map((item, i) => (
                  <div key={i} className="flex-1 text-center">
                    <p className="text-xs font-semibold text-foreground-200 truncate">{item.label}</p>
                    <p className="text-[10px] text-foreground-500">{item.type === 'vb' ? 'Visual Builder' : 'Marketplace'}</p>
                  </div>
                ))}
              </div>

              {/* Metrics Bar Chart */}
              {[
                { label: 'Return %', key: 'returns' as const, suffix: '%', scale: 1.6 },
                { label: 'Win Rate', key: 'winRate' as const, suffix: '%', scale: 1.2 },
                { label: 'Sharpe', key: 'sharpe' as const, suffix: '', scale: 1.5 },
                { label: 'Max Drawdown', key: 'drawdown' as const, suffix: '%', scale: 1.2, invert: true },
                { label: 'Trades', key: 'trades' as const, suffix: '', scale: 0.35 },
              ].map((metric) => {
                const values = compareItems.map((item) => item[metric.key]);
                const maxVal = Math.max(...values, 1);
                const colors = ['bg-[#00E676]', 'bg-[#FFC107]', 'bg-[#FF6B6B]'];
                return (
                  <div key={metric.key} className="flex items-center gap-4 mb-2">
                    <span className="w-28 text-[10px] text-foreground-500 flex-shrink-0">{metric.label}</span>
                    {compareItems.map((item, i) => {
                      const val = item[metric.key];
                      const widthPct = Math.min((val / maxVal) * 100 * (metric.scale || 1), 100);
                      const displayVal = metric.key === 'sharpe' ? val.toFixed(2) : metric.key === 'returns' ? `+${val}%` : `${val}${metric.suffix}`;
                      return (
                        <div key={i} className="flex-1 flex items-center gap-2">
                          <div className="flex-1 h-5 rounded-md bg-background-200/60 overflow-hidden relative">
                            <div
                              className={`h-full rounded-md ${colors[i]} transition-all duration-500`}
                              style={{ width: `${widthPct}%`, opacity: 0.7 }}
                            />
                          </div>
                          <span className="text-[10px] font-semibold text-foreground-300 w-14 text-right flex-shrink-0">{displayVal}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Footer */}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-background-200/50">
                <p className="text-[10px] text-foreground-500">
                  <i className="ri-information-line mr-1" />
                  Click individual cards to see detailed backtest results
                </p>
                <button
                  onClick={() => { setCompareMode(false); setCompareIds(new Set()); }}
                  className="px-4 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Clear Comparison
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Review Modal */}
        <ReviewModal
          isOpen={reviewTarget !== null}
          strategyName={reviewTarget?.name || ''}
          onClose={() => setReviewTarget(null)}
          onSubmit={handleReviewSubmit}
        />
      </div>
    </AppLayout>
  );
}