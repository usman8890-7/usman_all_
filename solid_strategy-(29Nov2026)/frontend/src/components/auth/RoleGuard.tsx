import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

interface RoleGuardProps {
  allowedRoles: string[];
  children?: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { user } = useAuth();

  let rawRole: string | undefined = user?.role;
  if (!rawRole && typeof window !== 'undefined') {
    rawRole = localStorage.getItem('ss_user_role') || undefined;
    if (!rawRole) {
      try {
        const stored = localStorage.getItem('ss_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          rawRole = parsed.role;
        }
      } catch { /* ignore */ }
    }
  }

  const userRole = (rawRole || 'VIEWER').toUpperCase();

  // OWNER has universal root access bypass
  if (['OWNER', 'FOUNDER', 'CO_FOUNDER', 'CEO'].includes(userRole)) {
    return <>{children}</>;
  }

  const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());
  const isAllowed = normalizedAllowed.includes(userRole);

  if (!isAllowed) {
    // Stealth Security: Silently redirect unauthorized roles to /app/dashboard
    // Zero knowledge leak — user will never see 403 screen or discover admin routes exist
    return <Navigate to="/app/dashboard" replace />;
  }

  return <>{children}</>;
};

export default RoleGuard;

