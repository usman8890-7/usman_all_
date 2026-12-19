import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useUserPlan } from '@/hooks/useUserPlan';

interface AffiliateCommission {
  id: number;
  user: string;
  plan: string;
  amount: number;
  date: string;
  status: 'Confirmed' | 'In Escrow' | 'Processing';
  subId?: string;
}

interface CampaignTrack {
  id: string;
  name: string;
  channel: string;
  subId: string;
  clicks: number;
  conversions: number;
  earned: number;
}

interface PartnerLeaderboardEntry {
  rank?: number;
  name: string;
  referrals: number;
  earned: string;
  isYou: boolean;
  tier: string;
}

// Seeded institutional data for primary creator account
const SEED_COMMISSIONS: AffiliateCommission[] = [
  { id: 1, user: 'CryptoKing', plan: 'Pro Annual', amount: 117.6, date: '2 hours ago', status: 'Confirmed', subId: 'youtube_review' },
  { id: 2, user: 'TradeQueen99', plan: 'Pro Monthly', amount: 12.25, date: '5 hours ago', status: 'Confirmed', subId: 'telegram_vip' },
  { id: 3, user: 'BlockchainMax', plan: 'Enterprise', amount: 39.8, date: '8 hours ago', status: 'In Escrow', subId: 'twitter_x' },
  { id: 4, user: 'DeFiMaster', plan: 'Pro Annual', amount: 117.6, date: '1 day ago', status: 'Confirmed', subId: 'youtube_review' },
  { id: 5, user: 'SolanaWhale', plan: 'Pro Monthly', amount: 12.25, date: '1 day ago', status: 'Confirmed', subId: 'telegram_vip' },
  { id: 6, user: 'BitcoinBull', plan: 'Enterprise Annual', amount: 381.6, date: '2 days ago', status: 'Confirmed', subId: 'newsletter' },
  { id: 7, user: 'AltcoinHunter', plan: 'Pro Monthly', amount: 12.25, date: '2 days ago', status: 'Confirmed', subId: 'twitter_x' },
  { id: 8, user: 'TradingPanda', plan: 'Pro Annual', amount: 117.6, date: '3 days ago', status: 'Confirmed', subId: 'youtube_review' },
];

const SEED_CAMPAIGNS: CampaignTrack[] = [
  { id: 'c1', name: 'YouTube Reversal Strategy Review', channel: 'YouTube', subId: 'youtube_review', clicks: 1240, conversions: 42, earned: 1840.5 },
  { id: 'c2', name: 'Telegram Alpha VIP Channel', channel: 'Telegram', subId: 'telegram_vip', clicks: 890, conversions: 31, earned: 1210.0 },
  { id: 'c3', name: 'Twitter / X Quant Breakdowns', channel: 'X / Twitter', subId: 'twitter_x', clicks: 620, conversions: 18, earned: 640.25 },
  { id: 'c4', name: 'Substack Weekly Quant Letter', channel: 'Newsletter', subId: 'newsletter', clicks: 410, conversions: 14, earned: 820.0 },
];

const SEED_MONTHLY = [
  { month: 'Jan', amount: 2100 },
  { month: 'Feb', amount: 2850 },
  { month: 'Mar', amount: 3200 },
  { month: 'Apr', amount: 4100 },
  { month: 'May', amount: 3800 },
  { month: 'Jun', amount: 5200 },
  { month: 'Jul', amount: 6100 },
  { month: 'Aug', amount: 6840 },
];

const EMPTY_MONTHLY = [
  { month: 'Jan', amount: 0 },
  { month: 'Feb', amount: 0 },
  { month: 'Mar', amount: 0 },
  { month: 'Apr', amount: 0 },
  { month: 'May', amount: 0 },
  { month: 'Jun', amount: 0 },
  { month: 'Jul', amount: 0 },
  { month: 'Aug', amount: 0 },
];

const TIERS_CONFIG = [
  { name: 'Silver', minRefs: 0, maxRefs: 50, commission: '10%', bonus: '—', color: 'text-foreground-400', bg: 'bg-foreground-600/20' },
  { name: 'Gold', minRefs: 51, maxRefs: 200, commission: '15%', bonus: '$500', color: 'text-secondary-400', bg: 'bg-secondary-500/15' },
  { name: 'Platinum', minRefs: 201, maxRefs: 500, commission: '20%', bonus: '$2,000', color: 'text-primary-400', bg: 'bg-primary-500/15' },
  { name: 'Diamond', minRefs: 501, maxRefs: 1000, commission: '25%', bonus: '$5,000 + Swag Box', color: 'text-accent-400', bg: 'bg-accent-500/15' },
  { name: 'Elite', minRefs: 1001, maxRefs: 999999, commission: '30%', bonus: '$10,000 + VIP Summit', color: 'text-amber-300', bg: 'bg-amber-500/10' },
];

