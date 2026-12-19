export interface Plan {
  id: string;
  name: string;
  tagline: string;
  price: { monthly: number; annual: number };
  badge?: string;
  highlight?: boolean;
  features: string[];
  missing?: string[];
  cta: string;
}

export const plans: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'For beginners',
    price: { monthly: 0, annual: 0 },
    features: [
      '1 Active Bot',
      'Paper Trading Only',
      '3 Strategies',
      'Basic Analytics',
      'Community Access',
      'Email Support (72h)',
    ],
    missing: ['Live Trading', 'AI Builder', 'Copy Trading', 'API Access'],
    cta: 'Start Free',
  },
  {
    id: 'basic',
    name: 'Basic',
    tagline: 'Getting started',
    price: { monthly: 19, annual: 11.40 },
    features: [
      '3 Active Bots',
      'Live Trading (2 Exch)',
      '10 Strategies',
      'Basic Backtesting (6mo)',
      'Standard Analytics',
      'Email Support (48h)',
    ],
    cta: 'Get Basic',
  },
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Growing traders',
    price: { monthly: 39, annual: 23.40 },
    features: [
      '5 Active Bots',
      'Live Trading (5 Exch)',
      '20 Strategies',
      'AI Builder (Basic)',
      'Full Backtesting (1yr)',
      'Priority Support (24h)',
    ],
    cta: 'Get Starter',
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: 'For active traders',
    price: { monthly: 59, annual: 35.40 },
    badge: 'Trending',
    features: [
      '7 Active Bots',
      'Live Trading (All Exch)',
      '15 Strategies',
      'AI Builder (Standard)',
      'Full Backtesting (3yr)',
      'Priority Support (12h)',
      'Real-time Alerts',
    ],
    cta: 'Get Plus',
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For serious traders',
    price: { monthly: 79, annual: 47.40 },
    badge: 'Most Popular',
    highlight: true,
    features: [
      '10 Active Bots',
      'Live Trading (All Exch)',
      'Unlimited Strategies',
      'Full AI Strategy Builder',
      'Full Backtesting (5yr)',
      'Copy Trading & Marketplace',
      'API Access (100 req/min)',
      'Priority Support (4h SLA)',
      'Affiliate & Referral Rewards',
    ],
    cta: 'Start 14-Day Trial',
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'For trading teams',
    price: { monthly: 129, annual: 77.40 },
    features: [
      '25 Active Bots',
      'Everything in Pro',
      'Team Workspace (3 seats)',
      'Custom AI Model Training',
      'Advanced Risk Management',
      'API Access (500 req/min)',
      'Dedicated Slack Support',
      'White-label Reports',
      'SLA 99.5% Uptime',
    ],
    cta: 'Get Business',
  },
  {
    id: 'elite',
    name: 'Elite',
    tagline: 'For power users',
    price: { monthly: 199, annual: 119.40 },
    features: [
      '50 Active Bots',
      'Everything in Business',
      'Team Workspace (10 seats)',
      'Multi-Exchange Arbitrage',
      'Custom API Integration',
      'API Access (2000 req/min)',
      'Dedicated Account Manager',
      'SSO & Advanced Security',
      'SLA 99.9% Uptime',
    ],
    cta: 'Get Elite',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'For institutions',
    price: { monthly: 299, annual: 179.40 },
    badge: 'Custom',
    features: [
      'Unlimited Active Bots',
      'Everything in Elite',
      'Team Workspace (Unlimited)',
      'Dedicated Infrastructure',
      'On-Premise Deployment',
      'API Access (Unlimited)',
      'SLA 99.99% Uptime',
      'Volume-based Pricing',
      'Quarterly Business Reviews',
    ],
    cta: 'Contact Sales',
  },
];

export interface ComparisonRow {
  feature: string;
  category?: string;
  free: string;
  basic: string;
  starter: string;
  plus: string;
  pro: string;
  business: string;
  elite: string;
  enterprise: string;
}

