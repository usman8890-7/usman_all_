import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const tasks = [
  { id: 1, name: 'Daily Portfolio Rebalance', type: 'Schedule', trigger: 'Every day at 00:00 UTC', action: 'Rebalance to target allocation', status: 'active', lastRun: '6h ago', nextRun: '18h' },
  { id: 2, name: 'BTC Dip Buy', type: 'Condition', trigger: 'BTC drops > 5% in 4h', action: 'Buy $1000 BTC spot', status: 'active', lastRun: 'Never', nextRun: 'On trigger' },
  { id: 3, name: 'Weekly Report Email', type: 'Schedule', trigger: 'Every Monday 08:00 UTC', action: 'Send performance email', status: 'active', lastRun: '2 days ago', nextRun: '5 days' },
  { id: 4, name: 'Emergency Stop All Bots', type: 'Condition', trigger: 'Portfolio drops > 15% in 1D', action: 'Stop all running bots', status: 'active', lastRun: 'Never', nextRun: 'On trigger' },
  { id: 5, name: 'Sync Exchange Balances', type: 'Schedule', trigger: 'Every 5 minutes', action: 'Sync all exchange data', status: 'paused', lastRun: '2h ago', nextRun: 'Paused' },
];

export default function TasksPage() {
  const [items, setItems] = useState(tasks);

  const toggle = (id: number) => setItems((prev) => prev.map((t) => t.id === id ? { ...t, status: t.status === 'active' ? 'paused' : 'active' } : t));

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Automation Tasks</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Scheduled and conditional automation</p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-add-line" />New Task
          </button>
        </div>

        <div className="space-y-3">
          {items.map((task) => (
            <div key={task.id} className="glass-card p-5 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${task.status === 'active' ? 'bg-primary-500/15' : 'bg-background-200/60'}`}>
                <i className={`${task.type === 'Schedule' ? 'ri-calendar-line' : 'ri-flashlight-line'} ${task.status === 'active' ? 'text-primary-400' : 'text-foreground-600'} text-lg`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-foreground-100">{task.name}</h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{task.type}</span>
                </div>
                <p className="text-xs text-foreground-500 mb-1">Trigger: {task.trigger}</p>
                <p className="text-xs text-foreground-500">Action: {task.action}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-foreground-600">
                  <span>Last run: {task.lastRun}</span>
                  <span>Next: {task.nextRun}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={() => toggle(task.id)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${task.status === 'active' ? 'bg-primary-500' : 'bg-background-300'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${task.status === 'active' ? 'left-5' : 'left-0.5'}`} />
                </button>
                <button className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 cursor-pointer"><i className="ri-edit-line text-foreground-400 text-sm" /></button>
                <button className="w-8 h-8 rounded-lg bg-danger-500/10 flex items-center justify-center hover:bg-danger-500/20 cursor-pointer"><i className="ri-delete-bin-line text-danger-400 text-sm" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}