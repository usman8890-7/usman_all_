'use client';

import * as React from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { Bot, Sun, Moon, ArrowRight } from 'lucide-react';
import { Button } from '../components/ui/core';
import { useStore } from '../store/useStore';

interface LandingLayoutProps {
  children: React.ReactNode;
}

export default function LandingLayout({ children }: LandingLayoutProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-bg-base transition-colors duration-300 select-none">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 w-full h-16 border-b border-border-light bg-bg-base/70 backdrop-blur-md flex items-center justify-between px-6 md:px-12">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2.5 group">
          <div className="w-9 h-9 rounded-sm bg-linear-to-tr from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/20 group-hover:scale-105 transition-transform">
            <Bot className="w-5.5 h-5.5 text-white" />
          </div>
          <span className="font-bold text-text-main text-base tracking-wide">Enterprise AI</span>
        </Link>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center space-x-8 text-xs font-semibold text-text-muted">
          <a href="#features" className="hover:text-primary transition-colors">Features</a>
          <a href="#capabilities" className="hover:text-primary transition-colors">AI Engine</a>
          <a href="#workflow" className="hover:text-primary transition-colors">Workflow</a>
          <a href="#pricing" className="hover:text-primary transition-colors">Pricing</a>
          <a href="#faq" className="hover:text-primary transition-colors">FAQs</a>
        </nav>

        {/* Action Controls */}
        <div className="flex items-center space-x-4">
          {mounted && (
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-sm hover:bg-border-light text-text-muted hover:text-text-main transition-colors cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>
          )}

          <Link href="/auth/login" className="hidden sm:inline-block text-xs font-semibold text-text-muted hover:text-text-main transition-colors">
            Sign In
          </Link>

          <Link href="/dashboard">
            <Button size="sm" className="hidden sm:inline-flex space-x-1.5">
              <span>Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Main marketing page body */}
      <main className="flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-border-light bg-bg-surface/50 py-12 px-6 md:px-12 text-slate-500">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Col 1 */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-sm bg-linear-to-tr from-primary to-secondary flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-text-main tracking-wide text-sm">Enterprise AI</span>
            </div>
            <p className="text-xs leading-relaxed text-text-muted max-w-xs">
              Empowering global teams with secure, containerized AI knowledge-graphs, real-time crawler crawlers, and automated fine-tuning queues.
            </p>
          </div>

          {/* Col 2 */}
          <div>
            <h5 className="font-semibold text-text-main text-xs uppercase tracking-wider mb-4">Platform</h5>
            <ul className="space-y-2 text-xs text-text-muted">
              <li><Link href="/dashboard" className="hover:text-primary">Chat Console</Link></li>
              <li><Link href="/dashboard/crawler" className="hover:text-primary">URL Web Crawler</Link></li>
              <li><Link href="/dashboard/training" className="hover:text-primary">Training Queue</Link></li>
              <li><Link href="/dashboard/analytics" className="hover:text-primary">Analytics Engine</Link></li>
            </ul>
          </div>

          {/* Col 3 */}
          <div>
            <h5 className="font-semibold text-text-main text-xs uppercase tracking-wider mb-4">Security & Legal</h5>
            <ul className="space-y-2 text-xs text-text-muted">
              <li><a href="#" className="hover:text-primary">SOC2 Certification</a></li>
              <li><a href="#" className="hover:text-primary">GDPR & HIPAA Compliance</a></li>
              <li><a href="#" className="hover:text-primary">Terms of Service</a></li>
              <li><a href="#" className="hover:text-primary">Privacy Policy</a></li>
            </ul>
          </div>

          {/* Col 4 */}
          <div>
            <h5 className="font-semibold text-text-main text-xs uppercase tracking-wider mb-4">Contact Support</h5>
            <ul className="space-y-2 text-xs text-text-muted">
              <li className="truncate">Email: usmanrauf490@gmail.com</li>
              <li>Phone: +92 315 0708890</li>
              <li>Developer: Usman Rauf</li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto border-t border-border-light mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-text-muted">
          <p>© 2026 Enterprise AI Inc. All rights reserved. Powered by usmanrauf490@gmail.com</p>
          <div className="flex space-x-6 mt-4 sm:mt-0">
            <a href="#" className="hover:text-text-main" aria-label="GitHub">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
