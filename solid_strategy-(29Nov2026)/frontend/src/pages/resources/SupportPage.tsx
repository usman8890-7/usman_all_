import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SolidSpinner from '@/components/common/SolidSpinner';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';

const SUPPORT_CATEGORIES = [
  {
    icon: 'ri-customer-service-2-line',
    title: 'Technical & API Support',
    description: 'Help with exchange API setup, webhook triggers, backtesting, and bot errors.',
    email: 'support@solid-strategy.com',
    gradient: 'from-primary-500/20 to-primary-500/5',
    delay: '0s',
  },
  {
    icon: 'ri-robot-2-line',
    title: 'Algo Bot Execution',
    description: 'Inquiries regarding live bot execution, trade triggers, order execution, and slippage.',
    email: 'bots@solid-strategy.com',
    gradient: 'from-accent-500/20 to-accent-500/5',
    delay: '0.08s',
  },
  {
    icon: 'ri-secure-payment-line',
    title: 'Billing & Subscriptions',
    description: 'Questions about plan upgrades, invoices, Stripe payment methods, or refunds.',
    email: 'billing@solid-strategy.com',
    gradient: 'from-secondary-500/20 to-secondary-500/5',
    delay: '0.16s',
  },
  {
    icon: 'ri-shield-keyhole-line',
    title: 'Security & Verification',
    description: '2FA authentication resets, account security audits, and key security desk.',
    email: 'security@solid-strategy.com',
    gradient: 'from-red-500/20 to-red-500/5',
    delay: '0.24s',
  },
];

const FAQS = [
  {
    q: 'How fast will I get a response to my support request?',
    a: 'Our technical support team operates 24/7/365. Critical bot execution issues are addressed within 15 to 30 minutes.',
  },
  {
    q: 'Can support staff access my exchange funds or secret keys?',
    a: 'No. We use AES-256 encrypted read/trade-only API keys. Support staff never have access to secret keys or withdrawal permissions.',
  },
  {
    q: 'Where can I find my Bot Strategy ID when submitting a ticket?',
    a: 'You can find your Bot Strategy ID inside your Dashboard under the Bot Manager tab next to your active bot status badge.',
  },
  {
    q: 'Do you offer live chat or community support?',
    a: 'Yes! Join our official Discord community or Telegram VIP desk for instant peer and team assistance.',
  },
];

