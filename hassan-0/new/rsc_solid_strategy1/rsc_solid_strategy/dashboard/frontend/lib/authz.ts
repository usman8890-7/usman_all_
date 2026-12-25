export type PermissionName = string;

const ADMIN_ROLES = ['ADMIN', 'CEO', 'CO_FOUNDER', 'FOUNDER'];

export function hasPermission(user: any, permission: PermissionName): boolean {
  if (!user) return false;
  const role = user.role?.toUpperCase();
  if (ADMIN_ROLES.includes(role)) return true;
  
  if (user.permissions && typeof user.permissions === 'object') {
    if (permission in user.permissions) {
      return !!user.permissions[permission];
    }
  }
  
  return true;
}

export function canAccessPath(user: any, path: string): boolean {
  if (!user) return false;
  const role = user.role?.toUpperCase();
  if (path.startsWith('/admin')) {
    const isAdminRole = ADMIN_ROLES.includes(role);
    const hasAdminPermission = user.permissions?.can_access_admin === true;
    if (!isAdminRole && !hasAdminPermission) {
      return false;
    }
  }
  return true;
}

export function getDefaultAuthedPath(user: any): string {
  if (user) {
    const role = user.role?.toUpperCase();
    if (ADMIN_ROLES.includes(role)) {
      return '/admin/dashboard';
    }
  }
  return '/dashboard';
}
