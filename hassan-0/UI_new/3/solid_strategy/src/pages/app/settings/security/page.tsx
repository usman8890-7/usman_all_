import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface WhitelistAddress {
  id: number;
  coin: string;
  network: string;
  address: string;
  label: string;
  addedAt: string;
  verified: boolean;
}

interface DeviceSession {
  id: number;
  device: string;
  browser: string;
  ip: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

interface LoginEntry {
  id: number;
  time: string;
  ip: string;
  location: string;
  device: string;
  status: 'success' | 'failed';
}

const initialWhitelist: WhitelistAddress[] = [
  { id: 1, coin: 'BTC', network: 'Bitcoin', address: 'bc1qar0srrr7x...4w9p8x2j5n', label: 'Cold Wallet', addedAt: 'Mar 15, 2026', verified: true },
  { id: 2, coin: 'ETH', network: 'ERC-20', address: '0x742d35Cc66...9AeB4c3f2D1', label: 'Hardware Wallet', addedAt: 'Apr 2, 2026', verified: true },
  { id: 3, coin: 'USDT', network: 'TRC-20', address: 'TXfBk3n8pQ...mZ2rL9wV5s', label: 'Hot Wallet', addedAt: 'Jun 10, 2026', verified: false },
];

const deviceSessions: DeviceSession[] = [
  { id: 1, device: 'MacBook Pro 16"', browser: 'Chrome 126', ip: '192.168.1.1', location: 'New York, US', lastActive: 'Active now', isCurrent: true },
  { id: 2, device: 'iPhone 15 Pro', browser: 'Safari Mobile', ip: '10.0.0.2', location: 'New York, US', lastActive: '2 hours ago', isCurrent: false },
  { id: 3, device: 'Windows Desktop', browser: 'Firefox 128', ip: '203.0.113.5', location: 'London, UK', lastActive: '3 days ago', isCurrent: false },
  { id: 4, device: 'iPad Air', browser: 'Safari', ip: '198.51.100.8', location: 'Singapore, SG', lastActive: '1 week ago', isCurrent: false },
];

const loginHistory: LoginEntry[] = [
  { id: 1, time: 'Today, 14:32', ip: '192.168.1.1', location: 'New York, US', device: 'Chrome on macOS', status: 'success' },
  { id: 2, time: 'Today, 09:15', ip: '10.0.0.2', location: 'New York, US', device: 'Mobile App (iOS)', status: 'success' },
  { id: 3, time: 'Yesterday, 23:44', ip: '192.168.1.1', location: 'New York, US', device: 'Chrome on macOS', status: 'success' },
  { id: 4, time: 'Yesterday, 18:02', ip: '45.33.32.156', location: 'Moscow, RU', device: 'Chrome on Windows', status: 'failed' },
  { id: 5, time: 'Jul 28, 11:30', ip: '192.168.1.1', location: 'New York, US', device: 'Chrome on macOS', status: 'success' },
  { id: 6, time: 'Jul 28, 03:12', ip: '91.198.174.192', location: 'Amsterdam, NL', device: 'Firefox on Linux', status: 'failed' },
  { id: 7, time: 'Jul 27, 16:45', ip: '192.168.1.1', location: 'New York, US', device: 'Chrome on macOS', status: 'success' },
];

export default function SecurityPage() {
  const [twoFAEnabled, setTwoFAEnabled] = useState(true);
  const [whitelistEnabled, setWhitelistEnabled] = useState(true);
  const [antiPhishingCode, setAntiPhishingCode] = useState('DEFI•SECURE•X9');
  const [editingCode, setEditingCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [addresses, setAddresses] = useState<WhitelistAddress[]>(initialWhitelist);
  const [sessions, setSessions] = useState<DeviceSession[]>(deviceSessions);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: '', newPass: '', confirm: '' });
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [securityScore, setSecurityScore] = useState(85);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [newAddress, setNewAddress] = useState({ coin: 'BTC', network: 'Bitcoin', address: '', label: '' });
  const [revokeConfirmId, setRevokeConfirmId] = useState<number | null>(null);

