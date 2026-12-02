import { BottomNavigation, BottomNavigationAction, Paper } from '@mui/material';
import { NavLink, useLocation } from 'react-router-dom';
import { useSession } from '../../contexts/SessionContext';
import { BOTTOM_NAV_HEIGHT } from '../../theme/theme';
import { isActive, NAV_ITEMS } from './navItems';

/** Phone navigation: every main page is one thumb-tap away. */
export function BottomNav() {
  const { can } = useSession();
  const { pathname } = useLocation();
  const items = NAV_ITEMS.filter((n) => !n.desktopOnly && can(n.permission));
  const guest = !can('guest:list');
  const current = items.find((n) => isActive(n.to, pathname))?.to ?? false;

  return (
    <Paper
      component="nav"
      aria-label="Điều hướng chính"
      square
      sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: (t) => t.zIndex.appBar, borderTop: 1, borderColor: 'divider', pb: 'env(safe-area-inset-bottom)' }}
    >
      <BottomNavigation value={current} showLabels sx={{ height: BOTTOM_NAV_HEIGHT, bgcolor: 'background.paper' }}>
        {items.map((n) => (
          <BottomNavigationAction key={n.to} value={n.to} label={guest ? (n.guestLabel ?? n.short) : n.short} icon={n.icon} component={NavLink} to={n.to} />
        ))}
      </BottomNavigation>
    </Paper>
  );
}
