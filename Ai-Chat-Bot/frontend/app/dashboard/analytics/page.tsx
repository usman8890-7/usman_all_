'use client';

import * as React from 'react';
import { Card, Button, Badge } from '../../../components/ui/core';
import { 
  TrendingUp, 
  BarChart2, 
  Smile, 
  LineChart as LineIcon, 
  Zap, 
  Filter, 
  Download,
  Calendar
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  BarChart, 
  Bar, 
  LineChart, 
  Line 
} from 'recharts';
import { toast } from 'sonner';
import { cn } from '../../../lib/utils';

export default function AnalyticsDashboard() {
  const [range, setRange] = React.useState<'7d' | '30d' | '90d'>('7d');

  const analyticsData = {
    '7d': [
      { name: 'Mon', Visitors: 1400, Messages: 2400, CSAT: 85, Accuracy: 91 },
      { name: 'Tue', Visitors: 2100, Messages: 3800, CSAT: 88, Accuracy: 93 },
      { name: 'Wed', Visitors: 1800, Messages: 3100, CSAT: 87, Accuracy: 92 },
      { name: 'Thu', Visitors: 2400, Messages: 4800, CSAT: 91, Accuracy: 94 },
      { name: 'Fri', Visitors: 2800, Messages: 5900, CSAT: 92, Accuracy: 95 },
      { name: 'Sat', Visitors: 1900, Messages: 4100, CSAT: 90, Accuracy: 94 },
      { name: 'Sun', Visitors: 2200, Messages: 4900, CSAT: 91, Accuracy: 96 },
    ],
    '30d': [
      { name: 'W1', Visitors: 7200, Messages: 14000, CSAT: 86, Accuracy: 92 },
      { name: 'W2', Visitors: 9100, Messages: 18900, CSAT: 89, Accuracy: 94 },
      { name: 'W3', Visitors: 8500, Messages: 16500, CSAT: 88, Accuracy: 93 },
      { name: 'W4', Visitors: 11000, Messages: 23200, CSAT: 91, Accuracy: 95 },
    ],
    '90d': [
      { name: 'Month 1', Visitors: 24000, Messages: 54000, CSAT: 85, Accuracy: 91 },
      { name: 'Month 2', Visitors: 32000, Messages: 72000, CSAT: 89, Accuracy: 93 },
      { name: 'Month 3', Visitors: 41000, Messages: 95000, CSAT: 91, Accuracy: 95 },
    ],
  };

  const currentData = analyticsData[range];

  const categoryBreakdown = [
    { name: 'Developer APIs', count: 18400, pct: 45, color: 'bg-blue-500' },
    { name: 'General Support', count: 12200, pct: 30, color: 'bg-purple-500' },
    { name: 'Billing/Subscriptions', count: 6100, pct: 15, color: 'bg-cyan-500' },
    { name: 'Integrations Errors', count: 4100, pct: 10, color: 'bg-rose-500' },
  ];

  const handleExport = () => {
    const headers = ['Period/Day', 'Visitors', 'Messages', 'CSAT (%)', 'Accuracy (%)'];
    const rows = currentData.map(item => [
      item.name,
      item.Visitors,
      item.Messages,
      item.CSAT,
      item.Accuracy
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `analytics_data_${range}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Analytics CSV report downloaded successfully!');
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-main">Analytics Dashboard</h1>
          <p className="text-xs text-text-muted mt-1">Review operational accuracy percentages, message queues, and customer satisfaction (CSAT) ratings.</p>
        </div>
        
        {/* Controls Toolbar */}
        <div className="flex items-center space-x-3.5 flex-wrap gap-y-2 shrink-0">
          <div className="inline-flex bg-bg-surface border border-border-light p-1 rounded-sm shadow-xs">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  "px-3 py-1 text-xs font-semibold rounded-xs transition-all uppercase cursor-pointer",
                  range === r ? "bg-primary text-white" : "text-text-muted hover:text-text-main"
                )}
              >
                {r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : '90 Days'}
              </button>
            ))}
          </div>

          <Button size="sm" variant="outline" onClick={handleExport} className="space-x-1.5">
            <Download className="w-4 h-4" />
            <span>Export CSV Data</span>
          </Button>
        </div>
      </div>

      {/* Stats Summary Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card hoverEffect className="flex items-center space-x-4">
          <div className="p-3 bg-blue-500/10 rounded-sm text-blue-500"><BarChart2 className="w-5.5 h-5.5" /></div>
          <div>
            <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Avg Response Time</p>
            <h3 className="text-lg font-bold text-text-main mt-0.5">1.2 seconds</h3>
            <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
              <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
              -0.4s improvement (RAG boost)
            </span>
          </div>
        </Card>

        <Card hoverEffect className="flex items-center space-x-4">
          <div className="p-3 bg-purple-500/10 rounded-sm text-purple-500"><Smile className="w-5.5 h-5.5" /></div>
          <div>
            <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">CSAT Satisfaction</p>
            <h3 className="text-lg font-bold text-text-main mt-0.5">91.4% score</h3>
            <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
              <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
              +2.3% ratings satisfaction
            </span>
          </div>
        </Card>

        <Card hoverEffect className="flex items-center space-x-4">
          <div className="p-3 bg-cyan-500/10 rounded-sm text-cyan-500"><Zap className="w-5.5 h-5.5" /></div>
          <div>
            <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Automation Rate</p>
            <h3 className="text-lg font-bold text-text-main mt-0.5">74.2% resolution</h3>
            <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
              <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
              +5.4% deflection increase
            </span>
          </div>
        </Card>
      </div>

      {/* Recharts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Messages Volume Bar Chart */}
        <Card className="space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-border-light">
            <div>
              <h4 className="font-semibold text-xs text-text-main">Message Volume</h4>
              <p className="text-[10px] text-text-muted mt-0.5">Daily prompt counts processed by compute nodes.</p>
            </div>
            <Badge variant="primary">Queries</Badge>
          </div>
          <div className="h-64 w-full mt-4 text-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={currentData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-light)' }} />
                <Bar dataKey="Messages" fill="#3b82f6" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* CSAT & Accuracy Line Chart */}
        <Card className="space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-border-light">
            <div>
              <h4 className="font-semibold text-xs text-text-main">Accuracy & Satisfaction (CSAT)</h4>
              <p className="text-[10px] text-text-muted mt-0.5">Percentage tracking metrics on RAG queries.</p>
            </div>
            <div className="flex space-x-3 text-[10px] font-semibold">
              <span className="flex items-center"><span className="w-2.5 h-2.5 bg-emerald-500 rounded-full mr-1.5" /> Accuracy</span>
              <span className="flex items-center"><span className="w-2.5 h-2.5 bg-amber-500 rounded-full mr-1.5" /> CSAT</span>
            </div>
          </div>
          <div className="h-64 w-full mt-4 text-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={currentData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" domain={[50, 100]} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-light)' }} />
                <Line type="monotone" dataKey="Accuracy" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="CSAT" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Category breakdown (Progress bar layout) */}
        <Card className="space-y-5">
          <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Query Topic Distribution</h4>
          <div className="space-y-4">
            {categoryBreakdown.map((cat, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-text-main font-semibold">{cat.name}</span>
                  <span className="text-text-muted">{cat.count.toLocaleString()} queries ({cat.pct}%)</span>
                </div>
                <div className="w-full h-2.5 bg-bg-base border border-border-light rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full transition-all", cat.color)} style={{ width: `${cat.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Operational Statistics Card */}
        <Card className="flex flex-col justify-between">
          <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Agent Ingestion Summary</h4>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="p-4 bg-bg-base border border-border-light rounded-sm space-y-1">
              <span className="text-[10px] text-text-muted font-semibold uppercase">API Ingest Total</span>
              <p className="text-lg font-bold text-text-main">4,810 kb</p>
            </div>
            <div className="p-4 bg-bg-base border border-border-light rounded-sm space-y-1">
              <span className="text-[10px] text-text-muted font-semibold uppercase">Vector Ingest Total</span>
              <p className="text-lg font-bold text-text-main">1.2m tokens</p>
            </div>
            <div className="p-4 bg-bg-base border border-border-light rounded-sm space-y-1">
              <span className="text-[10px] text-text-muted font-semibold uppercase">Total GPU Hrs</span>
              <p className="text-lg font-bold text-text-main">482 hours</p>
            </div>
            <div className="p-4 bg-bg-base border border-border-light rounded-sm space-y-1">
              <span className="text-[10px] text-text-muted font-semibold uppercase">Active API keys</span>
              <p className="text-lg font-bold text-text-main text-emerald-500">6 active</p>
            </div>
          </div>
          <p className="text-[10px] text-text-muted leading-relaxed">
            All usage metrics reset dynamically on the first of each month. Data exports compile logs to S3 storage bucket automatically.
          </p>
        </Card>
      </div>
    </div>
  );
}
