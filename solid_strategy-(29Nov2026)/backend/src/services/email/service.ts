import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import config from '../../config/env.js';
import { supabaseAdmin } from '../../config/database.js';
import { EMAIL_EVENT_SENDERS, type EmailEvent } from './events.js';
import { EmailTemplates } from './templates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure Nodemailer Transporter with SMTP settings
const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.port === 465, // true for 465, false for 587 (TLS/STARTTLS)
  auth: {
    user: config.smtp.username,
    pass: config.smtp.password,
  },
  tls: {
    // Avoid self-signed certificate issues in dev mode
    rejectUnauthorized: config.nodeEnv === 'production',
  },
});

interface SendEmailOptions {
  event: EmailEvent;
  recipient?: string; // Optional for admin forms (uses ADMIN_EMAIL as default destination)
  context: any;
  replyTo?: string; // Optional override
  subject?: string; // Optional override
}

interface EmailLogData {
  event_type: string;
  recipient: string;
  sender: string;
  subject: string;
  status: string;
  message_id?: string;
  error_message?: string;
  created_at: string;
  sent_at: string;
}

/**
 * Validates email structure.
 */
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Gets default subject line for specific events.
 */
function getSubjectForEvent(event: EmailEvent, context: any): string {
  switch (event) {
    case 'REGISTER':
      return 'Verify your Solid Strategy email address';
    case 'ACCOUNT_WELCOME':
      return 'Welcome to Solid Strategy! Start Your Trading Journey';
    case 'TRIAL_STARTED':
      return 'Your Pro Trial is Active — Solid Strategy';
    case 'ONBOARDING':
      return 'Get Started: Automate Your Trading with Solid Strategy';
    case 'PASSWORD_RESET':
      return 'Reset your Solid Strategy password';
    case 'OTP':
      return `Your verification code: ${context.code || '123456'}`;
    case 'TWO_FACTOR':
      return `2FA Verification Code: ${context.code || '123456'}`;
    case 'LOGIN_SECURITY_ALERT':
      return 'Security Alert: New device login detected';
    case 'API_SECURITY':
      return 'Security Alert: API key settings updated';
    case 'EXCHANGE_SECURITY':
      return 'Security Alert: Exchange connection updated';
    case 'SECURITY_SETTINGS':
      return 'Security Notice: Account security settings changed';
    case 'SUBSCRIPTION':
      return 'Your subscription details — Solid Strategy';
    case 'CHECKOUT':
      return 'Complete your Solid Strategy subscription';
    case 'PAYMENT_SUCCESS':
      return 'Your Solid Strategy payment was successful';
    case 'PAYMENT_FAILED':
      return 'Action Required: Solid Strategy payment failed';
    case 'INVOICE':
      return 'Invoice for Solid Strategy Subscription';
    case 'REFUND':
      return 'Your Solid Strategy refund was processed';
    case 'RENEWAL':
      return 'Solid Strategy subscription renewal';
    case 'CONTACT_FORM':
      return `[Contact Form] ${context.subject || 'New Inquiry'}`;
    case 'SUPPORT_REQUEST':
      return `[Support #${context.ticketId || 'New'}] ${context.subject || 'Inquiry'}`;
    case 'HELP_REQUEST':
      return `[Help Center] ${context.subject || 'Assistance'}`;
    case 'PRIVACY_REQUEST':
      return `[Privacy Request] ${context.requestType || 'Data Access'}`;
    case 'PARTNERSHIP_REQUEST':
      return `[Partnership Proposal] ${context.company || 'Collaboration'}`;
    case 'TRADING_NOTIFICATION':
      return 'Trading Alert: New Signal or Position Update';
    case 'ORDER_NOTIFICATION':
      return `Order Executed: ${context.side || 'Trade'} ${context.symbol || ''}`;
    case 'BOT_NOTIFICATION':
      return `Bot Update: ${context.botName || 'Bot'} is ${context.status || 'Active'}`;
    case 'BACKTEST_COMPLETED':
      return `Backtest Complete: ${context.strategyName || 'Strategy'}`;
    case 'AI_REPORT':
      return 'Your AI Trading Performance Report';
    case 'AUTOMATION_ALERT':
      return 'Automation Triggered Alert';
    case 'ADMIN_NOTIFICATION':
      return `[Admin Alert] ${context.eventTitle || 'Event'}`;
    default:
      return 'Notification from Solid Strategy';
  }
}

