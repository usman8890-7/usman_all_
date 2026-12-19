/**
 * Solid Strategy Responsive HTML Email Templates
 * Standardized premium styling with rich aesthetics (dark theme) matching the platform.
 */

/// Base Wrapper that surrounds all emails
function emailWrapper(title: string, bodyContent: string, preheaderText = ''): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    @media only screen and (max-width: 600px) {
      .container {
        width: 100% !important;
        padding: 15px !important;
      }
      .content-card {
        padding: 24px !important;
      }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #07080a; color: #f3f4f6; -webkit-font-smoothing: antialiased;">
  <!-- Preheader text for inbox preview -->
  <span style="display: none !important; visibility: hidden; opacity: 0; color: transparent; height: 0; width: 0;">${preheaderText}</span>
  
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #07080a; table-layout: fixed;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="560" class="container" style="width: 560px;">
          <!-- Header Logo -->
          <tr>
            <td align="center" style="padding-bottom: 30px;">
              <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                <tr>
                  <!-- Logo Icon -->
                  <td style="padding-right: 12px; vertical-align: middle;">
                    <img src="cid:logo" alt="Solid Strategy" width="40" height="40" style="display: block; border: 0; width: 40px; height: 40px;" />
                  </td>
                  <!-- Logo Text -->
                  <td style="font-size: 24px; font-weight: 800; color: #3b82f6; letter-spacing: -0.5px; font-family: 'Inter', sans-serif; vertical-align: middle;">
                    <span style="color: #ffffff;">Solid</span> Strategy
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Content Card -->
          <tr>
            <td class="content-card" style="background-color: #0e1117; border: 1px solid #1f242e; border-radius: 20px; padding: 40px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);">
              ${bodyContent}
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td align="center" style="padding-top: 30px; color: #6b7280; font-size: 11px; line-height: 18px; text-align: center;">
              <p style="margin: 0 0 10px 0;">
                Sent by Solid Strategy AI-Powered Crypto Trading Platform.
              </p>
              <p style="margin: 0 0 10px 0;">
                <a href="https://solid-strategy.com/support" style="color: #3b82f6; text-decoration: none; font-weight: 500;">Support Center</a> &nbsp;|&nbsp; 
                <a href="https://solid-strategy.com/privacy" style="color: #3b82f6; text-decoration: none; font-weight: 500;">Privacy Policy</a> &nbsp;|&nbsp; 
                <a href="https://solid-strategy.com/terms" style="color: #3b82f6; text-decoration: none; font-weight: 500;">Terms of Service</a>
              </p>
              <p style="margin: 0;">
                &copy; \${new Date().getFullYear()} Solid Strategy. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Button HTML helper
function emailButton(text: string, url: string): string {
  return `<table border="0" cellpadding="0" cellspacing="0" style="margin: 25px 0;">
    <tr>
      <td>
        <a href="${url}" target="_blank" style="background-color: #3b82f6; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 12px rgba(30, 64, 175, 0.3); font-family: 'Inter', sans-serif;">
          ${text}
        </a>
      </td>
    </tr>
  </table>`;
}

// Templates mapping object
export const EmailTemplates = {
  // === AUTHENTICATION ===
  welcome: (context: { name: string }) => {
    const title = 'Welcome to Solid Strategy';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Welcome, ${context.name}!</h2>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Thank you for choosing Solid Strategy. We are thrilled to help you automate your crypto trading strategies using our state-of-the-art AI.
      </p>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Here are the first steps to kickstart your journey:
      </p>
      <ol style="margin: 0 0 20px 0; padding-left: 20px; font-size: 14px; line-height: 22px; color: #9ca3af;">
        <li style="margin-bottom: 8px;">Link your exchange API keys securely.</li>
        <li style="margin-bottom: 8px;">Build your first strategy using our natural language AI Strategy Builder.</li>
        <li style="margin-bottom: 8px;">Backtest your strategy against 5 years of historical data.</li>
        <li style="margin-bottom: 8px;">Launch a paper or live trading bot.</li>
      </ol>
      ${emailButton('Go to Dashboard', 'https://solid-strategy.com/app/dashboard')}
      <p style="margin: 20px 0 0 0; font-size: 12px; color: #6b7280; border-t: 1px solid #1f242e; padding-top: 15px;">
        Need help? Check out our <a href="https://solid-strategy.com/resources/help-center" style="color: #006ae8; text-decoration: none;">Help Center</a> or email support@solid-strategy.com.
      </p>
    `;
    return emailWrapper(title, body, 'Your automated trading journey starts here.');
  },

  otp: (context: { name: string; code: string; expiryMinutes?: number }) => {
    const title = 'Your Verification Code';
    const expiry = context.expiryMinutes || 15;
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Verify Your Identity</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name || 'there'},<br>
        You requested a verification code to access your Solid Strategy account. Use the code below to complete your authentication.
      </p>
      
      <!-- OTP display -->
      <div style="background-color: rgba(0, 106, 232, 0.08); border: 1px solid rgba(0, 106, 232, 0.2); border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 10px; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 1.5px; display: block; margin-bottom: 8px;">Verification Code</span>
        <span style="font-size: 32px; font-weight: 800; color: #ffffff; letter-spacing: 6px; font-family: monospace;">${context.code}</span>
      </div>

      <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 20px; color: #f59e0b;">
        <strong>Warning:</strong> This code is valid for ${expiry} minutes. For security, never share this code with anyone.
      </p>
      <p style="margin: 20px 0 0 0; font-size: 12px; color: #6b7280; border-top: 1px solid #1f242e; padding-top: 15px;">
        If you did not request this code, please ignore this email or contact support if you suspect unauthorized access.
      </p>
    `;
    return emailWrapper(title, body, `Your Solid Strategy verification code is ${context.code}`);
  },

  two_factor: (context: { name?: string; code: string }) => {
    const title = 'Two-Factor Authentication Code';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Two-Factor Authentication</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name || 'there'},<br>
        Please enter the following 6-digit code to complete your two-factor login.
      </p>
      
      <div style="background-color: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.2); border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 10px; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 1.5px; display: block; margin-bottom: 8px;">2FA Verification Code</span>
        <span style="font-size: 32px; font-weight: 800; color: #ffffff; letter-spacing: 6px; font-family: monospace;">${context.code}</span>
      </div>

      <p style="margin: 0; font-size: 12px; color: #6b7280; border-top: 1px solid #1f242e; padding-top: 15px;">
        If you did not attempt to sign in, please secure your password immediately.
      </p>
    `;
    return emailWrapper(title, body, `Your 2FA verification code is ${context.code}`);
  },

  password_reset: (context: { name?: string; code: string; expiryMinutes?: number }) => {
    const title = 'Reset Your Password';
    const expiry = context.expiryMinutes || 15;
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Password Reset Request</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name || 'there'},<br>
        We received a request to reset the password for your Solid Strategy account. Use the verification code below to complete your password reset.
      </p>
      
      <!-- OTP display -->
      <div style="background-color: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.2); border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 10px; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 1.5px; display: block; margin-bottom: 8px;">Verification Code</span>
        <span style="font-size: 32px; font-weight: 800; color: #ffffff; letter-spacing: 6px; font-family: monospace;">${context.code}</span>
      </div>

      <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 20px; color: #f59e0b;">
        <strong>Warning:</strong> This code is valid for ${expiry} minutes. For security, never share this code with anyone.
      </p>
      <p style="margin: 20px 0 0 0; font-size: 12px; color: #6b7280; border-top: 1px solid #1f242e; padding-top: 15px;">
        If you did not request a password reset, please ignore this email. Your password will remain secure and unchanged.
      </p>
    `;
    return emailWrapper(title, body, `Your password reset code is ${context.code}`);
  },

  login_alert: (context: { name: string; ipAddress: string; device: string; location: string; time: string }) => {
    const title = 'Security Alert: New Login';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ef4444; font-size: 20px; font-weight: 700;">New Login Detected</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        A new login was detected on your Solid Strategy account from a device or location we don't recognize.
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Device:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.device}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">IP Address:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.ipAddress}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Location:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.location}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Time:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.time}</td>
        </tr>
      </table>

      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        If this was you, no action is needed. 
      </p>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #f59e0b;">
        <strong>If this was not you:</strong> Please change your password immediately and revoke any active API key connections.
      </p>
      ${emailButton('Secure Account', 'https://solid-strategy.com/app/settings/security')}
    `;
    return emailWrapper(title, body, 'Security warning: unrecognized login detected.');
  },

  trial_started: (context: { name: string; daysRemaining: number; endDate: string }) => {
    const title = 'Your Pro Trial is Active';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Your Free Trial Has Started!</h2>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        Welcome to your <strong>${context.daysRemaining}-day free trial</strong> of Solid Strategy Pro.
      </p>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        During your trial, you have full access to:
      </p>
      <ul style="margin: 0 0 20px 0; padding-left: 20px; font-size: 14px; line-height: 22px; color: #9ca3af;">
        <li>AI Strategy Builder with Unlimited prompts</li>
        <li>10 Active Trading Bots (Spot & Futures)</li>
        <li>Sub-millisecond trade execution latency</li>
        <li>Priority Customer Support</li>
      </ul>
      <p style="margin: 0 0 20px 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
        Your trial is scheduled to end on <strong>${context.endDate}</strong>. We won't charge you anything during this period.
      </p>
      ${emailButton('Start Trading', 'https://solid-strategy.com/app/dashboard')}
    `;
    return emailWrapper(title, body, 'Enjoy your Pro trial of Solid Strategy.');
  },

  onboarding: (context: { name: string }) => {
    const title = 'Getting Started with Solid Strategy';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Onboarding Guide</h2>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        Let's make sure you get the most out of Solid Strategy. Here's a quick guide to setting up your first AI trading bot.
      </p>
      <h3 style="color: #ffffff; font-size: 16px; margin: 20px 0 10px 0;">Step 1: Connect your Exchange</h3>
      <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
        Navigate to Exchange Connections and link your Binance or Bybit API key. Read-only API permissions are sufficient to start.
      </p>
      <h3 style="color: #ffffff; font-size: 16px; margin: 20px 0 10px 0;">Step 2: Generate a Strategy</h3>
      <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
        Type something like "EMA crossover strategy with RSI filter" in our AI strategy builder, and watch the AI write the code.
      </p>
      <h3 style="color: #ffffff; font-size: 16px; margin: 20px 0 10px 0;">Step 3: Run a Backtest</h3>
      <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
        Test the strategy performance on historical data before risking capital. Check win rates, Sharpe ratio, and drawdown limits.
      </p>
      ${emailButton('Read Docs', 'https://solid-strategy.com/resources/docs')}
    `;
    return emailWrapper(title, body, 'A quick setup guide for your AI bot.');
  },

  // === BILLING ===
  subscription_created: (context: { name: string; planName: string; amount: string; billingPeriod: string; startDate: string; renewalDate: string; transactionId: string }) => {
    const title = 'Subscription Activated';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #006ae8; font-size: 22px; font-weight: 700;">Subscription Active</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        Your paid subscription to Solid Strategy <strong>${context.planName}</strong> is now active. Thank you for your business!
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Plan:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.planName}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Amount:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.amount} / ${context.billingPeriod}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Start Date:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.startDate}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Renewal Date:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.renewalDate}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Reference ID:</td>
          <td style="padding: 4px 0; color: #ffffff; font-family: monospace; font-size: 12px;">${context.transactionId}</td>
        </tr>
      </table>
      
      ${emailButton('Manage Subscription', 'https://solid-strategy.com/app/settings/billing')}
    `;
    return emailWrapper(title, body, `Your Solid Strategy ${context.planName} subscription is active.`);
  },

  payment_success: (context: { name: string; planName: string; amount: string; billingPeriod: string; invoiceId: string }) => {
    const title = 'Payment Successful';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #009910; font-size: 22px; font-weight: 700;">Payment Confirmed</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        We have successfully processed your recurring payment of <strong>${context.amount}</strong> for the <strong>${context.planName}</strong> plan.
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Transaction:</td>
          <td style="padding: 4px 0; color: #ffffff;">Solid Strategy Subscription Renewal</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Invoice ID:</td>
          <td style="padding: 4px 0; color: #ffffff; font-family: monospace;">${context.invoiceId}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Amount:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.amount}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Status:</td>
          <td style="padding: 4px 0; color: #009910; font-weight: bold;">PAID</td>
        </tr>
      </table>
      
      <p style="margin: 0 0 16px 0; font-size: 13px; color: #9ca3af;">
        An invoice has been generated and saved under your account profile settings.
      </p>
    `;
    return emailWrapper(title, body, `Receipt for your Solid Strategy payment of ${context.amount}`);
  },

  payment_failed: (context: { name: string; planName: string; amount: string; failureReason: string; billingUrl: string }) => {
    const title = 'Payment Failed';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ef4444; font-size: 22px; font-weight: 700;">Payment Attempt Failed</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        We were unable to process your subscription payment of <strong>${context.amount}</strong> for your <strong>${context.planName}</strong> plan.
      </p>
      
      <div style="background-color: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.2); border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #fca5a5;">
        <strong>Failure Reason:</strong> ${context.failureReason || 'Generic card refusal or insufficient funds.'}
      </div>

      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        To prevent any disruption to your trading bots or strategy code execution, please review and update your payment details.
      </p>
      
      ${emailButton('Update Billing Details', context.billingUrl)}
    `;
    return emailWrapper(title, body, `Action required: payment failed for Solid Strategy subscription.`);
  },

  invoice: (context: { name: string; invoiceId: string; amount: string; dueDate: string; billingUrl: string }) => {
    const title = 'New Invoice Generated';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">New Invoice Issued</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        A new invoice <strong>${context.invoiceId}</strong> has been generated for your account.
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Invoice ID:</td>
          <td style="padding: 4px 0; color: #ffffff; font-family: monospace;">${context.invoiceId}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Amount Due:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.amount}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Due Date:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.dueDate}</td>
        </tr>
      </table>
      
      ${emailButton('Pay Invoice Now', context.billingUrl)}
    `;
    return emailWrapper(title, body, `Solid Strategy Invoice ${context.invoiceId} is available.`);
  },

  refund: (context: { name: string; amount: string; reason: string }) => {
    const title = 'Refund Processed';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #009910; font-size: 22px; font-weight: 700;">Refund Initiated</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        We have processed a refund of <strong>${context.amount}</strong> to your original payment method.
      </p>
      
      <div style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <span style="color: #9ca3af;">Refund Reason:</span> ${context.reason || 'Requested by customer.'}
      </div>

      <p style="margin: 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
        Refunds usually take 5-10 business days to appear on your bank statement. If you have any questions, please reply directly.
      </p>
    `;
    return emailWrapper(title, body, `Your refund of ${context.amount} has been processed.`);
  },

  subscription_cancelled: (context: { name: string; planName: string; endDate: string }) => {
    const title = 'Subscription Cancelled';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">Subscription Cancelled</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        Your subscription to the <strong>${context.planName}</strong> plan has been cancelled as requested.
      </p>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        You will continue to have access to your Pro plan features until the end of your billing cycle on <strong>${context.endDate}</strong>. After this date, your account will downgrade to our Free plan limits.
      </p>
      <p style="margin: 0 0 16px 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
        We'd love to hear your feedback on how we can improve the platform. You can reactivate your subscription at any time before or after the downgrade date.
      </p>
      ${emailButton('Reactivate Plan', 'https://solid-strategy.com/app/settings/billing')}
    `;
    return emailWrapper(title, body, 'Solid Strategy subscription cancellation confirmation.');
  },

  // === FORMS AND COMMUNICATIONS ===
  contact_received: (context: { name: string; email: string; subject: string; message: string }) => {
    const title = 'Contact Inquiry Received';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">New Contact Form Message</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        A visitor has submitted a new inquiry via the website contact form:
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 80px; color: #9ca3af; font-weight: 500;">From Name:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.name}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Email:</td>
          <td style="padding: 4px 0; color: #006ae8;"><a href="mailto:${context.email}" style="color: #006ae8; text-decoration: none;">${context.email}</a></td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Subject:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.subject}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 12px; color: #d1d5db; border-top: 1px solid #2d3139; font-style: italic;">
            ${context.message}
          </td>
        </tr>
      </table>
      
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        Tip: Hit "Reply" to answer this visitor directly (uses Reply-To header).
      </p>
    `;
    return emailWrapper(title, body, `New inquiry: ${context.subject}`);
  },

  support_received: (context: { name: string; email: string; ticketId: string; subject: string; message: string }) => {
    const title = `Support Request [#${context.ticketId}]`;
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Support Ticket Opened</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        A customer has submitted a technical support ticket:
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Ticket ID:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">#${context.ticketId}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">User Name:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.name}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Email:</td>
          <td style="padding: 4px 0; color: #ffffff;"><a href="mailto:${context.email}" style="color: #006ae8; text-decoration: none;">${context.email}</a></td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Subject:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.subject}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 12px; color: #d1d5db; border-top: 1px solid #2d3139; font-style: italic;">
            ${context.message}
          </td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `[Support #${context.ticketId}] ${context.subject}`);
  },

  help_request: (context: { name: string; email: string; subject: string; message: string }) => {
    const title = 'Help Center Request';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Help Center Assistance Needed</h2>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Requester:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.name} (${context.email})</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Topic:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.subject}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 12px; color: #d1d5db; border-top: 1px solid #2d3139; font-style: italic;">
            ${context.message}
          </td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `Help Request: ${context.subject}`);
  },

  privacy_request: (context: { name: string; email: string; requestType: string; details: string }) => {
    const title = 'Data Privacy Request';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #e08e00; font-size: 20px; font-weight: 700;">GDPR/Privacy Request</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        A user has submitted a privacy-related request:
      </p>
      
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 120px; color: #9ca3af; font-weight: 500;">Requester Name:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.name}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Email Address:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.email}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Request Type:</td>
          <td style="padding: 4px 0; color: #ef4444; font-weight: bold;">${context.requestType}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 12px; color: #d1d5db; border-top: 1px solid #2d3139; font-style: italic;">
            ${context.details || 'No additional details provided.'}
          </td>
        </tr>
      </table>
      
      <p style="margin: 0; font-size: 12px; color: #9ca3af; line-height: 18px;">
        <strong>Notice:</strong> Please verify the requester's identity using standard account authorization checks before initiating data retrieval or deletion.
      </p>
    `;
    return emailWrapper(title, body, `Privacy Request: ${context.requestType}`);
  },

  partnership_request: (context: { name: string; email: string; company: string; proposal: string }) => {
    const title = 'Partnership Inquiry';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Collaboration Proposal</h2>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 120px; color: #9ca3af; font-weight: 500;">Contact Name:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.name}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Company/Firm:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.company}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Email Address:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.email}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 12px; color: #d1d5db; border-top: 1px solid #2d3139; font-style: italic;">
            ${context.proposal}
          </td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `Partnership Request from ${context.company}`);
  },

  team_invitation: (context: { name: string; inviteUrl: string; inviterName: string; workspaceName: string }) => {
    const title = 'Invitation to Join Workspace';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 22px; font-weight: 700;">You've Been Invited!</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        <strong>${context.inviterName}</strong> has invited you to join the team workspace <strong>${context.workspaceName}</strong> on Solid Strategy.
      </p>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Collaborate on trading bot configurations, monitor API keys, and track live strategy portfolios with your team.
      </p>
      ${emailButton('Accept Invitation', context.inviteUrl)}
    `;
    return emailWrapper(title, body, `Invite to workspace ${context.workspaceName}`);
  },

  // === SECURITY ===
  api_security_alert: (context: { name: string; action: string; apiKeyMasked: string; time: string }) => {
    const title = 'Security Update: API Key';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ef4444; font-size: 20px; font-weight: 700;">API Key Configuration Change</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        An update occurred regarding your Solid Strategy account API Key configurations.
      </p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Action:</td>
          <td style="padding: 4px 0; color: #ef4444; font-weight: bold;">${context.action}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">API Key:</td>
          <td style="padding: 4px 0; color: #ffffff; font-family: monospace;">${context.apiKeyMasked}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Timestamp:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.time}</td>
        </tr>
      </table>
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        If you did not perform this change, please disable the API connection instantly and contact security@solid-strategy.com.
      </p>
    `;
    return emailWrapper(title, body, 'Security Alert: API Key modified.');
  },

  exchange_security_alert: (context: { name: string; exchangeName: string; action: string; time: string }) => {
    const title = 'Security Update: Exchange Connected';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ef4444; font-size: 20px; font-weight: 700;">Exchange Connection Modified</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        An update occurred regarding your connected exchange:
      </p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Exchange:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold; text-transform: uppercase;">${context.exchangeName}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Event:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: 600;">${context.action}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Timestamp:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.time}</td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `${context.exchangeName.toUpperCase()} Connection modified.`);
  },

  // === TRADING & NOTIFICATIONS ===
  bot_notification: (context: { name: string; botName: string; status: string; time: string; message: string }) => {
    const title = `Bot Notification: ${context.botName}`;
    const statusColor = context.status.toLowerCase() === 'started' ? '#009910' : '#ef4444';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Trading Bot Update</h2>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Bot Name:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.botName}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">New Status:</td>
          <td style="padding: 4px 0; color: ${statusColor}; font-weight: bold; text-transform: uppercase;">${context.status}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Timestamp:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.time}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 10px; color: #9ca3af; border-top: 1px solid #2d3139;">
            ${context.message}
          </td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `Bot ${context.botName} changed status to ${context.status}`);
  },

  order_notification: (context: { name: string; orderId: string; exchange: string; symbol: string; side: string; price: string; amount: string; status: string }) => {
    const title = 'Order Executed Successfully';
    const sideColor = context.side.toUpperCase() === 'BUY' ? '#009910' : '#ef4444';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Trade Executed</h2>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Order ID:</td>
          <td style="padding: 4px 0; color: #ffffff; font-family: monospace; font-size: 12px;">${context.orderId}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Exchange:</td>
          <td style="padding: 4px 0; color: #ffffff; text-transform: uppercase;">${context.exchange}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Asset Pair:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.symbol}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Action Side:</td>
          <td style="padding: 4px 0; color: ${sideColor}; font-weight: bold; text-transform: uppercase;">${context.side}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Execution Price:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.price}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Total Amount:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.amount}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Status:</td>
          <td style="padding: 4px 0; color: #009910; font-weight: bold;">${context.status}</td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `Filled: ${context.side} ${context.amount} ${context.symbol}`);
  },

  backtest_completed: (context: { name: string; strategyName: string; winRate: string; totalTrades: string; netProfit: string; drawdown: string }) => {
    const title = 'Strategy Backtest Completed';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">Backtest Results</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        Your historical backtest run for the strategy <strong>${context.strategyName}</strong> has completed successfully.
      </p>
      
      <table border="0" cellpadding="5" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="color: #9ca3af; font-weight: 500;">Total Trades Executed:</td>
          <td style="color: #ffffff; font-weight: 600; text-align: right;">${context.totalTrades}</td>
        </tr>
        <tr>
          <td style="color: #9ca3af; font-weight: 500;">Average Win Rate:</td>
          <td style="color: #009910; font-weight: 600; text-align: right;">${context.winRate}</td>
        </tr>
        <tr>
          <td style="color: #9ca3af; font-weight: 500;">Net Simulated P&L:</td>
          <td style="color: #ffffff; font-weight: bold; text-align: right;">${context.netProfit}</td>
        </tr>
        <tr>
          <td style="color: #9ca3af; font-weight: 500;">Maximum Drawdown:</td>
          <td style="color: #ef4444; font-weight: 600; text-align: right;">${context.drawdown}</td>
        </tr>
      </table>
      
      ${emailButton('Review Full Backtest Report', 'https://solid-strategy.com/app/ai/backtesting')}
    `;
    return emailWrapper(title, body, `Backtest complete for ${context.strategyName}`);
  },

  trading_alert: (context: { name: string; title: string; alertMsg: string }) => {
    const title = 'Trading System Alert';
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #e08e00; font-size: 20px; font-weight: 700;">System Alert</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        Hi ${context.name},<br>
        The following trading alert triggered based on your custom automation configurations:
      </p>
      <div style="background-color: rgba(224, 142, 0, 0.08); border: 1px solid rgba(224, 142, 0, 0.2); border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #fbbf24; font-weight: bold;">
        ${context.title}: ${context.alertMsg}
      </div>
    `;
    return emailWrapper(title, body, `Alert: ${context.title}`);
  },

  // === ADMINISTRATIVE ===
  admin_notification: (context: { eventTitle: string; eventDetails: string; time: string }) => {
    const title = `ADMIN ALERT: ${context.eventTitle}`;
    const body = `
      <h2 style="margin: 0 0 16px 0; color: #ef4444; font-size: 20px; font-weight: 700;">Administrative Alert</h2>
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #161a22; border: 1px solid #2d3139; border-radius: 12px; padding: 15px; margin-bottom: 20px; font-size: 13px; line-height: 20px; color: #d1d5db;">
        <tr>
          <td style="padding: 4px 0; width: 100px; color: #9ca3af; font-weight: 500;">Event:</td>
          <td style="padding: 4px 0; color: #ffffff; font-weight: bold;">${context.eventTitle}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9ca3af; font-weight: 500;">Occurred At:</td>
          <td style="padding: 4px 0; color: #ffffff;">${context.time}</td>
        </tr>
        <tr>
          <td colspan="2" style="padding-top: 10px; color: #9ca3af; border-top: 1px solid #2d3139; font-family: monospace; font-size: 12px; white-space: pre-wrap;">
            ${context.eventDetails}
          </td>
        </tr>
      </table>
    `;
    return emailWrapper(title, body, `Admin Event: ${context.eventTitle}`);
  },
};
