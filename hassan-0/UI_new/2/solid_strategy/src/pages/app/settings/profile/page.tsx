import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

export default function ProfilePage() {
  const [name, setName] = useState('Alex Martinez');
  const [email] = useState('alex@tradex.ai');
  const [bio, setBio] = useState('Algorithmic trader with 8+ years experience. Specializing in BTC/ETH systematic strategies.');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">Profile</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Manage your personal information</p>
        </div>

        {/* Avatar */}
        <div className="glass-card p-6 flex items-center gap-6">
          <div className="relative flex-shrink-0">
            <div className="w-20 h-20 rounded-2xl bg-primary-500/20 flex items-center justify-center">
              <span className="text-3xl font-bold text-primary-400">A</span>
            </div>
            <button className="absolute -bottom-1 -right-1 w-7 h-7 rounded-lg bg-primary-500 flex items-center justify-center cursor-pointer hover:bg-primary-600 transition-colors">
              <i className="ri-pencil-line text-white text-xs" />
            </button>
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground-50">{name}</h3>
            <p className="text-sm text-foreground-500">{email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="px-2.5 py-1 text-[11px] font-semibold bg-primary-500/15 text-primary-400 rounded-lg">Pro Plan</span>
              <span className="text-[11px] text-foreground-500">Member since Jan 2024</span>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="text-sm font-semibold text-foreground-200">Personal Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" />
            </div>
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Email</label>
              <input value={email} readOnly className="w-full bg-background-200/30 border border-background-300/30 rounded-xl px-4 py-2.5 text-sm text-foreground-500 cursor-not-allowed" />
            </div>
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Timezone</label>
              <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option>UTC+0</option><option>UTC+5:30</option><option>UTC-5</option><option>UTC+8</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground-400 mb-1.5 block">Currency</label>
              <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                <option>USD</option><option>EUR</option><option>GBP</option><option>BTC</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-foreground-400 mb-1.5 block">Bio</label>
            <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 resize-none focus:outline-none focus:border-primary-500/40" />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button onClick={handleSave} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${saved ? 'bg-accent-500 text-white' : 'bg-primary-500 text-white hover:bg-primary-600'}`}>
              {saved ? <><i className="ri-check-line" />Saved!</> : <><i className="ri-save-line" />Save Changes</>}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Account Statistics</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Trades', value: '954' },
              { label: 'Days Active', value: '284' },
              { label: 'Strategies Created', value: '6' },
              { label: 'Bots Deployed', value: '12' },
            ].map((s) => (
              <div key={s.label} className="bg-background-200/40 rounded-xl p-3 text-center">
                <p className="text-xl font-bold text-foreground-50">{s.value}</p>
                <p className="text-[11px] text-foreground-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}