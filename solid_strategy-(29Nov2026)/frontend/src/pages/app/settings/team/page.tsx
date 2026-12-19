import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useUserPlan } from '@/hooks/useUserPlan';

interface TeamMember {
  id: number;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Trader' | 'Viewer';
  status: 'active' | 'pending' | 'suspended';
  joined: string;
  avatar: string;
  lastActive: string;
  botsManaged: number;
  twoFactor: boolean;
}

interface ActivityEntry {
  id: number;
  user: string;
  action: string;
  detail: string;
  time: string;
  type: 'trade' | 'config' | 'access' | 'team';
}

const STORAGE_KEYS = {
  MEMBERS: 'ss_team_members_v2',
  ACTIVITY: 'ss_team_activity_v2',
};

const roleColors: Record<string, string> = {
  Owner: 'text-secondary-400 bg-secondary-500/10 border-secondary-500/20',
  Admin: 'text-primary-400 bg-primary-500/10 border-primary-500/20',
  Trader: 'text-accent-400 bg-accent-500/10 border-accent-500/20',
  Viewer: 'text-foreground-400 bg-background-300/60 border-background-300/80',
};

const initialTeamActivity: ActivityEntry[] = [
  { id: 1, user: 'Sarah Chen', action: 'Deployed Quant Bot', detail: 'BTC Refined Reversal Engine on Binance', time: '10 min ago', type: 'trade' },
  { id: 2, user: 'Mike Johnson', action: 'Modified Strategy', detail: 'Updated Target R:R to 1:2.15 on ETH 1H', time: '1 hour ago', type: 'config' },
  { id: 3, user: 'Sarah Chen', action: 'Added Exchange API', detail: 'Linked Bybit Institutional Sub-account', time: '3 hours ago', type: 'access' },
  { id: 4, user: 'Hasnain Ali', action: 'Invited Team Member', detail: 'Issued Viewer invitation to emma@solidstrategy.com', time: '1 day ago', type: 'team' },
  { id: 5, user: 'Mike Johnson', action: 'Executed Take Profit', detail: 'Target Hit on SOL/USDT Reversal (+2.15 R)', time: '1 day ago', type: 'trade' },
  { id: 6, user: 'Hasnain Ali', action: 'Updated Role', detail: 'Promoted Mike Johnson to Trader with execution rights', time: '2 days ago', type: 'team' },
  { id: 7, user: 'Sarah Chen', action: 'Ran Native Backtest', detail: '100 Halal Spot Universe backtest cycle validated', time: '2 days ago', type: 'config' },
];

const permissions = [
  { perm: 'View Dashboard & Market Feeds', vals: [true, true, true, true] },
  { perm: 'Execute Live Trades & Limit Orders', vals: [true, true, true, false] },
  { perm: 'Deploy & Manage Automated Bots', vals: [true, true, true, false] },
  { perm: 'Create & Modify Quant Strategies', vals: [true, true, false, false] },
  { perm: 'Run Backtests & Parameter Optimization', vals: [true, true, true, false] },
  { perm: 'Connect Exchange API Keys & Webhooks', vals: [true, true, false, false] },
  { perm: 'Access Reversal Marketplace & Signals', vals: [true, true, true, true] },
  { perm: 'Manage Subscription & Invoices', vals: [true, false, false, false] },
  { perm: 'Invite Members & Modify Roles', vals: [true, false, false, false] },
  { perm: 'View Audit Logs & Compliance Trail', vals: [true, true, false, false] },
];

