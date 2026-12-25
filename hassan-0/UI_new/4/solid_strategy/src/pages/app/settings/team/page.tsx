import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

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
}

interface ActivityEntry {
  id: number;
  user: string;
  action: string;
  detail: string;
  time: string;
  type: 'trade' | 'config' | 'access' | 'team';
}

const roleColors: Record<string, string> = {
  Owner: 'text-secondary-400 bg-secondary-500/10',
  Admin: 'text-primary-400 bg-primary-500/10',
  Trader: 'text-accent-400 bg-accent-500/10',
  Viewer: 'text-foreground-400 bg-background-300/60',
};

const initialMembers: TeamMember[] = [
  { id: 1, name: 'Alex Martinez', email: 'alex@tradex.ai', role: 'Owner', status: 'active', joined: 'Jan 2024', avatar: 'A', lastActive: 'Active now', botsManaged: 6 },
  { id: 2, name: 'Sarah Chen', email: 'sarah@tradex.ai', role: 'Admin', status: 'active', joined: 'Mar 2024', avatar: 'S', lastActive: '5 min ago', botsManaged: 3 },
  { id: 3, name: 'Mike Johnson', email: 'mike@tradex.ai', role: 'Trader', status: 'active', joined: 'May 2024', avatar: 'M', lastActive: '1 hour ago', botsManaged: 2 },
  { id: 4, name: 'Emma Wilson', email: 'emma@tradex.ai', role: 'Viewer', status: 'pending', joined: '—', avatar: 'E', lastActive: 'Never', botsManaged: 0 },
  { id: 5, name: 'Raj Patel', email: 'raj@tradex.ai', role: 'Trader', status: 'suspended', joined: 'Feb 2024', avatar: 'R', lastActive: '2 weeks ago', botsManaged: 1 },
];

const teamActivity: ActivityEntry[] = [
  { id: 1, user: 'Sarah Chen', action: 'Created new bot', detail: 'BTC Scalper Pro deployed on Binance', time: '10 min ago', type: 'trade' },
  { id: 2, user: 'Mike Johnson', action: 'Modified strategy', detail: 'Updated RSI parameters for ETH Swing', time: '1 hour ago', type: 'config' },
  { id: 3, user: 'Sarah Chen', action: 'Added API key', detail: 'Connected Bybit exchange', time: '3 hours ago', type: 'access' },
  { id: 4, user: 'Alex Martinez', action: 'Invited member', detail: 'Sent invite to emma@tradex.ai (Viewer)', time: '1 day ago', type: 'team' },
  { id: 5, user: 'Mike Johnson', action: 'Executed trade', detail: 'Closed SOL/USDT SHORT +$640', time: '1 day ago', type: 'trade' },
  { id: 6, user: 'Alex Martinez', action: 'Changed permissions', detail: 'Upgraded Mike to Trader role', time: '2 days ago', type: 'team' },
  { id: 7, user: 'Sarah Chen', action: 'Ran backtest', detail: 'Grid Strategy on BTC/USDT (Jan-Jun 2026)', time: '2 days ago', type: 'config' },
];

