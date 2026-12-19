'use client';

import * as React from 'react';
import { useStore } from '../../store/useStore';
import { Card, Button, Badge } from '../../components/ui/core';
import { 
  MessageSquare, 
  Users, 
  FileText, 
  Percent, 
  TrendingUp, 
  Plus, 
  Upload, 
  Globe, 
  Cpu,
  ArrowRight,
  Clock,
  ExternalLink
} from 'lucide-react';
import Link from 'next/link';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer 
} from 'recharts';

import { useQuery } from '@tanstack/react-query';
import { AnalyticsService } from '../../services/analytics.service';
import { ChatService } from '../../services/chat.service';

const StatCardSkeleton = () => (
  <div className="border border-border-light bg-bg-surface/50 rounded-sm p-4 flex items-center space-x-4 animate-pulse">
    <div className="p-3 bg-border-light rounded-sm w-12 h-12" />
    <div className="flex-1 space-y-2 py-1">
      <div className="h-2 bg-border-light rounded-xs w-1/3" />
      <div className="h-4 bg-border-light rounded-xs w-2/3" />
      <div className="h-2 bg-border-light rounded-xs w-1/2" />
    </div>
  </div>
);

const ChartSkeleton = () => (
  <div className="border border-border-light bg-bg-surface/50 rounded-sm p-5 space-y-4 animate-pulse">
    <div className="flex justify-between items-center pb-2 border-b border-border-light">
      <div className="space-y-1.5 w-1/3">
        <div className="h-3 bg-border-light rounded-xs" />
        <div className="h-2 bg-border-light rounded-xs w-2/3" />
      </div>
      <div className="flex space-x-4 w-1/4">
        <div className="h-2 bg-border-light rounded-xs w-1/2" />
        <div className="h-2 bg-border-light rounded-xs w-1/2" />
      </div>
    </div>
    <div className="h-68 bg-border-light/20 rounded-sm flex items-center justify-center">
      <p className="text-[10px] text-text-muted">Loading chart engine...</p>
    </div>
  </div>
);

