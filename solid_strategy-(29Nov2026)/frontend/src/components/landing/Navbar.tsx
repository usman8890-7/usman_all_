import { useRef, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import { useTheme, ThemeMode } from '@/hooks/useTheme';

const navItems = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#workflow' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Support', href: '/support', isRoute: true },
];

const themeIcons: { id: ThemeMode; icon: string; title: string }[] = [
  { id: 'amoled', icon: 'ri-contrast-line', title: 'AMOLED' },
  { id: 'dark', icon: 'ri-moon-line', title: 'Dark' },
  { id: 'light', icon: 'ri-sun-line', title: 'Light' },
];

import { useUserPlan, getUserPlanState } from '@/hooks/useUserPlan';

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { isLoggedIn } = useUserPlan();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 h-18 transition-all duration-300"
      style={{
        background: scrolled || mobileOpen ? 'oklch(var(--background-50) / 0.9)' : 'transparent',
        backdropFilter: scrolled || mobileOpen ? 'blur(24px)' : 'none',
        WebkitBackdropFilter: scrolled || mobileOpen ? 'blur(24px)' : 'none',
        borderBottom: scrolled || mobileOpen ? '1px solid oklch(var(--background-200) / 0.4)' : '1px solid transparent',
      }}
    >
      <div className="max-w-[1440px] mx-auto h-full flex items-center justify-between px-6 md:px-12 lg:px-16">
        {/* Logo */}
        <Logo size="md" />

        {/* Center nav — desktop */}
        <div className="hidden md:flex items-center gap-4 lg:gap-8">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.isRoute ? item.href : `/${item.href}`}
              onClick={(e) => {
                if (!item.isRoute && window.location.pathname === '/') {
                  e.preventDefault();
                  const el = document.querySelector(item.href);
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="text-base font-medium transition-colors duration-200 whitespace-nowrap cursor-pointer"
              style={{ color: 'oklch(var(--foreground-400))' }}
              onMouseEnter={(e) => { (e.target as HTMLElement).style.color = 'oklch(var(--foreground-100))'; }}
              onMouseLeave={(e) => { (e.target as HTMLElement).style.color = 'oklch(var(--foreground-400))'; }}
            >
              {item.label}
            </Link>
          ))}
        </div>

        {/* Right actions — desktop */}
        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-background-200/60 border border-background-300/30">
            {themeIcons.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setTheme(opt.id)}
                title={opt.title}
                className={`relative flex items-center justify-center w-8 h-7 rounded-full transition-all duration-200 cursor-pointer ${
                  theme === opt.id
                    ? 'bg-background-50 text-primary-400 shadow-sm'
                    : 'text-foreground-500 hover:text-foreground-300'
                }`}
              >
                <i className={`${opt.id === 'amoled' ? 'ri-contrast-drop-2-line' : opt.icon} text-[13px]`} />
              </button>
            ))}
          </div>

          {isLoggedIn ? (
            <Link
              to="/app/dashboard"
              className="px-6 py-2.5 rounded-full bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600 transition-all cursor-pointer whitespace-nowrap shadow-md hover:shadow-lg hover:shadow-primary-500/25 active:scale-95 flex items-center gap-2"
            >
              <i className="ri-dashboard-line text-base" />
              <span>Go to Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                to="/auth/login"
                className="px-5 py-2.5 rounded-full text-sm font-medium text-foreground-300 hover:text-foreground-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign In
              </Link>

              <Link
                to="/auth/trial"
                className="px-6 py-2.5 rounded-full bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600 transition-all cursor-pointer whitespace-nowrap shadow-md hover:shadow-lg hover:shadow-primary-500/25 active:scale-95"
              >
                Get Started Free
              </Link>
            </>
          )}
        </div>


        {/* Mobile hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
          style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200) / 0.5)', color: 'oklch(var(--foreground-200))' }}
        >
          <i className={`${mobileOpen ? 'ri-close-line' : 'ri-menu-line'} text-lg`} />
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 top-16 z-40"
            style={{ background: 'rgba(0,0,0,0.6)' }}
            onClick={() => setMobileOpen(false)}
          />
          <div
            className="md:hidden absolute top-16 left-4 right-4 z-50 rounded-2xl border p-6 animate-scale-in"
            style={{ background: 'oklch(var(--background-100))', borderColor: 'oklch(var(--background-200) / 0.5)' }}
          >
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.isRoute ? item.href : `/${item.href}`}
                  onClick={(e) => {
                    setMobileOpen(false);
                    if (!item.isRoute && window.location.pathname === '/') {
                      e.preventDefault();
                      const el = document.querySelector(item.href);
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="px-4 py-3 text-sm font-medium rounded-full transition-colors"
                  style={{ color: 'oklch(var(--foreground-200))' }}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="h-px my-5" style={{ background: 'oklch(var(--background-200) / 0.5)' }} />

            <div className="flex gap-2 mb-5">
              {themeIcons.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setTheme(opt.id)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-medium transition-all cursor-pointer"
                  style={{
                    background: theme === opt.id ? 'oklch(var(--primary-500) / 0.12)' : 'oklch(var(--background-200) / 0.3)',
                    border: `1px solid ${theme === opt.id ? 'oklch(var(--primary-500) / 0.3)' : 'transparent'}`,
                    color: theme === opt.id ? 'oklch(var(--primary-500))' : 'oklch(var(--foreground-400))',
                  }}
                >
                  <i className={`${opt.icon} text-sm`} />
                  {opt.title}
                </button>
              ))}
            </div>

            {isLoggedIn ? (
              <Link
                to="/app/dashboard"
                onClick={() => setMobileOpen(false)}
                className="w-full py-3.5 text-sm text-center font-semibold text-white rounded-full flex items-center justify-center gap-2 shadow-md"
                style={{ background: 'oklch(var(--primary-500))' }}
              >
                <i className="ri-dashboard-line text-lg" />
                <span>Go to Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/auth/trial"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-3 text-sm text-center font-semibold text-white rounded-full block mb-2.5 relative overflow-hidden"
                  style={{ background: 'oklch(var(--primary-500))' }}
                >
                  Get Started Free
                </Link>
                <Link
                  to="/auth/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-3 text-sm text-center font-medium rounded-full block"
                  style={{ color: 'oklch(var(--foreground-300))', border: '1px solid oklch(var(--background-200) / 0.5)' }}
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </>
      )}
    </nav>
  );
}