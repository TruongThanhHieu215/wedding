import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { NavLink, useLocation } from 'react-router-dom';
import { useData } from '../../contexts/DataContext';
import { useSession } from '../../contexts/SessionContext';
import { APP_NAME, SERIF, SIDEBAR_WIDTH } from '../../theme/theme';
import { formatDate } from '../../utils/format';
import { isActive, NAV_ITEMS } from './navItems';

/** Desktop/tablet navigation. Phones use BottomNav instead. */
export function Sidebar() {
  const { can } = useSession();
  const guest = !can('guest:list');
  const { data } = useData();
  const { pathname } = useLocation();
  const couple = data?.settings.coupleName;

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: SIDEBAR_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, bgcolor: 'background.paper', borderRight: 1, borderColor: 'divider' },
      }}
    >
      <Box sx={{ px: 3, pt: 3, pb: 2.5 }}>
        <Typography variant="h5" color="primary" sx={{ fontFamily: SERIF }} noWrap>
          {couple || APP_NAME}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {data?.settings.eventDate ? formatDate(data.settings.eventDate) : ''}
        </Typography>
      </Box>

      <List component="nav" aria-label="Điều hướng chính">
        {NAV_ITEMS.filter((n) => can(n.permission)).map((n) => (
          <ListItemButton
            key={n.to}
            component={NavLink}
            to={n.to}
            selected={isActive(n.to, pathname)}
            // Nav-only styling, scoped here so other lists keep MUI defaults.
            sx={{ borderRadius: 2, mx: 1.5, my: 0.25, '&.Mui-selected': { color: 'primary.main', '& .MuiListItemIcon-root': { color: 'primary.main' } } }}
          >
            <ListItemIcon sx={{ minWidth: 36 }}>{n.icon}</ListItemIcon>
            <ListItemText primary={guest ? (n.guestLabel ?? n.label) : n.label} slotProps={{ primary: { variant: 'body2', fontWeight: 600 } }} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}
