import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme, ThemeMode } from '@/hooks/useTheme';

const footerLinks = {
  Product: [
    { label: 'Features', href: '/#features' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'How It Works', href: '/#workflow' },
    { label: 'FAQ', href: '/#faq' },
  ],
  Platform: [
    { label: 'Strategy Builder', href: '/app/ai/strategy-builder' },
    { label: 'Backtesting', href: '/app/ai/backtesting' },
    { label: 'Bot Manager', href: '/app/trading/bots' },
    { label: 'Copy Trading', href: '/app/community/copy-trading' },
    { label: 'Marketplace', href: '/app/community/marketplace' },
  ],
  Resources: [
    { label: 'Documentation', href: '#' },
    { label: 'API Reference', href: '#' },
    { label: 'Trading Blog', href: '#' },
    { label: 'Community Forum', href: '#' },
    { label: 'Help Center', href: '#' },
  ],
  Company: [
    { label: 'About Us', href: '#' },
    { label: 'Careers', href: '#' },
    { label: 'Contact', href: '#' },
    { label: 'Press Kit', href: '#' },
    { label: 'Partners', href: '#' },
  ],
};

const socialLinks = [
  { icon: 'ri-twitter-x-line', href: '#', label: 'X (Twitter)' },
  { icon: 'ri-discord-line', href: '#', label: 'Discord' },
  { icon: 'ri-github-line', href: '#', label: 'GitHub' },
  { icon: 'ri-telegram-line', href: '#', label: 'Telegram' },
];

