import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useSession } from '../contexts/SessionContext';
import type { Permission } from './permissions';

/** Route guard: redirects to the dashboard when the current role lacks `permission`. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useSession();
  return can(permission) ? <>{children}</> : <Navigate to="/" replace />;
}

/** Inline guard for buttons, columns and sections. */
export function Can({ permission, children, fallback = null }: { permission: Permission; children: ReactNode; fallback?: ReactNode }) {
  const { can } = useSession();
  return <>{can(permission) ? children : fallback}</>;
}
