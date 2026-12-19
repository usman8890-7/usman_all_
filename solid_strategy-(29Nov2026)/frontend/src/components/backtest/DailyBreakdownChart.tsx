'use client';

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
} from 'recharts';
import { fmt, colors } from '@/lib/utils';
import { BarChart3 } from 'lucide-react';

interface DailyPnl {
  date: string;
  pnl_usd: number;
  trades: number;
  wins: number;
  losses: number;
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as DailyPnl;
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: 8, padding: '10px 14px', fontSize: 11,
    }}>
      <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{d.date}</div>
      <div style={{ color: colors.pnl(d.pnl_usd), fontWeight: 800, fontSize: 14, fontFamily: 'var(--font-mono)' }}>
        {fmt.usd(d.pnl_usd)}
      </div>
      <div style={{ marginTop: 6, color: 'var(--text-secondary)' }}>
        Trades: {d.trades} &nbsp;|&nbsp;
        <span style={{ color: 'var(--profit)' }}>✓ {d.wins}</span>&nbsp;
        <span style={{ color: 'var(--loss)' }}>✗ {d.losses}</span>
      </div>
    </div>
  );
};

export function DailyBreakdownChart({ dailyData }: { dailyData: DailyPnl[] }) {
  if (!dailyData.length) return null;

  const totalProfit = dailyData.filter((d) => d.pnl_usd > 0).reduce((s, d) => s + d.pnl_usd, 0);
  const totalLoss = dailyData.filter((d) => d.pnl_usd < 0).reduce((s, d) => s + d.pnl_usd, 0);
  const bestDay = dailyData.reduce((b, d) => (d.pnl_usd > b.pnl_usd ? d : b), dailyData[0]);
  const worstDay = dailyData.reduce((w, d) => (d.pnl_usd < w.pnl_usd ? d : w), dailyData[0]);

  return (
    <div className="card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BarChart3 size={14} color="var(--accent)" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>Daily P&L Breakdown (±$)</span>
        </div>
        <div style={{ display: 'flex', gap: 20 }}>
          {[
            { label: 'Best Day', value: fmt.usd(bestDay.pnl_usd), color: 'var(--profit)' },
            { label: 'Worst Day', value: fmt.usd(worstDay.pnl_usd), color: 'var(--loss)' },
            { label: 'Profit Days Total', value: `+$${totalProfit.toFixed(2)}`, color: 'var(--profit)' },
            { label: 'Loss Days Total', value: fmt.usd(totalLoss), color: 'var(--loss)' },
          ].map((s) => (
            <div key={s.label} style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-mono)', color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={dailyData} margin={{ top: 4, right: 4, left: 4, bottom: 4 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border-color)" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
            tickFormatter={(v: string) => v.slice(5)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`}
            axisLine={false}
            tickLine={false}
            width={58}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--accent-dim)' }} />
          <ReferenceLine y={0} stroke="var(--text-muted)" strokeWidth={1.5} />
          <Bar dataKey="pnl_usd" radius={[3, 3, 0, 0]}>
            {dailyData.map((d, i) => (
              <Cell key={i} fill={d.pnl_usd >= 0 ? 'var(--profit)' : 'var(--loss)'} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
