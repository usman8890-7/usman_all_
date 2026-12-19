import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. What Are Cookies & Web Beacons' },
  { id: 'sec-2', title: '2. Cookie Classification' },
  { id: 'sec-3', title: '3. Complete Cookie Inventory Table' },
  { id: 'sec-4', title: '4. Authentication & Security Tokens' },
  { id: 'sec-5', title: '5. Analytics & Performance Cookies' },
  { id: 'sec-6', title: '6. Managing Cookie Preferences' },
  { id: 'sec-7', title: '7. Third-Party Scripts & Storage' },
  { id: 'sec-8', title: '8. Policy Updates & Inquiries' },
];

export default function CookiePolicyPage() {
  return (
    <LegalLayout
      title="Cookie Policy"
      subtitle="Detailed information about how Solid Strategy uses cookies, local storage, web beacons, and session identifiers to ensure security, performance, and user customization."
      lastUpdated="August 1, 2026"
      readTime="5 min"
      icon="ri-settings-4-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="What Are Cookies & Web Beacons" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Cookies are small text files stored on your computer, tablet, or mobile device by your browser when you visit Solid Strategy. They allow us to remember your theme preferences (AMOLED, Dark, Light), maintain secure authenticated sessions, prevent cross-site request forgery (CSRF), and optimize backtest engine loading times.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Cookie Classification" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { icon: 'ri-shield-keyhole-line', title: 'Strictly Necessary Cookies', desc: 'Essential for logging in, navigating the dashboard, and ensuring secure payment processing. These cannot be switched off.', gradient: 'from-primary-500/20 to-primary-500/5' },
            { icon: 'ri-contrast-line', title: 'Functional & Preference Cookies', desc: 'Remember your chosen theme mode (AMOLED, Dark, Light), default trading pair views, chart timeframe settings, and currency localization.', gradient: 'from-accent-500/20 to-accent-500/5' },
            { icon: 'ri-line-chart-line', title: 'Analytics & Performance Cookies', desc: 'Collect aggregated, anonymous metrics on page load speeds, strategy builder completion rates, and error frequencies.', gradient: 'from-secondary-500/20 to-secondary-500/5' },
            { icon: 'ri-notification-3-line', title: 'Marketing & Attribution Cookies', desc: 'Track referral link parameters (Affiliate / Referral IDs) to ensure proper credit for creators and promotional partners.', gradient: 'from-red-500/20 to-red-500/5' },
          ].map((card) => (
            <div key={card.title} className="group relative p-5 rounded-2xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300">
              <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${card.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />
              <div className="relative flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-background-200/50 border border-background-300/30 flex items-center justify-center shrink-0 group-hover:border-primary-500/30 transition-colors">
                  <i className={`${card.icon} text-base text-foreground-300 group-hover:text-primary-400 transition-colors`} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground-100 font-heading mb-1.5">{card.title}</h3>
                  <p className="text-xs text-foreground-500 leading-relaxed">{card.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Complete Cookie Inventory Table" />
        <div className="overflow-x-auto rounded-xl border border-background-200/40">
          <table className="w-full text-left text-xs text-foreground-400">
            <thead className="bg-background-100/50 text-foreground-300 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="p-4">Cookie Name</th>
                <th className="p-4">Category</th>
                <th className="p-4">Lifespan</th>
                <th className="p-4">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-200/40">
              {[
                ['ss_session_token', 'Strictly Necessary', 'Session / 7 Days', 'Stores encrypted JWT session identifier for authenticated dashboard access.'],
                ['ss_theme_mode', 'Functional', '1 Year', 'Stores selected color theme preference (AMOLED, Dark, Light).'],
                ['ss_csrf_guard', 'Strictly Necessary', 'Session', 'Prevents Cross-Site Request Forgery (CSRF) on form submissions.'],
                ['ss_cookie_consent', 'Functional', '1 Year', 'Remembers your cookie consent choices to suppress the banner.'],
                ['_ga / _gid', 'Analytics', '2 Years / 24 Hours', 'Aggregated Google Analytics telemetry for page performance measurement.'],
              ].map(([name, cat, life, purpose]) => (
                <tr key={name} className="hover:bg-background-100/30 transition-colors">
                  <td className="p-4 font-mono font-bold text-foreground-50 text-xs">{name}</td>
                  <td className="p-4 text-foreground-300">{cat}</td>
                  <td className="p-4">{life}</td>
                  <td className="p-4 text-foreground-500">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Authentication & Security Tokens" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Authentication cookies are served over HTTPS with mandatory <strong className="text-foreground-200 font-semibold">SameSite=Strict</strong> and <strong className="text-foreground-200 font-semibold">HttpOnly</strong> attributes to prevent client-side JavaScript theft or cross-domain tampering.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Analytics & Performance Cookies" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Performance metrics help us identify slow backtest clusters, optimize websocket stream latency, and resolve broken links. All analytics data is anonymized prior to storage and aggregation.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Managing Cookie Preferences & Browser Controls" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          You can modify or block non-essential cookies at any time using our built-in interactive preference modal or directly via your browser settings:
        </p>

        {/* Interactive Preferences Banner Box */}
        <div className="my-5 p-5 rounded-2xl border border-background-200/60 bg-background-100/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-background-200/50 border border-background-300/30 flex items-center justify-center shrink-0 text-foreground-300">
              <i className="ri-settings-4-line text-base" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-foreground-100 font-heading">Customize Cookie Preferences</h4>
              <p className="text-xs text-foreground-400">Manage analytics, functional, and marketing tracking toggles in real-time.</p>
            </div>
          </div>
          <button
            onClick={() => window.dispatchEvent(new Event('open-cookie-settings'))}
            className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold bg-background-200/60 hover:bg-background-200 text-foreground-100 border border-background-200/80 transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-2"
          >
            <i className="ri-equalizer-line text-sm text-foreground-300" />
            Manage Cookies Now
          </button>
        </div>

        <div className="space-y-2.5">
          <Li><strong className="text-foreground-200 font-medium">Google Chrome:</strong> Settings → Privacy and security → Cookies and other site data</Li>
          <Li><strong className="text-foreground-200 font-medium">Mozilla Firefox:</strong> Options → Privacy & Security → Cookies and Site Data</Li>
          <Li><strong className="text-foreground-200 font-medium">Apple Safari:</strong> Preferences → Privacy → Block all cookies</Li>
          <Li><strong className="text-foreground-200 font-medium">Microsoft Edge:</strong> Settings → Cookies and site permissions → Cookies and site data</Li>
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Third-Party Scripts & Storage" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          We do not allow external advertising networks to place tracking cookies on our platform. Third-party scripts are strictly restricted to essential service providers — Stripe for billing and Cloudflare for security.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Policy Updates & Inquiries" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          If you have questions about our cookie usage or wish to reset your stored preferences, contact{' '}
          <a href="mailto:privacy@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors underline underline-offset-2">
            privacy@solid-strategy.com
          </a>.
        </p>
      </section>
    </LegalLayout>
  );
}