export default function DashboardOverview() {
  const { data: stats, isLoading: isLoadingStats } = useQuery({
    queryKey: ['stats'],
    queryFn: () => AnalyticsService.getStats(),
    refetchInterval: 5000 // Poll every 5 seconds for live simulation updates
  });

  const { data: chartData, isLoading: isLoadingChart } = useQuery({
    queryKey: ['chart', '7d'],
    queryFn: () => AnalyticsService.getSeriesData('7d')
  });

  const { data: chatsData, isLoading: isLoadingChats } = useQuery({
    queryKey: ['chats'],
    queryFn: () => ChatService.getChats()
  });

  const recentActivity = [
    { id: 'act-1', type: 'training', text: 'Fine-tune model v1.2 completed', time: '10 mins ago', status: 'success' },
    { id: 'act-2', type: 'crawler', text: 'Scraped 4 pages from docs.enterprise-ai.com', time: '2 hrs ago', status: 'success' },
    { id: 'act-3', type: 'document', text: 'Product_catalog.csv uploaded and chunked', time: '4 hrs ago', status: 'info' },
    { id: 'act-4', type: 'settings', text: 'API Key Revoked (testing-key-01)', time: 'Yesterday', status: 'warning' },
  ];

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-main">Console Overview</h1>
          <p className="text-xs text-text-muted mt-1">Real-time indicators and operational summary of your active AI agents.</p>
        </div>
        <div className="flex space-x-2.5">
          <Link href="/dashboard/chats">
            <Button size="sm" className="space-x-1.5">
              <Plus className="w-4 h-4" />
              <span>New Chat Console</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {isLoadingStats || !stats ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            {/* Messages */}
            <Card hoverEffect className="flex items-center space-x-4">
              <div className="p-3 bg-blue-500/10 rounded-sm text-blue-500">
                <MessageSquare className="w-5.5 h-5.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Total Queries</p>
                <h3 className="text-xl font-bold text-text-main mt-0.5">{stats.messagesCount.toLocaleString()}</h3>
                <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                  +{stats.messagesChange}% since last week
                </span>
              </div>
            </Card>

            {/* Visitors */}
            <Card hoverEffect className="flex items-center space-x-4">
              <div className="p-3 bg-purple-500/10 rounded-sm text-purple-500">
                <Users className="w-5.5 h-5.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Unique Visitors</p>
                <h3 className="text-xl font-bold text-text-main mt-0.5">{stats.visitorsCount.toLocaleString()}</h3>
                <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                  +{stats.visitorsChange}% since last week
                </span>
              </div>
            </Card>

            {/* Documents */}
            <Card hoverEffect className="flex items-center space-x-4">
              <div className="p-3 bg-cyan-500/10 rounded-sm text-cyan-500">
                <FileText className="w-5.5 h-5.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Indexed Files</p>
                <h3 className="text-xl font-bold text-text-main mt-0.5">{stats.docsCount}</h3>
                <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                  +{stats.docsChange}% new sources
                </span>
              </div>
            </Card>

            {/* Accuracy */}
            <Card hoverEffect className="flex items-center space-x-4">
              <div className="p-3 bg-emerald-500/10 rounded-sm text-emerald-500">
                <Percent className="w-5.5 h-5.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">AI Accuracy Rate</p>
                <h3 className="text-xl font-bold text-text-main mt-0.5">{stats.accuracyRate}%</h3>
                <span className="text-[10px] text-emerald-500 font-semibold flex items-center mt-1">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                  +{stats.accuracyChange}% validation boost
                </span>
              </div>
            </Card>
          </>
        )}
      </div>

      {/* Main Charts & Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recharts Analytics Area */}
        {isLoadingChart || !chartData ? (
          <div className="lg:col-span-2">
            <ChartSkeleton />
          </div>
        ) : (
          <Card className="lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-border-light">
              <div>
                <h4 className="font-semibold text-xs text-text-main">Traffic & Queries Trend</h4>
                <p className="text-[10px] text-text-muted mt-0.5">Aggregated metrics over the past 7 days.</p>
              </div>
              <div className="flex space-x-4 text-[10px] font-semibold">
                <span className="flex items-center"><span className="w-2.5 h-2.5 bg-blue-500 rounded-full mr-1.5" /> Messages</span>
                <span className="flex items-center"><span className="w-2.5 h-2.5 bg-purple-500 rounded-full mr-1.5" /> Visitors</span>
              </div>
            </div>

            <div className="h-68 w-full mt-4 text-[10px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorMessages" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" />
                  <YAxis stroke="var(--text-muted)" />
                  <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-light)', color: 'var(--text-main)' }} />
                  <Area type="monotone" dataKey="Messages" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorMessages)" />
                  <Area type="monotone" dataKey="Visitors" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorVisitors)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {/* Quick Actions Panel */}
        <Card className="space-y-4">
          <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Quick Actions</h4>
          <div className="grid grid-cols-1 gap-3.5">
            <Link href="/dashboard/knowledge">
              <button className="w-full flex items-center justify-between p-3 border border-border-light bg-bg-surface hover:bg-bg-base rounded-sm transition-all group text-left cursor-pointer">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-500/10 text-blue-500 rounded-sm"><Plus className="w-4 h-4" /></div>
                  <div>
                    <h5 className="font-semibold text-xs text-text-main group-hover:text-primary transition-colors">Add Article</h5>
                    <p className="text-[10px] text-text-muted mt-0.5">Deploy support guide</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-text-muted group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>

            <Link href="/dashboard/documents">
              <button className="w-full flex items-center justify-between p-3 border border-border-light bg-bg-surface hover:bg-bg-base rounded-sm transition-all group text-left cursor-pointer">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-purple-500/10 text-purple-500 rounded-sm"><Upload className="w-4 h-4" /></div>
                  <div>
                    <h5 className="font-semibold text-xs text-text-main group-hover:text-secondary transition-colors">Upload Manual</h5>
                    <p className="text-[10px] text-text-muted mt-0.5">Parse PDFs & CSVs</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-text-muted group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>

            <Link href="/dashboard/crawler">
              <button className="w-full flex items-center justify-between p-3 border border-border-light bg-bg-surface hover:bg-bg-base rounded-sm transition-all group text-left cursor-pointer">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-cyan-500/10 text-cyan-500 rounded-sm"><Globe className="w-4 h-4" /></div>
                  <div>
                    <h5 className="font-semibold text-xs text-text-main group-hover:text-cyan-500 transition-colors">Crawl Website</h5>
                    <p className="text-[10px] text-text-muted mt-0.5">Index domain URLs</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-text-muted group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>

            <Link href="/dashboard/training">
              <button className="w-full flex items-center justify-between p-3 border border-border-light bg-bg-surface hover:bg-bg-base rounded-sm transition-all group text-left cursor-pointer">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-sm"><Cpu className="w-4 h-4" /></div>
                  <div>
                    <h5 className="font-semibold text-xs text-text-main group-hover:text-emerald-500 transition-colors">Tune Supports</h5>
                    <p className="text-[10px] text-text-muted mt-0.5">Configure GPU training</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-text-muted group-hover:translate-x-1 transition-transform" />
              </button>
            </Link>
          </div>
        </Card>
      </div>

      {/* Bottom Grid: Recent Chats & Activity timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Chats Feed */}
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-border-light">
            <h4 className="font-semibold text-xs text-text-main">Recent Active Chats</h4>
            <Link href="/dashboard/chats" className="text-xs text-primary hover:underline flex items-center space-x-1">
              <span>View all</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-border-light">
            {isLoadingChats ? (
              <div className="py-8 text-center text-xs text-text-muted">Loading active chats...</div>
            ) : !chatsData || chatsData.length === 0 ? (
              <div className="py-8 text-center text-xs text-text-muted">No active chats found.</div>
            ) : (
              chatsData.slice(0, 3).map((chat) => (
                <div key={chat.id} className="py-3 flex justify-between items-center first:pt-0 last:pb-0">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <Link href={`/dashboard/chats?id=${chat.id}`}>
                        <span className="font-semibold text-xs text-text-main hover:text-primary cursor-pointer">
                          {chat.title}
                        </span>
                      </Link>
                      {chat.pinned && <Badge variant="primary" className="py-0 px-1 text-[8px]">Pinned</Badge>}
                      {chat.category && <Badge variant="neutral" className="py-0 px-1 text-[8px]">{chat.category}</Badge>}
                    </div>
                    <p className="text-[10px] text-text-muted max-w-lg truncate">
                      {chat.messages[chat.messages.length - 1]?.content || 'Empty chat session'}
                    </p>
                  </div>
                  <span className="text-[9px] text-text-muted shrink-0 ml-4 flex items-center">
                    <Clock className="w-3 h-3 mr-1" />
                    {chat.updatedAt}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Activity Timeline */}
        <Card className="space-y-4">
          <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Recent Activities</h4>
          <div className="space-y-4">
            {recentActivity.map((act) => (
              <div key={act.id} className="flex items-start space-x-3">
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-text-main leading-relaxed">{act.text}</p>
                  <span className="text-[9px] text-text-muted block mt-0.5">{act.time}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
