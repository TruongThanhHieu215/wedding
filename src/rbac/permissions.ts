import type { Guest, Role } from '../types';

/**
 * Single source of truth for what each role may do.
 * The UI uses it to hide menus/buttons; the mock backend uses it to reject calls.
 * apps-script/Code.gs mirrors this matrix server-side — keep both in sync.
 */
export const PERMISSIONS = {
  'dashboard:view': ['admin', 'manager', 'user'],
  'finance:view': ['admin', 'manager'],

  'guest:list': ['admin', 'manager'],
  'guest:create': ['admin', 'manager'],
  'guest:update': ['admin', 'manager'],
  'guest:delete': ['admin'],
  'guest:bulkDelete': ['admin'],
  'guest:checkin': ['admin', 'manager'],
  'guest:export': ['admin', 'manager'],

  'table:view': ['admin', 'manager'],
  'table:manage': ['admin'],
  'table:assign': ['admin', 'manager'],
  'seat:lookup': ['admin', 'manager', 'user'],

  'gift:view': ['admin', 'manager'],
  'gift:update': ['admin', 'manager'],
  'expense:view': ['admin', 'manager'],
  'expense:manage': ['admin'],

  'settings:event': ['admin'],
  'settings:connection': ['admin'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Cô dâu, chú rể (toàn quyền)',
  manager: 'Ban tổ chức',
  user: 'Khách mời',
};

export const ROLE_SHORT: Record<Role, string> = {
  admin: 'Cô dâu chú rể',
  manager: 'Ban tổ chức',
  user: 'Khách mời',
};

/** Removes gift data a role may not see. Returns a new object. */
export function redactGuest(guest: Guest, role: Role): Guest {
  if (can(role, 'gift:view')) return guest;
  return { ...guest, giftAmount: 0, giftStatus: 'none', giftItem: '' };
}