export default function SupportPage() {
  const navigate = useNavigate();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    topic: 'Technical & API Support',
    subject: '',
    message: '',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-background-50 text-foreground-50 flex flex-col selection:bg-primary-500/25">
      <LandingNavbar />

      <main className="flex-1 pt-24 pb-20">
        {/* Left Aligned Back Button */}
        <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14 pt-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold text-foreground-400 hover:text-foreground-50 bg-background-100/60 hover:bg-background-200/80 border border-background-200/50 hover:border-primary-500/40 transition-all cursor-pointer shadow-sm active:scale-95 group"
          >
            <i className="ri-arrow-left-line text-xs transition-transform duration-200 group-hover:-translate-x-1" />
            <span>Back to Home</span>
          </button>
        </div>

        {/* Header Hero */}
        <section className="py-8 md:py-12 text-center max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-xs font-medium text-primary-400 mb-4 whitespace-nowrap">
            <i className="ri-headphone-line mr-1.5" />
            Platform Support Portal
          </span>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1] mb-4">
            How Can We{' '}
            <span className="bg-gradient-to-r from-primary-400 to-accent-400 bg-clip-text text-transparent">
              Help You Today?
            </span>
          </h1>
          <p className="mt-4 text-base md:text-lg text-foreground-400 max-w-[620px] mx-auto leading-relaxed mb-12">
            Get instant support for trading bot configurations, exchange APIs, strategy backtests, or billing queries.
          </p>

          {/* Category Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 text-left">
            {SUPPORT_CATEGORIES.map((m) => (
              <div
                key={m.title}
                className="group relative p-6 rounded-2xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 hover:-translate-y-1 animate-slide-up flex flex-col justify-between"
                style={{ animationDelay: m.delay }}
              >
                <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${m.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />
                <div className="relative">
                  <div className="w-11 h-11 rounded-2xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-4 group-hover:border-primary-500/30 transition-colors">
                    <i className={`${m.icon} text-xl text-foreground-300 group-hover:text-primary-400 transition-colors`} />
                  </div>
                  <h3 className="text-base font-semibold text-foreground-100 font-heading mb-2">
                    {m.title}
                  </h3>
                  <p className="text-sm text-foreground-500 leading-relaxed mb-4">
                    {m.description}
                  </p>
                </div>
                <div className="relative pt-3 border-t border-background-200/40 flex items-center justify-between gap-2">
                  <a
                    href={`mailto:${m.email}`}
                    className="text-xs font-normal text-foreground-300 hover:text-primary-400 hover:underline transition-colors truncate"
                  >
                    {m.email}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyEmail(m.email)}
                    className="p-1 rounded-lg hover:bg-background-200/60 text-foreground-400 hover:text-primary-400 transition-colors cursor-pointer shrink-0"
                    title="Copy Email"
                  >
                    {copiedEmail === m.email ? (
                      <i className="ri-check-line text-emerald-400 text-xs" />
                    ) : (
                      <i className="ri-file-copy-line text-xs" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Support Ticket Form & Info */}
        <section className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left 7 Cols: Ticket Form */}
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-background-200/40 bg-background-100/50 shadow-xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-2xl bg-background-200/50 border border-background-300/30 flex items-center justify-center text-foreground-300">
                  <i className="ri-customer-service-2-line text-lg text-primary-400" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-foreground-50 font-heading">Submit a Support Ticket</h2>
                  <p className="text-xs text-foreground-400 mt-0.5">Direct ticket dispatch to our 24/7 technical team.</p>
                </div>
              </div>

              {submitted ? (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-4 animate-fade-in">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-md">
                    <i className="ri-checkbox-circle-line text-3xl" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground-50 font-heading">Support Ticket Received!</h3>
                    <p className="text-xs sm:text-sm text-foreground-400 mt-1 max-w-[380px] leading-relaxed">
                      Thank you. Your request has been queued. A support agent will respond to <span className="text-foreground-200 font-semibold">{formData.email}</span> shortly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({ name: '', email: '', topic: 'Technical & API Support', subject: '', message: '' });
                    }}
                    className="px-5 py-2.5 rounded-full text-xs font-semibold text-primary-400 bg-primary-500/10 hover:bg-primary-500/20 border border-primary-500/20 transition-all cursor-pointer active:scale-98"
                  >
                    Submit Another Ticket
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-foreground-300 mb-1.5">
                        Your Name <span className="text-red-400">*</span>
                      </label>
                      <input
                        required
                        name="name"
                        type="text"
                        placeholder="Enter your name"
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 transition-all placeholder:text-foreground-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground-300 mb-1.5">
                        Email Address <span className="text-red-400">*</span>
                      </label>
                      <input
                        required
                        name="email"
                        type="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 transition-all placeholder:text-foreground-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1.5">
                      Support Topic <span className="text-red-400">*</span>
                    </label>
                    <select
                      name="topic"
                      value={formData.topic}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 transition-all"
                    >
                      <option className="bg-background-100 text-foreground-100">Technical & API Support</option>
                      <option className="bg-background-100 text-foreground-100">Algo Bot Execution</option>
                      <option className="bg-background-100 text-foreground-100">Billing & Subscriptions</option>
                      <option className="bg-background-100 text-foreground-100">Security & Verification</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1.5">
                      Issue Subject <span className="text-red-400">*</span>
                    </label>
                    <input
                      required
                      name="subject"
                      type="text"
                      placeholder="e.g. Bot execution error or API key connection"
                      value={formData.subject}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 transition-all placeholder:text-foreground-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground-300 mb-1.5">
                      Description <span className="text-red-400">*</span>
                    </label>
                    <textarea
                      required
                      name="message"
                      rows={5}
                      placeholder="Provide details about your strategy, bot ID, or execution error logs..."
                      value={formData.message}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 text-xs rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-100 outline-none focus:border-primary-500/50 transition-all placeholder:text-foreground-500 resize-y leading-relaxed"
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full sm:w-auto px-6 py-3 rounded-full bg-primary-500 hover:bg-primary-600 text-white font-semibold text-xs md:text-sm shadow-md shadow-primary-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
                    >
                      {loading ? (
                        <>
                          <SolidSpinner size="xs" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <i className="ri-send-plane-fill text-sm" />
                          Submit Ticket
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Right 5 Cols: Quick Help Hub */}
            <div className="lg:col-span-5 space-y-5">
              <div className="p-6 rounded-2xl border border-background-200/40 bg-background-100/50 shadow-xl">
                <h3 className="text-sm font-bold text-foreground-50 font-heading mb-4 flex items-center gap-2">
                  <i className="ri-lightbulb-line text-primary-400" /> Self-Service Support Desk
                </h3>
                <p className="text-xs text-foreground-400 mb-5 leading-relaxed">
                  Before opening a ticket, check these quick resources for instant answers:
                </p>
                <div className="space-y-3">
                  {[
                    { title: 'Documentation & Guides', desc: 'API setup & webhook integration', href: '/resources/docs' },
                    { title: 'Help Center', desc: 'Troubleshooting guides & tutorials', href: '/resources/help-center' },
                    { title: 'System Status', desc: 'Real-time API & exchange status', href: '/resources/status' },
                  ].map((res) => (
                    <a
                      key={res.title}
                      href={res.href}
                      className="p-3.5 rounded-xl bg-background-200/40 border border-background-200/60 flex items-center justify-between hover:border-primary-500/30 transition-all group"
                    >
                      <div>
                        <div className="text-xs font-semibold text-foreground-200 group-hover:text-primary-400 transition-colors">{res.title}</div>
                        <div className="text-[11px] text-foreground-500 mt-0.5">{res.desc}</div>
                      </div>
                      <i className="ri-arrow-right-line text-foreground-500 group-hover:text-primary-400 text-xs transition-colors" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-2xl border border-background-200/40 bg-background-100/50 shadow-xl flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 shrink-0">
                  <i className="ri-time-line text-lg" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground-100 font-heading mb-1">
                    24/7 Response Time
                  </h4>
                  <p className="text-xs text-foreground-400 leading-relaxed">
                    Our technical desk operates 24/7 with zero downtime monitoring to safeguard your automated bots.
                  </p>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* Support FAQ */}
        <section className="relative py-12 md:py-16 border-t border-background-200/30 mt-10">
          <div className="max-w-[800px] mx-auto px-6 md:px-10 lg:px-14">
            <div className="text-center mb-10">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-accent-500/10 border border-accent-500/20 text-xs font-medium text-accent-400 mb-4 whitespace-nowrap">
                Support FAQ
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-foreground-50 font-heading tracking-tight">
                Frequently Asked Support Questions
              </h2>
            </div>

            <div className="space-y-3">
              {FAQS.map((faq, i) => {
                const isOpen = openFaq === i;
                return (
                  <div
                    key={faq.q}
                    className="rounded-2xl border border-background-200/40 bg-background-100/40 overflow-hidden transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      className="w-full flex items-center justify-between p-5 text-left cursor-pointer group"
                    >
                      <span className="text-sm font-semibold text-foreground-200 font-heading pr-4 group-hover:text-foreground-100 transition-colors">
                        {faq.q}
                      </span>
                      <i
                        className={`text-sm text-foreground-500 transition-transform flex-shrink-0 ${
                          isOpen ? 'ri-subtract-line' : 'ri-add-line'
                        }`}
                      />
                    </button>
                    <div
                      className={`px-5 overflow-hidden transition-all duration-300 ${
                        isOpen ? 'max-h-[300px] pb-5' : 'max-h-0'
                      }`}
                    >
                      <p className="text-sm text-foreground-500 leading-relaxed">
                        {faq.a}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