/**
 * Logs email status in Supabase database email_logs table.
 * Gracefully logs warnings if table is not provisioned.
 */
async function logEmailToDatabase(log: EmailLogData) {
  try {
    const { error } = await supabaseAdmin.from('email_logs').insert([log]);
    if (error) {
      console.warn(`[EmailService] DB Log skip: 'email_logs' table not found or accessible.`);
    }
  } catch (err: any) {
    console.warn(`[EmailService] Supabase DB Log error:`, err.message);
  }
}

/**
 * Reusable backend Email Service.
 * Centralizes sender identities, templates, and reply-to logic.
 */
export async function sendEmail(options: SendEmailOptions) {
  const { event, recipient, context, replyTo, subject: subjectOverride } = options;

  // 1. Get correct sender alias from events mapping
  const senderEmail = EMAIL_EVENT_SENDERS[event] || config.defaultFromEmail;

  // 2. Route the emails correctly depending on event type
  let finalTo = recipient;
  let finalReplyTo = replyTo || senderEmail;

  const isUserSubmittedForm = [
    'CONTACT_FORM',
    'SUPPORT_REQUEST',
    'HELP_REQUEST',
    'PRIVACY_REQUEST',
    'PARTNERSHIP_REQUEST',
  ].includes(event);

  if (isUserSubmittedForm) {
    // User-submitted forms are delivered to account administrator mailbox
    finalTo = config.adminEmail;
    // Reply-to header holds customer's actual submitted email
    finalReplyTo = context.email || replyTo;
  }

  if (!finalTo) {
    throw new Error(`Recipient is required for email event "${event}"`);
  }

  // 3. Render HTML body from templates
  let templateFn = EmailTemplates[event.toLowerCase() as keyof typeof EmailTemplates];
  
  // Custom fallback mapping for event names that don't match template keys directly
  if (!templateFn) {
    const keyMap: Record<string, keyof typeof EmailTemplates> = {
      'ACCOUNT_WELCOME': 'welcome',
      'LOGIN_SECURITY_ALERT': 'login_alert',
      'CONTACT_FORM': 'contact_received',
      'SUPPORT_REQUEST': 'support_received',
      'REGISTER': 'otp', // Register verification email uses OTP code layout
    };
    const mappedKey = keyMap[event];
    if (mappedKey) {
      templateFn = EmailTemplates[mappedKey];
    }
  }
  
  let htmlContent = '';
  if (templateFn) {
    htmlContent = templateFn(context);
  } else {
    // Premium fallback wrapper with logo if no template is specifically found
    const fallbackBody = `
      <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 20px; font-weight: 700;">System Notification</h2>
      <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 22px; color: #9ca3af;">
        ${context.message || JSON.stringify(context)}
      </p>
    `;
    const title = getSubjectForEvent(event, context);
    // Render the wrapper using a dynamic call to emailWrapper
    // We import or access it via a helper inside templates if needed.
    // However, since we want a safe styled fallback, let's wrap it in a styled box.
    htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${title}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #07080a; color: #f3f4f6; font-family: sans-serif;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #07080a; padding: 40px 0;">
          <tr>
            <td align="center">
              <table border="0" cellpadding="0" cellspacing="0" width="560" style="background-color: #0e1117; border: 1px solid #1f242e; border-radius: 20px; padding: 40px;">
                <tr>
                  <td style="padding-bottom: 24px;">
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding-right: 12px; vertical-align: middle;">
                          <img src="cid:logo" alt="Solid Strategy" width="40" height="40" style="display: block; border: 0; width: 40px; height: 40px;" />
                        </td>
                        <td style="font-size: 24px; font-weight: 800; color: #3b82f6; letter-spacing: -0.5px; font-family: sans-serif; vertical-align: middle;">
                          <span style="color: #ffffff;">Solid</span> Strategy
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td>${fallbackBody}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
  }

  // Plain text fallback
  const plainTextContent = htmlContent
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Determine subject line
  const finalSubject = subjectOverride || getSubjectForEvent(event, context);

  // 4. Validate email addresses
  if (!isValidEmail(finalTo)) {
    throw new Error(`Invalid recipient email: "${finalTo}"`);
  }
  if (!isValidEmail(senderEmail)) {
    throw new Error(`Invalid sender email: "${senderEmail}"`);
  }

  // 5. Environment check: If password is empty or default, mock delivery to console
  const isMock =
    !config.smtp.password ||
    config.smtp.password === 'YOUR_SECRET_PASSWORD' ||
    config.smtp.password === '';

  // Sanitize context for safe logs (excluding secrets, passwords, OTPs, API keys)
  const sanitizedContext = { ...context };
  const sensitiveKeys = ['password', 'token', 'code', 'otp', 'apiSecret', 'apiKey', 'secret'];
  for (const key of sensitiveKeys) {
    if (key in sanitizedContext) {
      sanitizedContext[key] = '[REDACTED_SECURITY]';
    }
  }

  console.log(`[EmailService] Preparing email event: ${event}`);
  console.log(`  From: ${senderEmail}`);
  console.log(`  To: ${finalTo}`);
  console.log(`  Reply-To: ${finalReplyTo}`);
  console.log(`  Subject: ${finalSubject}`);
  console.log(`  Mode: ${isMock ? 'Mock console log' : 'Spacemail SMTP'}`);

  if (isMock) {
    console.log(`[EmailService] [MOCK SEND] Context details:`, sanitizedContext);
    
    // Log mock send event to database
    await logEmailToDatabase({
      event_type: event,
      recipient: finalTo,
      sender: senderEmail,
      subject: finalSubject,
      status: 'mock_sent',
      created_at: new Date().toISOString(),
      sent_at: new Date().toISOString(),
    });

    return { success: true, messageId: `mock_${Date.now()}` };
  }

  // Prepare attachments (logo-gradient.png embedded via CID: logo)
  const attachments = [];
  const logoPath = path.resolve(__dirname, '../../../../frontend/public/logo-gradient.png');
  if (fs.existsSync(logoPath)) {
    attachments.push({
      filename: 'logo-gradient.png',
      path: logoPath,
      cid: 'logo', // Matches <img src="cid:logo" />
    });
  } else {
    console.warn(`[EmailService] Logo file not found at: ${logoPath}`);
  }

  // Send email via Spacemail SMTP
  try {
    const info = await transporter.sendMail({
      from: `"Solid Strategy" <${senderEmail}>`,
      to: finalTo,
      replyTo: finalReplyTo,
      subject: finalSubject,
      html: htmlContent,
      text: plainTextContent,
      attachments,
    });

    console.log(`[EmailService] Sent successfully. Message ID: ${info.messageId}`);

    // Log success
    await logEmailToDatabase({
      event_type: event,
      recipient: finalTo,
      sender: senderEmail,
      subject: finalSubject,
      status: 'sent',
      message_id: info.messageId,
      created_at: new Date().toISOString(),
      sent_at: new Date().toISOString(),
    });

    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error(`[EmailService] SMTP delivery failure for event ${event}:`, error.message);
    
    // Log failure
    await logEmailToDatabase({
      event_type: event,
      recipient: finalTo,
      sender: senderEmail,
      subject: finalSubject,
      status: 'failed',
      error_message: error.message,
      created_at: new Date().toISOString(),
      sent_at: new Date().toISOString(),
    });

    throw new Error("We couldn't send the email right now. Please try again later.");
  }
}