const permissions = [
  { perm: 'View Dashboard', vals: [true, true, true, true] },
  { perm: 'Execute Trades', vals: [true, true, true, false] },
  { perm: 'Manage Bots', vals: [true, true, true, false] },
  { perm: 'Create Strategies', vals: [true, true, false, false] },
  { perm: 'Run Backtests', vals: [true, true, true, false] },
  { perm: 'Manage API Keys', vals: [true, true, false, false] },
  { perm: 'Access Marketplace', vals: [true, true, true, true] },
  { perm: 'Billing & Payments', vals: [true, false, false, false] },
  { perm: 'Team Management', vals: [true, false, false, false] },
  { perm: 'Audit Log Access', vals: [true, true, false, false] },
];

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [activity] = useState<ActivityEntry[]>(teamActivity);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'Viewer' });
  const [inviteSent, setInviteSent] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [suspendConfirm, setSuspendConfirm] = useState<number | null>(null);
  const [activityFilter, setActivityFilter] = useState<string>('all');

  const handleInvite = () => {
    if (!inviteForm.email.trim()) return;
    const newMember: TeamMember = {
      id: Date.now(),
      name: inviteForm.email.split('@')[0],
      email: inviteForm.email,
      role: inviteForm.role as TeamMember['role'],
      status: 'pending',
      joined: '—',
      avatar: inviteForm.email[0].toUpperCase(),
      lastActive: 'Never',
      botsManaged: 0,
    };
    setMembers((prev) => [...prev, newMember]);
    setInviteSent(true);
    setInviteForm({ email: '', role: 'Viewer' });
    setTimeout(() => {
      setInviteSent(false);
      setShowInvite(false);
    }, 1500);
  };

  const handleRoleChange = (id: number, newRole: TeamMember['role']) => {
    setMembers((prev) => prev.map((m) => m.id === id ? { ...m, role: newRole } : m));
    setEditingMember(null);
  };

  const handleDelete = (id: number) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    setDeleteConfirm(null);
  };

  const handleSuspend = (id: number) => {
    setMembers((prev) => prev.map((m) => m.id === id ? { ...m, status: m.status === 'suspended' ? 'active' : 'suspended' as const } : m));
    setSuspendConfirm(null);
  };

  const filteredActivity = activityFilter === 'all' ? activity : activity.filter((a) => a.type === activityFilter);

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
      <div className="animate-fade-in max-w-3xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Team</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{members.filter((m) => m.status === 'active').length} active · {members.length} total members</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1.5 rounded-lg bg-accent-500/10 text-accent-400 text-[11px] font-semibold">
              {members.filter((m) => m.status !== 'pending').length}/{members.length} seats used
            </span>
            <button onClick={() => setShowInvite(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-user-add-line" />Invite Member
            </button>
          </div>
        </div>

        {/* Members List */}
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.id} className="bg-background-100 rounded-2xl p-4 flex items-center gap-4 group hover:bg-background-200/30 transition-all">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                m.role === 'Owner' ? 'bg-secondary-500/20' : 'bg-primary-500/15'
              }`}>
                <span className={`text-sm font-bold ${m.role === 'Owner' ? 'text-secondary-400' : 'text-primary-400'}`}>{m.avatar}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-foreground-100">{m.name}</p>
                  {m.status === 'pending' && <span className="px-2 py-0.5 rounded-md text-[10px] bg-secondary-500/10 text-secondary-400 font-medium">Pending</span>}
                  {m.status === 'suspended' && <span className="px-2 py-0.5 rounded-md text-[10px] bg-danger-500/10 text-danger-400 font-medium">Suspended</span>}
                </div>
                <div className="flex items-center gap-2 text-xs text-foreground-500 mt-0.5">
                  <span>{m.email}</span>
                  <span className="w-1 h-1 rounded-full bg-foreground-600" />
                  <span>Joined {m.joined}</span>
                  <span className="w-1 h-1 rounded-full bg-foreground-600" />
                  <span>{m.botsManaged} bots</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {m.role !== 'Owner' && (
                  <select
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.id, e.target.value as TeamMember['role'])}
                    className="bg-background-200/60 border border-background-300/30 rounded-lg px-2.5 py-1.5 text-[11px] text-foreground-200 font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Trader">Trader</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                )}
                <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${roleColors[m.role]}`}>
                  {m.role}
                </span>
                {m.role !== 'Owner' && (
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <button onClick={() => setSuspendConfirm(m.id)} className="w-7 h-7 rounded-lg bg-secondary-500/10 flex items-center justify-center hover:bg-secondary-500/20 cursor-pointer">
                      <i className={`text-xs ${m.status === 'suspended' ? 'ri-play-circle-line text-accent-400' : 'ri-pause-circle-line text-secondary-400'}`} />
                    </button>
                    <button onClick={() => setDeleteConfirm(m.id)} className="w-7 h-7 rounded-lg bg-danger-500/10 flex items-center justify-center hover:bg-danger-500/20 cursor-pointer">
                      <i className="ri-delete-bin-line text-danger-400 text-xs" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Permissions Matrix */}
        <div className="bg-background-100 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Role Permissions</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  <th className="pb-2.5 text-left font-medium text-foreground-500 pr-6">Permission</th>
                  {['Owner', 'Admin', 'Trader', 'Viewer'].map((r) => (
                    <th key={r} className="pb-2.5 text-center font-medium text-foreground-500 px-4">{r}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/20">
                {permissions.map((row) => (
                  <tr key={row.perm} className="hover:bg-background-200/20 transition-colors">
                    <td className="py-2.5 pr-6 text-foreground-400">{row.perm}</td>
                    {row.vals.map((v, i) => (
                      <td key={i} className="py-2.5 px-4 text-center">
                        {v ? (
                          <i className="ri-check-line text-accent-400 text-sm" />
                        ) : (
                          <i className="ri-close-line text-foreground-700 text-sm" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Team Activity Log */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground-200">Team Activity</h3>
            <div className="flex items-center gap-1 bg-background-200/60 rounded-lg p-0.5">
              {[
                { key: 'all', label: 'All' },
                { key: 'trade', label: 'Trades' },
                { key: 'config', label: 'Config' },
                { key: 'access', label: 'Access' },
                { key: 'team', label: 'Team' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setActivityFilter(f.key)}
                  className={`px-3 py-1.5 rounded-md text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                    activityFilter === f.key ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            {filteredActivity.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-background-200/30 transition-colors">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${typeBgs[entry.type]}`}>
                  <i className={`text-sm ${typeIcons[entry.type].split(' ')[0]} ${typeIcons[entry.type].split(' ')[1]}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground-200">
                    <span className="font-semibold">{entry.user}</span>
                    {' '}{entry.action}
                  </p>
                  <p className="text-[11px] text-foreground-500 truncate">{entry.detail}</p>
                </div>
                <span className="text-[10px] text-foreground-600 whitespace-nowrap">{entry.time}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Invite Modal */}
        {showInvite && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Invite Team Member</h3>
                <button onClick={() => setShowInvite(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Email Address</label>
                  <input
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                    placeholder="colleague@example.com"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Role</label>
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="Viewer">Viewer — View only</option>
                    <option value="Trader">Trader — Trade & manage bots</option>
                    <option value="Admin">Admin — Full access</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowInvite(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={handleInvite} disabled={!inviteForm.email.trim()} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap">
                  {inviteSent ? <><i className="ri-check-line mr-1" />Invited!</> : 'Send Invitation'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirm Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-user-unfollow-line text-xl text-danger-400" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Remove Member?</h3>
              <p className="text-xs text-foreground-500 mb-5">This action cannot be undone. Their bots will be paused.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => handleDelete(deleteConfirm)} className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Remove</button>
              </div>
            </div>
          </div>
        )}

        {/* Suspend/Activate Modal */}
        {suspendConfirm && (() => {
          const member = members.find((m) => m.id === suspendConfirm);
          const isSuspended = member?.status === 'suspended';
          return (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
              <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 ${isSuspended ? 'bg-accent-500/10' : 'bg-secondary-500/10'}`}>
                  <i className={`text-xl ${isSuspended ? 'ri-play-circle-line text-accent-400' : 'ri-pause-circle-line text-secondary-400'}`} />
                </div>
                <h3 className="text-sm font-bold text-foreground-50 mb-1">{isSuspended ? 'Reactivate Member?' : 'Suspend Member?'}</h3>
                <p className="text-xs text-foreground-500 mb-5">
                  {isSuspended ? 'They will regain access to the workspace.' : 'Their access will be paused. Bots will stop running.'}
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setSuspendConfirm(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                  <button onClick={() => handleSuspend(suspendConfirm)} className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer whitespace-nowrap ${isSuspended ? 'bg-accent-500 hover:bg-accent-600' : 'bg-secondary-500 hover:bg-secondary-600'}`}>
                    {isSuspended ? 'Reactivate' : 'Suspend'}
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