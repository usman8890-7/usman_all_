import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import LegalNavHeader from './LegalNavHeader';

export interface TOCItem {
  id: string;
  title: string;
}

interface LegalLayoutProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  readTime: string;
  icon: string;
  toc: TOCItem[];
  children: React.ReactNode;
}

export default function LegalLayout({
  title,
  lastUpdated,
  readTime,
  icon,
  toc,
  children,
}: LegalLayoutProps) {
  const [activeId, setActiveId] = useState<string>(toc[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 180;
      for (let i = toc.length - 1; i >= 0; i--) {
        const element = document.getElementById(toc[i].id);
        if (element && element.offsetTop <= scrollPosition) {
          setActiveId(toc[i].id);
          break;
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [toc]);

  const scrollToSection = (id: string) => {
    setActiveId(id);
    const element = document.getElementById(id);
    if (element) {
      const y = element.getBoundingClientRect().top + window.pageYOffset - 120;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const handleCopyPageUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Solid Strategy — ${title}`,
          text: `Read the official ${title} for Solid Strategy.`,
          url: window.location.href,
        });
      } catch {
        // Fallback to menu if user cancels or share API fails
        setShowShareMenu(!showShareMenu);
      }
    } else {
      setShowShareMenu(!showShareMenu);
    }
  };

  const currentUrl = encodeURIComponent(window.location.href);
  const shareText = encodeURIComponent(`Solid Strategy — ${title}`);

  return (
    <div className="min-h-screen flex flex-col bg-background-50 text-foreground-100 font-body selection:bg-primary-500/30 transition-colors duration-300 print:bg-white print:text-black">
      {/* Hide navbar on print */}
      <div className="print:hidden">
        <LandingNavbar />
      </div>

      <div className="pt-18 flex-1 print:pt-0">
        {/* Hide sticky nav header on print */}
        <div className="print:hidden">
          <LegalNavHeader />
        </div>

        {/* Document Header */}
        <div className="border-b border-background-200/40 py-10 px-6 md:px-12 lg:px-16 print:border-none print:py-4 print:px-0">
          <div className="max-w-[1440px] mx-auto">
            {/* Breadcrumb — Hide on print */}
            <div className="flex items-center gap-2 text-xs text-foreground-500 mb-5 print:hidden">
              <Link to="/legal" className="hover:text-primary-400 transition-colors cursor-pointer">
                Legal
              </Link>
              <i className="ri-arrow-right-s-line text-sm opacity-40" />
              <span className="text-foreground-300">{title}</span>
            </div>

            {/* Title */}
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading mb-3 print:text-3xl print:text-black">
              {title}
            </h1>

            {/* Meta */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-foreground-500 print:text-gray-600">
              <span className="flex items-center gap-1.5">
                <i className={`${icon} text-sm`} />
                Official Legal Document
              </span>
              <span className="text-foreground-600 print:text-gray-400">&bull;</span>
              <span>Last updated: <strong className="text-foreground-400 font-medium print:text-black">{lastUpdated}</strong></span>
              <span className="text-foreground-600 print:text-gray-400">&bull;</span>
              <span>{readTime} read</span>
            </div>
          </div>
        </div>

        {/* Two-Column Layout */}
        <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-12 print:p-0 print:max-w-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start print:block">

            {/* Main Content */}
            <div className="lg:col-span-8 space-y-10 print:w-full">
              <div className="space-y-10 text-sm leading-relaxed text-foreground-400 font-normal print:text-black print:space-y-6">
                {children}
              </div>

              {/* Bottom Bar — Hide on print */}
              <div className="mt-14 pt-8 border-t border-background-200/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-foreground-500 print:hidden">
                <p>
                  Questions? Contact{' '}
                  <a href="mailto:legal@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors underline underline-offset-2">
                    legal@solid-strategy.com
                  </a>
                </p>

                <div className="relative flex items-center gap-2.5 shrink-0">
                  {/* Share Menu Popup */}
                  {showShareMenu && (
                    <div className="absolute right-0 bottom-12 w-56 p-2 rounded-2xl bg-background-100 border border-background-200/60 shadow-2xl z-50 animate-in fade-in slide-in-from-bottom-2 duration-200 space-y-1">
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-foreground-400 uppercase tracking-wider border-b border-background-200/40">
                        Share Document
                      </div>
                      <button
                        onClick={handleCopyPageUrl}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-foreground-200 hover:text-foreground-50 hover:bg-background-200/40 transition-colors text-left cursor-pointer"
                      >
                        <i className={`${copiedLink ? 'ri-check-line text-emerald-400' : 'ri-file-copy-line text-primary-400'} text-sm`} />
                        <span>{copiedLink ? 'Link Copied!' : 'Copy Direct Link'}</span>
                      </button>
                      <a
                        href={`https://twitter.com/intent/tweet?text=${shareText}&url=${currentUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setShowShareMenu(false)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-foreground-200 hover:text-foreground-50 hover:bg-background-200/40 transition-colors text-left cursor-pointer"
                      >
                        <i className="ri-twitter-x-line text-sm text-foreground-300" />
                        <span>Share on X (Twitter)</span>
                      </a>
                      <a
                        href={`https://www.linkedin.com/sharing/share-offsite/?url=${currentUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setShowShareMenu(false)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-foreground-200 hover:text-foreground-50 hover:bg-background-200/40 transition-colors text-left cursor-pointer"
                      >
                        <i className="ri-linkedin-box-line text-sm text-sky-400" />
                        <span>Share on LinkedIn</span>
                      </a>
                      <a
                        href={`mailto:?subject=${shareText}&body=Check out the official ${title} for Solid Strategy: ${currentUrl}`}
                        onClick={() => setShowShareMenu(false)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-foreground-200 hover:text-foreground-50 hover:bg-background-200/40 transition-colors text-left cursor-pointer"
                      >
                        <i className="ri-mail-line text-sm text-accent-400" />
                        <span>Send via Email</span>
                      </a>
                    </div>
                  )}

                  <button
                    onClick={handleNativeShare}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-background-100/50 border border-background-200/40 text-foreground-400 hover:text-foreground-100 hover:border-primary-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <i className="ri-share-line text-sm text-foreground-300" />
                    Share
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-background-100/50 border border-background-200/40 text-foreground-400 hover:text-foreground-100 hover:border-primary-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <i className="ri-printer-line text-sm text-foreground-300" />
                    Print PDF
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky TOC Sidebar — Hide on print */}
            <div className="hidden lg:block lg:col-span-4 sticky top-28 pl-4 print:hidden">
              <div className="pl-5 space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground-400">
                  In this document
                </h3>

                {/* Search */}
                <div className="relative">
                  <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-foreground-500 text-xs" />
                  <input
                    type="text"
                    placeholder="Filter sections..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 text-xs rounded-lg bg-background-100/50 border border-background-200/40 text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/60 transition-colors"
                  />
                </div>

                {/* TOC Navigation */}
                <nav className="space-y-0.5 max-h-[calc(100vh-280px)] overflow-y-auto no-scrollbar">
                  {toc
                    .filter((item) =>
                      item.title.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((item) => {
                      const isActive = activeId === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => scrollToSection(item.id)}
                          className={`w-full text-left py-1.5 text-xs transition-all duration-200 block relative cursor-pointer pl-3 border-l-2 ${
                            isActive
                              ? 'border-primary-500 text-primary-400 font-medium'
                              : 'border-transparent text-foreground-500 hover:text-foreground-200 hover:border-foreground-500'
                          }`}
                        >
                          {item.title}
                        </button>
                      );
                    })}
                </nav>

                {/* Contact Box */}
                <div className="pt-4 border-t border-background-200/40">
                  <p className="text-[11px] text-foreground-500 mb-1.5">Privacy & Compliance Inquiry?</p>
                  <a
                    href="mailto:privacy@solid-strategy.com"
                    className="text-xs text-primary-400 hover:text-primary-300 font-medium transition-colors flex items-center gap-1.5"
                  >
                    <i className="ri-mail-send-line text-sm" />
                    privacy@solid-strategy.com
                  </a>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Hide footer on print */}
      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}
