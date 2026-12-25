import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { emailTemplates, emailCategories, type EmailCategory } from './templates';

const categoryColorMap: Record<EmailCategory, { bg: string; text: string; border: string; dot: string }> = {
  auth: {
    bg: 'oklch(var(--accent-500) / 0.1)',
    text: 'oklch(var(--accent-400))',
    border: 'oklch(var(--accent-500) / 0.2)',
    dot: 'oklch(var(--accent-500))',
  },
  trading: {
    bg: 'oklch(var(--primary-500) / 0.1)',
    text: 'oklch(var(--primary-400))',
    border: 'oklch(var(--primary-500) / 0.2)',
    dot: 'oklch(var(--primary-500))',
  },
  exchange: {
    bg: 'oklch(var(--secondary-500) / 0.1)',
    text: 'oklch(var(--secondary-400))',
    border: 'oklch(var(--secondary-500) / 0.2)',
    dot: 'oklch(var(--secondary-500))',
  },
  portfolio: {
    bg: 'oklch(var(--accent-500) / 0.1)',
    text: 'oklch(var(--accent-400))',
    border: 'oklch(var(--accent-500) / 0.2)',
    dot: 'oklch(var(--accent-500))',
  },
  promotional: {
    bg: 'oklch(var(--secondary-500) / 0.1)',
    text: 'oklch(var(--secondary-400))',
    border: 'oklch(var(--secondary-500) / 0.2)',
    dot: 'oklch(var(--secondary-500))',
  },
  account: {
    bg: 'oklch(var(--primary-500) / 0.1)',
    text: 'oklch(var(--primary-400))',
    border: 'oklch(var(--primary-500) / 0.2)',
    dot: 'oklch(var(--primary-500))',
  },
};

