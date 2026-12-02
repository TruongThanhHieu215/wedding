import DashboardRounded from '@mui/icons-material/DashboardRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import HowToRegRounded from '@mui/icons-material/HowToRegRounded';
import PaymentsRounded from '@mui/icons-material/PaymentsRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import TableRestaurantRounded from '@mui/icons-material/TableRestaurantRounded';
import type { ReactNode } from 'react';
import type { Permission } from '../../rbac/permissions';

export interface NavItem {
  to: string;
  label: string;
  /** Label for the mobile bottom bar, where space is tight. */
  short: string;
  /** Wording for guests (role "user"), when it differs. */
  guestLabel?: string;
  icon: ReactNode;
  permission: Permission;
  /** Reachable from the avatar menu on phones instead of the bottom bar. */
  desktopOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Tổng quan', short: 'Tổng quan', guestLabel: 'Trang chủ', icon: <DashboardRounded />, permission: 'dashboard:view' },
  { to: '/guests', label: 'Khách mời', short: 'Khách', icon: <GroupsRounded />, permission: 'guest:list' },
  { to: '/checkin', label: 'Đón khách', short: 'Đón khách', icon: <HowToRegRounded />, permission: 'guest:checkin' },
  // Users see this page too, as a seat lookup.
  { to: '/tables', label: 'Mâm / Bàn', short: 'Mâm', guestLabel: 'Chỗ ngồi', icon: <TableRestaurantRounded />, permission: 'seat:lookup' },
  { to: '/finances', label: 'Tiền mừng & Chi phí', short: 'Tiền', icon: <PaymentsRounded />, permission: 'finance:view' },
  { to: '/settings', label: 'Cài đặt', short: 'Cài đặt', icon: <SettingsRounded />, permission: 'guest:list', desktopOnly: true },
];

export const isActive = (to: string, pathname: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
