'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  MessageSquare, 
  Database, 
  HelpCircle, 
  Globe, 
  FileText, 
  Cpu, 
  BarChart3, 
  Settings, 
  Menu, 
  ChevronLeft, 
  ChevronRight,
  Bot,
  Radio,
  Headphones,
  Server
} from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

import { useAuth } from '../providers/AuthProvider';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (val: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (val: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen
}) => {
  const pathname = usePathname();
  const { user } = useAuth();

  const navItems = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Chats', href: '/dashboard/chats', icon: MessageSquare },
    { name: 'Live Chat Support', href: '/dashboard/livechat', icon: Headphones },
    { name: 'Omnichannel Gateway', href: '/dashboard/channels', icon: Radio },
    { name: 'Knowledge Base', href: '/dashboard/knowledge', icon: Database },
    { name: 'FAQs', href: '/dashboard/faq', icon: HelpCircle },
    { name: 'Documents', href: '/dashboard/documents', icon: FileText },
    ...(user?.role !== 'agent' ? [
      { name: 'Agent Platform', href: '/dashboard/agents', icon: Bot },
      { name: 'Website Crawler', href: '/dashboard/crawler', icon: Globe },
      { name: 'Training Center', href: '/dashboard/training', icon: Cpu },
      { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
      { name: 'DevOps Control', href: '/dashboard/admin', icon: Server },
      { name: 'Settings', href: '/dashboard/settings', icon: Settings },
    ] : []),
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-bg-sidebar text-slate-300 border-r border-slate-800">
      {/* Branding Logo */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-slate-800">
        <Link href="/" className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-sm bg-linear-to-tr from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/20">
            <Bot className="w-5 h-5 text-white" />
          </div>
          {(!collapsed || mobileOpen) && (
            <motion.span 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="font-bold text-white tracking-wide text-sm"
            >
              Enterprise AI
            </motion.span>
          )}
        </Link>

        {/* Collapse button on desktop */}
        {!mobileOpen && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex p-1 rounded-sm bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}

        {/* Close button on mobile */}
        {mobileOpen && (
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 rounded-sm bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={() => mobileOpen && setMobileOpen(false)}
              className={cn(
                "flex items-center space-x-3 px-3 py-2.5 rounded-sm text-sm font-medium transition-all group relative",
                isActive 
                  ? "bg-primary text-white shadow-md shadow-primary/10" 
                  : "hover:bg-slate-800/60 hover:text-white"
              )}
            >
              <item.icon className={cn("w-4.5 h-4.5 shrink-0", isActive ? "text-white" : "text-slate-400 group-hover:text-white")} />
              {(!collapsed || mobileOpen) && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  {item.name}
                </motion.span>
              )}
              
              {/* Tooltip when collapsed */}
              {collapsed && !mobileOpen && (
                <div className="absolute left-full ml-3 px-2.5 py-1 text-xs text-white bg-slate-950 border border-slate-850 rounded-sm opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 whitespace-nowrap shadow-md">
                  {item.name}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800 flex items-center space-x-3">
        <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center font-bold text-white text-xs">
          {user?.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'AI'}
        </div>
        {(!collapsed || mobileOpen) && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 min-w-0"
          >
            <p className="text-xs font-semibold text-white truncate">{user?.name || 'Guest User'}</p>
            <p className="text-[10px] text-slate-500 truncate">{user?.email || 'guest@company.com'}</p>
          </motion.div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside 
        className={cn(
          "hidden md:block shrink-0 h-screen sticky top-0 transition-all duration-300 z-30",
          collapsed ? "w-16" : "w-60"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden flex">
            {/* Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-64 max-w-sm h-full z-10"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
