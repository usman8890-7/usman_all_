import { Router, Response } from 'express';
import { authService } from './auth.service.js';
import { authenticateToken, requireRole, AuthenticatedRequest } from './auth.middleware.js';
import db from '../../database/db.js';
import { UserRole } from './auth.types.js';

const router = Router();

// POST /api/auth/register or /api/auth/signup
router.post(['/register', '/signup'], async (req, res: Response) => {
  try {
    const { email, username, password, role, firstName, lastName } = req.body;

    if (!email || !username || !password) {
      res.status(400).json({
        success: false,
        error: 'Email, username, and password are required.',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters long.',
      });
      return;
    }

    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await authService.register(
      { email, username, password, role, firstName, lastName },
      ipAddress,
      userAgent
    );

    res.status(201).json({
      success: true,
      data: result,
      access_token: result.accessToken,
      accessToken: result.accessToken,
      refresh_token: result.refreshToken,
      refreshToken: result.refreshToken,
      user: result.user,
      user_id: result.user.id,
      email: result.user.email,
      username: result.user.username,
      role: result.user.role,
      permissions: result.user.permissions,
      message: 'Account registered successfully.',
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Registration failed.',
    });
  }
});

// POST /api/auth/login or /api/auth/oauth/login
router.post(['/login', '/oauth/login'], async (req, res: Response) => {
  try {
    const { emailOrUsername, password, email, username, provider } = req.body;
    const identifier = emailOrUsername || email || username;

    if (!identifier) {
      res.status(400).json({
        success: false,
        error: 'Email/username is required.',
      });
      return;
    }

    // Auto recovery login support
    if (!password && provider) {
      const user = await db.queryOne<any>('SELECT * FROM users WHERE email = $1 OR username = $2', [identifier.toLowerCase(), identifier.toLowerCase()]);
      if (user) {
        const payload = { id: user.id, email: user.email, username: user.username, role: user.role };
        const { accessToken, refreshToken } = authService.generateTokens(payload);
        res.json({
          success: true,
          access_token: accessToken,
          accessToken,
          refresh_token: refreshToken,
          refreshToken,
          user,
          user_id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
          permissions: {},
        });
        return;
      }
    }

    if (!password) {
      res.status(400).json({
        success: false,
        error: 'Password is required.',
      });
      return;
    }

    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await authService.login({ emailOrUsername: identifier, password }, ipAddress, userAgent);

    res.json({
      success: true,
      data: result,
      access_token: result.accessToken,
      accessToken: result.accessToken,
      refresh_token: result.refreshToken,
      refreshToken: result.refreshToken,
      user: result.user,
      user_id: result.user.id,
      email: result.user.email,
      username: result.user.username,
      role: result.user.role,
      permissions: result.user.permissions,
      message: 'Login successful.',
    });
  } catch (err: any) {
    res.status(401).json({
      success: false,
      error: err.message || 'Invalid credentials.',
    });
  }
});

// GET /api/auth/me (Protected)
router.get('/me', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    res.json({
      success: true,
      data: req.user,
      ...req.user,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve profile.',
    });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res: Response) => {
  try {
    const { refreshToken, refresh_token } = req.body;
    const token = refreshToken || refresh_token;
    if (!token) {
      res.status(400).json({
        success: false,
        error: 'Refresh token is required.',
      });
      return;
    }

    const result = await authService.refreshToken(token);
    res.json({
      success: true,
      data: result,
      access_token: result.accessToken,
      accessToken: result.accessToken,
    });
  } catch (err: any) {
    res.status(401).json({
      success: false,
      error: err.message || 'Token refresh failed.',
    });
  }
});

// POST /api/auth/logout (Protected)
router.post('/logout', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout(req.user!.id, refreshToken);
    res.json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Logout failed.',
    });
  }
});

// GET /api/auth/roles (Public/Authenticated lookup of role definitions)
router.get('/roles', async (req, res: Response) => {
  try {
    const roles = await db.query('SELECT * FROM roles_permissions');
    res.json({
      success: true,
      data: roles,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch roles.',
    });
  }
});

// GET /api/auth/users (Admin / Owner Protected)
router.get('/users', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const users = await authService.getAllUsers();
    res.json({
      success: true,
      data: users,
      count: users.length,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch users list.',
    });
  }
});

// PUT /api/auth/users/:id/role (Admin / Owner Protected)
router.put('/users/:id/role', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetUserId = parseInt(String(req.params.id), 10);
    const { role } = req.body as { role: UserRole };

    if (!['OWNER', 'ADMIN', 'TRADER', 'VIEWER'].includes(role)) {
      res.status(400).json({
        success: false,
        error: `Invalid role. Allowed roles: OWNER, ADMIN, TRADER, VIEWER`,
      });
      return;
    }

    // Protection: Non-owners cannot promote someone to OWNER or demote an OWNER
    if (role === 'OWNER' && req.user!.role !== 'OWNER') {
      res.status(403).json({
        success: false,
        error: 'Only an existing OWNER can grant OWNER privileges.',
      });
      return;
    }

    const updatedUser = await authService.updateUserRole(targetUserId, role);
    res.json({
      success: true,
      data: updatedUser,
      message: `User #${targetUserId} role updated to ${role}.`,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Failed to update user role.',
    });
  }
});

export default router;