export default function EmailsHubPage() {
  const [activeCategory, setActiveCategory] = useState<EmailCategory | 'all'>('all');
  const [search, setSearch] = useState('');

  const filtered = emailTemplates.filter((t) => {
    const matchCategory = activeCategory === 'all' || t.category === activeCategory;
    const matchSearch = search === '' ||
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase()) ||
      t.subject.toLowerCase().includes(search.toLowerCase());
    return matchCategory && matchSearch;
  });

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold" style={{ color: 'oklch(var(--foreground-50))' }}>
              Email Templates
            </h1>
            <p className="text-sm mt-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>
              24 professional email templates for every communication — preview, customize, and send
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{
                background: 'oklch(var(--accent-500) / 0.1)',
                border: '1px solid oklch(var(--accent-500) / 0.2)',
                color: 'oklch(var(--accent-400))',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'oklch(var(--accent-500))' }} />
              {emailTemplates.length} Templates
            </span>
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveCategory('all')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{
              background: activeCategory === 'all' ? 'oklch(var(--primary-500))' : 'oklch(var(--background-100))',
              border: activeCategory === 'all' ? 'none' : '1px solid oklch(var(--background-200) / 0.5)',
              color: activeCategory === 'all' ? '#fff' : 'oklch(var(--foreground-400))',
            }}
          >
            All Templates
          </button>
          {emailCategories.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setActiveCategory(cat.key)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer"
              style={{
                background: activeCategory === cat.key ? categoryColorMap[cat.key].bg : 'oklch(var(--background-100))',
                border: `1px solid ${activeCategory === cat.key ? categoryColorMap[cat.key].border : 'oklch(var(--background-200) / 0.5)'}`,
                color: activeCategory === cat.key ? categoryColorMap[cat.key].text : 'oklch(var(--foreground-400))',
              }}
            >
              <i className={`${cat.icon} text-xs`} />
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-xs">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'oklch(var(--foreground-500))' }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm outline-none transition-all duration-200"
            style={{
              background: 'oklch(var(--background-100))',
              border: '1px solid oklch(var(--background-200) / 0.5)',
              color: 'oklch(var(--foreground-50))',
            }}
          />
        </div>

        {/* Category Stats */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {emailCategories.map((cat) => {
            const count = emailTemplates.filter((t) => t.category === cat.key).length;
            return (
              <button
                key={cat.key}
                onClick={() => setActiveCategory(cat.key)}
                className="p-3 rounded-xl text-center transition-all duration-200 cursor-pointer hover:scale-[1.02]"
                style={{
                  background: activeCategory === cat.key ? categoryColorMap[cat.key].bg : 'oklch(var(--background-100))',
                  border: `1px solid ${activeCategory === cat.key ? categoryColorMap[cat.key].border : 'oklch(var(--background-200) / 0.4)'}`,
                }}
              >
                <i className={`${cat.icon} text-lg mb-1 block`} style={{ color: categoryColorMap[cat.key].text }} />
                <span className="text-lg font-bold block" style={{ color: 'oklch(var(--foreground-50))' }}>{count}</span>
                <span className="text-[10px] font-medium" style={{ color: 'oklch(var(--foreground-500))' }}>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((template) => {
            const cat = emailCategories.find((c) => c.key === template.category);
            const colors = categoryColorMap[template.category];
            return (
              <Link
                key={template.id}
                to={`/emails/${template.category}/${template.id}`}
                className="p-5 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 group cursor-pointer"
                style={{
                  background: 'oklch(var(--background-100))',
                  border: '1px solid oklch(var(--background-200) / 0.4)',
                }}
              >
                {/* Top row: icon + category */}
                <div className="flex items-start justify-between mb-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: colors.bg, border: `1px solid ${colors.border}` }}
                  >
                    <i className={`${template.icon} text-lg`} style={{ color: colors.text }} />
                  </div>
                  {cat && (
                    <span
                      className="px-2 py-0.5 rounded-lg text-[10px] font-semibold whitespace-nowrap"
                      style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text }}
                    >
                      {cat.label}
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="text-base font-bold mb-1.5" style={{ color: 'oklch(var(--foreground-50))' }}>
                  {template.title}
                </h3>

                {/* Description */}
                <p className="text-xs leading-relaxed mb-3" style={{ color: 'oklch(var(--foreground-500))' }}>
                  {template.description}
                </p>

                {/* Subject line preview */}
                <div
                  className="p-2.5 rounded-lg text-[11px] font-mono truncate"
                  style={{ background: 'oklch(var(--background-50))', color: 'oklch(var(--foreground-400))' }}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider mr-2" style={{ color: 'oklch(var(--foreground-500))' }}>Subject:</span>
                  {template.subject}
                </div>

                {/* Trigger info + arrow */}
                <div className="flex items-center justify-between mt-3">
                  <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-600))' }}>
                    {template.trigger}
                  </span>
                  <i
                    className="ri-arrow-right-line text-sm opacity-0 group-hover:opacity-100 transition-all duration-200 group-hover:translate-x-0.5"
                    style={{ color: colors.text }}
                  />
                </div>
              </Link>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-16">
            <i className="ri-mail-line text-4xl mb-3 block" style={{ color: 'oklch(var(--foreground-600))' }} />
            <p className="text-sm" style={{ color: 'oklch(var(--foreground-500))' }}>No templates found matching your search.</p>
          </div>
        )}

        {/* Setup CTA */}
        <div
          className="rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-4"
          style={{
            background: 'oklch(var(--primary-500) / 0.08)',
            border: '1px solid oklch(var(--primary-500) / 0.15)',
          }}
        >
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--primary-500) / 0.15)' }}>
            <i className="ri-send-plane-line text-xl" style={{ color: 'oklch(var(--primary-400))' }} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h3 className="text-sm font-bold mb-1" style={{ color: 'oklch(var(--foreground-100))' }}>Ready to Send Real Emails?</h3>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
              Configure Resend to start sending these beautiful templates to your users. Set up your domain and API key to enable live email delivery.
            </p>
          </div>
          <a
            href="/resend-setup"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-200 whitespace-nowrap hover:opacity-90 cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-settings-3-line mr-1.5" />
            Configure Resend
          </a>
        </div>
      </div>
    </AppLayout>
  );
}