import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db, { UserRow, RolePermissionsRow } from '../../database/db.js';
import { AuthUser, AuthResult, LoginDto, RegisterDto, TokenPayload, UserPermissions, UserRole } from './auth.types.js';

const JWT_SECRET = process.env.JWT_SECRET || 'solid-strategy-jwt-super-secret-key-2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'solid-strategy-jwt-refresh-super-secret-key-2026';

const ACCESS_TOKEN_EXPIRY = '15m'; // 15 minutes
const REFRESH_TOKEN_EXPIRY = '7d'; // 7 days
const REFRESH_TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

export class AuthService {
  /**
   * Helper to map DB row and permissions into clean AuthUser object
   */
  private formatUser(userRow: UserRow, permissionsRow?: RolePermissionsRow | null): AuthUser {
    let permissions: UserPermissions | undefined;
    if (permissionsRow) {
      permissions = {
        can_view_dashboard: Boolean(permissionsRow.can_view_dashboard),
        can_view_signals: Boolean(permissionsRow.can_view_signals),
        can_trade: Boolean(permissionsRow.can_trade),
        can_manage_bots: Boolean(permissionsRow.can_manage_bots),
        can_run_backtest: Boolean(permissionsRow.can_run_backtest),
        can_access_admin: Boolean(permissionsRow.can_access_admin),
        can_manage_users: Boolean(permissionsRow.can_manage_users),
        can_modify_system: Boolean(permissionsRow.can_modify_system),
      };
    }

    return {
      id: userRow.id,
      email: userRow.email,
      username: userRow.username,
      role: userRow.role,
      status: userRow.status,
      first_name: userRow.first_name,
      last_name: userRow.last_name,
      avatar: userRow.avatar,
      permissions,
      created_at: userRow.created_at,
    };
  }

  /**
   * Helper to generate JWT tokens
   */
  public generateTokens(payload: TokenPayload): { accessToken: string; refreshToken: string } {
    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
    const refreshToken = jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
    return { accessToken, refreshToken };
  }

  /**
   * Register a new user
   */
  public async register(dto: RegisterDto, ipAddress?: string, userAgent?: string): Promise<AuthResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedUsername = dto.username.trim().toLowerCase();

    // 0. Strict Google Gmail & Anti-Disposable Validation
    const emailParts = normalizedEmail.split('@');
    if (emailParts.length !== 2 || !emailParts[0] || !emailParts[1]) {
      throw new Error('Please enter a valid email address.');
    }
    const domain = emailParts[1];

    const DISPOSABLE_DOMAINS = new Set([
      'mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com',
      'yopmail.com', 'trashmail.com', 'getairmail.com', 'dispostable.com',
      'sharklasers.com', 'temp-mail.org', 'fakeinbox.com', 'throwawaymail.com',
      'tempinbox.com', 'dropmail.me', 'inboxkitten.com', 'burnermail.io',
      'crazymailing.com', 'mohmal.com', 'generator.email'
    ]);

    if (DISPOSABLE_DOMAINS.has(domain)) {
      throw new Error('Temporary or disposable emails are strictly prohibited. Please use a verified Google Gmail account.');
    }

    const gmailRegex = /^[a-zA-Z0-9](\.?[a-zA-Z0-9_-]+)*@(gmail|googlemail)\.com$/i;
    if (!gmailRegex.test(normalizedEmail) || (domain !== 'gmail.com' && domain !== 'googlemail.com')) {
      throw new Error('Registration is strictly restricted to valid Google Gmail accounts (@gmail.com).');
    }

    // 1. Check uniqueness
    const existing = await db.queryOne<UserRow>(
      'SELECT id, email, username FROM users WHERE email = $1 OR username = $2',
      [normalizedEmail, normalizedUsername]
    );

    if (existing) {
      if (existing.email.toLowerCase() === normalizedEmail) {
        throw new Error('An account with this email already exists.');
      }
      throw new Error('This username is already taken. Please choose another.');
    }

    // 2. Hash password
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const assignedRole: UserRole = dto.role && ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'].includes(dto.role)
      ? dto.role
      : 'VIEWER';

