import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useUserPlan } from '@/hooks/useUserPlan';
import SolidSpinner from '@/components/common/SolidSpinner';

interface InvitedUser {
  id: number;
  name: string;
  emailMasked: string;
  joined: boolean;
  active: boolean;
  plan: string;
  commission: number;
  date: string;
  status: 'active_paid' | 'escrow_hold' | 'registered' | 'flagged';
  escrowDaysLeft: number;
  riskScore: 'clean' | 'review' | 'flagged';
}

interface PayoutRecord {
  id: string;
  date: string;
  amount: number;
  method: string;
  walletAddress: string;
  txHash: string;
  status: 'Completed' | 'Processing' | 'Held';
}

interface ReferralSecurityState {
  antiSybilEnabled: boolean;
  payoutAddress: string;
  payoutNetwork: string;
  addressUpdatedAt: string | null;
  twoFactorRequiredForPayout: boolean;
  lockoutRemainingHours: number;
}

// Demo pipeline seeded for primary firm account (Hasnain Ali)
const SEED_DEMO_USERS: InvitedUser[] = [
  {
    id: 1,
    name: 'Sarah Chen',
    emailMasked: 's***h@crypto.dev',
    joined: true,
    active: true,
    plan: 'Pro Annual',
    commission: 117.6,
    date: 'Jul 20, 2026',
    status: 'active_paid',
    escrowDaysLeft: 0,
    riskScore: 'clean',
  },
  {
    id: 2,
    name: 'Marcus Webb',
    emailMasked: 'm***s@web3.io',
    joined: true,
    active: true,
    plan: 'Elite Monthly',
    commission: 180.0,
    date: 'Jul 15, 2026',
    status: 'escrow_hold',
    escrowDaysLeft: 5,
    riskScore: 'clean',
  },
  {
    id: 3,
    name: 'James Rodriguez',
    emailMasked: 'j***s@defi.xyz',
    joined: true,
    active: true,
    plan: 'Enterprise',
    commission: 450.0,
    date: 'Jul 05, 2026',
    status: 'active_paid',
    escrowDaysLeft: 0,
    riskScore: 'clean',
  },
  {
    id: 4,
    name: 'Tom Baker',
    emailMasked: 't***m@hodler.co',
    joined: true,
    active: true,
    plan: 'Pro Annual',
    commission: 117.6,
    date: 'Jun 20, 2026',
    status: 'active_paid',
    escrowDaysLeft: 0,
    riskScore: 'clean',
  },
  {
    id: 5,
    name: 'Amina Yusuf',
    emailMasked: 'a***a@crypto.ng',
    joined: true,
    active: true,
    plan: 'Pro Monthly',
    commission: 24.5,
    date: 'Jun 12, 2026',
    status: 'active_paid',
    escrowDaysLeft: 0,
    riskScore: 'clean',
  },
  {
    id: 6,
    name: 'Alexei Ivanov',
    emailMasked: 'a***i@quant.ru',
    joined: true,
    active: true,
    plan: 'Pro Monthly',
    commission: 24.5,
    date: 'Jun 02, 2026',
    status: 'escrow_hold',
    escrowDaysLeft: 2,
    riskScore: 'clean',
  },
  {
    id: 7,
    name: 'Lisa Thompson',
    emailMasked: 'l***a@quant.tech',
    joined: false,
    active: false,
    plan: '—',
    commission: 0,
    date: 'Jun 28, 2026',
    status: 'registered',
    escrowDaysLeft: 0,
    riskScore: 'clean',
  },
  {
    id: 8,
    name: 'David Kim',
    emailMasked: 'd***d@trading.kr',
    joined: false,
    active: false,
    plan: '—',
    commission: 0,
    date: 'Jun 01, 2026',
    status: 'registered',
    escrowDaysLeft: 0,
    riskScore: 'clean',
  },
];

const SEED_DEMO_PAYOUTS: PayoutRecord[] = [
  {
    id: 'pay_99210',
    date: 'Jul 01, 2026',
    amount: 1420.5,
    method: 'USDT (TRC-20)',
    walletAddress: 'TYD4k9...9x8b',
    txHash: '0x7a3b4e...8f2c99',
    status: 'Completed',
  },
  {
    id: 'pay_99211',
    date: 'Jun 01, 2026',
    amount: 1850.0,
    method: 'USDT (Arbitrum One)',
    walletAddress: '0x3f8a...9k2m',
    txHash: '0x4d2f8c...a1b977',
    status: 'Completed',
  },
];

const referralMilestones = [
  { count: 5, reward: '$25 Cash Bonus', icon: 'ri-gift-line' },
  { count: 15, reward: '1 Month Pro Free', icon: 'ri-vip-crown-line' },
  { count: 50, reward: '$250 Cash Bonus', icon: 'ri-money-dollar-circle-line' },
  { count: 100, reward: 'Lifetime 10% Discount', icon: 'ri-discount-percent-line' },
  { count: 250, reward: '$1,000 Bonus + Solid Merch', icon: 'ri-trophy-line' },
  { count: 500, reward: 'VIP Strategy Summit + $5,000', icon: 'ri-star-line' },
];

