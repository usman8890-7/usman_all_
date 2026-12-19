import { useState, useEffect } from 'react';

export interface CookiePreferences {
  necessary: boolean;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
}

const DEFAULT_PREFERENCES: CookiePreferences = {
  necessary: true,
  functional: true,
  analytics: true,
  marketing: false,
};

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 ease-in-out relative cursor-pointer shrink-0 inline-flex items-center ${
        checked ? 'bg-primary-500' : 'bg-background-300/80'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    const saved = localStorage.getItem('ss_cookie_consent');
    if (!saved) {
      // Delay slightly for smooth page entrance
      const timer = setTimeout(() => setShowBanner(true), 1000);
      return () => clearTimeout(timer);
    } else {
      try {
        setPreferences(JSON.parse(saved));
      } catch {
        /* fallback */
      }
    }
  }, []);

  // Listen for custom trigger to re-open settings from footer or policy pages
  useEffect(() => {
    const handleReopen = () => {
      setShowModal(true);
      setShowBanner(false);
    };
    window.addEventListener('open-cookie-settings', handleReopen);
    return () => window.removeEventListener('open-cookie-settings', handleReopen);
  }, []);

  const saveConsent = (prefs: CookiePreferences) => {
    setPreferences(prefs);
    localStorage.setItem('ss_cookie_consent', JSON.stringify(prefs));
    setShowBanner(false);
    setShowModal(false);
  };

  const handleAcceptAll = () => {
    saveConsent({ necessary: true, functional: true, analytics: true, marketing: true });
  };

  const handleRejectNonEssential = () => {
    saveConsent({ necessary: true, functional: false, analytics: false, marketing: false });
  };

  const handleSaveCustom = () => {
    saveConsent(preferences);
  };

  return (
    <>
      {/* FLOATING CONSENT BANNER (First Time Visitors) */}
      {showBanner && !showModal && (
        <div className="fixed bottom-5 left-5 right-5 sm:left-6 sm:right-auto sm:max-w-md z-[100] animate-in fade-in slide-in-from-bottom-5 duration-300 font-body">
          <div className="p-5 rounded-2xl bg-background-100 border border-background-200 shadow-2xl space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <i className="ri-shield-keyhole-line text-base text-foreground-300" />
                <h3 className="text-sm font-semibold text-foreground-50 font-heading">
                  We respect your privacy
                </h3>
              </div>
              <button
                onClick={handleRejectNonEssential}
                className="text-foreground-500 hover:text-foreground-200 transition-colors p-0.5 rounded cursor-pointer"
                title="Dismiss"
              >
                <i className="ri-close-line text-base" />
              </button>
            </div>

            <p className="text-xs text-foreground-400 leading-relaxed font-normal">
              Solid Strategy uses cookies to keep your session secure, remember preferences, and optimize platform speeds. Read our{' '}
              <a href="/legal/cookies" className="text-foreground-200 hover:text-primary-400 underline underline-offset-2 transition-colors">Cookie Policy</a>.
            </p>

            <div className="flex items-center gap-2 pt-1 border-t border-background-200/40">
              <button
                onClick={handleAcceptAll}
                className="flex-1 py-2 px-3.5 rounded-xl text-xs font-semibold bg-primary-500 hover:bg-primary-600 text-white transition-all cursor-pointer shadow-xs active:scale-[0.98]"
              >
                Accept All
              </button>
              <button
                onClick={handleRejectNonEssential}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-background-200/40 hover:bg-background-200/80 text-foreground-200 border border-background-200/60 transition-all cursor-pointer active:scale-[0.98]"
              >
                Essential Only
              </button>
              <button
                onClick={() => setShowModal(true)}
                className="py-2 px-2.5 rounded-xl text-xs font-medium text-foreground-400 hover:text-foreground-100 hover:bg-background-200/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                Preferences
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANAGE PREFERENCES MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/65 animate-in fade-in duration-200 font-body">
          <div className="w-full max-w-lg rounded-2xl bg-background-100 border border-background-200 shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-background-200/40 pb-4">
              <div className="flex items-center gap-2.5">
                <i className="ri-settings-4-line text-lg text-foreground-300" />
                <div>
                  <h2 className="text-base font-bold text-foreground-50 font-heading">
                    Cookie Preferences
                  </h2>
                  <p className="text-xs text-foreground-500">Customize how Solid Strategy handles your data</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded-lg bg-background-200/40 flex items-center justify-center text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer border border-background-200/50"
              >
                <i className="ri-close-line text-base" />
              </button>
            </div>

            {/* Preference Categories */}
            <div className="space-y-3 max-h-[55vh] overflow-y-auto no-scrollbar pr-1">
              {/* Category 1: Necessary */}
              <div className="p-4 rounded-xl border border-background-200/60 bg-background-200/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-shield-keyhole-line text-foreground-300" />
                    Strictly Necessary Cookies
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-primary-500/10 text-primary-400 border border-primary-500/20 uppercase tracking-wider">
                    Always Active
                  </span>
                </div>
                <p className="text-[11px] text-foreground-500 leading-relaxed">
                  Essential for logging into your account, maintaining JWT session tokens, and preventing CSRF attacks. Cannot be disabled.
                </p>
              </div>

              {/* Category 2: Functional */}
              <div className="p-4 rounded-xl border border-background-200/60 bg-background-200/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-contrast-line text-foreground-300" />
                    Functional &amp; Preference Cookies
                  </span>
                  <ToggleSwitch
                    checked={preferences.functional}
                    onChange={() => setPreferences({ ...preferences, functional: !preferences.functional })}
                  />
                </div>
                <p className="text-[11px] text-foreground-500 leading-relaxed">
                  Remembers your selected color theme (AMOLED, Dark, Light), default trading currency, and chart timeframe preferences.
                </p>
              </div>

              {/* Category 3: Analytics */}
              <div className="p-4 rounded-xl border border-background-200/60 bg-background-200/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-line-chart-line text-foreground-300" />
                    Analytics &amp; Performance Telemetry
                  </span>
                  <ToggleSwitch
                    checked={preferences.analytics}
                    onChange={() => setPreferences({ ...preferences, analytics: !preferences.analytics })}
                  />
                </div>
                <p className="text-[11px] text-foreground-500 leading-relaxed">
                  Collects aggregated, anonymized metrics on backtest node loading times, page performance, and error frequencies.
                </p>
              </div>

              {/* Category 4: Marketing */}
              <div className="p-4 rounded-xl border border-background-200/60 bg-background-200/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-100 flex items-center gap-1.5">
                    <i className="ri-notification-3-line text-foreground-300" />
                    Marketing &amp; Attribution Tracking
                  </span>
                  <ToggleSwitch
                    checked={preferences.marketing}
                    onChange={() => setPreferences({ ...preferences, marketing: !preferences.marketing })}
                  />
                </div>
                <p className="text-[11px] text-foreground-500 leading-relaxed">
                  Tracks affiliate referral parameters to reward strategy creators and promotional partners.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-background-200/40">
              <button
                onClick={handleRejectNonEssential}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer"
              >
                Essential Only
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveCustom}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-background-200 hover:bg-background-300 text-foreground-100 border border-background-300/60 transition-all cursor-pointer"
                >
                  Save Choices
                </button>
                <button
                  onClick={handleAcceptAll}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary-500 hover:bg-primary-600 text-white transition-all cursor-pointer shadow-xs"
                >
                  Accept All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