const themeOptions: { id: ThemeMode; label: string }[] = [
  { id: 'amoled', label: 'AMOLED' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
];

const bottomLinks = [
  { label: 'Privacy Policy', href: '#' },
  { label: 'Terms of Service', href: '#' },
  { label: 'Cookie Policy', href: '#' },
  { label: 'Security', href: '#' },
];

export default function Footer() {
  const { theme, setTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [formStatus, setFormStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [formError, setFormError] = useState('');

  const handleNewsletterSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    // Honeypot check
    const honeypot = (formData.get('website_alt') as string || '').trim();
    if (honeypot) {
      setFormStatus('success');
      setEmail('');
      form.reset();
      setTimeout(() => setFormStatus('idle'), 4000);
      return;
    }

    try {
      formData.delete('website_alt');
      const res = await fetch('https://readdy.ai/api/form/d9ktcsec26n1c7c5qmp0', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(formData as unknown as Record<string, string>).toString(),
      });
      const text = await res.text();
      let parsed: { code?: string; meta?: { message?: string; detail?: string }; message?: string } = {};
      try { parsed = JSON.parse(text); } catch { /* ignore */ }

      if (res.ok && parsed?.code === 'OK') {
        setFormStatus('success');
        setEmail('');
        form.reset();
        setTimeout(() => setFormStatus('idle'), 4000);
      } else {
        const msg = parsed?.meta?.message || parsed?.meta?.detail || parsed?.message || 'Something went wrong.';
        if (msg.toLowerCase().includes('spam')) {
          setFormStatus('success');
          form.reset();
          setTimeout(() => setFormStatus('idle'), 4000);
        } else {
          setFormError(msg);
          setFormStatus('error');
        }
      }
    } catch {
      setFormError('Network error. Please try again.');
      setFormStatus('error');
    }
  };

  return (
    <footer style={{ background: 'oklch(var(--background-100))', borderTop: '1px solid oklch(var(--background-200) / 0.4)' }}>
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 pt-16 md:pt-24 pb-10">
        {/* Main grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 lg:gap-12 mb-14">
          {/* Brand — span 2 */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-2">
            <Link to="/" className="flex items-center gap-2.5 mb-4 group">
              <div className="w-8 h-8 rounded-2xl flex items-center justify-center relative overflow-hidden" style={{ background: 'oklch(var(--primary-500))' }}>
                <span className="absolute inset-0 bg-gradient-to-br from-white/25 via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <span className="relative z-10 text-white font-black text-sm leading-none" style={{ fontFamily: 'var(--font-heading)' }}>S</span>
              </div>
              <span className="text-lg font-bold tracking-tight" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>
                Solid <span style={{ color: 'oklch(var(--primary-500))' }}>Strategy</span>
              </span>
            </Link>
            <p className="text-base leading-relaxed mb-5 max-w-[320px]" style={{ color: 'oklch(var(--foreground-400))' }}>
              AI-powered crypto algo trading platform. Build, backtest, and deploy automated trading strategies with zero code.
            </p>

            {/* Newsletter */}
            <form
              data-readdy-form
              id="newsletter-footer"
              onSubmit={handleNewsletterSubmit}
              className="flex flex-col sm:flex-row gap-2 mb-5 max-w-[340px]"
            >
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="Enter your email"
                className="flex-1 px-4 py-2.5 rounded-full text-sm outline-none"
                style={{
                  background: 'oklch(var(--background-200) / 0.4)',
                  border: '1px solid oklch(var(--background-200) / 0.5)',
                  color: 'oklch(var(--foreground-50))',
                }}
              />
              {/* Honeypot */}
              <input
                type="text"
                name="website_alt"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                readOnly
                className="absolute left-[-9999px] opacity-0 pointer-events-none"
              />
              <button
                type="submit"
                disabled={formStatus === 'success'}
                className="px-4 py-2.5 rounded-full text-sm font-semibold text-white transition-all duration-200 whitespace-nowrap hover:opacity-90 cursor-pointer"
                style={{ background: 'oklch(var(--primary-500))' }}
              >
                {formStatus === 'success' ? 'Subscribed!' : 'Subscribe'}
              </button>
            </form>
            {formStatus === 'error' && (
              <p className="text-xs mb-4" style={{ color: 'oklch(var(--danger-500))' }}>{formError}</p>
            )}
            {formStatus === 'success' && (
              <p className="text-xs mb-4" style={{ color: 'oklch(var(--accent-500))' }}>You&apos;re subscribed! Check your inbox.</p>
            )}

            {/* Social */}
            <div className="flex items-center gap-2.5 mb-6">
              {socialLinks.map((s) => (
                <a
                  key={s.icon}
                  href={s.href}
                  aria-label={s.label}
                  className="w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110"
                  style={{
                    background: 'oklch(var(--background-200) / 0.4)',
                    border: '1px solid oklch(var(--background-200) / 0.3)',
                    color: 'oklch(var(--foreground-400))',
                  }}
                >
                  <i className={`${s.icon} text-sm`} />
                </a>
              ))}
            </div>

            {/* Theme picker */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider mb-2.5" style={{ color: 'oklch(var(--foreground-400))' }}>
                Color Theme
              </p>
              <div className="flex gap-1.5">
                {themeOptions.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setTheme(opt.id)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap"
                    style={{
                      background: theme === opt.id ? 'oklch(var(--primary-500) / 0.12)' : 'oklch(var(--background-200) / 0.3)',
                      border: `1px solid ${theme === opt.id ? 'oklch(var(--primary-500) / 0.3)' : 'transparent'}`,
                      color: theme === opt.id ? 'oklch(var(--primary-500))' : 'oklch(var(--foreground-400))',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="text-sm font-bold uppercase tracking-wider mb-4" style={{ color: 'oklch(var(--foreground-300))' }}>
                {title}
              </h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith('/') && !link.href.startsWith('/#') ? (
                      <Link
                        to={link.href}
                        className="text-sm transition-colors duration-200"
                        style={{ color: 'oklch(var(--foreground-400))' }}
                        onMouseEnter={(e) => { (e.target as HTMLElement).style.color = 'oklch(var(--foreground-100))'; }}
                        onMouseLeave={(e) => { (e.target as HTMLElement).style.color = 'oklch(var(--foreground-400))'; }}
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="text-sm transition-colors duration-200"
                        style={{ color: 'oklch(var(--foreground-400))' }}
                        onMouseEnter={(e) => { (e.target as HTMLElement).style.color = 'oklch(var(--foreground-100))'; }}
                        onMouseLeave={(e) => { (e.target as HTMLElement).style.color = 'oklch(var(--foreground-400))'; }}
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div
          className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3"
          style={{ borderTop: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <p className="text-sm" style={{ color: 'oklch(var(--foreground-400))' }}>
            &copy; {new Date().getFullYear()} Solid Strategy. All rights reserved.
          </p>
          <div className="flex items-center gap-4 md:gap-5 flex-wrap justify-center">
            {bottomLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm transition-colors duration-200 whitespace-nowrap"
                style={{ color: 'oklch(var(--foreground-400))' }}
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}