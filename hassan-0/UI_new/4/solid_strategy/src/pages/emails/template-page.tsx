import React from 'react';
import { useParams, Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

// Auth Templates
import OtpVerificationEmail from './templates/auth/OtpVerificationEmail';
import WelcomeEmail from './templates/auth/WelcomeEmail';
import NewIpLoginEmail from './templates/auth/NewIpLoginEmail';
import PasswordResetEmail from './templates/auth/PasswordResetEmail';
import AccountCreatedEmail from './templates/auth/AccountCreatedEmail';

// Trading Templates
import TradeOpenedEmail from './templates/trading/TradeOpenedEmail';
import TradeTakeProfitEmail from './templates/trading/TradeTakeProfitEmail';
import TradeStopLossEmail from './templates/trading/TradeStopLossEmail';
import OrderFilledEmail from './templates/trading/OrderFilledEmail';

// Exchange Templates
import ApiKeyLinkedEmail from './templates/exchange/ApiKeyLinkedEmail';
import ApiKeyExpiredEmail from './templates/exchange/ApiKeyExpiredEmail';
import ExchangeConnectedEmail from './templates/exchange/ExchangeConnectedEmail';

// Portfolio Templates
import WeeklySummaryEmail from './templates/portfolio/WeeklySummaryEmail';
import MonthlyReportEmail from './templates/portfolio/MonthlyReportEmail';
import DailyPnlEmail from './templates/portfolio/DailyPnlEmail';

// Promotional Templates
import NewFeatureEmail from './templates/promotional/NewFeatureEmail';
import SpecialOfferEmail from './templates/promotional/SpecialOfferEmail';
import UpgradeReminderEmail from './templates/promotional/UpgradeReminderEmail';
import ReferralEmail from './templates/promotional/ReferralEmail';

// Account Templates
import SubscriptionConfirmationEmail from './templates/account/SubscriptionConfirmationEmail';
import BillingReceiptEmail from './templates/account/BillingReceiptEmail';
import SecurityAlertEmail from './templates/account/SecurityAlertEmail';
import BotStatusEmail from './templates/account/BotStatusEmail';
import SignalAlertEmail from './templates/account/SignalAlertEmail';

import { emailTemplates } from './templates';

type TemplateComponent = () => React.ReactElement;

const templateMap: Record<string, TemplateComponent> = {
  'otp-verification': OtpVerificationEmail,
  'welcome': WelcomeEmail,
  'new-ip-login': NewIpLoginEmail,
  'password-reset': PasswordResetEmail,
  'account-created': AccountCreatedEmail,
  'trade-opened': TradeOpenedEmail,
  'trade-take-profit': TradeTakeProfitEmail,
  'trade-stop-loss': TradeStopLossEmail,
  'order-filled': OrderFilledEmail,
  'api-key-linked': ApiKeyLinkedEmail,
  'api-key-expired': ApiKeyExpiredEmail,
  'exchange-connected': ExchangeConnectedEmail,
  'weekly-summary': WeeklySummaryEmail,
  'monthly-report': MonthlyReportEmail,
  'daily-pnl': DailyPnlEmail,
  'new-feature': NewFeatureEmail,
  'special-offer': SpecialOfferEmail,
  'upgrade-reminder': UpgradeReminderEmail,
  'referral': ReferralEmail,
  'subscription-confirmation': SubscriptionConfirmationEmail,
  'billing-receipt': BillingReceiptEmail,
  'security-alert': SecurityAlertEmail,
  'bot-status': BotStatusEmail,
  'signal-alert': SignalAlertEmail,
};

export default function EmailTemplatePage() {
  const { category, templateId } = useParams<{ category: string; templateId: string }>();
  const TemplateComponent = templateId ? templateMap[templateId] : null;
  const templateInfo = emailTemplates.find((t) => t.id === templateId);

  return (
    <AppLayout>
      <div className="animate-fade-in">
        {/* Back Nav */}
        <div className="flex items-center gap-3 mb-6">
          <Link
            to="/emails"
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer"
            style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200) / 0.4)', color: 'oklch(var(--foreground-400))' }}
          >
            <i className="ri-arrow-left-line text-sm" />
          </Link>
          <div>
            <h1 className="text-lg font-bold" style={{ color: 'oklch(var(--foreground-50))' }}>
              {templateInfo?.title || 'Email Template'}
            </h1>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
              {templateInfo?.subject || 'Preview the email template below'}
            </p>
          </div>
        </div>

        {/* Render Template */}
        {TemplateComponent ? (
          <TemplateComponent />
        ) : (
          <div className="text-center py-20">
            <i className="ri-mail-close-line text-5xl mb-4 block" style={{ color: 'oklch(var(--foreground-600))' }} />
            <h2 className="text-lg font-bold mb-2" style={{ color: 'oklch(var(--foreground-50))' }}>
              Template Not Found
            </h2>
            <p className="text-sm mb-6" style={{ color: 'oklch(var(--foreground-500))' }}>
              The email template "{templateId}" in category "{category}" doesn't exist.
            </p>
            <Link
              to="/emails"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
              style={{ background: 'oklch(var(--primary-500))' }}
            >
              <i className="ri-arrow-left-line" />
              Back to Templates
            </Link>
          </div>
        )}
      </div>
    </AppLayout>
  );
}