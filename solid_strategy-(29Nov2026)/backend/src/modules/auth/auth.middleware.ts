import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { authService } from './auth.service.js';
import { AuthUser, TokenPayload, UserPermissions, UserRole } from './auth.types.js';

const JWT_SECRET = process.env.JWT_SECRET || 'solid-strategy-jwt-super-secret-key-2026';

// Extend Express Request type
export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

/**
 * Middleware: Verify Bearer JWT Token
 */
export async function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    res.status(401).json({
      success: false,
      error: 'Authentication token is required. Please sign in.',
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    const user = await authService.me(decoded.id);

    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Invalid session: user no longer exists.',
      });
      return;
    }

    if (user.status !== 'ACTIVE') {
      res.status(403).json({
        success: false,
        error: `Your account is currently ${user.status}. Access blocked.`,
      });
      return;
    }

    req.user = user;
    next();
  } catch (err: any) {
    res.status(401).json({
      success: false,
      error: err.name === 'TokenExpiredError' ? 'Token expired. Please refresh your session.' : 'Invalid token signature.',
    });
  }
}

/**
 * RBAC Middleware: Require specific user roles
 * Example: requireRole(['OWNER', 'ADMIN'])
 */
export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Authentication required.',
      });
      return;
    }

    // OWNER has absolute bypass
    if (req.user.role === 'OWNER') {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Your role is '${req.user.role}'. Required role: [${allowedRoles.join(', ')}].`,
      });
      return;
    }

    next();
  };
}

/**
 * Granular Permission Middleware
 * Example: requirePermission('can_trade')
 */
export function requirePermission(permission: keyof UserPermissions) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Authentication required.',
      });
      return;
    }

    // OWNER has absolute bypass
    if (req.user.role === 'OWNER') {
      return next();
    }

    if (!req.user.permissions || !req.user.permissions[permission]) {
      res.status(403).json({
        success: false,
        error: `Access denied. Missing required permission: '${String(permission)}'.`,
      });
      return;
    }

    next();
  };
}

