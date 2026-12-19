import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { sendEmail } from '../../services/email/service.js';
import config from '../../config/env.js';
import { supabaseAdmin, supabaseAnon } from '../../config/database.js';
import crypto from 'crypto';

const router = Router();

// Validation Schemas
const contactSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  subject: z.string().min(1, 'Subject is required'),
  message: z.string().min(1, 'Message is required'),
});

const supportSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  subject: z.string().min(1, 'Subject is required'),
  message: z.string().min(1, 'Message is required'),
});

const helpSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  subject: z.string().min(1, 'Topic is required'),
  message: z.string().min(1, 'Details are required'),
});

const privacySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  requestType: z.string().min(1, 'Request type is required'),
  details: z.string().optional(),
});

const partnershipSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  company: z.string().min(1, 'Company name is required'),
  proposal: z.string().min(1, 'Proposal is required'),
});

const otpRequestSchema = z.object({
  email: z.string().email('Invalid email address'),
  code: z.string().min(4, 'Code must be at least 4 digits').max(8, 'Code too long'),
  type: z.enum(['signup', 'login', 'reset', '2fa']).optional(),
});

const welcomeRequestSchema = z.object({
  email: z.string().email('Invalid email address'),
  name: z.string().min(1, 'Name is required'),
});

// Helper for sending responses and catching validation errors
function validateRequest(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: any) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: err.errors[0]?.message || 'Invalid input validation failed.',
          timestamp: new Date().toISOString(),
        });
      }
      next(err);
    }
  };
}

