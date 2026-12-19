'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { 
  Sun, 
  Moon, 
  Bell, 
  Search, 
  Menu, 
  User, 
  LogOut, 
  Settings, 
  CreditCard,
  CheckCircle2,
  FileSpreadsheet,
  AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';
import { toast } from 'sonner';
import Link from 'next/link';
import { useAuth } from '../providers/AuthProvider';
import { NotificationService } from '../services/notification.service';

interface NavbarProps {
  setMobileOpen: (val: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ setMobileOpen }) => {
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const [mounted, setMounted] = React.useState(false);
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [showProfile, setShowProfile] = React.useState(false);
  const [notifications, setNotifications] = React.useState<any[]>([]);

  // Avoid hydration mismatches
  React.useEffect(() => {
    setMounted(true);
    // Fetch notifications
    NotificationService.getNotifications().then(res => {
      setNotifications(res);
    });
  }, []);

  const handleMarkAllRead = async () => {
    const updated = await NotificationService.markAllAsRead();
    setNotifications(updated);
    toast.success('All notifications marked as read.');
  };

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Signed out successfully.');
    } catch (err) {
      toast.error('Failed to sign out.');
    }
  };

  const getNotificationDetails = (type: string) => {
    switch (type) {
      case 'success':
        return { icon: CheckCircle2, color: 'text-emerald-500 bg-emerald-500/10' };
      case 'error':
        return { icon: AlertTriangle, color: 'text-rose-500 bg-rose-500/10' };
      case 'warning':
        return { icon: AlertTriangle, color: 'text-amber-500 bg-amber-500/10' };
      default:
        return { icon: CheckCircle2, color: 'text-blue-500 bg-blue-500/10' };
    }
  };

  return (
    <header className="sticky top-0 z-20 w-full h-16 border-b border-border-light bg-bg-surface/80 backdrop-blur-md flex items-center justify-between px-4">
      {/* Mobile Toggle & Search */}
      <div className="flex items-center space-x-3 flex-1">
        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden p-2 -ml-2 rounded-sm hover:bg-border-light text-text-muted hover:text-text-main transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Search Bar */}
        <div className="hidden sm:flex items-center space-x-2 bg-bg-base border border-border-light px-3 py-1.5 rounded-sm max-w-xs w-full focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
          <Search className="w-4 h-4 text-text-muted" />
          <input
            type="text"
            placeholder="Search dashboard... (Ctrl+K)"
            className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
          />
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[9px] font-semibold text-text-muted bg-bg-surface border border-border-light rounded-sm">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center space-x-2.5">
        {/* Theme Toggle */}
        {mounted && (
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-sm hover:bg-border-light text-text-muted hover:text-text-main transition-colors cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
          </button>
        )}

        {/* Notifications Tray */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfile(false);
            }}
            className="p-2 rounded-sm hover:bg-border-light text-text-muted hover:text-text-main transition-colors relative cursor-pointer"
            aria-label="View notifications"
          >
            <Bell className="w-4.5 h-4.5" />
            {notifications.some(n => !n.read) && (
              <span className="absolute top-1.5 right-1.5 block w-2 h-2 rounded-full bg-rose-500 ring-2 ring-bg-surface" />
            )}
          </button>

          <AnimatePresence>
            {showNotifications && (
              <>
                {/* Backdrop overlay to close */}
                <div className="fixed inset-0 z-10" onClick={() => setShowNotifications(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-80 bg-bg-surface border border-border-light rounded-sm shadow-xl z-20 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-border-light bg-bg-base/40 flex items-center justify-between">
                    <span className="font-semibold text-xs text-text-main">Notifications</span>
                    <button onClick={handleMarkAllRead} className="text-[10px] text-primary hover:underline cursor-pointer">
                      Mark all as read
                    </button>
                  </div>
                  <div className="divide-y divide-border-light max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-text-muted">No notifications</div>
                    ) : (
                      notifications.map((n) => {
                        const details = getNotificationDetails(n.type);
                        const IconComponent = details.icon;
                        return (
                          <div key={n.id} className={cn("p-3.5 hover:bg-bg-base/40 transition-colors flex items-start space-x-3", !n.read && "bg-primary/5")}>
                            <div className={cn("p-1.5 rounded-full shrink-0", details.color)}>
                              <IconComponent className="w-4.5 h-4.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-text-main truncate">{n.title}</p>
                              <p className="text-[10px] text-text-muted mt-0.5 leading-relaxed">{n.message}</p>
                              <span className="text-[9px] text-text-muted block mt-1.5">{n.createdAt}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="p-2.5 border-t border-border-light text-center bg-bg-base/10">
                    <Link 
                      href="/dashboard/settings" 
                      onClick={() => setShowNotifications(false)}
                      className="text-xs text-text-muted hover:text-primary transition-colors inline-block"
                    >
                      Configure Notification Channels
                    </Link>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setShowProfile(!showProfile);
              setShowNotifications(false);
            }}
            className="flex items-center space-x-2 p-1 rounded-sm hover:bg-border-light transition-colors cursor-pointer"
          >
            <div className="w-7.5 h-7.5 rounded-full bg-linear-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs">
              {user?.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'AI'}
            </div>
          </button>

          <AnimatePresence>
            {showProfile && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowProfile(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-56 bg-bg-surface border border-border-light rounded-sm shadow-xl z-20 overflow-hidden"
                >
                  <div className="p-3.5 border-b border-border-light bg-bg-base/30">
                    <p className="text-xs font-semibold text-text-main">{user?.name || 'Guest User'}</p>
                    <p className="text-[10px] text-text-muted truncate mt-0.5">{user?.email || 'guest@company.com'}</p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setShowProfile(false)}
                      className="flex items-center space-x-2 px-3 py-2 text-xs text-text-muted hover:text-text-main hover:bg-bg-base rounded-sm transition-colors"
                    >
                      <User className="w-4 h-4 text-text-muted" />
                      <span>My Profile</span>
                    </Link>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setShowProfile(false)}
                      className="flex items-center space-x-2 px-3 py-2 text-xs text-text-muted hover:text-text-main hover:bg-bg-base rounded-sm transition-colors"
                    >
                      <CreditCard className="w-4 h-4 text-text-muted" />
                      <span>Billing & Usage</span>
                    </Link>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setShowProfile(false)}
                      className="flex items-center space-x-2 px-3 py-2 text-xs text-text-muted hover:text-text-main hover:bg-bg-base rounded-sm transition-colors"
                    >
                      <Settings className="w-4 h-4 text-text-muted" />
                      <span>System Settings</span>
                    </Link>
                  </div>
                  <div className="p-1.5 border-t border-border-light bg-bg-base/10">
                    <button
                      onClick={() => {
                        setShowProfile(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-rose-500 hover:bg-rose-500/10 rounded-sm transition-colors text-left cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};