    // 3. Insert user
    const insertRes = await db.execute(
      `INSERT INTO users (email, username, password_hash, role, status, first_name, last_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        normalizedEmail,
        normalizedUsername,
        passwordHash,
        assignedRole,
        'ACTIVE',
        dto.firstName || null,
        dto.lastName || null,
      ]
    );

    const user = await db.queryOne<UserRow>('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
    if (!user) throw new Error('User creation failed.');

    const permissions = await db.queryOne<RolePermissionsRow>(
      'SELECT * FROM roles_permissions WHERE role = $1',
      [user.role]
    );

    // 4. Generate tokens & session
    const payload: TokenPayload = {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
    };
    const { accessToken, refreshToken } = this.generateTokens(payload);

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS).toISOString();
    await db.execute(
      `INSERT INTO user_sessions (user_id, refresh_token, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, refreshToken, ipAddress || null, userAgent || null, expiresAt]
    );

    return {
      user: this.formatUser(user, permissions),
      accessToken,
      refreshToken,
    };
  }

  /**
   * Login user with Email/Username + Password
   */
  public async login(dto: LoginDto, ipAddress?: string, userAgent?: string): Promise<AuthResult> {
    const identifier = dto.emailOrUsername.trim().toLowerCase();

    // 1. Find user
    const user = await db.queryOne<UserRow>(
      'SELECT * FROM users WHERE LOWER(email) = $1 OR LOWER(username) = $1',
      [identifier]
    );

    if (!user) {
      throw new Error('Invalid email/username or password.');
    }

    if (user.status !== 'ACTIVE') {
      throw new Error(`Your account is currently ${user.status}. Please contact platform admin.`);
    }

    // 2. Verify password
    const isPasswordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('Invalid email/username or password.');
    }

    // 3. Fetch permissions
    const permissions = await db.queryOne<RolePermissionsRow>(
      'SELECT * FROM roles_permissions WHERE role = $1',
      [user.role]
    );

    // 4. Generate Tokens
    const payload: TokenPayload = {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
    };
    const { accessToken, refreshToken } = this.generateTokens(payload);

    // 5. Store session for token rotation
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS).toISOString();
    await db.execute(
      `INSERT INTO user_sessions (user_id, refresh_token, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, refreshToken, ipAddress || null, userAgent || null, expiresAt]
    );

    return {
      user: this.formatUser(user, permissions),
      accessToken,
      refreshToken,
    };
  }

  /**
   * Get currently logged-in user profile with permissions
   */
  public async me(userId: number): Promise<AuthUser | null> {
    const user = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!user) return null;

    const permissions = await db.queryOne<RolePermissionsRow>(
      'SELECT * FROM roles_permissions WHERE role = $1',
      [user.role]
    );

    return this.formatUser(user, permissions);
  }

  /**
   * Refresh expired access token using refresh token
   */
  public async refreshToken(token: string): Promise<{ accessToken: string }> {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as TokenPayload;

      // Verify token exists in database session
      const session = await db.queryOne(
        'SELECT * FROM user_sessions WHERE refresh_token = $1 AND user_id = $2',
        [token, decoded.id]
      );

      if (!session) {
        throw new Error('Invalid session or session has been revoked.');
      }

      // Check if user is still active
      const user = await db.queryOne<UserRow>('SELECT id, email, username, role, status FROM users WHERE id = $1', [decoded.id]);
      if (!user || user.status !== 'ACTIVE') {
        throw new Error('User account is inactive.');
      }

      const newAccessToken = jwt.sign(
        { id: user.id, email: user.email, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_EXPIRY }
      );

      return { accessToken: newAccessToken };
    } catch (err: any) {
      throw new Error(err.message || 'Token refresh failed.');
    }
  }

  /**
   * Logout user and revoke session
   */
  public async logout(userId: number, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await db.execute('DELETE FROM user_sessions WHERE refresh_token = $1', [refreshToken]);
    } else {
      await db.execute('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
    }
  }

  /**
   * Fetch all users (for Admin Dashboard visual management)
   */
  public async getAllUsers(): Promise<AuthUser[]> {
    const users = await db.query<UserRow>(
      'SELECT id, email, username, role, status, first_name, last_name, avatar, created_at FROM users ORDER BY id ASC'
    );
    const roles = await db.query<RolePermissionsRow>('SELECT * FROM roles_permissions');
    const rolesMap = new Map(roles.map((r) => [r.role, r]));

    return users.map((u) => this.formatUser(u, rolesMap.get(u.role)));
  }

  /**
   * Update user role (Owner/Admin capability)
   */
  public async updateUserRole(targetUserId: number, newRole: UserRole): Promise<AuthUser> {
    await db.execute(
      'UPDATE users SET role = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [newRole, targetUserId]
    );

    const updated = await this.me(targetUserId);
    if (!updated) throw new Error('User not found.');
    return updated;
  }
}

export const authService = new AuthService();
export default authService;