export const comparisonRows: ComparisonRow[] = [
  { feature: 'Active Bots', free: '1', basic: '3', starter: '5', plus: '7', pro: '10', business: '25', elite: '50', enterprise: 'Unlimited' },
  { feature: 'Live Trading', free: '—', basic: '2 Exch', starter: '5 Exch', plus: 'All Exch', pro: 'All Exch', business: 'All Exch', elite: 'All Exch', enterprise: 'All Exch' },
  { feature: 'Paper Trading', free: '✓', basic: '✓', starter: '✓', plus: '✓', pro: '✓', business: '✓', elite: '✓', enterprise: '✓' },
  { feature: 'Strategies', free: '3', basic: '10', starter: '20', plus: '15', pro: 'Unlimited', business: 'Unlimited', elite: 'Unlimited', enterprise: 'Unlimited' },
  { feature: 'AI Strategy Builder', free: '—', basic: '—', starter: 'Basic', plus: 'Standard', pro: 'Full', business: 'Full + Custom', elite: 'Full + Custom', enterprise: 'Custom Models' },
  { feature: 'Backtesting Range', free: '—', basic: '6 Months', starter: '1 Year', plus: '3 Years', pro: '5 Years', business: '10 Years', elite: 'Full History', enterprise: 'Full History' },
  { feature: 'Copy Trading', free: '—', basic: '—', starter: '—', plus: 'Browse', pro: '✓', business: '✓', elite: '✓', enterprise: '✓' },
  { feature: 'Marketplace Access', free: 'Browse', basic: 'Browse', starter: 'Browse', plus: 'Browse', pro: 'Buy & Sell', business: 'Buy & Sell', elite: 'Buy & Sell', enterprise: 'Custom' },
  { feature: 'API Access', free: '—', basic: '—', starter: '—', plus: '50/min', pro: '100/min', business: '500/min', elite: '2000/min', enterprise: 'Unlimited' },
  { feature: 'Team Workspace', free: '1', basic: '1', starter: '1', plus: '1', pro: '1', business: '3 seats', elite: '10 seats', enterprise: 'Unlimited' },
  { feature: 'Risk Management', free: 'Basic', basic: 'Basic', starter: 'Standard', plus: 'Standard', pro: 'Advanced', business: 'Advanced', elite: 'Enterprise', enterprise: 'Custom' },
  { feature: 'Arbitrage Engine', free: '—', basic: '—', starter: '—', plus: '—', pro: '—', business: '—', elite: '✓', enterprise: '✓' },
  { feature: 'Webhook Automation', free: '—', basic: '—', starter: '3', plus: '5', pro: '10', business: '25', elite: '50', enterprise: 'Unlimited' },
  { feature: 'Custom Alerts', free: '1', basic: '3', starter: '10', plus: '15', pro: '25', business: '50', elite: '100', enterprise: 'Unlimited' },
  { feature: 'White-label Reports', free: '—', basic: '—', starter: '—', plus: '—', pro: '—', business: '✓', elite: '✓', enterprise: '✓' },
  { feature: 'SSO / SAML', free: '—', basic: '—', starter: '—', plus: '—', pro: '—', business: '—', elite: '✓', enterprise: '✓' },
  { feature: 'Audit Logs', free: '—', basic: '—', starter: '—', plus: '—', pro: '—', business: '30 Days', elite: '90 Days', enterprise: 'Full' },
  { feature: 'Support SLA', free: '72h Email', basic: '48h Email', starter: '24h Priority', plus: '12h Priority', pro: '4h Priority', business: '2h Slack', elite: '1h Phone', enterprise: '15min Phone' },
  { feature: 'Uptime SLA', free: '99%', basic: '99%', starter: '99.5%', plus: '99.5%', pro: '99.5%', business: '99.5%', elite: '99.9%', enterprise: '99.99%' },
  { feature: 'Account Manager', free: '—', basic: '—', starter: '—', plus: '—', pro: '—', business: '—', elite: '✓', enterprise: 'Dedicated' },
  { feature: 'On-Premise Deploy', free: '—', basic: '—', starter: '—', plus: '—', pro: '—', business: '—', elite: '—', enterprise: '✓' },
];

export const faqItems = [
  {
    question: 'What happens when I run out of bot slots?',
    answer: 'Your existing bots continue running, but you cannot create new bots until you upgrade or delete an existing bot. We\'ll notify you when you\'re at 80% capacity.',
  },
  {
    question: 'Can I switch plans at any time?',
    answer: 'Yes! You can upgrade or downgrade anytime. When upgrading, you get immediate access to new features. When downgrading, changes apply at the end of your current billing cycle.',
  },
  {
    question: 'Is there a free trial for paid plans?',
    answer: 'Pro, Business, and Elite plans include a 14-day free trial. No credit card required to start. Enterprise plans include a custom pilot period arranged with our sales team.',
  },
  {
    question: 'What payment methods do you accept?',
    answer: 'We accept all major credit cards (Visa, Mastercard, Amex), bank transfers (ACH, Wire), Google Pay, Apple Pay, and Link via Stripe. Crypto payments (USDT, BTC) are coming soon.',
  },
  {
    question: 'Do you offer refunds?',
    answer: 'Yes, we offer a 30-day money-back guarantee on all paid plans. If you\'re not satisfied, contact support within 30 days for a full refund — no questions asked.',
  },
  {
    question: 'What is the difference between monthly and annual billing?',
    answer: 'Annual billing gives you a 40% discount compared to paying monthly. You pay for 12 months upfront at the discounted rate. You can switch between monthly and annual at any time.',
  },
  {
    question: 'Do you offer discounts for nonprofits or education?',
    answer: 'Yes! We offer 50% off for verified nonprofit organizations and educational institutions. Contact our sales team with your verification documents to apply.',
  },
  {
    question: 'Can I get an invoice for my company?',
    answer: 'Absolutely. All plans include automatic invoice generation. You can add your company name, VAT number, and billing address in your account settings. Enterprise plans include custom invoicing terms.',
  },
];

export const paymentMethods = [
  { name: 'Visa', icon: 'ri-visa-line' },
  { name: 'Mastercard', icon: 'ri-mastercard-line' },
  { name: 'Amex', icon: 'ri-bank-card-line' },
  { name: 'Bank Transfer', icon: 'ri-bank-line' },
  { name: 'ACH', icon: 'ri-arrow-left-right-line' },
  { name: 'Google Pay', icon: 'ri-google-line' },
  { name: 'Apple Pay', icon: 'ri-apple-line' },
  { name: 'Link', icon: 'ri-link' },
  { name: 'iDEAL', icon: 'ri-bank-card-2-line' },
  { name: 'SEPA', icon: 'ri-global-line' },
  { name: 'Crypto (Soon)', icon: 'ri-bit-coin-line' },
  { name: 'Wire', icon: 'ri-exchange-dollar-line' },
];