export default function TeamPage() {
  const { displayName, userEmail, currentPlan } = useUserPlan();

  // Dynamic initial team roster
  const defaultMembers: TeamMember[] = useMemo(() => [
    {
      id: 1,
      name: displayName || 'Hasnain Ali',
      email: userEmail || 'hasnain@solidstrategy.com',
      role: 'Owner',
      status: 'active',
      joined: 'Jan 2024',
      avatar: (displayName || 'Hasnain Ali').slice(0, 1).toUpperCase(),
      lastActive: 'Active now',
      botsManaged: 6,
      twoFactor: true,
    },
    {
      id: 2,
      name: 'Sarah Chen',
      email: 'sarah@solidstrategy.com',
      role: 'Admin',
      status: 'active',
      joined: 'Mar 2024',
      avatar: 'S',
      lastActive: '5 min ago',
      botsManaged: 3,
      twoFactor: true,
    },
    {
      id: 3,
      name: 'Mike Johnson',
      email: 'mike@solidstrategy.com',
      role: 'Trader',
      status: 'active',
      joined: 'May 2024',
      avatar: 'M',
      lastActive: '1 hour ago',
      botsManaged: 2,
      twoFactor: true,
    },
    {
      id: 4,
      name: 'Emma Wilson',
      email: 'emma@solidstrategy.com',
      role: 'Viewer',
      status: 'pending',
      joined: '—',
      avatar: 'E',
      lastActive: 'Never',
      botsManaged: 0,
      twoFactor: false,
    },
    {
      id: 5,
      name: 'Raj Patel',
      email: 'raj@solidstrategy.com',
      role: 'Trader',
      status: 'suspended',
      joined: 'Feb 2024',
      avatar: 'R',
      lastActive: '2 weeks ago',
      botsManaged: 1,
      twoFactor: true,
    },
  ], [displayName, userEmail]);

  // Persisted state
  const [members, setMembers] = useState<TeamMember[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MEMBERS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return defaultMembers;
  });

  const [activity, setActivity] = useState<ActivityEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return initialTeamActivity;
  });

  // Sync owner name/email if user changes profile
  useEffect(() => {
    if (displayName || userEmail) {
      setMembers((prev) =>
        prev.map((m) =>
          m.role === 'Owner'
            ? {
                ...m,
                name: displayName || m.name,
                email: userEmail || m.email,
                avatar: (displayName || m.name).slice(0, 1).toUpperCase(),
              }
            : m
        )
      );
    }
  }, [displayName, userEmail]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [activityFilter, setActivityFilter] = useState<string>('all');

  // Modals & Forms
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', name: '', role: 'Trader' });
  const [generatedInviteLink, setGeneratedInviteLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [suspendConfirm, setSuspendConfirm] = useState<number | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Seat capacity based on plan
  const seatConfig = useMemo(() => {
    switch (currentPlan) {
      case 'enterprise':
        return { total: 20, planLabel: 'Enterprise Plan', canInviteMore: true };
      case 'elite':
        return { total: 10, planLabel: 'Elite Plan', canInviteMore: true };
      case 'business':
        return { total: 5, planLabel: 'Business Plan', canInviteMore: true };
      default:
        return { total: 5, planLabel: 'Business / Pro Workspace', canInviteMore: true };
    }
  }, [currentPlan]);

  const activeSeatsUsed = useMemo(() => {
    return members.filter((m) => m.status !== 'suspended').length;
  }, [members]);

  // Save to localStorage helper
  const persistMembers = (updated: TeamMember[]) => {
    setMembers(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(updated));
    } catch {}
  };

  const persistActivity = (updated: ActivityEntry[]) => {
    setActivity(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVITY, JSON.stringify(updated));
    } catch {}
  };

  // Open Invite Modal with fresh link
  const handleOpenInvite = () => {
    const token = Math.random().toString(36).substring(2, 10);
    setGeneratedInviteLink(`https://solidstrategy.ai/join/team-inv-${token}`);
    setCopiedLink(false);
    setShowInvite(true);
  };

  // Copy shareable invite link
  const handleCopyInviteLink = () => {
    navigator.clipboard?.writeText(generatedInviteLink);
    setCopiedLink(true);
    showToast('Shareable team invitation link copied!');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Submit Invite Member
  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.email.trim()) return;

    const emailTrimmed = inviteForm.email.trim();
    const derivedName = inviteForm.name.trim() || emailTrimmed.split('@')[0];

    const newMember: TeamMember = {
      id: Date.now(),
      name: derivedName,
      email: emailTrimmed,
      role: inviteForm.role as TeamMember['role'],
      status: 'pending',
      joined: '—',
      avatar: derivedName.slice(0, 1).toUpperCase(),
      lastActive: 'Never',
      botsManaged: 0,
      twoFactor: false,
    };

    const updatedMembers = [...members, newMember];
    persistMembers(updatedMembers);

    // Record activity
    const newAct: ActivityEntry = {
      id: Date.now(),
      user: displayName || 'Hasnain Ali',
      action: 'Invited Team Member',
      detail: `Sent ${inviteForm.role} invite to ${emailTrimmed}`,
      time: 'Just now',
      type: 'team',
    };
    persistActivity([newAct, ...activity]);

    setShowInvite(false);
    setInviteForm({ email: '', name: '', role: 'Trader' });
    showToast(`Invitation sent to ${emailTrimmed}!`);
  };

  // Resend Invite
  const handleResendInvite = (member: TeamMember) => {
    showToast(`Invitation email re-sent to ${member.email}!`);
  };

  // Role Change
  const handleRoleChange = (id: number, newRole: TeamMember['role']) => {
    const member = members.find((m) => m.id === id);
    if (!member) return;

    const updated = members.map((m) => (m.id === id ? { ...m, role: newRole } : m));
    persistMembers(updated);

    const newAct: ActivityEntry = {
      id: Date.now(),
      user: displayName || 'Hasnain Ali',
      action: 'Changed Role Permissions',
      detail: `Updated ${member.name}'s role to ${newRole}`,
      time: 'Just now',
      type: 'team',
    };
    persistActivity([newAct, ...activity]);
    showToast(`${member.name}'s role updated to ${newRole}`);
  };

  // Delete Member
  const handleDelete = (id: number) => {
    const member = members.find((m) => m.id === id);
    const updated = members.filter((m) => m.id !== id);
    persistMembers(updated);
    setDeleteConfirm(null);

    if (member) {
      const newAct: ActivityEntry = {
        id: Date.now(),
        user: displayName || 'Hasnain Ali',
        action: 'Removed Team Member',
        detail: `Revoked workspace access for ${member.name}`,
        time: 'Just now',
        type: 'team',
      };
      persistActivity([newAct, ...activity]);
      showToast(`${member.name} removed from workspace.`);
    }
  };

  // Suspend / Reactivate
  const handleSuspend = (id: number) => {
    const member = members.find((m) => m.id === id);
    if (!member) return;

    const willBeSuspended = member.status !== 'suspended';
    const updated = members.map((m) =>
      m.id === id
        ? {
            ...m,
            status: (willBeSuspended ? 'suspended' : 'active') as TeamMember['status'],
          }
        : m
    );
    persistMembers(updated);
    setSuspendConfirm(null);

    const newAct: ActivityEntry = {
      id: Date.now(),
      user: displayName || 'Hasnain Ali',
      action: willBeSuspended ? 'Suspended Team Access' : 'Reactivated Team Access',
      detail: `${willBeSuspended ? 'Paused' : 'Restored'} workspace execution for ${member.name}`,
      time: 'Just now',
      type: 'access',
    };
    persistActivity([newAct, ...activity]);
    showToast(`${member.name} is now ${willBeSuspended ? 'Suspended' : 'Reactivated'}.`);
  };

  // Export Activity Log as CSV
  const handleExportActivityCSV = () => {
    const headers = ['ID', 'User', 'Action', 'Detail', 'Time', 'Event Type'];
    const rows = activity.map((a) => [
      a.id,
      `"${a.user}"`,
      `"${a.action}"`,
      `"${a.detail}"`,
      `"${a.time}"`,
      a.type,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.href = encodedUri;
    link.download = `SolidStrategy_Team_Audit_Trail_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Team Audit Trail CSV exported successfully!');
  };

  // Filtered members list
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const matchesSearch =
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.email.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesRole =
        roleFilter === 'all'
          ? true
          : roleFilter === 'suspended'
          ? m.status === 'suspended'
          : m.role.toLowerCase() === roleFilter.toLowerCase();

      return matchesSearch && matchesRole;
    });
  }, [members, searchQuery, roleFilter]);

  // Filtered activity list
  const filteredActivity = useMemo(() => {
    return activityFilter === 'all' ? activity : activity.filter((a) => a.type === activityFilter);
  }, [activity, activityFilter]);

  const typeIcons: Record<string, string> = {
    trade: 'ri-swap-line text-accent-400',
    config: 'ri-settings-3-line text-primary-400',
    access: 'ri-key-2-line text-secondary-400',
    team: 'ri-group-line text-foreground-400',
  };

  const typeBgs: Record<string, string> = {
    trade: 'bg-accent-500/10',
    config: 'bg-primary-500/10',
    access: 'bg-secondary-500/10',
    team: 'bg-background-200/60',
  };

  return (
    <AppLayout>
      <div className="animate-fade-in w-full space-y-5 sm:space-y-6 pb-16">
        {/* Floating Toast Notification */}
        {toastMessage && (
          <div className="fixed top-5 right-5 z-50 bg-accent-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-accent-500/20 flex items-center gap-2 animate-slide-in">
            <i className="ri-checkbox-circle-fill text-base" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 w-full">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                Team & Institutional Seats
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/20 inline-flex items-center gap-1">
                <i className="ri-team-line text-xs" /> Multi-Seat Governance
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-0.5 sm:mt-1">
              Manage quantitative traders, delegate algorithmic bot execution rights, and enforce 2FA security policies
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <Link
              to="/app/settings/security"
              className="px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold bg-background-200/50 hover:bg-background-200 text-foreground-300 hover:text-foreground-100 transition-colors inline-flex items-center gap-1.5"
            >
              <i className="ri-shield-keyhole-line text-sm text-accent-400" />
              <span>Security Settings</span>
            </Link>

            <button
              onClick={handleOpenInvite}
              className="px-4 sm:px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md shadow-primary-500/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="ri-user-add-line text-sm" />
              <span>Invite Member</span>
            </button>
          </div>
        </div>

        {/* 1. Seat Capacity & Active Team Quotas Hero Banner */}
        <div
          className="relative overflow-hidden rounded-2xl p-5 sm:p-6 border transition-all backdrop-blur-md shadow-sm"
          style={{
            background:
              'linear-gradient(150deg, oklch(var(--primary-500) / 0.08), oklch(var(--secondary-500) / 0.03), oklch(var(--background-100) / 0.95))',
            borderColor: 'oklch(var(--primary-500) / 0.25)',
          }}
        >
          {/* Ambient Lighting Orb */}
          <div
            className="absolute -top-24 -right-24 w-80 h-80 rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(circle, oklch(var(--primary-500) / 0.15), transparent 70%)',
              filter: 'blur(70px)',
            }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex items-center gap-2">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-primary-400">
                  Workspace Allocation
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/25">
                  {seatConfig.planLabel} Active
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground-50 font-mono tracking-tight">
                  {activeSeatsUsed} / {seatConfig.total} Seats
                </h2>
                <span className="text-xs text-foreground-400 font-medium">allocated to quantitative personnel</span>
              </div>

              <p className="text-xs text-foreground-400 leading-relaxed">
                Firm Owner: <strong className="text-foreground-200">{displayName || 'Hasnain Ali'}</strong> ({userEmail || 'hasnain@solidstrategy.com'}). Each seat can independently build, backtest, and deploy algorithmic trading bots under collective risk limits.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={handleOpenInvite}
                className="px-4 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200 border border-background-200/80 text-foreground-100 text-xs font-semibold transition-all inline-flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <i className="ri-link text-sm text-accent-400" />
                <span>Share Join Link</span>
              </button>

              <Link
                to="/app/settings/billing"
                className="px-4 py-2.5 rounded-xl bg-primary-500/15 hover:bg-primary-500/25 text-primary-400 border border-primary-500/30 text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <i className="ri-arrow-up-circle-line text-sm" />
                <span>Upgrade Seats</span>
              </Link>
            </div>
          </div>
        </div>

        {/* 2. Team Members Roster & Search Filters */}
        <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Active Roster & Permissions</h3>
                <span className="px-2 py-0.5 rounded-md bg-background-200/60 text-foreground-400 text-[10px] font-bold">
                  {filteredMembers.length} Members
                </span>
              </div>
              <p className="text-xs text-foreground-400">Granular role delegation and real-time execution governance</p>
            </div>

            {/* Search & Filter Bar */}
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              <div className="relative">
                <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-500 text-xs" />
                <input
                  type="text"
                  placeholder="Search name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-background-200/40 border border-background-200/60 text-xs text-foreground-100 placeholder-foreground-500 outline-none focus:border-primary-500 w-40 sm:w-52 transition-all"
                />
              </div>

              {/* Role Filter Chips */}
              <div className="flex items-center bg-background-200/50 p-1 rounded-xl border border-background-200/80 text-xs">
                {['all', 'Admin', 'Trader', 'Viewer', 'suspended'].map((rf) => (
                  <button
                    key={rf}
                    onClick={() => setRoleFilter(rf)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                      roleFilter === rf
                        ? 'bg-primary-500 text-white shadow-sm'
                        : 'text-foreground-400 hover:text-foreground-200'
                    }`}
                  >
                    {rf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Members Table */}
          <div className="overflow-x-auto rounded-xl border border-background-200/40">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-background-200/30 border-b border-background-200/60 text-foreground-400 font-semibold">
                  <th className="py-3 px-4 text-left">Team Member</th>
                  <th className="py-3 px-4 text-left">Role</th>
                  <th className="py-3 px-4 text-left">2FA Compliance</th>
                  <th className="py-3 px-4 text-left">Bots Managed</th>
                  <th className="py-3 px-4 text-left">Last Active</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-background-200/20 transition-colors group">
                    {/* User info */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                            m.role === 'Owner'
                              ? 'bg-secondary-500/20 text-secondary-400 border border-secondary-500/30'
                              : 'bg-primary-500/15 text-primary-400 border border-primary-500/25'
                          }`}
                        >
                          {m.avatar}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-foreground-100 truncate">{m.name}</span>
                            {m.role === 'Owner' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-secondary-500/15 text-secondary-400 border border-secondary-500/25">
                                You
                              </span>
                            )}
                            {m.status === 'pending' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/25">
                                Pending
                              </span>
                            )}
                            {m.status === 'suspended' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-danger-500/15 text-danger-400 border border-danger-500/25">
                                Suspended
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-foreground-400 truncate">{m.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Role Dropdown / Badge */}
                    <td className="py-3 px-4">
                      {m.role === 'Owner' ? (
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${roleColors[m.role]}`}>
                          Owner
                        </span>
                      ) : (
                        <select
                          value={m.role}
                          onChange={(e) => handleRoleChange(m.id, e.target.value as TeamMember['role'])}
                          className="bg-background-200/60 border border-background-300/40 rounded-lg px-2 py-1 text-[11px] font-semibold text-foreground-200 outline-none focus:border-primary-500 cursor-pointer"
                        >
                          <option value="Admin">Admin</option>
                          <option value="Trader">Trader</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      )}
                    </td>

                    {/* 2FA Compliance */}
                    <td className="py-3 px-4">
                      {m.twoFactor ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-400">
                          <i className="ri-shield-check-fill text-xs" />
                          <span>Enforced 🔒</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                          <i className="ri-time-line text-xs" />
                          <span>Awaiting ⏳</span>
                        </span>
                      )}
                    </td>

                    {/* Bots managed */}
                    <td className="py-3 px-4 font-mono font-medium text-foreground-300">
                      {m.botsManaged > 0 ? `${m.botsManaged} Bots Running` : 'No Active Bots'}
                    </td>

                    {/* Last active */}
                    <td className="py-3 px-4 text-foreground-400 text-[11px]">{m.lastActive}</td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      {m.role !== 'Owner' && (
                        <div className="flex items-center justify-end gap-1.5">
                          {m.status === 'pending' && (
                            <button
                              onClick={() => handleResendInvite(m)}
                              title="Resend invitation email"
                              className="px-2 py-1 rounded-lg bg-primary-500/10 hover:bg-primary-500/20 text-primary-400 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Resend
                            </button>
                          )}

                          <button
                            onClick={() => setSuspendConfirm(m.id)}
                            title={m.status === 'suspended' ? 'Reactivate member' : 'Suspend access'}
                            className="p-1.5 rounded-lg bg-background-200/60 hover:bg-background-200 text-foreground-300 transition-colors cursor-pointer"
                          >
                            <i
                              className={
                                m.status === 'suspended'
                                  ? 'ri-play-circle-line text-accent-400 text-sm'
                                  : 'ri-pause-circle-line text-secondary-400 text-sm'
                              }
                            />
                          </button>

                          <button
                            onClick={() => setDeleteConfirm(m.id)}
                            title="Remove member from firm"
                            className="p-1.5 rounded-lg bg-danger-500/10 hover:bg-danger-500/20 text-danger-400 transition-colors cursor-pointer"
                          >
                            <i className="ri-delete-bin-line text-sm" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Two-Column Grid: Role Permissions Matrix & Team Activity Log */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
          {/* A. Role Permissions Matrix */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-background-200/50 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Role Permissions Matrix</h3>
                <p className="text-xs text-foreground-400">Institutional segregation of duties and access control</p>
              </div>
              <span className="text-[10px] text-accent-400 font-bold bg-accent-500/10 px-2 py-0.5 rounded-md">
                Role-Based RBAC
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-background-200/60 text-foreground-400">
                    <th className="pb-2.5 text-left font-semibold">Permission Action</th>
                    {['Owner', 'Admin', 'Trader', 'Viewer'].map((r) => (
                      <th key={r} className="pb-2.5 text-center font-bold px-3">
                        {r}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-200/20">
                  {permissions.map((row) => (
                    <tr key={row.perm} className="hover:bg-background-200/20 transition-colors">
                      <td className="py-2.5 pr-4 text-foreground-300 font-medium">{row.perm}</td>
                      {row.vals.map((v, i) => (
                        <td key={i} className="py-2.5 px-3 text-center">
                          {v ? (
                            <i className="ri-checkbox-circle-fill text-accent-400 text-sm" />
                          ) : (
                            <i className="ri-close-circle-line text-foreground-600 text-sm opacity-40" />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* B. Team Audit Activity Log with CSV Export */}
          <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-background-200/50 pb-3 flex-wrap gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-foreground-100">Team Audit Activity Trail</h3>
                <p className="text-xs text-foreground-400">Verifiable chronological events by all active operators</p>
              </div>

              <button
                onClick={handleExportActivityCSV}
                className="px-3 py-1.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-200 text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <i className="ri-file-excel-2-line text-sm text-accent-400" />
                <span>Export CSV</span>
              </button>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-1 bg-background-200/50 p-1 rounded-xl text-xs">
              {[
                { key: 'all', label: 'All Events' },
                { key: 'trade', label: 'Trades' },
                { key: 'config', label: 'Configs' },
                { key: 'access', label: 'Access' },
                { key: 'team', label: 'Team' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setActivityFilter(f.key)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    activityFilter === f.key
                      ? 'bg-primary-500 text-white shadow-sm'
                      : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Activity Entries Feed */}
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredActivity.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-background-200/20 hover:bg-background-200/40 border border-background-200/40 transition-colors"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      typeBgs[entry.type]
                    }`}
                  >
                    <i className={`text-sm ${typeIcons[entry.type].split(' ')[0]} ${typeIcons[entry.type].split(' ')[1]}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-foreground-100">
                      <span className="font-bold">{entry.user}</span> · {entry.action}
                    </p>
                    <p className="text-[11px] text-foreground-400 truncate">{entry.detail}</p>
                  </div>
                  <span className="text-[10px] text-foreground-500 font-mono whitespace-nowrap">{entry.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* MODAL 1: Invite Team Member with Shareable Join Link         */}
        {/* ============================================================ */}
        {showInvite && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-md p-6 shadow-2xl animate-scale-in space-y-4">
              <div className="flex items-center justify-between border-b border-background-200/60 pb-3">
                <div className="flex items-center gap-2">
                  <i className="ri-user-add-line text-primary-400 text-lg" />
                  <h3 className="text-base font-bold text-foreground-50">Invite Quantitative Trader</h3>
                </div>
                <button
                  onClick={() => setShowInvite(false)}
                  className="text-foreground-500 hover:text-foreground-200 cursor-pointer"
                >
                  <i className="ri-close-line text-xl" />
                </button>
              </div>

              {/* Shareable Link Box */}
              <div className="p-3.5 rounded-xl bg-background-200/40 border border-background-200/70 space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-primary-400 block">
                  Instant Shareable Join Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedInviteLink}
                    className="flex-1 bg-background-100 border border-background-300/50 rounded-lg px-2.5 py-1.5 text-xs text-foreground-300 font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="px-3 py-1.5 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <p className="text-[10px] text-foreground-500">
                  Anyone with this secure cryptographic token can join your institutional firm workspace.
                </p>
              </div>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-background-200/60"></div>
                <span className="flex-shrink mx-3 text-[10px] font-bold text-foreground-500 uppercase">
                  Or Send Official Email
                </span>
                <div className="flex-grow border-t border-background-200/60"></div>
              </div>

              <form onSubmit={handleInviteSubmit} className="space-y-3.5">
                <div>
                  <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                    Trader Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. David Vance"
                    value={inviteForm.name}
                    onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                    Corporate Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="trader@quantfirm.com"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-foreground-400 uppercase block mb-1">
                    Firm Role Assignment
                  </label>
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-background-200/50 border border-background-200/70 text-xs text-foreground-100 outline-none focus:border-primary-500 cursor-pointer"
                  >
                    <option value="Trader" className="bg-background-100">Trader — Execute Trades & Run Bots</option>
                    <option value="Admin" className="bg-background-100">Admin — Full Strategy & API Access</option>
                    <option value="Viewer" className="bg-background-100">Viewer — Read-Only Dashboard & PnL</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
                  <button
                    type="button"
                    onClick={() => setShowInvite(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:text-foreground-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-md shadow-primary-500/20 cursor-pointer"
                  >
                    Send Invitation
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL 2: Delete Member Confirmation                          */}
        {/* ============================================================ */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-sm p-6 shadow-2xl animate-scale-in text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/15 flex items-center justify-center mx-auto text-danger-400">
                <i className="ri-user-unfollow-line text-2xl" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground-50">Revoke Workspace Seat?</h3>
                <p className="text-xs text-foreground-400 mt-1">
                  This operator will immediately lose access to strategies, API credentials, and active bots.
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-300 text-xs font-semibold hover:bg-background-200 transition-all cursor-pointer"
                >
                  Keep Member
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 py-2.5 rounded-xl bg-danger-500 hover:bg-danger-600 text-white text-xs font-bold transition-all shadow-md shadow-danger-500/20 cursor-pointer"
                >
                  Confirm Revoke
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* MODAL 3: Suspend / Reactivate Confirmation                   */}
        {/* ============================================================ */}
        {suspendConfirm && (() => {
          const member = members.find((m) => m.id === suspendConfirm);
          const isSuspended = member?.status === 'suspended';
          return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-background-100 rounded-2xl border border-background-200/80 w-full max-w-sm p-6 shadow-2xl animate-scale-in text-center space-y-4">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
                    isSuspended ? 'bg-accent-500/15 text-accent-400' : 'bg-secondary-500/15 text-secondary-400'
                  }`}
                >
                  <i className={`text-2xl ${isSuspended ? 'ri-play-circle-line' : 'ri-pause-circle-line'}`} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground-50">
                    {isSuspended ? 'Reactivate Team Operator?' : 'Suspend Team Operator?'}
                  </h3>
                  <p className="text-xs text-foreground-400 mt-1">
                    {isSuspended
                      ? 'Operator will regain active execution rights and live bot management.'
                      : 'Operator access will be frozen temporarily. Active bots will be paused.'}
                  </p>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setSuspendConfirm(null)}
                    className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-300 text-xs font-semibold hover:bg-background-200 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSuspend(suspendConfirm)}
                    className={`flex-1 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md cursor-pointer ${
                      isSuspended
                        ? 'bg-accent-500 hover:bg-accent-600 shadow-accent-500/20'
                        : 'bg-secondary-500 hover:bg-secondary-600 shadow-secondary-500/20'
                    }`}
                  >
                    {isSuspended ? 'Reactivate Access' : 'Suspend Access'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </AppLayout>
  );
}