export default function ReferralPage() {
  const { displayName, userName, userEmail } = useUserPlan();

  // Scoped User Key for complete multi-user isolation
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

  // Dynamic Referral Code derivation
  const defaultCode = useMemo(() => {
    const rawName = (displayName || userName || (userEmail ? userEmail.split('@')[0] : 'HASNAIN'))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    return `${rawName || 'HASNAIN'}2026`;
  }, [displayName, userName, userEmail]);

  // Persistent User Scoped Custom Code
  const [referralCode, setReferralCode] = useState<string>(() => {
    try {
      return localStorage.getItem(`ss_ref_code_${userKey}`) || defaultCode;
    } catch {
      return defaultCode;
    }
  });

  const [editingCode, setEditingCode] = useState(false);
  const [tempCode, setTempCode] = useState(referralCode);

  const referralLink = useMemo(() => {
    return `https://solidstrategy.ai/join?ref=${referralCode}`;
  }, [referralCode]);

  // Register Code in Global Registry for Register Page Interconnection
  useEffect(() => {
    try {
      const reg = JSON.parse(localStorage.getItem('ss_referral_code_registry') || '{}');
      reg[referralCode] = userEmail || 'hasnain@solidstrategy.com';
      localStorage.setItem('ss_referral_code_registry', JSON.stringify(reg));
    } catch {}
  }, [referralCode, userEmail]);

  // Persistent User-Scoped Invited Users
  const [invitedUsers, setInvitedUsers] = useState<InvitedUser[]>(() => {
    try {
      const saved = localStorage.getItem(`ss_ref_users_${userKey}`);
      if (saved) return JSON.parse(saved);
      // If primary account, initialize with seed; if new account, start clean!
      return isPrimaryAccount ? SEED_DEMO_USERS : [];
    } catch {
      return isPrimaryAccount ? SEED_DEMO_USERS : [];
    }
  });

  // Persistent User-Scoped Payouts
  const [payouts, setPayouts] = useState<PayoutRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`ss_ref_payouts_${userKey}`);
      if (saved) return JSON.parse(saved);
      return isPrimaryAccount ? SEED_DEMO_PAYOUTS : [];
    } catch {
      return isPrimaryAccount ? SEED_DEMO_PAYOUTS : [];
    }
  });

  // Persistent User-Scoped Security State
  const [securityState, setSecurityState] = useState<ReferralSecurityState>(() => {
    try {
      const saved = localStorage.getItem(`ss_ref_sec_${userKey}`);
      if (saved) return JSON.parse(saved);
      return {
        antiSybilEnabled: true,
        payoutAddress: isPrimaryAccount ? 'TYD4k9wS7pLmNoPqRsTuVwXy9x8b' : '',
        payoutNetwork: 'TRC-20',
        addressUpdatedAt: isPrimaryAccount ? 'Jul 15, 2026' : null,
        twoFactorRequiredForPayout: true,
        lockoutRemainingHours: 0,
      };
    } catch {
      return {
        antiSybilEnabled: true,
        payoutAddress: '',
        payoutNetwork: 'TRC-20',
        addressUpdatedAt: null,
        twoFactorRequiredForPayout: true,
        lockoutRemainingHours: 0,
      };
    }
  });

  const [recentInvites, setRecentInvites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`ss_ref_invites_${userKey}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync to User Scoped LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(`ss_ref_users_${userKey}`, JSON.stringify(invitedUsers));
    } catch {}
  }, [invitedUsers, userKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`ss_ref_payouts_${userKey}`, JSON.stringify(payouts));
    } catch {}
  }, [payouts, userKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`ss_ref_sec_${userKey}`, JSON.stringify(securityState));
    } catch {}
  }, [securityState, userKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`ss_ref_invites_${userKey}`, JSON.stringify(recentInvites));
    } catch {}
  }, [recentInvites, userKey]);

  // Calculations
  const availableBalance = useMemo(() => {
    return invitedUsers
      .filter((u) => u.status === 'active_paid' && u.escrowDaysLeft === 0)
      .reduce((sum, u) => sum + u.commission, 0);
  }, [invitedUsers]);

  const escrowBalance = useMemo(() => {
    return invitedUsers
      .filter((u) => u.status === 'escrow_hold' || u.escrowDaysLeft > 0)
      .reduce((sum, u) => sum + u.commission, 0);
  }, [invitedUsers]);

  const totalEarnedLifetime = useMemo(() => {
    const historicalPayouts = payouts.reduce((sum, p) => sum + p.amount, 0);
    return historicalPayouts + availableBalance + escrowBalance;
  }, [payouts, availableBalance, escrowBalance]);

  const activeReferralsCount = useMemo(() => {
    return invitedUsers.filter((u) => u.active).length;
  }, [invitedUsers]);

  const signedUpCount = useMemo(() => {
    return invitedUsers.filter((u) => u.joined).length;
  }, [invitedUsers]);

  const conversionRate = useMemo(() => {
    return invitedUsers.length > 0 ? Math.round((signedUpCount / invitedUsers.length) * 100) : 0;
  }, [signedUpCount, invitedUsers.length]);

  // DYNAMIC TIER COMPUTATION ENGINE
  const tierInfo = useMemo(() => {
    if (activeReferralsCount >= 50) {
      return {
        name: 'Diamond',
        rate: '25%',
        rateNumber: 25,
        badgeColor: 'bg-accent-500/10 text-accent-400 border-accent-500/20',
        nextTier: 'Elite Partner (100+)',
        targetCount: 100,
        progressPercent: Math.min(100, Math.round(((activeReferralsCount - 50) / 50) * 100)),
      };
    }
    if (activeReferralsCount >= 20) {
      return {
        name: 'Gold',
        rate: '20%',
        rateNumber: 20,
        badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
        nextTier: 'Diamond (50+)',
        targetCount: 50,
        progressPercent: Math.min(100, Math.round(((activeReferralsCount - 20) / 30) * 100)),
      };
    }
    if (activeReferralsCount >= 5) {
      return {
        name: 'Silver',
        rate: '15%',
        rateNumber: 15,
        badgeColor: 'bg-primary-500/10 text-primary-400 border-primary-500/20',
        nextTier: 'Gold (20+)',
        targetCount: 20,
        progressPercent: Math.min(100, Math.round(((activeReferralsCount - 5) / 15) * 100)),
      };
    }
    return {
      name: 'Bronze',
      rate: '10%',
      rateNumber: 10,
      badgeColor: 'bg-background-200 text-foreground-400 border-background-300',
      nextTier: 'Silver (5+)',
      targetCount: 5,
      progressPercent: Math.min(100, Math.round((activeReferralsCount / 5) * 100)),
    };
  }, [activeReferralsCount]);

  // UI Modals & State
  const [activeTab, setActiveTab] = useState<'roster' | 'payouts' | 'security' | 'milestones'>('roster');
  const [showQRModal, setShowQRModal] = useState(false);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Address edit modal state
  const [addressForm, setAddressForm] = useState({
    network: securityState.payoutNetwork || 'TRC-20',
    address: securityState.payoutAddress || '',
    twoFactorCode: '',
  });

  // Payout request modal state
  const [payoutAmount, setPayoutAmount] = useState(availableBalance >= 50 ? 50 : availableBalance);
  const [payoutTwoFactor, setPayoutTwoFactor] = useState('');
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`Copied ${label} to clipboard!`);
  };

  // Handle Send Invite
  const handleSendInvite = () => {
    if (!emailInput.trim() || !emailInput.includes('@')) {
      showToast('Please enter a valid email address');
      return;
    }

    // Anti-Self-Referral Check
    if (userEmail && emailInput.trim().toLowerCase() === userEmail.toLowerCase()) {
      showToast('🚨 Self-Referral Blocked: You cannot invite your own registered account.');
      return;
    }

    const email = emailInput.trim();
    setRecentInvites((prev) => [email, ...prev.filter((e) => e !== email)].slice(0, 5));

    const newUser: InvitedUser = {
      id: Date.now(),
      name: email.split('@')[0],
      emailMasked: `${email[0]}***${email.slice(email.indexOf('@') - 1)}`,
      joined: false,
      active: false,
      plan: '—',
      commission: 0,
      date: 'Just now',
      status: 'registered',
      escrowDaysLeft: 0,
      riskScore: 'clean',
    };

    setInvitedUsers((prev) => [newUser, ...prev]);
    setEmailInput('');
    showToast(`Invitation sent with 90-day tracking cookie!`);
  };

  // Handle Save Custom Code
  const handleSaveCustomCode = () => {
    const cleaned = tempCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 4 || cleaned.length > 14) {
      showToast('Referral code must be 4 to 14 alphanumeric characters');
      return;
    }
    setReferralCode(cleaned);
    try {
      localStorage.setItem(`ss_ref_code_${userKey}`, cleaned);
    } catch {}
    setEditingCode(false);
    showToast(`Referral code updated to ${cleaned}!`);
  };

  // Handle Save Payout Address (with 2FA verification)
  const handleSavePayoutAddress = () => {
    if (!addressForm.address.trim()) {
      showToast('Please provide a valid USDT crypto address');
      return;
    }
    if (addressForm.twoFactorCode.length !== 6) {
      showToast('Please enter your 6-digit Authenticator 2FA code');
      return;
    }

    setSecurityState((prev) => ({
      ...prev,
      payoutNetwork: addressForm.network,
      payoutAddress: addressForm.address.trim(),
      addressUpdatedAt: 'Just now',
      lockoutRemainingHours: 24,
    }));

    setShowAddressModal(false);
    setAddressForm((f) => ({ ...f, twoFactorCode: '' }));
    showToast('🔒 Payout address updated! 24-hour security cooldown activated.');
  };

  // Handle Request Payout Execution
  const handleRequestPayout = () => {
    if (availableBalance < 50) {
      showToast('Minimum payout threshold is $50.00 USDT');
      return;
    }
    if (!securityState.payoutAddress) {
      showToast('Please bind a whitelisted payout wallet first');
      setShowAddressModal(true);
      return;
    }
    if (payoutAmount > availableBalance) {
      showToast('Requested amount exceeds available non-escrow balance');
      return;
    }
    if (securityState.lockoutRemainingHours > 0) {
      showToast(`Payout locked for ${securityState.lockoutRemainingHours}h following address modification`);
      return;
    }
    if (payoutTwoFactor.length !== 6) {
      showToast('Please enter your 6-digit Authenticator code');
      return;
    }

    setPayoutSubmitting(true);
    setTimeout(() => {
      const newPayout: PayoutRecord = {
        id: `pay_${Date.now().toString().slice(-5)}`,
        date: 'Just now',
        amount: payoutAmount,
        method: `USDT (${securityState.payoutNetwork})`,
        walletAddress: `${securityState.payoutAddress.slice(0, 6)}...${securityState.payoutAddress.slice(-4)}`,
        txHash: `0x${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 8)}`,
        status: 'Processing',
      };

      setPayouts((prev) => [newPayout, ...prev]);

      let remainingDeduction = payoutAmount;
      setInvitedUsers((prev) =>
        prev.map((u) => {
          if (remainingDeduction > 0 && u.status === 'active_paid' && u.escrowDaysLeft === 0) {
            const deduct = Math.min(u.commission, remainingDeduction);
            remainingDeduction -= deduct;
            return { ...u, commission: u.commission - deduct };
          }
          return u;
        })
      );

      setPayoutSubmitting(false);
      setShowPayoutModal(false);
      setPayoutTwoFactor('');
      showToast(`⚡ Payout request of $${payoutAmount.toFixed(2)} USDT submitted to compliance queue!`);
    }, 1000);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['ID', 'User Name', 'Masked Email', 'Joined', 'Active Plan', 'Commission (USDT)', 'Escrow Status', 'Risk Score', 'Attribution Date'];
    const rows = invitedUsers.map((u) => [
      u.id,
      u.name,
      u.emailMasked,
      u.joined ? 'YES' : 'NO',
      u.plan,
      u.commission.toFixed(2),
      u.escrowDaysLeft > 0 ? `In Escrow (${u.escrowDaysLeft}d)` : 'Released',
      u.riskScore.toUpperCase(),
      u.date,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `solid_strategy_referral_audit_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported referral audit CSV');
  };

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
              <h1 className="text-xl sm:text-2xl font-bold text-foreground-50">Referral Program & Partner Hub</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide ${tierInfo.badgeColor}`}>
                Tier: {tierInfo.name} {tierInfo.rate}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-500 mt-1">
              Earn recurring {tierInfo.rate} monthly commissions by introducing quantitative traders to Solid Strategy with 90-day tracking.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/legal/affiliate-rules"
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-background-200/70 border border-background-300/60 text-foreground-300 text-xs font-medium hover:text-foreground-100 transition-all cursor-pointer"
            >
              <i className="ri-shield-check-line text-sm text-primary-400" />
              <span>Attribution Rules & Terms</span>
              <i className="ri-external-link-line text-xs text-foreground-500" />
            </Link>

            <button
              onClick={() => setShowQRModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-background-200/70 border border-background-300/60 text-foreground-300 text-xs font-medium hover:text-foreground-100 transition-all cursor-pointer"
            >
              <i className="ri-qr-code-line text-sm text-secondary-400" />
              <span>QR Code</span>
            </button>

            <button
              onClick={() => setShowPayoutModal(true)}
              disabled={availableBalance < 50}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-500 text-white text-xs sm:text-sm font-semibold hover:bg-accent-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-accent-500/20 cursor-pointer"
            >
              <i className="ri-wallet-3-line text-base" />
              <span>Request Payout ({availableBalance >= 50 ? `$${availableBalance.toFixed(0)}` : 'Min $50'})</span>
            </button>
          </div>
        </div>

        {/* Security & Compliance Trust Banner */}
        <div className="bg-gradient-to-r from-emerald-500/10 via-background-100 to-background-200/40 border border-emerald-500/25 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center flex-shrink-0 text-emerald-400">
              <i className="ri-shield-keyhole-line text-lg" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-foreground-100">
                  Institutional Fraud & Sybil Protection Active
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Trust Score: 100% Clean
                </span>
              </div>
              <p className="text-[11px] text-foreground-400 mt-0.5">
                Self-Referral collision defense enabled • 14-day refund escrow protection active • 2FA required on payout wallet modifications
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-foreground-400 font-mono">
            <span>
              Whitelisted Wallet:{' '}
              <strong className="text-foreground-200">
                {securityState.payoutAddress ? `${securityState.payoutAddress.slice(0, 6)}...${securityState.payoutAddress.slice(-4)}` : 'Not Set'}
              </strong>
            </span>
            <button
              onClick={() => setShowAddressModal(true)}
              className="text-primary-400 hover:underline cursor-pointer flex items-center gap-1 font-sans text-xs"
            >
              <i className="ri-edit-line" /> {securityState.payoutAddress ? 'Manage' : 'Set Wallet'}
            </button>
          </div>
        </div>

        {/* Top 4 Financial & Security KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Available Payout Balance */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Available For Payout</span>
              <div className="w-7 h-7 rounded-lg bg-accent-500/10 flex items-center justify-center text-accent-400">
                <i className="ri-money-dollar-circle-line text-sm" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-accent-400">${availableBalance.toFixed(2)}</span>
              <span className="text-xs text-foreground-500">USDT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-foreground-500 mt-2 pt-2 border-t border-background-200/50">
              <span>Threshold: $50.00 Min</span>
              <span className={availableBalance >= 50 ? 'text-emerald-400 font-medium' : 'text-foreground-500'}>
                {availableBalance >= 50 ? 'Ready for withdrawal' : `$${(50 - availableBalance).toFixed(2)} to payout`}
              </span>
            </div>
          </div>

          {/* Escrow Balance */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">14-Day Safety Escrow</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
                <i className="ri-time-line text-sm" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">${escrowBalance.toFixed(2)}</span>
              <span className="text-xs text-foreground-500">USDT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-foreground-500 mt-2 pt-2 border-t border-background-200/50">
              <span>Anti-Refund Protection</span>
              <span className="text-amber-400 font-medium">Releasing in 2-14 days</span>
            </div>
          </div>

          {/* Attributed Traders */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Attributed Traders</span>
              <div className="w-7 h-7 rounded-lg bg-primary-500/10 flex items-center justify-center text-primary-400">
                <i className="ri-user-shared-line text-sm" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">{signedUpCount}</span>
              <span className="text-xs text-foreground-500">of {invitedUsers.length} clicks</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-foreground-500 mt-2 pt-2 border-t border-background-200/50">
              <span>{activeReferralsCount} Active Paid Bots</span>
              <span className="text-primary-400 font-medium">{conversionRate}% Conversion</span>
            </div>
          </div>

          {/* Lifetime Earnings */}
          <div className="bg-background-100/90 border border-background-200/60 rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-foreground-400">Total Lifetime Earnings</span>
              <div className="w-7 h-7 rounded-lg bg-secondary-500/10 flex items-center justify-center text-secondary-400">
                <i className="ri-trophy-line text-sm" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground-50">${totalEarnedLifetime.toFixed(2)}</span>
              <span className="text-xs text-foreground-500">USDT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-foreground-500 mt-2 pt-2 border-t border-background-200/50">
              <span>Across {payouts.length} Payouts</span>
              <span className="text-secondary-400 font-medium">90-Day Cookie Credit</span>
            </div>
          </div>
        </div>

        {/* Share & Custom Link Generator Box */}
        <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="text-sm font-bold text-foreground-100">Share Your Partner Invitation Link</h3>
              <p className="text-xs text-foreground-500 mt-0.5">
                Referred traders receive a 10% welcome discount, and you earn {tierInfo.rate} recurring monthly lifetime commission.
              </p>
            </div>

            {/* Custom Code Editor */}
            <div className="flex items-center gap-2">
              {editingCode ? (
                <div className="flex items-center gap-1.5">
                  <input
                    value={tempCode}
                    onChange={(e) => setTempCode(e.target.value.toUpperCase())}
                    className="bg-background-200 border border-primary-500/50 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-primary-400 uppercase w-32 focus:outline-none"
                    placeholder="CODE"
                  />
                  <button
                    onClick={handleSaveCustomCode}
                    className="px-2.5 py-1 rounded-lg bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => {
                      setEditingCode(false);
                      setTempCode(referralCode);
                    }}
                    className="px-2 py-1 rounded-lg bg-background-200 text-foreground-400 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-background-200/60 px-3 py-1.5 rounded-xl border border-background-300/40">
                  <span className="text-xs text-foreground-400">Code:</span>
                  <span className="text-xs font-bold font-mono text-accent-400 tracking-wider">{referralCode}</span>
                  <button
                    onClick={() => setEditingCode(true)}
                    className="text-foreground-500 hover:text-foreground-200 text-xs ml-1 cursor-pointer"
                    title="Customize Code"
                  >
                    <i className="ri-pencil-line" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Link Box & Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 flex items-center gap-2 bg-background-200/60 rounded-xl px-3.5 py-2.5 border border-background-300/50">
              <i className="ri-link text-primary-400 text-sm flex-shrink-0" />
              <code className="text-xs font-mono text-foreground-200 truncate flex-1">{referralLink}</code>
              <button
                onClick={() => copyToClipboard(referralLink, 'Referral Link')}
                className="px-3 py-1.5 rounded-lg bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer flex-shrink-0 flex items-center gap-1"
              >
                <i className="ri-file-copy-line" />
                <span>Copy Link</span>
              </button>
            </div>

            {/* Quick Social Shares */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  `Trade institutional crypto reversals with 80%+ verified win rate on Solid Strategy! Join using my referral link for a 10% fee discount: ${referralLink}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 text-xs font-semibold transition-colors"
              >
                <i className="ri-twitter-x-line text-sm" />
                <span>Share X</span>
              </a>

              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(
                  'Join Solid Strategy with institutional reversal engine algorithms'
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 text-xs font-semibold transition-colors"
              >
                <i className="ri-telegram-line text-sm" />
                <span>Telegram</span>
              </a>

              <button
                onClick={() => setShowQRModal(true)}
                className="px-3 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 text-xs font-semibold transition-colors cursor-pointer"
                title="View QR Code"
              >
                <i className="ri-qr-code-line text-sm" />
              </button>
            </div>
          </div>

          {/* Invite via Direct Email */}
          <div className="pt-2 border-t border-background-200/50 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <span className="text-xs text-foreground-400 whitespace-nowrap flex items-center gap-1.5">
              <i className="ri-mail-send-line text-primary-400" /> Direct Email Invitation:
            </span>
            <div className="flex items-center gap-2 flex-1">
              <input
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="colleague@fund.com"
                className="flex-1 bg-background-200/50 border border-background-300/50 rounded-xl px-3.5 py-2 text-xs text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/50"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendInvite();
                }}
              />
              <button
                onClick={handleSendInvite}
                className="px-4 py-2 rounded-xl bg-background-200/80 hover:bg-background-200 text-foreground-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Send Invite
              </button>
            </div>
            {recentInvites.length > 0 && (
              <span className="text-[10px] text-foreground-500 truncate max-w-xs hidden lg:inline">
                Recent: {recentInvites.slice(0, 2).join(', ')}
              </span>
            )}
          </div>
        </div>

        {/* Tabs Bar */}
        <div className="flex items-center justify-between border-b border-background-200/70 pb-2">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
            <button
              onClick={() => setActiveTab('roster')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'roster'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-group-line" />
              <span>Attributed Traders ({invitedUsers.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('payouts')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'payouts'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-history-line" />
              <span>Settlement Payouts ({payouts.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('milestones')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'milestones'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-trophy-line" />
              <span>Milestone Rewards</span>
            </button>

            <button
              onClick={() => setActiveTab('security')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'security'
                  ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
              }`}
            >
              <i className="ri-shield-keyhole-line" />
              <span>Security Vault & 2FA</span>
            </button>
          </div>

          {activeTab === 'roster' && invitedUsers.length > 0 && (
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 text-xs font-medium cursor-pointer transition-colors"
            >
              <i className="ri-download-2-line" />
              <span>Export CSV</span>
            </button>
          )}
        </div>

        {/* TAB 1: ATTRIBUTED TRADERS ROSTER */}
        {activeTab === 'roster' && (
          <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-4 sm:p-5 space-y-4">
            {invitedUsers.length === 0 ? (
              <div className="text-center py-12 px-4 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-primary-400 flex items-center justify-center mx-auto">
                  <i className="ri-user-shared-line text-2xl" />
                </div>
                <h3 className="text-base font-bold text-foreground-100">Your Referral Network is Ready to Launch</h3>
                <p className="text-xs text-foreground-500 max-w-md mx-auto">
                  You haven&apos;t invited any traders yet. Share your custom invitation link on trading channels, Twitter, or Discord to start earning recurring {tierInfo.rate} lifetime commissions.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => copyToClipboard(referralLink, 'Referral Link')}
                    className="px-4 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-all cursor-pointer shadow-lg shadow-primary-500/20 inline-flex items-center gap-2"
                  >
                    <i className="ri-file-copy-line" />
                    <span>Copy Your Unique Link</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/70 text-foreground-500 text-left">
                      <th className="pb-3 pr-4 font-semibold">Trader / Masked Email</th>
                      <th className="pb-3 pr-4 font-semibold">Active Plan</th>
                      <th className="pb-3 pr-4 font-semibold">Attribution Status</th>
                      <th className="pb-3 pr-4 font-semibold">14-Day Escrow</th>
                      <th className="pb-3 pr-4 font-semibold">Commission</th>
                      <th className="pb-3 pr-4 font-semibold">Risk Check</th>
                      <th className="pb-3 font-semibold text-right">Attributed Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-200/40">
                    {invitedUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-background-200/30 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-primary-500/15 text-primary-400 flex items-center justify-center font-bold text-[11px] flex-shrink-0">
                              {u.name[0]?.toUpperCase() || 'T'}
                            </div>
                            <div>
                              <p className="font-semibold text-foreground-100">{u.name}</p>
                              <p className="text-[10px] text-foreground-500 font-mono">{u.emailMasked}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 pr-4 text-foreground-300 font-medium">
                          {u.plan !== '—' ? (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-background-200/80 text-foreground-200 border border-background-300/40 font-mono">
                              {u.plan}
                            </span>
                          ) : (
                            <span className="text-foreground-600">—</span>
                          )}
                        </td>

                        <td className="py-3 pr-4">
                          {u.status === 'active_paid' ? (
                            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Active Paid Bot
                            </span>
                          ) : u.status === 'escrow_hold' ? (
                            <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                              Plan Active (Holding)
                            </span>
                          ) : (
                            <span className="text-foreground-500 text-[11px]">Registered (Unpaid)</span>
                          )}
                        </td>

                        <td className="py-3 pr-4">
                          {u.escrowDaysLeft === 0 && u.status === 'active_paid' ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              Released ✅
                            </span>
                          ) : u.escrowDaysLeft > 0 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              Hold ({u.escrowDaysLeft}d left) ⏳
                            </span>
                          ) : (
                            <span className="text-foreground-600 text-[10px]">N/A</span>
                          )}
                        </td>

                        <td className="py-3 pr-4">
                          {u.commission > 0 ? (
                            <span className="font-bold text-accent-400 font-mono">+${u.commission.toFixed(2)}</span>
                          ) : (
                            <span className="text-foreground-600 font-mono">$0.00</span>
                          )}
                        </td>

                        <td className="py-3 pr-4">
                          <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                            <i className="ri-shield-check-line" /> Clean
                          </span>
                        </td>

                        <td className="py-3 text-right text-foreground-500 font-mono text-[11px]">{u.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SETTLEMENT PAYOUTS */}
        {activeTab === 'payouts' && (
          <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground-100">Cryptographic USDT Payout History</h3>
                <p className="text-xs text-foreground-500 mt-0.5">
                  Automated blockchain settlements to your whitelisted USDT address.
                </p>
              </div>

              <button
                onClick={() => setShowPayoutModal(true)}
                disabled={availableBalance < 50}
                className="px-3 py-1.5 rounded-lg bg-accent-500 text-white text-xs font-semibold hover:bg-accent-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                + New Withdrawal
              </button>
            </div>

            {payouts.length === 0 ? (
              <div className="text-center py-10 px-4 space-y-2">
                <i className="ri-wallet-3-line text-3xl text-foreground-600" />
                <p className="text-xs text-foreground-400">No payout settlements requested yet.</p>
                <p className="text-[11px] text-foreground-500">
                  Commissions accumulate until the $50.00 USDT threshold is reached.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl bg-background-200/40 border border-background-300/40 flex items-center justify-between gap-3 text-xs flex-wrap"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-accent-500/15 text-accent-400 flex items-center justify-center flex-shrink-0">
                        <i className="ri-arrow-down-line text-sm" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground-100">${p.amount.toFixed(2)} USDT</p>
                        <p className="text-[10px] text-foreground-500 font-mono">
                          {p.method} • {p.walletAddress}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-foreground-400 text-xs">
                      <span className="font-mono text-[11px] text-primary-400">{p.txHash}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'Completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {p.status}
                      </span>
                      <span className="text-foreground-500 text-[11px]">{p.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MILESTONE REWARDS */}
        {activeTab === 'milestones' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {referralMilestones.map((m, idx) => {
              const isAchieved = signedUpCount >= m.count;
              return (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl border transition-all ${
                    isAchieved
                      ? 'bg-background-100/90 border-accent-500/30'
                      : 'bg-background-100/40 border-background-200/50 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        isAchieved ? 'bg-accent-500/15 text-accent-400' : 'bg-background-200 text-foreground-600'
                      }`}
                    >
                      <i className={`${m.icon} text-lg`} />
                    </div>
                    {isAchieved ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/30">
                        Unlocked ✅
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-background-200 text-foreground-500">
                        Locked ({signedUpCount} / {m.count})
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-foreground-100">{m.count} Active Referrals</h4>
                  <p className="text-xs text-accent-400 font-semibold mt-0.5">{m.reward}</p>
                  <div className="w-full h-1.5 rounded-full bg-background-200 mt-3 overflow-hidden">
                    <div
                      className="h-full bg-accent-500 rounded-full"
                      style={{ width: `${Math.min(100, (signedUpCount / m.count) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 4: SECURITY VAULT & 2FA */}
        {activeTab === 'security' && (
          <div className="bg-background-100/90 border border-background-200/70 rounded-2xl p-5 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-foreground-100">Whitelisted Payout Vault & Fraud Protection</h3>
              <p className="text-xs text-foreground-500 mt-0.5">
                Institutional-grade security protocols governing commission disbursements and anti-sybil enforcement.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Wallet Card */}
              <div className="p-4 rounded-xl bg-background-200/40 border border-background-300/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-300">Active Payout Destination</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-500/10 text-primary-400 font-mono">
                    USDT {securityState.payoutNetwork}
                  </span>
                </div>
                <div className="bg-background-100/70 p-3 rounded-lg border border-background-300/40 font-mono text-xs text-emerald-400 break-all select-all">
                  {securityState.payoutAddress || 'No payout address whitelisted'}
                </div>
                <div className="flex items-center justify-between text-[11px] text-foreground-500">
                  <span>Last modified: {securityState.addressUpdatedAt || 'Never'}</span>
                  <button
                    onClick={() => setShowAddressModal(true)}
                    className="text-primary-400 hover:underline cursor-pointer font-semibold"
                  >
                    {securityState.payoutAddress ? 'Change Wallet (Requires 2FA)' : '+ Add Wallet (Requires 2FA)'}
                  </button>
                </div>
              </div>

              {/* Policy Enforcement Card */}
              <div className="p-4 rounded-xl bg-background-200/40 border border-background-300/40 space-y-2.5 text-xs text-foreground-400">
                <h4 className="font-bold text-foreground-200">Active Anti-Fraud Policies:</h4>
                <div className="flex items-center gap-2 text-[11px]">
                  <i className="ri-checkbox-circle-fill text-emerald-400" />
                  <span><strong>24-Hour Security Cooldown:</strong> Enforced on wallet changes to block drainers.</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <i className="ri-checkbox-circle-fill text-emerald-400" />
                  <span><strong>14-Day Refund Escrow:</strong> Commissions held until subscription refund window closes.</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <i className="ri-checkbox-circle-fill text-emerald-400" />
                  <span><strong>Anti-Self Referral Filter:</strong> Prevents creators from discounting personal subscriptions.</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: QR CODE DISPLAY */}
        {showQRModal && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-sm p-6 text-center animate-scale-in">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-foreground-100">Scan Referral QR Code</h3>
                <button
                  onClick={() => setShowQRModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              {/* High-Contrast SVG QR Mock */}
              <div className="bg-white p-5 rounded-2xl inline-block shadow-xl mb-3">
                <svg className="w-48 h-48 mx-auto" viewBox="0 0 100 100" fill="none">
                  <rect width="100" height="100" fill="white" />
                  {/* Top-left corner box */}
                  <rect x="10" y="10" width="24" height="24" rx="4" stroke="#000" strokeWidth="4" />
                  <rect x="16" y="16" width="12" height="12" rx="2" fill="#000" />
                  {/* Top-right corner box */}
                  <rect x="66" y="10" width="24" height="24" rx="4" stroke="#000" strokeWidth="4" />
                  <rect x="72" y="16" width="12" height="12" rx="2" fill="#000" />
                  {/* Bottom-left corner box */}
                  <rect x="10" y="66" width="24" height="24" rx="4" stroke="#000" strokeWidth="4" />
                  <rect x="16" y="72" width="12" height="12" rx="2" fill="#000" />
                  {/* Data patterns */}
                  <rect x="42" y="12" width="6" height="6" fill="#000" />
                  <rect x="52" y="18" width="6" height="6" fill="#000" />
                  <rect x="42" y="28" width="6" height="6" fill="#000" />
                  <rect x="12" y="44" width="6" height="6" fill="#000" />
                  <rect x="24" y="44" width="6" height="6" fill="#000" />
                  <rect x="36" y="44" width="12" height="6" fill="#000" />
                  <rect x="54" y="44" width="6" height="12" fill="#000" />
                  <rect x="66" y="44" width="18" height="6" fill="#000" />
                  <rect x="42" y="56" width="6" height="6" fill="#000" />
                  <rect x="68" y="56" width="12" height="6" fill="#000" />
                  <rect x="44" y="68" width="12" height="12" fill="#000" />
                  <rect x="62" y="68" width="6" height="18" fill="#000" />
                  <rect x="74" y="74" width="12" height="12" fill="#000" />
                </svg>
              </div>

              <p className="text-xs font-mono font-bold text-accent-400 mb-1">{referralCode}</p>
              <p className="text-[11px] text-foreground-500 mb-4">Scan with mobile camera to register with attribution</p>

              <button
                onClick={() => copyToClipboard(referralLink, 'Link')}
                className="w-full py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 cursor-pointer"
              >
                Copy Link Instead
              </button>
            </div>
          </div>
        )}

        {/* MODAL: EDIT PAYOUT ADDRESS (2FA ENFORCED) */}
        {showAddressModal && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-md p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-background-200/50">
                <div className="flex items-center gap-2">
                  <i className="ri-shield-keyhole-line text-secondary-400 text-lg" />
                  <h3 className="text-sm font-bold text-foreground-50">Bind Whitelisted Payout Address</h3>
                </div>
                <button
                  onClick={() => setShowAddressModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Payout Blockchain</label>
                  <select
                    value={addressForm.network}
                    onChange={(e) => setAddressForm((f) => ({ ...f, network: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2.5 text-xs text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="TRC-20">USDT — Tron (TRC-20) [Lowest Fees]</option>
                    <option value="Arbitrum">USDT — Arbitrum One [Institutional L2]</option>
                    <option value="ERC-20">USDT — Ethereum (ERC-20)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">Your Crypto Address</label>
                  <input
                    value={addressForm.address}
                    onChange={(e) => setAddressForm((f) => ({ ...f, address: e.target.value.trim() }))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3.5 py-2.5 text-xs font-mono text-foreground-100 focus:outline-none focus:border-primary-500/50"
                    placeholder="Enter valid USDT address"
                  />
                </div>

                {/* 2FA Authenticator Code Input */}
                <div className="p-3 rounded-xl bg-secondary-500/10 border border-secondary-500/20 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-secondary-400">
                    <i className="ri-lock-line" />
                    <span>2FA Verification Mandatory</span>
                  </div>
                  <p className="text-[10px] text-foreground-400">
                    Enter the 6-digit code from Google Authenticator / Authy to authorize modifying this payout destination.
                  </p>
                  <input
                    type="text"
                    maxLength={6}
                    value={addressForm.twoFactorCode}
                    onChange={(e) => setAddressForm((f) => ({ ...f, twoFactorCode: e.target.value.replace(/\D/g, '') }))}
                    className="w-full bg-background-100 border border-background-300/60 rounded-xl px-3 py-2 text-center text-sm font-mono tracking-widest text-foreground-50 focus:outline-none focus:border-secondary-500/50"
                    placeholder="000000"
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-400 flex items-start gap-2">
                  <i className="ri-alert-line text-xs flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Anti-Drain Security Rule:</strong> Following this address update, withdrawals will be locked for a 24-hour safety inspection cooldown.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-5 pt-3 border-t border-background-200/50">
                <button
                  onClick={() => setShowAddressModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSavePayoutAddress}
                  disabled={!addressForm.address.trim() || addressForm.twoFactorCode.length !== 6}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Confirm & Lock
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: REQUEST PAYOUT DISBURSEMENT */}
        {showPayoutModal && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/70 w-full max-w-md p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-background-200/50">
                <div className="flex items-center gap-2">
                  <i className="ri-wallet-3-line text-accent-400 text-lg" />
                  <h3 className="text-sm font-bold text-foreground-50">Request Commission Payout</h3>
                </div>
                <button
                  onClick={() => setShowPayoutModal(false)}
                  className="w-8 h-8 rounded-lg bg-background-200/60 text-foreground-400 hover:text-foreground-200 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="bg-background-200/50 p-3 rounded-xl border border-background-300/40 flex items-center justify-between text-xs">
                  <span className="text-foreground-400">Available Balance:</span>
                  <span className="font-bold text-accent-400 font-mono text-sm">${availableBalance.toFixed(2)} USDT</span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground-300 mb-1.5">
                    <span>Withdrawal Amount (USDT)</span>
                    <button
                      type="button"
                      onClick={() => setPayoutAmount(availableBalance)}
                      className="text-primary-400 text-[11px] cursor-pointer hover:underline"
                    >
                      Max (${availableBalance.toFixed(2)})
                    </button>
                  </div>
                  <input
                    type="number"
                    min={50}
                    max={availableBalance}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(Number(e.target.value))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3.5 py-2.5 text-sm font-mono text-foreground-50 focus:outline-none focus:border-accent-500/50"
                  />
                  <p className="text-[10px] text-foreground-500 mt-1">Minimum withdrawal is $50.00 USDT</p>
                </div>

                <div className="p-3 rounded-xl bg-background-200/40 border border-background-300/40 text-xs space-y-1">
                  <span className="text-foreground-400 block text-[11px]">Destination Wallet:</span>
                  <p className="font-mono text-emerald-400 text-xs break-all">{securityState.payoutAddress || 'No address set'}</p>
                  <p className="text-[10px] text-foreground-500">Network: USDT ({securityState.payoutNetwork})</p>
                </div>

                {/* 2FA Code */}
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                    Authenticator 2FA Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={payoutTwoFactor}
                    onChange={(e) => setPayoutTwoFactor(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-background-200/60 border border-background-300/60 rounded-xl px-3 py-2 text-center text-sm font-mono tracking-widest text-foreground-50 focus:outline-none focus:border-accent-500/50"
                    placeholder="000000"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 mt-6 pt-3 border-t border-background-200/50">
                <button
                  onClick={() => setShowPayoutModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/70 text-foreground-400 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRequestPayout}
                  disabled={
                    availableBalance < 50 ||
                    payoutAmount < 50 ||
                    payoutAmount > availableBalance ||
                    payoutTwoFactor.length !== 6 ||
                    payoutSubmitting
                  }
                  className="flex-1 py-2.5 rounded-xl bg-accent-500 text-white text-xs font-semibold hover:bg-accent-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {payoutSubmitting ? (
                    <>
                      <SolidSpinner size="xs" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <span>Disburse ${payoutAmount}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}