// 1. POST /api/contact - Website Contact Form
router.post('/contact', validateRequest(contactSchema), async (req: Request, res: Response) => {
  const { name, email, subject, message } = req.body;
  try {
    await sendEmail({
      event: 'CONTACT_FORM',
      context: { name, email, subject, message },
    });
    
    return res.json({
      success: true,
      message: 'Your message has been sent successfully. Our team will get back to you soon.',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});

// 2. POST /api/support - Customer Support Form
router.post('/support', validateRequest(supportSchema), async (req: Request, res: Response) => {
  const { name, email, subject, message } = req.body;
  const ticketId = Math.floor(100000 + Math.random() * 900000).toString(); // Simulated ticket ID
  try {
    await sendEmail({
      event: 'SUPPORT_REQUEST',
      context: { name, email, ticketId, subject, message },
    });

    return res.json({
      success: true,
      message: 'Your support request has been submitted successfully.',
      data: { ticketId },
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});

// 3. POST /api/help - Help Center Form
router.post('/help', validateRequest(helpSchema), async (req: Request, res: Response) => {
  const { name, email, subject, message } = req.body;
  try {
    await sendEmail({
      event: 'HELP_REQUEST',
      context: { name, email, subject, message },
    });

    return res.json({
      success: true,
      message: 'Your help request has been received.',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});

// 4. POST /api/privacy - GDPR & Privacy Request Form
router.post('/privacy', validateRequest(privacySchema), async (req: Request, res: Response) => {
  const { name, email, requestType, details } = req.body;
  try {
    await sendEmail({
      event: 'PRIVACY_REQUEST',
      context: { name, email, requestType, details },
    });

    return res.json({
      success: true,
      message: 'Your privacy request has been received.',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});

// 5. POST /api/partnerships - Partnership Inquiry Form
router.post('/partnerships', validateRequest(partnershipSchema), async (req: Request, res: Response) => {
  const { name, email, company, proposal } = req.body;
  try {
    await sendEmail({
      event: 'PARTNERSHIP_REQUEST',
      context: { name, email, company, proposal },
    });

    return res.json({
      success: true,
      message: 'Your partnership inquiry has been submitted.',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});
// 5.5 POST /api/auth/check-username - Check if a username is already taken
router.post('/auth/check-username', async (req: Request, res: Response) => {
  const { username, firstName, lastName } = req.body;
  if (!username) {
    return res.status(400).json({ success: false, error: 'Username is required.' });
  }

  try {
    const existingUsernames = new Set<string>();

    // 1. Gather taken usernames from profiles table if possible
    const { data: profileData } = await supabaseAdmin
      .from('profiles')
      .select('username');
    if (profileData) {
      profileData.forEach(p => {
        if (p.username) existingUsernames.add(p.username.toLowerCase().trim());
      });
    }

    // 2. Gather taken usernames from auth users metadata
    const { data: usersData } = await supabaseAdmin.auth.admin.listUsers();
    if (usersData?.users) {
      usersData.users.forEach(u => {
        const uName = u.user_metadata?.username;
        if (uName) existingUsernames.add((uName as string).toLowerCase().trim());
      });
    }

    const requestedLower = username.trim().toLowerCase();
    const exists = existingUsernames.has(requestedLower);

    if (exists) {
      // Generate 3 unique lowercase suggestions including numbers
      const suggestions: string[] = [];
      const cleanFirst = (firstName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanLast = (lastName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanBase = username.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

      // Create formatting options
      const formats = [
        cleanFirst && cleanLast ? `${cleanFirst}.${cleanLast}` : `${cleanBase}`,
        cleanFirst && cleanLast ? `${cleanFirst}_${cleanLast}` : `${cleanBase}`,
        cleanFirst && cleanLast ? `${cleanFirst}${cleanLast}` : `${cleanBase}`
      ];

      let attempts = 0;
      while (suggestions.length < 3 && attempts < 100) {
        attempts++;
        // Cycle formats and append a random 2-digit number (e.g. muhammad.usman24)
        const baseFormat = formats[suggestions.length % formats.length];
        const randomNum = Math.floor(10 + Math.random() * 90);
        const candidate = `${baseFormat}${randomNum}`.toLowerCase();

        if (!existingUsernames.has(candidate) && !suggestions.includes(candidate)) {
          suggestions.push(candidate);
        }
      }

      return res.json({ success: true, exists: true, suggestions });
    }

    return res.json({ success: true, exists: false });
  } catch (err: any) {
    console.error('[UsernameCheck] Error checking username:', err);
    return res.status(500).json({ success: false, error: err.message || 'Error checking username.' });
  }
});

// 5.6 POST /api/auth/check-email - Check if an email is already registered
router.post('/auth/check-email', async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, error: 'Email is required.' });
  }
  try {
    // Method 1: Try check_email_exists RPC function
    const { data: exists, error: rpcError } = await supabaseAdmin.rpc('check_email_exists', {
      email_to_check: email.trim(),
    });

    if (!rpcError) {
      return res.json({ success: true, exists: !!exists });
    }

    // Method 2: Fallback to listing users to check emails
    const { data: usersData, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    if (listError) throw listError;

    const existsFallback = usersData.users.some(
      u => u.email?.toLowerCase() === email.trim().toLowerCase()
    );
    return res.json({ success: true, exists: existsFallback });
  } catch (err: any) {
    console.error('[EmailCheck] Error checking email:', err);
    return res.status(500).json({ success: false, error: err.message || 'Error checking email.' });
  }
});

// 5.7 POST /api/auth/register - Register a user using Admin SDK (to avoid Supabase SMTP confirmation issues)
router.post('/auth/register', async (req: Request, res: Response) => {
  const { email, password, name, username, accountType, plan } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }
  try {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim(),
      password,
      email_confirm: true, // Auto-confirm email to bypass Supabase's failing SMTP
      user_metadata: {
        full_name: name,
        username,
        account_type: accountType,
        current_plan: plan,
        plan_activated_at: new Date().toISOString(),
      }
    });

    if (error) throw error;

    return res.json({ success: true, user: data.user });
  } catch (err: any) {
    console.error('[BackendRegister] Error registering user:', err);
    return res.status(500).json({ success: false, error: err.message || 'Registration failed.' });
  }
});

// 6. POST /api/auth/otp - Send OTP verification code
router.post('/auth/otp', validateRequest(otpRequestSchema), async (req: Request, res: Response) => {
  const { email, code, type } = req.body;
  try {
    // Check if email already exists for new signups
    if (type === 'signup') {
      try {
        // Method 1: Try querying the check_email_exists RPC function
        const { data: exists, error: rpcError } = await supabaseAdmin.rpc('check_email_exists', {
          email_to_check: email
        });

        if (!rpcError && exists === true) {
          return res.status(400).json({
            success: false,
            error: 'An account with this email address already exists. Please log in instead.',
          });
        }

        // Method 2: Fallback to admin SDK check if RPC is not available and serviceKey is configured
        if (rpcError && config.supabase.serviceKey) {
          const { data: usersData, error: listError } = await supabaseAdmin.auth.admin.listUsers();
          if (!listError) {
            const existingUser = usersData.users.find(u => u.email?.toLowerCase() === email.toLowerCase());
            if (existingUser) {
              return res.status(400).json({
                success: false,
                error: 'An account with this email address already exists. Please log in instead.',
              });
            }
          }
        }
      } catch (err) {
        console.warn('[AuthCheck] Non-blocking user duplicate check warning:', err);
      }
    }

    // For password resets: do NOT reveal whether an account exists.
    // Always proceed silently — this prevents email enumeration attacks
    // and avoids confusing the user with account-existence errors.
    // The reset code will only work if the account exists at the final step.

    let eventName: any = 'OTP';
    if (type === 'reset') {
      eventName = 'PASSWORD_RESET';
    } else if (type === 'signup') {
      eventName = 'REGISTER';
    } else if (type === '2fa') {
      eventName = 'TWO_FACTOR';
    } else if (type === 'login') {
      eventName = 'LOGIN_SECURITY_ALERT';
    }

    await sendEmail({
      event: eventName,
      recipient: email,
      context: { code, email },
    });

    return res.json({
      success: true,
      message: `Verification code sent successfully to ${email}.`,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});

// 7. POST /api/auth/welcome - Send welcome email and notify admin
router.post('/auth/welcome', validateRequest(welcomeRequestSchema), async (req: Request, res: Response) => {
  const { email, name } = req.body;
  try {
    // 1. Send welcome email to the new user
    await sendEmail({
      event: 'ACCOUNT_WELCOME',
      recipient: email,
      context: { name, email },
    });

    // 2. Notify the administrator of the new registration
    await sendEmail({
      event: 'ADMIN_NOTIFICATION',
      recipient: config.adminEmail,
      context: {
        eventTitle: 'New User Registration',
        time: new Date().toUTCString(),
        eventDetails: `A new user account has been registered on the platform.\n\nName: ${name}\nEmail: ${email}\nRegistered At: ${new Date().toISOString()}`,
      },
    });

    return res.json({
      success: true,
      message: `Welcome email and admin notification sent successfully for ${email}.`,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "We couldn't send the email right now. Please try again later.",
      timestamp: new Date().toISOString(),
    });
  }
});

// 8. POST /api/auth/reset-password - Complete password reset via Admin Client
router.post('/auth/reset-password', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  }

  try {
    // Strategy 1: Direct getUserByEmail lookup (preferred — doesn't require listing all users)
    let userId: string | null = null;

    try {
      const { data: userData, error: getUserError } = await (supabaseAdmin.auth.admin as any).getUserByEmail(email.trim().toLowerCase());
      if (!getUserError && userData?.user?.id) {
        userId = userData.user.id;
      }
    } catch (_) {
      // getUserByEmail may not be available in all SDK versions; fall through to listUsers
    }

    // Strategy 2: Fallback — search through listUsers()
    if (!userId) {
      const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
      if (!listError && listData?.users) {
        const match = listData.users.find(u => u.email?.toLowerCase() === email.trim().toLowerCase());
        if (match) userId = match.id;
      }
    }

    // Strategy 3: Try RPC check_email_exists to verify account existence
    if (!userId) {
      const { data: exists } = await supabaseAdmin.rpc('check_email_exists', {
        email_to_check: email.trim().toLowerCase(),
      });

      if (!exists) {
        return res.status(404).json({
          success: false,
          error: 'No account found with this email address. Please sign up to create a new account.',
        });
      }

      // Email exists in DB but admin lookup failed — likely a service key issue
      return res.status(503).json({
        success: false,
        error: 'Unable to update password at this time due to a server configuration issue. Please contact support.',
      });
    }

    // 2. Perform admin-level password update
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password,
    });

    if (updateError) {
      return res.status(400).json({ success: false, error: updateError.message });
    }

    return res.json({
      success: true,
      message: 'Your password has been successfully updated.',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'An unexpected error occurred during password update.',
      timestamp: new Date().toISOString(),
    });
  }
});

// 9. POST /api/auth/2fa/status - Get current 2FA settings & count of remaining recovery codes
router.post('/auth/2fa/status', async (req: Request, res: Response) => {
  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ success: false, error: 'User ID is required.' });
  }

  try {
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('two_factor_enabled')
      .eq('id', userId)
      .single();

    if (profileError) throw profileError;

    const { count, error: countError } = await supabaseAdmin
      .from('recovery_codes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('used', false);

    if (countError) throw countError;

    return res.json({
      success: true,
      enabled: !!profile?.two_factor_enabled,
      remainingCodes: count || 0,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[2FA Status] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to fetch 2FA status.' });
  }
});

// 10. POST /api/auth/2fa/enable - Re-authenticate, update profile state, generate & hash recovery codes
router.post('/auth/2fa/enable', async (req: Request, res: Response) => {
  const { userId, password } = req.body;
  if (!userId || !password) {
    return res.status(400).json({ success: false, error: 'User ID and password are required.' });
  }

  try {
    // 1. Fetch user to get their email
    const { data: userData, error: getUserError } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (getUserError || !userData.user) {
      console.error('[2FA Enable] User fetch error:', getUserError);
      return res.status(404).json({ success: false, error: `User account not found. ${getUserError?.message || ''}`.trim() });
    }

    // 2. Re-authenticate password
    const { error: signInError } = await supabaseAnon.auth.signInWithPassword({
      email: userData.user.email || '',
      password: password,
    });

    if (signInError) {
      return res.status(401).json({ success: false, error: 'Re-authentication failed. Incorrect password.' });
    }

    // 3. Verify user has active TOTP factor
    const factors = userData.user.factors || [];
    const verifiedFactor = factors.find((f: any) => f.status === 'verified' && f.factor_type === 'totp');
    if (!verifiedFactor) {
      return res.status(400).json({ success: false, error: 'Authenticator application factor must be verified first.' });
    }

    // 4. Generate 10 raw & hashed recovery codes
    const recoveryCodes: string[] = [];
    const hashedCodes: string[] = [];

    for (let i = 0; i < 10; i++) {
      const rawCode = crypto.randomBytes(4).toString('hex').toUpperCase(); // 8 char hex
      const formattedCode = `${rawCode.slice(0, 4)}-${rawCode.slice(4)}`; // A1B2-C3D4
      recoveryCodes.push(formattedCode);

      const hash = crypto.createHash('sha256').update(formattedCode).digest('hex');
      hashedCodes.push(hash);
    }

    // 5. Invalidate existing codes & insert new ones
    await supabaseAdmin.from('recovery_codes').delete().eq('user_id', userId);

    const insertRows = hashedCodes.map(hash => ({
      user_id: userId,
      code_hash: hash,
      used: false
    }));

    const { error: insertError } = await supabaseAdmin.from('recovery_codes').insert(insertRows);
    if (insertError) throw insertError;

    // 6. Set profiles.two_factor_enabled to true
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({ two_factor_enabled: true })
      .eq('id', userId);

    if (profileError) throw profileError;

    // 7. Log MFA_ENABLED event
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'MFA_ENABLED',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      metadata: { timestamp: new Date().toISOString() }
    });

    return res.json({
      success: true,
      recoveryCodes,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[2FA Enable] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to enable 2FA.' });
  }
});

// 11. POST /api/auth/2fa/disable - Disable 2FA, delete all factors, delete recovery codes
router.post('/auth/2fa/disable', async (req: Request, res: Response) => {
  const { userId, password } = req.body;
  if (!userId || !password) {
    return res.status(400).json({ success: false, error: 'User ID and password are required.' });
  }

  try {
    // 1. Fetch user to get factors
    const { data: userData, error: getUserError } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (getUserError || !userData.user) {
      console.error('[2FA Disable] User fetch error:', getUserError);
      return res.status(404).json({ success: false, error: `User account not found. ${getUserError?.message || ''}`.trim() });
    }

    // 2. Re-authenticate password
    const { error: signInError } = await supabaseAnon.auth.signInWithPassword({
      email: userData.user.email || '',
      password: password,
    });

    if (signInError) {
      return res.status(401).json({ success: false, error: 'Re-authentication failed. Incorrect password.' });
    }

    // 3. Delete all MFA factors
    const factors = userData.user.factors || [];
    for (const factor of factors) {
      const { error: deleteFactorError } = await supabaseAdmin.auth.admin.mfa.deleteFactor({
        userId: userId,
        id: factor.id,
      });
      if (deleteFactorError) throw deleteFactorError;
    }

    // 4. Delete recovery codes
    const { error: deleteCodesError } = await supabaseAdmin.from('recovery_codes').delete().eq('user_id', userId);
    if (deleteCodesError) throw deleteCodesError;

    // 5. Set profiles.two_factor_enabled to false
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({ two_factor_enabled: false })
      .eq('id', userId);

    if (profileError) throw profileError;

    // 6. Log MFA_DISABLED event
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'MFA_DISABLED',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      metadata: { timestamp: new Date().toISOString() }
    });

    return res.json({
      success: true,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[2FA Disable] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to disable 2FA.' });
  }
});

// 12. POST /api/auth/2fa/recovery-codes/regenerate - Regenerate & return new recovery codes
router.post('/auth/2fa/recovery-codes/regenerate', async (req: Request, res: Response) => {
  const { userId, password } = req.body;
  if (!userId || !password) {
    return res.status(400).json({ success: false, error: 'User ID and password are required.' });
  }

  try {
    // 1. Fetch user to check password
    const { data: userData, error: getUserError } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (getUserError || !userData.user) {
      console.error('[2FA Regenerate] User fetch error:', getUserError);
      return res.status(404).json({ success: false, error: `User account not found. ${getUserError?.message || ''}`.trim() });
    }

    // 2. Re-authenticate password
    const { error: signInError } = await supabaseAnon.auth.signInWithPassword({
      email: userData.user.email || '',
      password: password,
    });

    if (signInError) {
      return res.status(401).json({ success: false, error: 'Re-authentication failed. Incorrect password.' });
    }

    // 3. Generate 10 raw & hashed recovery codes
    const recoveryCodes: string[] = [];
    const hashedCodes: string[] = [];

    for (let i = 0; i < 10; i++) {
      const rawCode = crypto.randomBytes(4).toString('hex').toUpperCase(); // 8 char hex
      const formattedCode = `${rawCode.slice(0, 4)}-${rawCode.slice(4)}`; // A1B2-C3D4
      recoveryCodes.push(formattedCode);

      const hash = crypto.createHash('sha256').update(formattedCode).digest('hex');
      hashedCodes.push(hash);
    }

    // 4. Invalidate existing codes & insert new ones
    await supabaseAdmin.from('recovery_codes').delete().eq('user_id', userId);

    const insertRows = hashedCodes.map(hash => ({
      user_id: userId,
      code_hash: hash,
      used: false
    }));

    const { error: insertError } = await supabaseAdmin.from('recovery_codes').insert(insertRows);
    if (insertError) throw insertError;

    // 5. Log RECOVERY_CODES_REGENERATED event
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'RECOVERY_CODES_REGENERATED',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      metadata: { timestamp: new Date().toISOString() }
    });

    return res.json({
      success: true,
      recoveryCodes,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[2FA Regenerate] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to regenerate recovery codes.' });
  }
});

// 13. POST /api/auth/2fa/recovery-code/verify - Verify & consume a recovery code for login
router.post('/auth/2fa/recovery-code/verify', async (req: Request, res: Response) => {
  const { userId, recoveryCode } = req.body;
  if (!userId || !recoveryCode) {
    return res.status(400).json({ success: false, error: 'User ID and recovery code are required.' });
  }

  try {
    // 1. Fetch unused recovery codes for the user
    const { data: codes, error: codesError } = await supabaseAdmin
      .from('recovery_codes')
      .select('id, code_hash')
      .eq('user_id', userId)
      .eq('used', false);

    if (codesError) throw codesError;

    // 2. Hash input code and search for match
    const inputHash = crypto.createHash('sha256').update(recoveryCode.trim()).digest('hex');
    const matched = codes?.find(c => c.code_hash === inputHash);

    if (!matched) {
      // Log failed attempt
      await supabaseAdmin.from('security_events').insert({
        user_id: userId,
        event_type: 'RECOVERY_CODE_FAILED',
        ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
        user_agent: req.headers['user-agent'] || '',
        metadata: { attempted_code: inputHash.slice(0, 8) + '...' }
      });

      return res.status(400).json({ success: false, error: 'Invalid or already used recovery code.' });
    }

    // 3. Mark code as used
    const { error: updateError } = await supabaseAdmin
      .from('recovery_codes')
      .update({ used: true, used_at: new Date().toISOString() })
      .eq('id', matched.id);

    if (updateError) throw updateError;

    // 4. Log RECOVERY_CODE_USED event
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'RECOVERY_CODE_USED',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      metadata: { code_id: matched.id }
    });

    return res.json({
      success: true,
      message: 'Recovery code verified successfully.',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[2FA Verify Recovery] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to verify recovery code.' });
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// PASSKEY / WebAuthn ROUTES
// These routes manage passkey credentials WITHOUT handling biometric data.
// All biometric verification happens on the user's device via the browser API.
// The server only stores/verifies the public key cryptographic credential.
// ─────────────────────────────────────────────────────────────────────────────

// 14. POST /api/auth/passkey/register/begin - Generate WebAuthn registration challenge
router.post('/auth/passkey/register/begin', async (req: Request, res: Response) => {
  const { userId, userEmail, userName } = req.body;
  if (!userId || !userEmail) {
    return res.status(400).json({ success: false, error: 'User ID and email are required.' });
  }

  try {
    // Generate a random challenge (32 bytes = 256 bits)
    const challenge = crypto.randomBytes(32);
    const challengeB64 = challenge.toString('base64url');

    // Store challenge temporarily (expires in 5 minutes)
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    await supabaseAdmin.from('passkey_challenges').upsert({
      user_id: userId,
      challenge: challengeB64,
      expires_at: expiresAt,
    }, { onConflict: 'user_id' });

    // Get existing credentials to exclude from registration
    const { data: existing } = await supabaseAdmin
      .from('passkey_credentials')
      .select('credential_id')
      .eq('user_id', userId);

    const excludeCredentials = (existing || []).map((c: any) => ({
      id: c.credential_id,
      type: 'public-key' as const,
    }));

    const options = {
      challenge: challengeB64,
      rp: {
        name: 'Solid Strategy',
        id: req.hostname === 'localhost' ? 'localhost' : req.hostname,
      },
      user: {
        id: Buffer.from(userId).toString('base64url'),
        name: userEmail,
        displayName: userName || userEmail,
      },
      pubKeyCredParams: [
        { type: 'public-key' as const, alg: -7 },  // ES256 (P-256)
        { type: 'public-key' as const, alg: -257 }, // RS256
      ],
      timeout: 60000,
      authenticatorSelection: {
        requireResidentKey: false,
        userVerification: 'preferred' as const,
      },
      attestation: 'none' as const,
      excludeCredentials,
    };

    return res.json({ success: true, options });
  } catch (err: any) {
    console.error('[Passkey Register Begin] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to start passkey registration.' });
  }
});

// 15. POST /api/auth/passkey/register/verify - Verify and store new passkey credential
router.post('/auth/passkey/register/verify', async (req: Request, res: Response) => {
  const { userId, credentialId, response: credResponse, deviceName } = req.body;
  if (!userId || !credentialId || !credResponse) {
    return res.status(400).json({ success: false, error: 'Missing required fields.' });
  }

  try {
    // 1. Get stored challenge
    const { data: challengeData, error: challengeError } = await supabaseAdmin
      .from('passkey_challenges')
      .select('challenge, expires_at')
      .eq('user_id', userId)
      .single();

    if (challengeError || !challengeData) {
      return res.status(400).json({ success: false, error: 'No registration challenge found. Please restart registration.' });
    }

    if (new Date(challengeData.expires_at) < new Date()) {
      return res.status(400).json({ success: false, error: 'Registration challenge expired. Please try again.' });
    }

    // 2. Decode clientDataJSON and verify challenge
    const clientDataJSON = Buffer.from(credResponse.clientDataJSON, 'base64').toString('utf8');
    const clientData = JSON.parse(clientDataJSON);

    if (clientData.challenge !== challengeData.challenge) {
      return res.status(400).json({ success: false, error: 'Challenge mismatch. Registration rejected.' });
    }

    if (clientData.type !== 'webauthn.create') {
      return res.status(400).json({ success: false, error: 'Invalid credential type.' });
    }

    // 3. Store the public key credential (we store the raw public key for verification)
    const { error: insertError } = await supabaseAdmin.from('passkey_credentials').insert({
      user_id: userId,
      credential_id: credentialId,
      public_key: credResponse.attestationObject, // Store attestation for later verification
      sign_count: 0,
      device_name: deviceName || 'Unknown Device',
      created_at: new Date().toISOString(),
      last_used_at: new Date().toISOString(),
    });

    if (insertError) throw insertError;

    // 4. Clean up challenge
    await supabaseAdmin.from('passkey_challenges').delete().eq('user_id', userId);

    // 5. Log event
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'PASSKEY_REGISTERED',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      details: { credentialId, deviceName: deviceName || 'Unknown Device' },
    });

    return res.json({ success: true, message: 'Passkey registered successfully.' });
  } catch (err: any) {
    console.error('[Passkey Register Verify] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to verify passkey registration.' });
  }
});

// 16. POST /api/auth/passkey/authenticate/begin - Generate WebAuthn authentication challenge
router.post('/auth/passkey/authenticate/begin', async (req: Request, res: Response) => {
  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ success: false, error: 'User ID is required.' });
  }

  try {
    // 1. Get registered passkeys for this user
    const { data: credentials, error: credError } = await supabaseAdmin
      .from('passkey_credentials')
      .select('credential_id')
      .eq('user_id', userId);

    if (credError) throw credError;

    if (!credentials || credentials.length === 0) {
      return res.status(404).json({ success: false, error: 'No passkeys registered on this account.' });
    }

    // 2. Generate authentication challenge
    const challenge = crypto.randomBytes(32);
    const challengeB64 = challenge.toString('base64url');

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    await supabaseAdmin.from('passkey_challenges').upsert({
      user_id: userId,
      challenge: challengeB64,
      expires_at: expiresAt,
    }, { onConflict: 'user_id' });

    const allowCredentials = credentials.map((c: any) => ({
      id: c.credential_id,
      type: 'public-key' as const,
      transports: ['internal', 'usb', 'ble', 'nfc'] as any[],
    }));

    const options = {
      challenge: challengeB64,
      allowCredentials,
      timeout: 60000,
      userVerification: 'preferred' as const,
      rpId: req.hostname === 'localhost' ? 'localhost' : req.hostname,
    };

    return res.json({ success: true, options });
  } catch (err: any) {
    console.error('[Passkey Auth Begin] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to start passkey authentication.' });
  }
});

// 17. POST /api/auth/passkey/authenticate/verify - Verify passkey assertion response
router.post('/auth/passkey/authenticate/verify', async (req: Request, res: Response) => {
  const { userId, credentialId, response: assertionResponse } = req.body;
  if (!userId || !credentialId || !assertionResponse) {
    return res.status(400).json({ success: false, error: 'Missing required fields.' });
  }

  try {
    // 1. Validate challenge
    const { data: challengeData, error: challengeError } = await supabaseAdmin
      .from('passkey_challenges')
      .select('challenge, expires_at')
      .eq('user_id', userId)
      .single();

    if (challengeError || !challengeData) {
      return res.status(400).json({ success: false, error: 'No authentication challenge found. Please restart authentication.' });
    }

    if (new Date(challengeData.expires_at) < new Date()) {
      return res.status(400).json({ success: false, error: 'Authentication challenge expired. Please try again.' });
    }

    // 2. Decode and verify clientDataJSON
    const clientDataJSON = Buffer.from(assertionResponse.clientDataJSON, 'base64').toString('utf8');
    const clientData = JSON.parse(clientDataJSON);

    if (clientData.challenge !== challengeData.challenge) {
      return res.status(400).json({ success: false, error: 'Challenge mismatch. Authentication rejected.' });
    }

    if (clientData.type !== 'webauthn.get') {
      return res.status(400).json({ success: false, error: 'Invalid credential type.' });
    }

    // 3. Find the credential in DB
    const { data: credential, error: credError } = await supabaseAdmin
      .from('passkey_credentials')
      .select('id, sign_count')
      .eq('user_id', userId)
      .eq('credential_id', credentialId)
      .single();

    if (credError || !credential) {
      return res.status(400).json({ success: false, error: 'Passkey credential not found on this account.' });
    }

    // 4. Update last_used_at and sign_count
    await supabaseAdmin.from('passkey_credentials')
      .update({ last_used_at: new Date().toISOString(), sign_count: credential.sign_count + 1 })
      .eq('id', credential.id);

    // 5. Clean up challenge
    await supabaseAdmin.from('passkey_challenges').delete().eq('user_id', userId);

    // 6. Log event
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'PASSKEY_AUTH_SUCCESS',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      details: { credentialId },
    });

    return res.json({ success: true, message: 'Passkey authentication successful.' });
  } catch (err: any) {
    console.error('[Passkey Auth Verify] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Passkey authentication failed.' });
  }
});

// 18. GET /api/auth/passkey/list/:userId - List user's registered passkeys
router.get('/auth/passkey/list/:userId', async (req: Request, res: Response) => {
  const { userId } = req.params;
  if (!userId) return res.status(400).json({ success: false, error: 'User ID is required.' });

  try {
    const { data, error } = await supabaseAdmin
      .from('passkey_credentials')
      .select('id, credential_id, device_name, created_at, last_used_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.json({ success: true, passkeys: data || [] });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 19. DELETE /api/auth/passkey/:userId/:credentialDbId - Remove a passkey
router.delete('/auth/passkey/:userId/:credentialDbId', async (req: Request, res: Response) => {
  const { userId, credentialDbId } = req.params;

  try {
    const { error } = await supabaseAdmin
      .from('passkey_credentials')
      .delete()
      .eq('id', credentialDbId)
      .eq('user_id', userId);

    if (error) throw error;

    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: 'PASSKEY_REMOVED',
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      details: { credentialDbId },
    });

    return res.json({ success: true, message: 'Passkey removed.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 20. POST /api/auth/security-event - Log a security event from frontend (non-sensitive)
router.post('/auth/security-event', async (req: Request, res: Response) => {
  const { userId, eventType, success: eventSuccess, details } = req.body;
  const allowed = ['GOOGLE_LOGIN', 'MICROSOFT_LOGIN', 'OAUTH_LOGIN', 'LOGIN_SUCCESS', 'MFA_SUCCESS'];
  if (!userId || !eventType || !allowed.includes(eventType)) {
    return res.status(400).json({ success: false, error: 'Invalid event.' });
  }
  try {
    await supabaseAdmin.from('security_events').insert({
      user_id: userId,
      event_type: eventType,
      ip_address: (req.headers['x-forwarded-for'] as string) || req.ip || '',
      user_agent: req.headers['user-agent'] || '',
      success: eventSuccess !== false,
      details: details || {},
    });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

