export type UserRole = 'OWNER' | 'ADMIN' | 'TRADER' | 'VIEWER';

export interface UserPermissions {
  can_view_dashboard: boolean;
  can_view_signals: boolean;
  can_trade: boolean;
  can_manage_bots: boolean;
  can_run_backtest: boolean;
  can_access_admin: boolean;
  can_manage_users: boolean;
  can_modify_system: boolean;
}

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  role: UserRole;
  status: string;
  first_name?: string;
  last_name?: string;
  avatar?: string;
  permissions?: UserPermissions;
  created_at?: string;
}

export interface TokenPayload {
  id: number;
  email: string;
  username: string;
  role: UserRole;
}

export interface LoginDto {
  emailOrUsername: string;
  password: string;
}

export interface RegisterDto {
  email: string;
  username: string;
  password: string;
  role?: UserRole;
  firstName?: string;
  lastName?: string;
}

export interface AuthResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