  const handlePasswordChange = () => {
    if (!passwordForm.current || !passwordForm.newPass || passwordForm.newPass !== passwordForm.confirm) return;
    setPasswordSaved(true);
    setTimeout(() => {
      setPasswordSaved(false);
      setShowPasswordChange(false);
      setPasswordForm({ current: '', newPass: '', confirm: '' });
    }, 1500);
  };

  const handleSaveCode = () => {
    if (codeInput.trim().length < 4) return;
    setAntiPhishingCode(codeInput);
    setEditingCode(false);
    setCodeInput('');
  };

  const handleAddAddress = () => {
    if (!newAddress.address.trim() || !newAddress.label.trim()) return;
    const addr: WhitelistAddress = {
      id: Date.now(),
      coin: newAddress.coin,
      network: newAddress.network,
      address: newAddress.address,
      label: newAddress.label,
      addedAt: 'Just now',
      verified: false,
    };
    setAddresses((prev) => [addr, ...prev]);
    setNewAddress({ coin: 'BTC', network: 'Bitcoin', address: '', label: '' });
    setShowAddAddress(false);
    setSecurityScore((s) => Math.min(100, s + 2));
  };

  const handleDeleteAddress = (id: number) => {
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    setDeleteConfirmId(null);
  };

  const handleRevokeSession = (id: number) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    setRevokeConfirmId(null);
    setSecurityScore((s) => Math.min(100, s + 1));
  };

  const toggleWhitelist = () => {
    setWhitelistEnabled(!whitelistEnabled);
    setSecurityScore((s) => (whitelistEnabled ? s - 15 : s + 15));
  };

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-2xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">Security</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Manage account security, sessions & device access</p>
        </div>

        {/* Security Score */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Security Score</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">Your account protection level</p>
            </div>
            <span className={`text-2xl font-bold ${securityScore >= 80 ? 'text-accent-400' : securityScore >= 50 ? 'text-secondary-400' : 'text-danger-400'}`}>
              {securityScore}/100
            </span>
          </div>
          <div className="h-2 rounded-full bg-background-200 overflow-hidden mb-2">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${securityScore}%`,
                background: `linear-gradient(to right, oklch(var(--accent-500) / 0.6), oklch(var(--accent-500)), oklch(var(--primary-500)))`
              }}
            />
          </div>
          <p className="text-xs text-foreground-500">
            {securityScore >= 80 ? 'Excellent — your account is well protected'
              : securityScore >= 50 ? 'Good — a few recommendations to improve'
              : 'Needs attention — review the recommendations below'}
          </p>
        </div>

        {/* Anti-Phishing Code */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Anti-Phishing Code</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">This code appears in all our emails — verify it to avoid phishing</p>
            </div>
          </div>
          {!editingCode ? (
            <div className="flex items-center justify-between p-4 bg-background-200/40 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center">
                  <i className="ri-shield-keyhole-line text-primary-400 text-lg" />
                </div>
                <div>
                  <p className="text-sm font-bold text-primary-400 tracking-wider">{antiPhishingCode}</p>
                  <p className="text-[10px] text-foreground-500">Look for this code in all official DeFiBotX emails</p>
                </div>
              </div>
              <button
                onClick={() => setEditingCode(true)}
                className="px-3 py-1.5 rounded-lg bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="space-y-3 animate-scale-in">
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter new anti-phishing code (min 4 chars)"
                className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
              />
              <div className="flex gap-2">
                <button onClick={() => { setEditingCode(false); setCodeInput(''); }} className="flex-1 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={handleSaveCode} className="flex-1 py-2 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">Save Code</button>
              </div>
            </div>
          )}
        </div>

        {/* Two-Factor Auth */}
        <div className="bg-background-100 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-3">Two-Factor Authentication</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 bg-background-200/40 rounded-xl">
              <div className="flex items-center gap-3">
                <i className="ri-smartphone-line text-xl text-primary-400" />
                <div>
                  <p className="text-sm font-semibold text-foreground-100">Authenticator App</p>
                  <p className="text-xs text-foreground-500">Google Authenticator / Authy / 1Password</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-xs font-semibold ${twoFAEnabled ? 'text-accent-400' : 'text-foreground-500'}`}>
                  {twoFAEnabled ? 'Enabled' : 'Disabled'}
                </span>
                <button onClick={() => setTwoFAEnabled(!twoFAEnabled)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${twoFAEnabled ? 'bg-primary-500' : 'bg-background-300'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${twoFAEnabled ? 'left-5' : 'left-0.5'}`} />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-background-200/40 rounded-xl opacity-50">
              <div className="flex items-center gap-3">
                <i className="ri-key-2-line text-xl text-foreground-400" />
                <div>
                  <p className="text-sm font-semibold text-foreground-100">Security Key (YubiKey)</p>
                  <p className="text-xs text-foreground-500">Hardware security key — coming soon</p>
                </div>
              </div>
              <span className="text-xs text-foreground-500">Soon</span>
            </div>
          </div>
        </div>

        {/* Withdrawal Address Whitelist */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Withdrawal Address Whitelist</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">Only whitelisted addresses can receive withdrawals</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-semibold ${whitelistEnabled ? 'text-accent-400' : 'text-foreground-500'}`}>
                {whitelistEnabled ? 'Active' : 'Inactive'}
              </span>
              <button onClick={toggleWhitelist} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${whitelistEnabled ? 'bg-primary-500' : 'bg-background-300'}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${whitelistEnabled ? 'left-5' : 'left-0.5'}`} />
              </button>
            </div>
          </div>

          {whitelistEnabled && (
            <>
              <div className="space-y-2 mb-3">
                {addresses.map((addr) => (
                  <div key={addr.id} className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl group hover:bg-background-200/60 transition-all">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                        <span className="text-[10px] font-bold text-primary-400">{addr.coin}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-foreground-100">{addr.label}</p>
                          {addr.verified && <i className="ri-verified-badge-fill text-accent-400 text-xs" />}
                        </div>
                        <p className="text-[10px] text-foreground-500 truncate">{addr.address}</p>
                        <p className="text-[9px] text-foreground-600">{addr.network} · Added {addr.addedAt}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setDeleteConfirmId(addr.id)}
                      className="w-7 h-7 rounded-lg bg-danger-500/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                    >
                      <i className="ri-delete-bin-line text-danger-400 text-xs" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() => setShowAddAddress(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-500/10 text-primary-400 text-xs font-semibold hover:bg-primary-500/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-add-line" />Add Address
              </button>
            </>
          )}
        </div>

        {/* Change Password */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Password</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">Last changed 45 days ago</p>
            </div>
            <button
              onClick={() => setShowPasswordChange(!showPasswordChange)}
              className="px-4 py-2 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              {showPasswordChange ? 'Cancel' : 'Change Password'}
            </button>
          </div>
          {showPasswordChange && (
            <div className="space-y-3 animate-scale-in pt-2">
              <div>
                <label className="text-[11px] text-foreground-500 mb-1.5 block">Current Password</label>
                <input
                  type="password"
                  value={passwordForm.current}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, current: e.target.value }))}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                />
              </div>
              <div>
                <label className="text-[11px] text-foreground-500 mb-1.5 block">New Password</label>
                <input
                  type="password"
                  value={passwordForm.newPass}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, newPass: e.target.value }))}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                />
                <p className="text-[9px] text-foreground-600 mt-1">Min 12 chars, include uppercase, number & special character</p>
              </div>
              <div>
                <label className="text-[11px] text-foreground-500 mb-1.5 block">Confirm New Password</label>
                <input
                  type="password"
                  value={passwordForm.confirm}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, confirm: e.target.value }))}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                />
              </div>
              <button
                onClick={handlePasswordChange}
                disabled={!passwordForm.current || !passwordForm.newPass || passwordForm.newPass !== passwordForm.confirm}
                className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  passwordSaved
                    ? 'bg-accent-500 text-white'
                    : 'bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                {passwordSaved ? <><i className="ri-check-line mr-1.5" />Updated!</> : 'Update Password'}
              </button>
            </div>
          )}
        </div>

        {/* Active Sessions */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Active Sessions</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">{sessions.length} devices connected</p>
            </div>
            <button
              onClick={() => setSessions((prev) => prev.filter((s) => s.isCurrent))}
              className="text-xs text-danger-400 hover:text-danger-300 transition-colors cursor-pointer"
            >
              Revoke All Others
            </button>
          </div>
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 bg-background-200/40 rounded-xl group">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${s.isCurrent ? 'bg-accent-500/15' : 'bg-background-200/60'}`}>
                    <i className={`${s.device.includes('iPhone') || s.device.includes('iPad') ? 'ri-smartphone-line' : 'ri-computer-line'} text-lg ${s.isCurrent ? 'text-accent-400' : 'text-foreground-400'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-foreground-200">{s.device}</p>
                      {s.isCurrent && <span className="px-2 py-0.5 rounded-md text-[10px] bg-accent-500/10 text-accent-400 font-semibold">Current</span>}
                    </div>
                    <p className="text-[11px] text-foreground-500">{s.browser} · {s.ip} · {s.location}</p>
                    <p className="text-[10px] text-foreground-600">{s.lastActive}</p>
                  </div>
                </div>
                {!s.isCurrent && (
                  <button
                    onClick={() => setRevokeConfirmId(s.id)}
                    className="px-3 py-1.5 rounded-lg bg-danger-500/10 text-danger-400 text-xs font-medium hover:bg-danger-500/20 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer whitespace-nowrap"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Login History */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Login History</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">Recent account access attempts</p>
            </div>
            <span className="text-[10px] text-foreground-500">Last 7 days</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/40">
                  <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Time</th>
                  <th className="pb-2 text-left font-medium text-foreground-500 pr-4">IP</th>
                  <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Location</th>
                  <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Device</th>
                  <th className="pb-2 text-left font-medium text-foreground-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/20">
                {loginHistory.map((entry) => (
                  <tr key={entry.id} className="hover:bg-background-200/20 transition-colors">
                    <td className="py-2.5 pr-4 text-foreground-400 whitespace-nowrap">{entry.time}</td>
                    <td className="py-2.5 pr-4 font-mono text-foreground-500 whitespace-nowrap">{entry.ip}</td>
                    <td className="py-2.5 pr-4 text-foreground-500">{entry.location}</td>
                    <td className="py-2.5 pr-4 text-foreground-500">{entry.device}</td>
                    <td className="py-2.5">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        entry.status === 'success' ? 'bg-accent-500/10 text-accent-400' : 'bg-danger-500/10 text-danger-400'
                      }`}>
                        {entry.status === 'success' ? 'Success' : 'Failed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Address Modal */}
        {showAddAddress && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Add Whitelist Address</h3>
                <button onClick={() => setShowAddAddress(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-foreground-500 mb-1.5 block">Coin</label>
                    <select value={newAddress.coin} onChange={(e) => setNewAddress((a) => ({ ...a, coin: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                      <option>BTC</option><option>ETH</option><option>USDT</option><option>USDC</option><option>SOL</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-foreground-500 mb-1.5 block">Network</label>
                    <select value={newAddress.network} onChange={(e) => setNewAddress((a) => ({ ...a, network: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                      <option>Bitcoin</option><option>ERC-20</option><option>TRC-20</option><option>BEP-20</option><option>Solana</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Wallet Address</label>
                  <input value={newAddress.address} onChange={(e) => setNewAddress((a) => ({ ...a, address: e.target.value }))} placeholder="Enter wallet address" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" />
                </div>
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Label</label>
                  <input value={newAddress.label} onChange={(e) => setNewAddress((a) => ({ ...a, label: e.target.value }))} placeholder="e.g., Cold Wallet, Hardware" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" />
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowAddAddress(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={handleAddAddress} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">Add Address</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Address Confirm */}
        {deleteConfirmId && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-delete-bin-line text-xl text-danger-400" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Remove Address?</h3>
              <p className="text-xs text-foreground-500 mb-5">Withdrawals to this address will no longer be allowed.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteConfirmId(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => handleDeleteAddress(deleteConfirmId)} className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Remove</button>
              </div>
            </div>
          </div>
        )}

        {/* Revoke Session Confirm */}
        {revokeConfirmId && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-secondary-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-logout-box-line text-xl text-secondary-400" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Revoke Session?</h3>
              <p className="text-xs text-foreground-500 mb-5">This device will be logged out immediately.</p>
              <div className="flex gap-3">
                <button onClick={() => setRevokeConfirmId(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => handleRevokeSession(revokeConfirmId)} className="flex-1 py-2.5 rounded-xl bg-secondary-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Revoke</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}