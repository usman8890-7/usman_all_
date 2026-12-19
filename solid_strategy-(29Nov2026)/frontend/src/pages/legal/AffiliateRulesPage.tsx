import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Partner Eligibility & Onboarding Guidelines' },
  { id: 'sec-2', title: '2. Attribution Tracking & 90-Day Cookie Window Rules' },
  { id: 'sec-3', title: '3. Recurring 30% Lifetime Commission Structure' },
  { id: 'sec-4', title: '4. Monthly Settlement Schedule & Minimum $50 Threshold' },
  { id: 'sec-5', title: '5. Strict Anti-Spam Policy & Prohibited Practices' },
  { id: 'sec-6', title: '6. Brand Trademark & Search Engine Ad Bidding Policy' },
  { id: 'sec-7', title: '7. Account Termination & Commission Forfeiture Criteria' },
  { id: 'sec-8', title: '8. Affiliate Support & Strategic Partnerships Contact' },
];

export default function AffiliateRulesPage() {
  return (
    <LegalLayout
      title="Affiliate & Referral Rules"
      subtitle="Exhaustive partner guidelines governing referral tracking attribution parameters, 30% recurring monthly lifetime commission payout schedules, prohibited promotional practices, and brand trademark policies."
      lastUpdated="August 1, 2026"
      readTime="12 min"
      icon="ri-links-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs text-foreground-300 leading-relaxed uppercase tracking-wider font-semibold">
        Partner Program Transparency — Earn 30% recurring monthly commission on referred paid subscriptions with transparent 90-day tracking attribution and zero payout caps.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Partner Eligibility &amp; Onboarding Guidelines" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The Solid Strategy Affiliate &amp; Referral Program is open to quantitative traders, financial content creators, educators, algorithm reviewers, and trading communities seeking to earn recurring revenue by introducing active subscribers to Solid Strategy.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Application to the partner program is free and provides instant access to the Partner Portal, custom ref links, promotional banners, real-time click/conversion analytics, and payout management tools.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Attribution Tracking &amp; 90-Day Cookie Window Rules" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Referrals are tracked using unique encrypted partner referral links. Our tracking engine maintains a <strong className="text-foreground-200 font-semibold">90-day first-click attribution cookie window</strong>.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          When a prospective user clicks your referral link and registers an account on Solid Strategy within 90 days, your partner account receives perpetual attribution credit for that user's subscription lifecycle.
        </p>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Recurring 30% Lifetime Commission Structure" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Partners earn a competitive <strong className="text-foreground-200 font-semibold">30% recurring monthly commission</strong> on all net subscription fees paid by referred users. Commissions recur every month for as long as the referred user maintains an active paid subscription tier (Free Trial conversions included).
        </p>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Monthly Settlement Schedule &amp; Minimum $50 Threshold" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Partner earnings are calculated on the 1st of each calendar month and remitted automatically on the 15th via USDT (TRC-20/ERC-20), USDC, or direct SEPA/SWIFT bank wire once accrued earnings meet the minimum $50 payout threshold.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Strict Anti-Spam Policy &amp; Prohibited Practices" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Partners must adhere strictly to ethical promotion standards. Prohibited practices include:
        </p>
        <div className="space-y-4 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Unsolicited Spam Communications:</strong> Sending unsolicited commercial emails, mass Telegram/Discord DMs, or forum spam.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Fabricated Profit Claims:</strong> Promising guaranteed trading returns or posting misleading financial performance screenshots.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Self-Referral Exploitation:</strong> Creating alternative accounts using your own ref link to claim discounts on personal subscription plans.</Li>
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Brand Trademark &amp; Search Engine Ad Bidding Policy" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Bidding on trademarked brand keywords ("Solid Strategy", "SolidStrategy", "Solid Strategy Bot") on search engines (Google Ads, Bing Ads, DuckDuckGo) or domain squatting on brand misspellings is strictly prohibited and results in immediate partner disqualification.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Account Termination &amp; Commission Forfeiture Criteria" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Violation of anti-spam policies, brand trademark rules, or fraudulent referral activity leads to permanent partner account termination, link deactivation, and forfeiture of all unpaid accrued commissions.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Affiliate Support &amp; Strategic Partnerships Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For custom high-volume partner tiers, co-marketing sponsorships, or affiliate payout support, contact:
        </p>
        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm font-heading">Solid Strategy Partner Relations &amp; Affiliate Operations</p>
          <a href="mailto:affiliates@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors block text-sm">affiliates@solid-strategy.com</a>
        </div>
      </section>
    </LegalLayout>
  );
}