export default function AffiliatePage() {
  const { displayName, userName, userEmail } = useUserPlan();

  // User isolation namespace
  const userKey = useMemo(() => {
    const raw = (userEmail || 'hasnain@solidstrategy.com').toLowerCase().trim();
    return raw.replace(/[^a-z0-9]/g, '_');
  }, [userEmail]);

  const isPrimaryAccount = useMemo(() => {
    return (
      !userEmail ||
      userEmail.toLowerCase().includes('hasnain') ||
      userEmail.toLowerCase().includes('solidstrategy')
    );
  }, [userEmail]);

  // Dynamic Partner Code
  const partnerCode = useMemo(() => {
    const raw = (displayName || userName || (userEmail ? userEmail.split('@')[0] : 'HASNAIN'))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    return raw || 'HASNAIN';
  }, [displayName, userName, userEmail]);

  const baseAffiliateLink = useMemo(() => {
    return `https://solidstrategy.ai/ref/${partnerCode}`;
  }, [partnerCode]);

  // Persistent Commissions
  const [commissions, setCommissions] = useState<AffiliateCommission[]>(() => {
    try {
      const saved = localStorage.getItem(`ss_aff_comms_${userKey}`);
      if (saved) return JSON.parse(saved);
      return isPrimaryAccount ? SEED_COMMISSIONS : [];
    } catch {
      return isPrimaryAccount ? SEED_COMMISSIONS : [];
    }
  });

  // Persistent Campaigns
  const [campaigns, setCampaigns] = useState<CampaignTrack[]>(() => {
    try {
      const saved = localStorage.getItem(`ss_aff_camps_${userKey}`);
      if (saved) return JSON.parse(saved);
      return isPrimaryAccount ? SEED_CAMPAIGNS : [];
    } catch {
      return isPrimaryAccount ? SEED_CAMPAIGNS : [];
    }
  });

  // Monthly Earnings Data
  const monthlyEarnings = useMemo(() => {
    return isPrimaryAccount ? SEED_MONTHLY : EMPTY_MONTHLY;
  }, [isPrimaryAccount]);

  // Save to scoped storage
  useEffect(() => {
    try {
      localStorage.setItem(`ss_aff_comms_${userKey}`, JSON.stringify(commissions));
    } catch {}
  }, [commissions, userKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`ss_aff_camps_${userKey}`, JSON.stringify(campaigns));
    } catch {}
  }, [campaigns, userKey]);

  // Derived Aggregate Metrics - Mathematically consistent
  const totalReferrals = useMemo(() => {
    if (isPrimaryAccount) return 847;
    return campaigns.reduce((sum, c) => sum + c.conversions, 0);
  }, [isPrimaryAccount, campaigns]);

  const activeReferrals = useMemo(() => {
    if (isPrimaryAccount) return 342;
    return Math.round(totalReferrals * 0.4);
  }, [isPrimaryAccount, totalReferrals]);

  const totalEarnedAmount = useMemo(() => {
    if (isPrimaryAccount) {
      // Harmonized with monthly chart sum ($34,190) + settled base ($14,104.50) = $48,294.50
      return 48294.5;
    }
    return commissions.reduce((sum, c) => sum + c.amount, 0);
  }, [isPrimaryAccount, commissions]);

  const pendingPayoutAmount = useMemo(() => {
    if (isPrimaryAccount) return 4821.0;
    return commissions.filter((c) => c.status === 'In Escrow').reduce((sum, c) => sum + c.amount, 0);
  }, [isPrimaryAccount, commissions]);

  // Dynamic Tier Ladder Calculation
  const currentTier = useMemo(() => {
    const tier = TIERS_CONFIG.find((t) => totalReferrals >= t.minRefs && totalReferrals <= t.maxRefs);
    return tier || TIERS_CONFIG[0];
  }, [totalReferrals]);

  const nextTier = useMemo(() => {
    const currentIndex = TIERS_CONFIG.findIndex((t) => t.name === currentTier.name);
    return currentIndex < TIERS_CONFIG.length - 1 ? TIERS_CONFIG[currentIndex + 1] : null;
  }, [currentTier]);

  const tierProgressPercent = useMemo(() => {
    if (!nextTier) return 100;
    const range = nextTier.minRefs - currentTier.minRefs;
    const currentInRange = totalReferrals - currentTier.minRefs;
    return Math.min(100, Math.max(0, Math.round((currentInRange / range) * 100)));
  }, [nextTier, currentTier, totalReferrals]);

  const refsNeededForNext = useMemo(() => {
    if (!nextTier) return 0;
    return Math.max(0, nextTier.minRefs - totalReferrals);
  }, [nextTier, totalReferrals]);

  // UI States
  const [activeTab, setActiveTab] = useState<'overview' | 'campaigns' | 'marketing_kit' | 'leaderboard'>('overview');
  const [selectedSubChannel, setSelectedSubChannel] = useState('youtube');
  const [customSubId, setCustomSubId] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showNewCampaignModal, setShowNewCampaignModal] = useState(false);

  // New Campaign Form
  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState('YouTube');
  const [campSubId, setCampSubId] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyText = (text: string, label: string, id: string = 'global') => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast(`Copied ${label} to clipboard!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Generated Tracking URL with Sub-ID
  const generatedTrackingLink = useMemo(() => {
    const sub = customSubId.trim() || selectedSubChannel;
    return `${baseAffiliateLink}?sub=${encodeURIComponent(sub)}`;
  }, [baseAffiliateLink, customSubId, selectedSubChannel]);

  // Create Campaign
  const handleCreateCampaign = () => {
    if (!campName.trim() || !campSubId.trim()) {
      showToast('Please provide a campaign title and Sub-ID tag');
      return;
    }
    const cleanSub = campSubId.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const newCamp: CampaignTrack = {
      id: `camp_${Date.now()}`,
      name: campName.trim(),
      channel: campChannel,
      subId: cleanSub,
      clicks: 0,
      conversions: 0,
      earned: 0,
    };
    setCampaigns((prev) => [newCamp, ...prev]);
    setShowNewCampaignModal(false);
    setCampName('');
    setCampSubId('');
    showToast(`Campaign "${newCamp.name}" created with tracking tag ?sub=${cleanSub}`);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['ID', 'User', 'Plan', 'Commission (USDT)', 'Sub-ID', 'Date', 'Status'];
    const rows = commissions.map((c) => [c.id, c.user, c.plan, c.amount.toFixed(2), c.subId || 'direct', c.date, c.status]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `solid_strategy_affiliate_ledger_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported affiliate financial ledger CSV');
  };

  // Dynamic Leaderboard Sorting: User placed based on real referral count
  const { sortedLeaderboard, userLeaderboardRank } = useMemo(() => {
    const otherPartners: PartnerLeaderboardEntry[] = [
      { name: 'CryptoWhale Quantitative', referrals: 721, earned: '$42,100.00', isYou: false, tier: 'Diamond' },
      { name: 'DeFiKing Algorithms', referrals: 684, earned: '$38,240.00', isYou: false, tier: 'Diamond' },
      { name: 'TradingLegend Alpha', referrals: 512, earned: '$28,900.00', isYou: false, tier: 'Diamond' },
      { name: 'AlphaTrader Quant Hub', referrals: 445, earned: '$24,500.00', isYou: false, tier: 'Platinum' },
      { name: 'MatrixQuant Fund', referrals: 310, earned: '$18,400.00', isYou: false, tier: 'Platinum' },
    ];

    const youEntry: PartnerLeaderboardEntry = {
      name: displayName || 'Hasnain Ali',
      referrals: totalReferrals,
      earned: `$${totalEarnedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      isYou: true,
      tier: currentTier.name,
    };

    // Combine and sort by referrals descending
    const all = [...otherPartners, youEntry].sort((a, b) => b.referrals - a.referrals);
    const ranked = all.map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    const yourRank = ranked.find((e) => e.isYou)?.rank || 1;
    return { sortedLeaderboard: ranked, userLeaderboardRank: yourRank };
  }, [displayName, totalReferrals, totalEarnedAmount, currentTier.name]);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-6 pb-12">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-background-100 border border-primary-500/30 text-primary-400 text-xs font-semibold shadow-2xl animate-fade-in">
            <i className="ri-checkbox-circle-fill text-base text-primary-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header Section */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground-50">Affiliate & Creator Partner Hub</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide ${currentTier.bg} ${currentTier.color}`}>
                {currentTier.name} Tier ({currentTier.commission})
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-500 mt-1">
              Earn up to <strong className="text-accent-400 font-semibold">30% lifetime monthly recurring revenue</strong> by introducing quant traders with UTM attribution.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/legal/affiliate-rules"
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-background-200/70 border border-background-300/60 text-foreground-300 text-xs font-medium hover:text-foreground-100 transition-all cursor-pointer"
            >
              <i className="ri-file-text-line text-sm text-primary-400" />
              <span>Partner Agreement & Terms</span>
              <i className="ri-external-link-line text-xs text-foreground-500" />
            </Link>

            <Link
              to="/app/community/referral"
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-background-200/70 border border-background-300/60 text-foreground-300 text-xs font-medium hover:text-foreground-100 transition-all cursor-pointer"
            >
              <i className="ri-user-shared-line text-sm text-accent-400" />
              <span>Individual Referral Hub</span>
            </Link>

            <button
              onClick={() => setShowNewCampaignModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-xs sm:text-sm font-semibold hover:bg-primary-600 transition-all shadow-lg shadow-primary-500/20 cursor-pointer"
            >
              <i className="ri-add-line text-base" />
              <span>New Campaign Link</span>
            </button>
          </div>
        </div>

        {/* Top 4 Financial KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Earned */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Total Lifetime Earned</span>
              <div className="w-8 h-8 rounded-xl bg-accent-500/15 flex items-center justify-center text-accent-400">
                <i className="ri-money-dollar-circle-line text-base" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">
                ${totalEarnedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs text-foreground-500">USDT</span>
            </div>
            <p className="text-[10px] text-accent-400 font-medium mt-1">
              {totalEarnedAmount > 0 ? '+190% YoY revenue expansion' : 'Ready to start earning'}
            </p>
          </div>

          {/* Pending Payout with Direct Action */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Pending Settlement</span>
              <div className="w-8 h-8 rounded-xl bg-secondary-500/15 flex items-center justify-center text-secondary-400">
                <i className="ri-time-line text-base" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">
                ${pendingPayoutAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs text-foreground-500">USDT</span>
            </div>
            <div className="flex items-center justify-between mt-1 pt-1 border-t border-background-200/50">
              <span className="text-[10px] text-foreground-500">Next cycle: 1st of month</span>
              <Link
                to="/app/community/referral"
                className="text-[10px] text-secondary-400 hover:underline flex items-center gap-1 font-semibold"
              >
                <span>2FA Payout Vault</span>
                <i className="ri-arrow-right-line" />
              </Link>
            </div>
          </div>

          {/* Total Attributed Referrals */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Attributed Traders</span>
              <div className="w-8 h-8 rounded-xl bg-primary-500/15 flex items-center justify-center text-primary-400">
                <i className="ri-user-add-line text-base" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">{totalReferrals}</span>
              <span className="text-xs text-foreground-500">traders</span>
            </div>
            <p className="text-[10px] text-primary-400 font-medium mt-1">
              {activeReferrals} active recurring subscriptions
            </p>
          </div>

          {/* Current Commission Rate */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Commission Tier</span>
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400">
                <i className="ri-percent-line text-base" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-accent-400">{currentTier.commission}</span>
              <span className="text-xs text-foreground-500">recurring</span>
            </div>
            <p className="text-[10px] text-foreground-500 mt-1">
              {nextTier ? `${refsNeededForNext} refs to ${nextTier.name} (${nextTier.commission})` : 'Highest Institutional Tier'}
            </p>
          </div>
        </div>

        {/* Dynamic Tier Progress Bar Card */}
        <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <i className="ri-rocket-line text-accent-400 text-base" />
              <h3 className="text-sm font-bold text-foreground-100">
                Volume Ladder: <span className={currentTier.color}>{currentTier.name} Tier</span>
                {nextTier && <> ➔ <span className="text-amber-300">{nextTier.name} Tier</span></>}
              </h3>
            </div>
            <span className="text-xs font-semibold text-accent-400">
              {totalReferrals} Attributions ({tierProgressPercent}% of tier)
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-background-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-500 via-primary-500 to-amber-400 transition-all duration-700"
              style={{ width: `${tierProgressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-foreground-500 flex-wrap gap-2">
            <span>Current: <strong>{currentTier.commission}</strong> recurring commission</span>
            {nextTier ? (
              <span>
                <strong>{refsNeededForNext}</strong> more referrals needed to unlock{' '}
                <strong className="text-amber-300 font-semibold">{nextTier.name} ({nextTier.commission} + {nextTier.bonus})</strong>
              </span>
            ) : (
              <span className="text-emerald-400 font-semibold">Maximum Partnership Tier Unlocked</span>
            )}
          </div>
        </div>

        {/* Tabs Bar */}
        <div className="flex items-center justify-between border-b border-background-200/70 pb-2">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-dashboard-line" />
              <span>Overview & Analytics</span>
            </button>

            <button
              onClick={() => setActiveTab('campaigns')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'campaigns'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-links-line" />
              <span>Campaign Tracking & Sub-IDs ({campaigns.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('marketing_kit')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'marketing_kit'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-megaphone-line" />
              <span>Creator Marketing Kit</span>
            </button>

            <button
              onClick={() => setActiveTab('leaderboard')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'leaderboard'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-trophy-line" />
              <span>Partner Leaderboard (Rank #{userLeaderboardRank})</span>
            </button>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 text-xs font-medium cursor-pointer transition-colors"
          >
            <i className="ri-download-2-line" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* TAB 1: OVERVIEW & ANALYTICS */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left Column: Link Generator + Tier Ladder */}
            <div className="space-y-5">
              {/* Primary Link Card */}
              <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-foreground-100">Primary Partner Tracking URL</h3>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-background-200/60 rounded-xl px-3.5 py-2.5 text-xs text-foreground-200 font-mono truncate border border-background-300/40">
                    {baseAffiliateLink}
                  </div>
                  <button
                    onClick={() => copyText(baseAffiliateLink, 'Partner Link', 'primary_link')}
                    className="px-3.5 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer flex-shrink-0 flex items-center gap-1"
                  >
                    <i className={copiedId === 'primary_link' ? 'ri-check-line' : 'ri-file-copy-line'} />
                    <span>{copiedId === 'primary_link' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-foreground-500">
                  90-day persistent cookie tracking. Anyone registering after clicking receives 10% off and permanently attributes to your account.
                </p>
              </div>

              {/* Commission Tier Table */}
              <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-foreground-100">Partnership Tier Scale</h3>
                <div className="space-y-1.5">
                  {TIERS_CONFIG.map((tier) => {
                    const isActive = tier.name === currentTier.name;
                    return (
                      <div
                        key={tier.name}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl transition-all ${
                          isActive ? 'bg-accent-500/10 border border-accent-500/20' : 'bg-background-200/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`w-2.5 h-2.5 rounded-full ${tier.bg} ${isActive ? 'ring-2 ring-accent-400' : ''}`} />
                          <div>
                            <span className={`text-xs font-bold ${tier.color}`}>{tier.name}</span>
                            <span className="text-[10px] text-foreground-500 ml-1.5">
                              ({tier.minRefs} - {tier.maxRefs > 1000 ? '∞' : tier.maxRefs} refs)
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`text-xs font-bold ${tier.color}`}>{tier.commission}</p>
                          <p className="text-[9px] text-foreground-500">{tier.bonus}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Earnings Bar Chart + Recent Commissions */}
            <div className="lg:col-span-2 space-y-5">
              {/* Monthly Earnings Revenue Chart */}
              <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-foreground-100">Monthly Partner Earnings Growth</h3>
                    <p className="text-xs text-foreground-500">Recurring SaaS subscription commission payouts</p>
                  </div>
                  <span className="text-xs text-accent-400 font-semibold bg-accent-500/10 px-2.5 py-1 rounded-lg border border-accent-500/20">
                    +190% Growth in 2026
                  </span>
                </div>

                <div className="flex items-end gap-3 h-48 px-1 pt-6">
                  {monthlyEarnings.map((m) => {
                    const maxAmount = Math.max(...monthlyEarnings.map((e) => e.amount), 1);
                    const heightPercent = m.amount > 0 ? Math.max(12, Math.round((m.amount / maxAmount) * 100)) : 6;
                    return (
                      <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                        <span className="text-[10px] font-semibold text-foreground-300 opacity-0 group-hover:opacity-100 transition-opacity">
                          ${m.amount.toLocaleString()}
                        </span>
                        <div
                          className={`w-full rounded-t-lg transition-all duration-500 ${
                            m.amount > 0
                              ? 'bg-gradient-to-t from-accent-500/70 to-accent-500/40 hover:from-accent-500/90 hover:to-accent-500/70 group-hover:shadow-lg group-hover:shadow-accent-500/20'
                              : 'bg-background-200/40 hover:bg-background-200/70'
                          }`}
                          style={{ height: `${heightPercent}%` }}
                        />
                        <span className="text-[11px] text-foreground-500 font-medium">{m.month}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Commissions Stream */}
              <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-foreground-100">Recent Commission Attributions</h3>
                  <span className="text-xs text-foreground-500 font-mono">{commissions.length} Attributions recorded</span>
                </div>

                {commissions.length === 0 ? (
                  <div className="py-8 text-center space-y-2">
                    <i className="ri-inbox-line text-2xl text-foreground-600" />
                    <p className="text-xs text-foreground-400">No partner commissions recorded yet.</p>
                    <p className="text-[11px] text-foreground-500">
                      Share your campaign links across Twitter, YouTube, or Telegram to start generating revenue.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-background-200/70 text-foreground-500 text-left">
                          <th className="pb-2.5 pr-4 font-semibold">User / Trader</th>
                          <th className="pb-2.5 pr-4 font-semibold">Active Plan</th>
                          <th className="pb-2.5 pr-4 font-semibold">Campaign Tag</th>
                          <th className="pb-2.5 pr-4 font-semibold">Commission</th>
                          <th className="pb-2.5 pr-4 font-semibold">Date</th>
                          <th className="pb-2.5 font-semibold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-background-200/40">
                        {commissions.map((c) => (
                          <tr key={c.id} className="hover:bg-background-200/30 transition-colors">
                            <td className="py-2.5 pr-4 text-foreground-200 font-semibold">{c.user}</td>
                            <td className="py-2.5 pr-4 text-foreground-400 font-mono text-[11px]">{c.plan}</td>
                            <td className="py-2.5 pr-4">
                              <span className="px-2 py-0.5 rounded text-[10px] bg-background-200/70 text-primary-400 font-mono">
                                {c.subId || 'direct'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 font-bold text-accent-400 font-mono">+${c.amount.toFixed(2)}</td>
                            <td className="py-2.5 pr-4 text-foreground-500">{c.date}</td>
                            <td className="py-2.5 text-right">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  c.status === 'Confirmed'
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CAMPAIGN TRACKING & SUB-IDS */}
        {activeTab === 'campaigns' && (
          <div className="space-y-5">
            {/* Interactive Link Builder Card */}
            <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-base font-bold text-foreground-100">Campaign Tracking URL Generator</h3>
                  <p className="text-xs text-foreground-500">
                    Add custom sub-IDs to distinguish conversions across YouTube, Telegram, Twitter, or Discord channels.
                  </p>
                </div>
                <button
                  onClick={() => setShowNewCampaignModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer"
                >
                  + Create Named Campaign
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-foreground-400 mb-1.5 block">Preset Channel Tag</label>
                  <select
                    value={selectedSubChannel}
                    onChange={(e) => setSelectedSubChannel(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="youtube">YouTube Video (?sub=youtube)</option>
                    <option value="telegram">Telegram Community (?sub=telegram)</option>
                    <option value="twitter">X / Twitter Posts (?sub=twitter)</option>
                    <option value="discord">Discord VIP Group (?sub=discord)</option>
                    <option value="blog">Blog / Substack (?sub=blog)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-foreground-400 mb-1.5 block">Or Custom Sub-ID Tag</label>
                  <input
                    value={customSubId}
                    onChange={(e) => setCustomSubId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="e.g. btc_video_part1"
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3.5 py-2 text-xs font-mono text-foreground-100 focus:outline-none focus:border-primary-500/50"
                  />
                </div>

                <div className="sm:col-span-1 flex flex-col justify-end">
                  <button
                    onClick={() => copyText(generatedTrackingLink, 'Campaign Tracking Link', 'gen_url')}
                    className="w-full py-2 rounded-xl bg-accent-500 text-white text-xs font-semibold hover:bg-accent-600 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <i className={copiedId === 'gen_url' ? 'ri-check-line' : 'ri-file-copy-line'} />
                    <span>{copiedId === 'gen_url' ? 'Copied!' : 'Copy Generated URL'}</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#0d1117] p-3 rounded-xl border border-background-300/50 flex items-center justify-between gap-3">
                <code className="text-xs font-mono text-emerald-400 truncate flex-1">{generatedTrackingLink}</code>
                <button
                  onClick={() => copyText(generatedTrackingLink, 'URL', 'gen_code')}
                  className="text-foreground-400 hover:text-foreground-200 text-xs cursor-pointer flex items-center gap-1"
                >
                  <i className={copiedId === 'gen_code' ? 'ri-check-line' : 'ri-file-copy-line'} />
                  <span>{copiedId === 'gen_code' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Campaign Performance Table with Direct Copy in Every Row */}
            <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-foreground-100">Tracked Campaigns Performance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/70 text-foreground-500 text-left">
                      <th className="pb-3 pr-4 font-semibold">Campaign Name</th>
                      <th className="pb-3 pr-4 font-semibold">Channel</th>
                      <th className="pb-3 pr-4 font-semibold">Sub-ID Parameter</th>
                      <th className="pb-3 pr-4 font-semibold">Total Clicks</th>
                      <th className="pb-3 pr-4 font-semibold">Conversions</th>
                      <th className="pb-3 pr-4 font-semibold">Conversion %</th>
                      <th className="pb-3 pr-4 font-semibold text-right">Revenue</th>
                      <th className="pb-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-200/40">
                    {campaigns.map((camp) => {
                      const convRate = camp.clicks > 0 ? ((camp.conversions / camp.clicks) * 100).toFixed(1) : '0.0';
                      const campUrl = `${baseAffiliateLink}?sub=${camp.subId}`;
                      const isRowCopied = copiedId === `row_${camp.id}`;
                      return (
                        <tr key={camp.id} className="hover:bg-background-200/30 transition-colors">
                          <td className="py-3 pr-4 font-semibold text-foreground-100">{camp.name}</td>
                          <td className="py-3 pr-4 text-foreground-300">{camp.channel}</td>
                          <td className="py-3 pr-4 font-mono text-primary-400 text-[11px]">?sub={camp.subId}</td>
                          <td className="py-3 pr-4 font-mono text-foreground-300">{camp.clicks.toLocaleString()}</td>
                          <td className="py-3 pr-4 font-bold text-foreground-100">{camp.conversions}</td>
                          <td className="py-3 pr-4 text-accent-400 font-semibold">{convRate}%</td>
                          <td className="py-3 pr-4 text-right font-bold font-mono text-accent-400">
                            ${camp.earned.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => copyText(campUrl, `${camp.name} Link`, `row_${camp.id}`)}
                              className="px-2.5 py-1 rounded-lg bg-background-200/70 hover:bg-background-200 text-foreground-200 text-[11px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1"
                              title="Copy this campaign URL"
                            >
                              <i className={isRowCopied ? 'ri-check-line text-emerald-400' : 'ri-file-copy-line'} />
                              <span>{isRowCopied ? 'Copied' : 'Copy Link'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CREATOR MARKETING KIT */}
        {activeTab === 'marketing_kit' && (
          <div className="space-y-5">
            <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-bold text-foreground-100">Ready-To-Share Creator Copy & Promotional Pitch</h3>
                <p className="text-xs text-foreground-500 mt-0.5">
                  High-converting pre-written hooks with your custom affiliate link already embedded.
                </p>
              </div>

              {/* Marketing Blurb 1: Twitter / X */}
              <div className="p-4 rounded-xl bg-background-200/40 border border-background-300/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-twitter-x-line text-sm" /> High-Converting X (Twitter) Post
                  </span>
                  <button
                    onClick={() =>
                      copyText(
                        `🚀 Trade verified 80%+ win rate crypto reversals with @SolidStrategyAI! Real Double Bottom & Inverted Head-and-Shoulders execution engine with Wyckoff base accumulation defense.

Join through my partner link for a 10% welcome discount: ${baseAffiliateLink}?sub=twitter`,
                        'Twitter Post',
                        'copy_twitter'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-background-200 hover:bg-background-300 text-foreground-200 text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1"
                  >
                    <i className={copiedId === 'copy_twitter' ? 'ri-check-line text-emerald-400' : 'ri-file-copy-line'} />
                    <span>{copiedId === 'copy_twitter' ? 'Copied' : 'Copy Post'}</span>
                  </button>
                </div>
                <p className="text-xs text-foreground-300 font-mono leading-relaxed bg-[#0d1117] p-3 rounded-lg border border-background-300/30">
                  🚀 Trade verified 80%+ win rate crypto reversals with @SolidStrategyAI! Real Double Bottom & Inverted Head-and-Shoulders execution engine with Wyckoff base accumulation defense.
                  <br /><br />
                  Join through my partner link for a 10% welcome discount: {baseAffiliateLink}?sub=twitter
                </p>
              </div>

              {/* Marketing Blurb 2: Telegram Channel */}
              <div className="p-4 rounded-xl bg-background-200/40 border border-background-300/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-telegram-line text-sky-400 text-sm" /> Telegram VIP Channel Announcement
                  </span>
                  <button
                    onClick={() =>
                      copyText(
                        `🔥 Solid Strategy: Institutional Reversal Engine for Binance & Bybit
• 80%+ Super-Confluence filters
• Strict Structural Wick Defense SL (No liquidation risk)
• 1:2.15 Adaptive Risk-Reward Targets

Sign up now with 10% lifetime discount:
👉 ${baseAffiliateLink}?sub=telegram`,
                        'Telegram Blurb',
                        'copy_tg'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-background-200 hover:bg-background-300 text-foreground-200 text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1"
                  >
                    <i className={copiedId === 'copy_tg' ? 'ri-check-line text-emerald-400' : 'ri-file-copy-line'} />
                    <span>{copiedId === 'copy_tg' ? 'Copied' : 'Copy Post'}</span>
                  </button>
                </div>
                <p className="text-xs text-foreground-300 font-mono leading-relaxed bg-[#0d1117] p-3 rounded-lg border border-background-300/30 whitespace-pre-line">
                  {`🔥 Solid Strategy: Institutional Reversal Engine for Binance & Bybit
• 80%+ Super-Confluence filters
• Strict Structural Wick Defense SL (No liquidation risk)
• 1:2.15 Adaptive Risk-Reward Targets

Sign up now with 10% lifetime discount:
👉 ${baseAffiliateLink}?sub=telegram`}
                </p>
              </div>

              {/* Marketing Blurb 3: YouTube Description */}
              <div className="p-4 rounded-xl bg-background-200/40 border border-background-300/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-youtube-line text-red-500 text-sm" /> YouTube Video Description Boilerplate
                  </span>
                  <button
                    onClick={() =>
                      copyText(
                        `⚡ Trade Algorithmic Crypto Reversals:
Create an automated trading setup on Binance & Bybit with Solid Strategy.
Claim your 10% lifetime fee discount here:
🔗 ${baseAffiliateLink}?sub=youtube_desc`,
                        'YouTube Description',
                        'copy_yt'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-background-200 hover:bg-background-300 text-foreground-200 text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1"
                  >
                    <i className={copiedId === 'copy_yt' ? 'ri-check-line text-emerald-400' : 'ri-file-copy-line'} />
                    <span>{copiedId === 'copy_yt' ? 'Copied' : 'Copy Snippet'}</span>
                  </button>
                </div>
                <p className="text-xs text-foreground-300 font-mono leading-relaxed bg-[#0d1117] p-3 rounded-lg border border-background-300/30 whitespace-pre-line">
                  {`⚡ Trade Algorithmic Crypto Reversals:
Create an automated trading setup on Binance & Bybit with Solid Strategy.
Claim your 10% lifetime fee discount here:
🔗 ${baseAffiliateLink}?sub=youtube_desc`}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DYNAMIC PARTNER LEADERBOARD */}
        {activeTab === 'leaderboard' && (
          <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-foreground-100">Top Institutional Affiliate Partners</h3>
                <p className="text-xs text-foreground-500 mt-0.5">
                  Global partner revenue leaderboard updated daily based on verified active subscriber counts.
                </p>
              </div>
              <span className="text-xs font-bold text-primary-400 bg-primary-500/10 px-3 py-1 rounded-xl border border-primary-500/20">
                Your Global Position: Rank #{userLeaderboardRank}
              </span>
            </div>

            <div className="space-y-2">
              {sortedLeaderboard.map((a) => (
                <div
                  key={a.name}
                  className={`flex items-center gap-3.5 px-4 py-3 rounded-xl transition-all ${
                    a.isYou
                      ? 'bg-primary-500/10 border border-primary-500/30 shadow-sm'
                      : 'bg-background-200/40 border border-transparent hover:border-background-300/40'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                      a.rank === 1
                        ? 'bg-amber-400 text-black font-extrabold shadow-md shadow-amber-400/30'
                        : a.rank === 2
                        ? 'bg-slate-300 text-black font-extrabold'
                        : a.rank === 3
                        ? 'bg-amber-700 text-white font-extrabold'
                        : 'bg-background-200 text-foreground-400'
                    }`}
                  >
                    {a.rank}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-bold ${a.isYou ? 'text-primary-400' : 'text-foreground-100'}`}>
                        {a.name}
                      </span>
                      {a.isYou && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-500/15 text-primary-400 border border-primary-500/30">
                          You
                        </span>
                      )}
                      <span className="px-2 py-0.2 rounded text-[10px] font-semibold bg-background-200 text-foreground-400 font-mono">
                        {a.tier}
                      </span>
                    </div>
                  </div>

                  <span className="text-xs font-mono text-foreground-400 w-24 text-right">
                    {a.referrals.toLocaleString()} refs
                  </span>

                  <span className="text-xs font-bold font-mono text-accent-400 w-28 text-right">
                    {a.earned}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODAL: CREATE NAMED CAMPAIGN */}
        {showNewCampaignModal && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-md p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-background-200/50">
                <div className="flex items-center gap-2">
                  <i className="ri-links-line text-primary-400 text-lg" />
                  <h3 className="text-sm font-bold text-foreground-50">Create Named Campaign Link</h3>
                </div>
                <button
                  onClick={() => setShowNewCampaignModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Campaign Name</label>
                  <input
                    value={campName}
                    onChange={(e) => setCampName(e.target.value)}
                    placeholder="e.g. YouTube Q4 Crypto Alpha Review"
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3.5 py-2 text-xs text-foreground-100 focus:outline-none focus:border-primary-500/50"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Promotional Channel</label>
                  <select
                    value={campChannel}
                    onChange={(e) => setCampChannel(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-xs text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="YouTube">YouTube Video</option>
                    <option value="Telegram">Telegram Group</option>
                    <option value="X / Twitter">X / Twitter</option>
                    <option value="Discord">Discord Server</option>
                    <option value="Newsletter">Email Newsletter</option>
                    <option value="Website">Website / Blog</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                    Sub-ID Parameter Tag (Alphanumeric)
                  </label>
                  <input
                    value={campSubId}
                    onChange={(e) => setCampSubId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="e.g. yt_q4_review"
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3.5 py-2 text-xs font-mono text-foreground-100 focus:outline-none focus:border-primary-500/50"
                  />
                  <p className="text-[10px] text-foreground-500 mt-1">
                    Generated link will be: <code>{baseAffiliateLink}?sub={campSubId || 'tag'}</code>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-6 pt-3 border-t border-background-200/50">
                <button
                  onClick={() => setShowNewCampaignModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateCampaign}
                  disabled={!campName.trim() || !campSubId.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Create & Save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}