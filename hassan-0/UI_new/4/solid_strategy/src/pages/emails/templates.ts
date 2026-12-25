export type EmailCategory = 'auth' | 'trading' | 'exchange' | 'portfolio' | 'promotional' | 'account';

export interface EmailTemplate {
  id: string;
  category: EmailCategory;
  title: string;
  description: string;
  icon: string;
  subject: string;
  trigger: string;
}

export const emailCategories: { key: EmailCategory; label: string; icon: string; color: string }[] = [
  { key: 'auth', label: 'Authentication', icon: 'ri-shield-keyhole-line', color: 'accent' },
  { key: 'trading', label: 'Trading', icon: 'ri-line-chart-line', color: 'primary' },
  { key: 'exchange', label: 'Exchange & API', icon: 'ri-links-line', color: 'secondary' },
  { key: 'portfolio', label: 'Portfolio Reports', icon: 'ri-pie-chart-2-line', color: 'accent' },
  { key: 'promotional', label: 'Promotional & Offers', icon: 'ri-megaphone-line', color: 'secondary' },
  { key: 'account', label: 'Account & Security', icon: 'ri-user-settings-line', color: 'primary' },
];

export const emailTemplates: EmailTemplate[] = [
  // === AUTH ===
  {
    id: 'otp-verification',
    category: 'auth',
    title: 'OTP Verification Code',
    description: 'One-time password sent via email, SMS, or WhatsApp for secure authentication',
    icon: 'ri-smartphone-line',
    subject: 'Your Solid Strategy Verification Code — 123456',
    trigger: 'User requests OTP during login, signup, or sensitive action',
  },
  {
    id: 'welcome',
    category: 'auth',
    title: 'Welcome Email',
    description: 'Onboarding welcome message with getting-started guide for new users',
    icon: 'ri-hand-heart-line',
    subject: 'Welcome to Solid Strategy! Start Your Trading Journey',
    trigger: 'Immediately after successful account registration',
  },
  {
    id: 'new-ip-login',
    category: 'auth',
    title: 'New IP / Device Login Alert',
    description: 'Security alert when account is accessed from a new IP or device',
    icon: 'ri-alert-line',
    subject: 'Security Alert: New Login Detected on Your Solid Strategy Account',
    trigger: 'Login detected from unrecognized IP address or device',
  },
  {
    id: 'password-reset',
    category: 'auth',
    title: 'Password Reset',
    description: 'Secure password reset link with expiry timer for account recovery',
    icon: 'ri-lock-password-line',
    subject: 'Reset Your Solid Strategy Password',
    trigger: 'User clicks "Forgot Password" and requests password reset',
  },
  {
    id: 'account-created',
    category: 'auth',
    title: 'Account Created Confirmation',
    description: 'Confirmation email after successful registration with next steps',
    icon: 'ri-user-star-line',
    subject: 'Your Solid Strategy Account is Ready!',
    trigger: 'After email/OTP verification is completed',
  },

  // === TRADING ===
  {
    id: 'trade-opened',
    category: 'trading',
    title: 'Trade Opened',
    description: 'Notification when a new trade position is opened via bot or manual',
    icon: 'ri-arrow-up-circle-line',
    subject: 'New Trade Opened: BTC/USDT Long Position',
    trigger: 'New position opened by bot or manual trading',
  },
  {
    id: 'trade-take-profit',
    category: 'trading',
    title: 'Take Profit Hit',
    description: 'Celebration email when a trade reaches its take profit target',
    icon: 'ri-trophy-line',
    subject: 'Profit Target Reached! Trade Closed with +3.42% Gain',
    trigger: 'Trade closes at take profit price level',
  },
  {
    id: 'trade-stop-loss',
    category: 'trading',
    title: 'Stop Loss Triggered',
    description: 'Notification when stop loss is hit with analysis and next steps',
    icon: 'ri-shield-flash-line',
    subject: 'Stop Loss Triggered: Position Closed to Protect Capital',
    trigger: 'Trade closes at stop loss price level',
  },
  {
    id: 'order-filled',
    category: 'trading',
    title: 'Order Filled',
    description: 'Confirmation when a limit, market, or conditional order is executed',
    icon: 'ri-check-double-line',
    subject: 'Order Filled: Buy 0.25 BTC at $97,842',
    trigger: 'Any order type is fully executed on exchange',
  },

  // === EXCHANGE ===
  {
    id: 'api-key-linked',
    category: 'exchange',
    title: 'API Key Successfully Linked',
    description: 'Confirmation when exchange API keys are connected and verified',
    icon: 'ri-plug-line',
    subject: 'Binance API Key Successfully Connected to Solid Strategy',
    trigger: 'Exchange API keys are validated and saved',
  },
  {
    id: 'api-key-expired',
    category: 'exchange',
    title: 'API Key Expired / Error',
    description: 'Urgent notification when API keys expire or permissions are insufficient',
    icon: 'ri-error-warning-line',
    subject: 'Action Required: Binance API Key Has Expired',
    trigger: 'API connection fails due to expired key or permission change',
  },
  {
    id: 'exchange-connected',
    category: 'exchange',
    title: 'New Exchange Connected',
    description: 'Welcome email with capabilities list when a new exchange is added',
    icon: 'ri-exchange-line',
    subject: 'Bybit Exchange Successfully Connected to Your Account',
    trigger: 'A new exchange is successfully linked to the account',
  },

  // === PORTFOLIO ===
  {
    id: 'weekly-summary',
    category: 'portfolio',
    title: 'Weekly Portfolio Summary',
    description: 'Comprehensive weekly performance report with P&L, top trades, and allocations',
    icon: 'ri-calendar-check-line',
    subject: 'Your Weekly Portfolio Report — July 28 - Aug 3, 2026',
    trigger: 'Scheduled every Sunday at 10:00 UTC',
  },
  {
    id: 'monthly-report',
    category: 'portfolio',
    title: 'Monthly Performance Report',
    description: 'In-depth monthly analysis with win rate, drawdown, and strategy performance',
    icon: 'ri-file-chart-line',
    subject: 'August 2026 Performance Report — +18.4% Portfolio Growth',
    trigger: 'Scheduled 1st of each month at 08:00 UTC',
  },
  {
    id: 'daily-pnl',
    category: 'portfolio',
    title: 'Daily P&L Summary',
    description: 'Quick daily snapshot of profit/loss across all active bots and positions',
    icon: 'ri-bar-chart-line',
    subject: 'Daily P&L: +$1,248.50 — 3 Winning Bots Today',
    trigger: 'Scheduled daily at 22:00 UTC',
  },

  // === PROMOTIONAL ===
  {
    id: 'new-feature',
    category: 'promotional',
    title: 'New Feature Announcement',
    description: 'Exciting product update showcasing new capabilities and improvements',
    icon: 'ri-rocket-2-line',
    subject: 'Introducing AI Strategy Builder — No-Code Trading Automation',
    trigger: 'Major feature release or product update',
  },
  {
    id: 'special-offer',
    category: 'promotional',
    title: 'Special Offer / Promotion',
    description: 'Limited-time discount, promo code, or seasonal campaign email',
    icon: 'ri-gift-2-line',
    subject: 'Limited Time: 50% Off Pro Plan — 48 Hours Only!',
    trigger: 'Marketing campaign or seasonal promotion',
  },
  {
    id: 'upgrade-reminder',
    category: 'promotional',
    title: 'Subscription Upgrade Reminder',
    description: 'Personalized upgrade suggestion based on usage patterns and limits',
    icon: 'ri-arrow-up-line',
    subject: 'You\'re Almost at Your Limit — Upgrade to Pro',
    trigger: 'User hits 80% of plan limits or trial ending soon',
  },
  {
    id: 'referral',
    category: 'promotional',
    title: 'Referral Program',
    description: 'Invite friends and earn rewards — referral link sharing email',
    icon: 'ri-share-forward-line',
    subject: 'Invite Friends & Earn 30% Commission on Solid Strategy',
    trigger: 'User joins referral program or referral milestone reached',
  },

  // === ACCOUNT ===
  {
    id: 'subscription-confirmation',
    category: 'account',
    title: 'Subscription Confirmation',
    description: 'Receipt and welcome message after purchasing a paid subscription plan',
    icon: 'ri-bill-line',
    subject: 'Your Solid Strategy Pro Plan is Active!',
    trigger: 'Successful payment for a subscription plan',
  },
  {
    id: 'billing-receipt',
    category: 'account',
    title: 'Billing Receipt / Invoice',
    description: 'Monthly or annual payment receipt with invoice details',
    icon: 'ri-receipt-line',
    subject: 'Payment Receipt: Solid Strategy Pro Plan — $49.99',
    trigger: 'Recurring subscription payment processed',
  },
  {
    id: 'security-alert',
    category: 'account',
    title: 'Security Alert',
    description: 'Critical security notifications — password change, 2FA toggle, API changes',
    icon: 'ri-shield-check-line',
    subject: 'Security Update: Two-Factor Authentication Enabled',
    trigger: 'Security setting changed or suspicious activity detected',
  },
  {
    id: 'bot-status',
    category: 'account',
    title: 'Bot Status Notification',
    description: 'Alert when a trading bot starts, stops, errors, or completes its strategy',
    icon: 'ri-robot-2-line',
    subject: 'Bot Status: BTC Grid Bot Has Stopped — Review Required',
    trigger: 'Bot status changes (started, stopped, error, completed)',
  },
  {
    id: 'signal-alert',
    category: 'account',
    title: 'Trading Signal Alert',
    description: 'Real-time signal notification for configured trading alerts and signals',
    icon: 'ri-flashlight-line',
    subject: 'Signal Alert: BTC/USDT Bullish Breakout Detected',
    trigger: 'Trading signal conditions are met based on user configuration',
  },
];