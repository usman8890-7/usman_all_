import { useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import { useTheme, ThemeMode } from '@/hooks/useTheme';

const footerLinks = {
  Product: [
    { label: 'Features', href: '/#features' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'How It Works', href: '/#workflow' },
    { label: 'FAQ', href: '/#faq' },
    { label: 'Support', href: '/support' },
  ],
  Platform: [
    { label: 'Strategy Builder', href: '/app/ai/strategy-builder' },
    { label: 'Backtesting', href: '/app/ai/backtesting' },
    { label: 'Bot Manager', href: '/app/trading/bots' },
    { label: 'Copy Trading', href: '/app/community/copy-trading' },
    { label: 'Marketplace', href: '/app/community/marketplace' },
  ],
  Resources: [
    { label: 'Documentation', href: '/resources/docs' },
    { label: 'API Reference', href: '/resources/api-reference' },
    { label: 'Trading Blog', href: '/resources/blog' },
    { label: 'Community Forum', href: '/resources/community' },
    { label: 'Help Center', href: '/resources/help-center' },
    { label: 'Webinars', href: '/resources/webinars' },
  ],
  Company: [
    { label: 'About Us', href: '/company/about' },
    { label: 'Careers', href: '/company/careers' },
    { label: 'Contact', href: '/company/contact' },
    { label: 'Press Kit', href: '/company/press-kit' },
    { label: 'Partners', href: '/company/partners' },
    { label: 'Product Roadmap', href: '/resources/roadmap' },
    { label: 'System Status', href: '/resources/status' },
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
  { label: 'Privacy Policy', href: '/legal/privacy' },
  { label: 'Terms of Service', href: '/legal/terms' },
  { label: 'Cookie Policy', href: '/legal/cookies' },
  { label: 'Risk Disclaimer', href: '/legal/risk' },
  { label: 'Security Policy', href: '/legal/security' },
  { label: 'Legal Center', href: '/legal' },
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
            <div className="mb-4">
              <Logo size="md" />
            </div>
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
              <Link
                key={link.label}
                to={link.href}
                className="text-sm transition-colors duration-200 whitespace-nowrap hover:text-[oklch(var(--foreground-100))]"
                style={{ color: 'oklch(var(--foreground-400))' }}
              >
                {link.label}
              </Link>
            ))}
            <button
              onClick={() => window.dispatchEvent(new Event('open-cookie-settings'))}
              className="text-sm transition-colors duration-200 whitespace-nowrap hover:text-[oklch(var(--foreground-100))] cursor-pointer"
              style={{ color: 'oklch(var(--foreground-400))' }}
            >
              Manage Cookies
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}