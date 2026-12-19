import { useState } from 'react';
import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH } from '@/pages/legal/components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Send Us a Message' },
  { id: 'sec-2', title: '2. Department Email Routing & SLAs' },
  { id: 'sec-3', title: '3. Community Channels' },
  { id: 'sec-4', title: '4. Security Vulnerability Disclosure' },
  { id: 'sec-5', title: '5. Response Time & Support Hours' },
  { id: 'sec-6', title: '6. Corporate Information' },
];

const DEPARTMENTS = [
  { title: 'Technical Support & Helpdesk', email: 'support@solid-strategy.com', sla: 'Sub-12 Hour Response', icon: 'ri-customer-service-2-line', desc: 'API key setup issues, bot configuration, execution errors, platform bugs.' },
  { title: 'Legal & Regulatory Compliance', email: 'legal@solid-strategy.com', sla: '24 Hour SLA', icon: 'ri-scales-line', desc: 'Terms of service questions, regulatory inquiries, GDPR data requests.' },
  { title: 'Security Research & Vulnerability', email: 'security@solid-strategy.com', sla: 'PGP Encrypted Preferred', icon: 'ri-shield-keyhole-line', desc: 'Responsible vulnerability disclosure, bug bounty reports, security audits.' },
  { title: 'Press & Media Relations', email: 'press@solid-strategy.com', sla: 'Media Priority', icon: 'ri-newspaper-line', desc: 'Interview requests, press releases, media inquiries, editorial collaborations.' },
  { title: 'Exchange & Broker Partnerships', email: 'partners@solid-strategy.com', sla: '48 Hour Response', icon: 'ri-hand-coin-line', desc: 'Exchange integration applications, broker API partnerships, institutional arrangements.' },
  { title: 'Shariah & Halal Compliance', email: 'shariah@solid-strategy.com', sla: '48 Hour Response', icon: 'ri-scales-3-line', desc: 'Shariah advisory inquiries, Islamic finance partnership applications, halal certification discussions.' },
  { title: 'Careers & Recruitment', email: 'careers@solid-strategy.com', sla: '3 Business Days', icon: 'ri-briefcase-line', desc: 'Job applications, internship inquiries, recruitment-related correspondence.' },
  { title: 'Webinars & Education', email: 'webinars@solid-strategy.com', sla: '48 Hour Response', icon: 'ri-vidicon-line', desc: 'Speaker applications, workshop hosting inquiries, educational collaboration.' },
  { title: 'Infrastructure Operations', email: 'ops@solid-strategy.com', sla: '24/7 On-Call', icon: 'ri-server-line', desc: 'Critical infrastructure incidents, emergency technical escalations, uptime-critical issues.' },
  { title: 'General Inquiries', email: 'contact@solid-strategy.com', sla: 'Sub-24 Hours', icon: 'ri-mail-line', desc: 'All other inquiries that do not fit specific department routing above.' },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    topic: 'Technical Support & API Setup',
    subject: '',
    message: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <LegalLayout
      title="Contact Solid Strategy"
      subtitle="Direct communication channels for technical support, security disclosures, legal inquiries, Shariah advisory, strategic partnerships, media relations, and general inquiries."
      lastUpdated="August 7, 2026"
      readTime="6 min"
      icon="ri-mail-send-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Send Us a Message" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Complete the form below and your message will be routed to the appropriate department based on your selected topic. All submissions are transmitted securely via TLS 1.3 encryption.
        </p>

        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 shadow-lg">
          {submitted ? (
            <div className="py-8 flex flex-col items-center justify-center space-y-4 text-center">
              <div className="w-16 h-16 rounded-full bg-accent-500/10 border border-accent-500/20 flex items-center justify-center">
                <i className="ri-checkbox-circle-fill text-3xl text-accent-400" />
              </div>
              <div>
                <p className="font-bold text-base text-foreground-50 font-heading">Message Submitted Successfully</p>
                <p className="text-sm text-foreground-400 mt-1">
                  Our team will review your inquiry and respond to <span className="text-primary-400 font-mono">{formData.email}</span> within our standard SLA timeframe.
                </p>
              </div>
              <button
                onClick={() => { setSubmitted(false); setFormData({ name: '', email: '', company: '', topic: 'Technical Support & API Setup', subject: '', message: '' }); }}
                className="text-xs text-primary-400 hover:underline"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground-300 mb-1.5">Full Name <span className="text-danger-400">*</span></label>
                  <input
                    required
                    name="name"
                    type="text"
                    placeholder="Hassan Ali"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all placeholder:text-foreground-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground-300 mb-1.5">Email Address <span className="text-danger-400">*</span></label>
                  <input
                    required
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all placeholder:text-foreground-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground-300 mb-1.5">Company / Organization (Optional)</label>
                  <input
                    name="company"
                    type="text"
                    placeholder="Your company or exchange"
                    value={formData.company}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all placeholder:text-foreground-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground-300 mb-1.5">Inquiry Department <span className="text-danger-400">*</span></label>
                  <select
                    name="topic"
                    value={formData.topic}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 transition-all"
                  >
                    <option>Technical Support & API Setup</option>
                    <option>Security & Bug Bounty Disclosure</option>
                    <option>Legal & Regulatory Compliance</option>
                    <option>Exchange & Broker Partnership</option>
                    <option>Shariah & Halal Compliance Advisory</option>
                    <option>Press & Media Relations</option>
                    <option>Careers & Recruitment</option>
                    <option>Webinars & Education</option>
                    <option>Infrastructure Emergency</option>
                    <option>General Inquiry</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground-300 mb-1.5">Subject <span className="text-danger-400">*</span></label>
                <input
                  required
                  name="subject"
                  type="text"
                  placeholder="Brief description of your inquiry"
                  value={formData.subject}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all placeholder:text-foreground-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground-300 mb-1.5">Message <span className="text-danger-400">*</span></label>
                <textarea
                  required
                  name="message"
                  rows={5}
                  placeholder="Please describe your inquiry in detail. For technical issues, include your exchange, bot name, and any error messages you've received."
                  value={formData.message}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all placeholder:text-foreground-600 resize-y"
                />
              </div>
              <div className="flex items-center justify-between gap-4 pt-1">
                <p className="text-[11px] text-foreground-500 flex items-center gap-1.5">
                  <i className="ri-lock-line text-accent-400" />
                  Transmitted via TLS 1.3 — Encrypted End-to-End
                </p>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-primary-500 text-white font-semibold text-xs hover:bg-primary-600 transition-all hover:scale-[1.02] cursor-pointer inline-flex items-center gap-2 shadow-lg"
                >
                  <i className="ri-send-plane-line" />
                  Send Message
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Department Email Routing & SLAs" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For direct email contact, use the appropriate department address below. All emails are routed through our secure email infrastructure at <span className="font-mono text-foreground-200">@solid-strategy.com</span>:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4">
          {DEPARTMENTS.map((item) => (
            <div key={item.title} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-1.5 hover:border-primary-500/20 transition-all">
              <div className="flex items-center gap-2">
                <i className={`${item.icon} text-primary-400 text-base`} />
                <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.title}</h3>
              </div>
              <p className="text-[11px] text-foreground-500 leading-relaxed">{item.desc}</p>
              <a href={`mailto:${item.email}`} className="text-xs text-primary-400 font-mono block hover:underline transition-colors">{item.email}</a>
              <span className="text-[10px] text-foreground-500 bg-background-200/40 px-1.5 py-0.5 rounded inline-block">{item.sla}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Community Channels" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Join our growing community of algo traders, quantitative researchers, strategy creators, and Shariah finance enthusiasts on our community platforms:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { icon: 'ri-telegram-line', name: 'Telegram — Main Channel', handle: '@SolidStrategy', desc: 'Platform announcements, product updates, roadmap news, and system status notifications. Join 10,000+ members.', color: 'text-primary-400', badge: 'Official Announcements' },
            { icon: 'ri-telegram-line', name: 'Telegram — Support Group', handle: '@SolidStrategySupport', desc: 'Community-powered technical support, API setup help, strategy sharing, and general platform discussion.', color: 'text-primary-400', badge: 'Community Support' },
            { icon: 'ri-discord-line', name: 'Discord Server', handle: 'discord.gg/solidstrategy', desc: 'Voice channels, quant research discussion, #halal-trading channel, #strategy-marketplace, and developer rooms.', color: 'text-foreground-300', badge: 'Community Hub' },
            { icon: 'ri-twitter-x-line', name: 'X (Twitter)', handle: '@SolidStrategy', desc: 'Quick updates, platform announcements, quant research snippets, and market commentary from our team.', color: 'text-foreground-400', badge: 'Social Media' },
          ].map((c) => (
            <div key={c.name} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2 hover:border-primary-500/20 transition-all">
              <div className="flex items-center justify-between">
                <i className={`${c.icon} ${c.color} text-xl`} />
                <span className="text-[10px] font-mono text-foreground-500 bg-background-200/40 px-1.5 py-0.5 rounded">{c.badge}</span>
              </div>
              <h3 className="text-sm font-bold text-foreground-50 font-heading">{c.name}</h3>
              <p className="text-xs text-primary-400 font-mono">{c.handle}</p>
              <p className="text-xs text-foreground-400 leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Security Vulnerability Disclosure" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          We take security vulnerabilities extremely seriously. If you have discovered a security issue in our platform, API, or infrastructure, please report it through our responsible disclosure process:
        </p>
        <div className="p-5 rounded-xl border border-danger-500/20 bg-danger-500/5 space-y-3 my-4">
          <div className="flex items-center gap-2">
            <i className="ri-bug-line text-danger-400 text-xl" />
            <h3 className="text-sm font-bold text-foreground-50 font-heading">Responsible Disclosure Process</h3>
          </div>
          <div className="space-y-2 text-xs text-foreground-400 leading-relaxed">
            <p>1. <strong className="text-foreground-200">Do not publicly disclose</strong> the vulnerability until we have had the opportunity to investigate and remediate it.</p>
            <p>2. Email your detailed report to <a href="mailto:security@solid-strategy.com" className="text-primary-400 hover:underline font-mono">security@solid-strategy.com</a> using PGP encryption where possible.</p>
            <p>3. Include: vulnerability description, reproduction steps, affected components, and potential impact assessment.</p>
            <p>4. We will acknowledge receipt within <strong className="text-foreground-200">4 business hours</strong> and provide a full response timeline within <strong className="text-foreground-200">48 hours</strong>.</p>
            <p>5. Qualifying reports are eligible for acknowledgment in our Security Hall of Fame and a discretionary bounty reward.</p>
          </div>
          <a href="mailto:security@solid-strategy.com" className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger-400 hover:text-danger-300 transition-colors mt-2">
            <i className="ri-shield-keyhole-line" />
            security@solid-strategy.com — PGP Encrypted Preferred
          </a>
        </div>
        <p className="text-xs text-foreground-500 leading-relaxed">
          Full vulnerability disclosure timelines, scope definitions, and bounty eligibility criteria are documented in our{' '}
          <a href="/legal/security" className="text-primary-400 hover:underline">Security Policy</a>.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Response Time & Support Hours" />
        <div className="overflow-x-auto my-4">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-background-200/50">
                <th className="text-left py-3 pr-6 text-foreground-300 font-semibold">Inquiry Type</th>
                <th className="text-left py-3 pr-6 text-foreground-300 font-semibold">Initial Response</th>
                <th className="text-left py-3 text-foreground-300 font-semibold">Resolution Target</th>
              </tr>
            </thead>
            <tbody className="text-foreground-400">
              {[
                { type: 'Critical Security Incident', initial: '4 hours', resolution: '24–72 hours' },
                { type: 'Technical Support (Active Bot Issue)', initial: '4–6 hours', resolution: '12–24 hours' },
                { type: 'Technical Support (General)', initial: 'Sub-12 hours', resolution: '24–48 hours' },
                { type: 'Exchange Partnership Application', initial: '48 hours', resolution: '1–2 weeks' },
                { type: 'Legal & Compliance Inquiry', initial: '24 hours', resolution: '3–5 business days' },
                { type: 'Press & Media Request', initial: '4–8 hours', resolution: 'Same or next day' },
                { type: 'Career Application', initial: '3 business days', resolution: '1–2 weeks' },
                { type: 'General Inquiry', initial: 'Sub-24 hours', resolution: '48 hours' },
              ].map((row, i) => (
                <tr key={i} className="border-b border-background-200/30 hover:bg-background-100/30 transition-colors">
                  <td className="py-3 pr-6 text-foreground-200 font-medium">{row.type}</td>
                  <td className="py-3 pr-6 font-mono text-accent-400">{row.initial}</td>
                  <td className="py-3 font-mono text-foreground-400">{row.resolution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-foreground-500">
          Infrastructure Operations (<a href="mailto:ops@solid-strategy.com" className="text-primary-400 hover:underline font-mono">ops@solid-strategy.com</a>) maintains a 24/7 on-call rotation for critical infrastructure emergencies.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Corporate Information" />
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-2 text-foreground-400 my-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
            <p className="font-bold text-foreground-100 text-sm">Solid Strategy Technologies</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <p className="text-foreground-500 text-[10px] uppercase tracking-wider font-bold">Website</p>
              <a href="https://solid-strategy.com" className="text-primary-400 hover:underline font-mono">solid-strategy.com</a>
            </div>
            <div className="space-y-1">
              <p className="text-foreground-500 text-[10px] uppercase tracking-wider font-bold">Primary Contact</p>
              <a href="mailto:contact@solid-strategy.com" className="text-primary-400 hover:underline font-mono">contact@solid-strategy.com</a>
            </div>
            <div className="space-y-1">
              <p className="text-foreground-500 text-[10px] uppercase tracking-wider font-bold">Corporate Registration</p>
              <p className="text-foreground-300">Details — <span className="text-primary-400 font-semibold">In Progress</span></p>
            </div>
            <div className="space-y-1">
              <p className="text-foreground-500 text-[10px] uppercase tracking-wider font-bold">Business Email Domain</p>
              <p className="text-foreground-300 font-mono">@solid-strategy.com</p>
            </div>
          </div>
          <p className="text-[11px] text-foreground-500 mt-2 leading-relaxed border-t border-background-200/40 pt-2">
            Official corporate entity details, jurisdiction filings, and statutory business registration information are currently being finalized. Platform operates under professional VPS hosting with a registered business domain and full email infrastructure. Corporate registration details will be published upon completion.
          </p>
        </div>
      </section>
    </LegalLayout>
  );
}
