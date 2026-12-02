import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../../contexts/DataContext';
import { useSession } from '../../contexts/SessionContext';
import { ROLE_LABEL, ROLE_SHORT } from '../../rbac/permissions';
import { useColorMode } from '../../theme/ColorModeContext';
import type { Role } from '../../types';
import { relativeTime } from '../../utils/format';
import { useCanSwitchTo } from '../common/RoleSwitcher';

const SOURCE_CHIP = {
  mock: { label: 'Dữ liệu demo', color: 'warning' },
  v2: { label: 'Google Sheet', color: 'success' },
  legacy: { label: 'Google Sheet (bản cũ)', color: 'success' },
} as const;

export function TopBar() {
  const navigate = useNavigate();
  const { data, client } = useData();
  const session = useSession();
  const { mode, toggle } = useColorMode();
  const canSwitchTo = useCanSwitchTo();
  // Accounts can preview lower roles (e.g. admin checking what a guest sees).
  const previewRoles = (['admin', 'manager', 'user'] as Role[]).filter(canSwitchTo);
  const [q, setQ] = useState('');
  const [notifEl, setNotifEl] = useState<HTMLElement | null>(null);
  const [userEl, setUserEl] = useState<HTMLElement | null>(null);

  const search = () => {
    const query = q.trim();
    if (!query) return;
    // Users can't list guests; their search becomes a seat lookup.
    navigate(session.can('guest:list') ? `/guests?q=${encodeURIComponent(query)}` : `/tables?q=${encodeURIComponent(query)}`);
  };

  const activities = data?.activities ?? [];
  const staff = session.can('guest:list');
  const chip = SOURCE_CHIP[client.source];

  return (
    <AppBar position="sticky" color="inherit" elevation={0} sx={{ bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar sx={{ gap: 1.5, px: { xs: 2, md: 4 } }}>
        <TextField
          placeholder={session.can('guest:list') ? 'Tìm khách theo tên, SĐT…' : 'Tra cứu chỗ ngồi của bạn…'}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()}
          sx={{ flex: 1, minWidth: 0, maxWidth: 420, '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> } }}
        />
        {/* On phones the search field takes the free space instead of a spacer. */}
        <Box sx={{ flex: 1, display: { xs: 'none', md: 'block' } }} />
        <Tooltip title={mode === 'light' ? 'Chế độ tối' : 'Chế độ sáng'}>
          <IconButton onClick={toggle} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
            {mode === 'light' ? <DarkModeRounded /> : <LightModeRounded />}
          </IconButton>
        </Tooltip>
        {staff && (
          <IconButton onClick={(e) => setNotifEl(e.currentTarget)} aria-label="Hoạt động gần đây">
            <Badge color="secondary" variant="dot" invisible={activities.length === 0}>
              <NotificationsNoneRounded />
            </Badge>
          </IconButton>
        )}
        <IconButton onClick={(e) => setUserEl(e.currentTarget)} sx={{ p: 0.5 }} aria-label="Tài khoản và vai trò">
          <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', typography: 'subtitle2' }}>{(session.username[0] ?? '?').toUpperCase()}</Avatar>
        </IconButton>
      </Toolbar>

      <Popover open={!!notifEl} anchorEl={notifEl} onClose={() => setNotifEl(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ width: 320, maxHeight: 400, overflow: 'auto' }}>
          <Typography variant="subtitle2" sx={{ px: 2, pt: 2 }}>
            Hoạt động gần đây
          </Typography>
          <List dense>
            {activities.slice(0, 10).map((a) => (
              <ListItem key={a.id}>
                <ListItemText primary={a.message} secondary={`${ROLE_SHORT[a.role]}, ${relativeTime(a.at)}`} />
              </ListItem>
            ))}
            {activities.length === 0 && (
              <ListItem>
                <ListItemText secondary="Chưa có hoạt động nào." />
              </ListItem>
            )}
          </List>
        </Box>
      </Popover>

      <Menu anchorEl={userEl} open={!!userEl} onClose={() => setUserEl(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="subtitle2">{session.username}</Typography>
          <Typography variant="body2">{ROLE_LABEL[session.role]}</Typography>
          {staff && (
            <Typography variant="caption" color="text.secondary">
              Nguồn dữ liệu: {chip.label}
            </Typography>
          )}
        </Box>
        <Divider />
        {previewRoles.length > 1 &&
          previewRoles.map((r) => (
            <MenuItem
              key={r}
              selected={r === session.role}
              onClick={() => {
                session.setRole(r);
                setUserEl(null);
              }}
            >
              Xem như {ROLE_SHORT[r].toLowerCase()}
            </MenuItem>
          ))}
        {previewRoles.length > 1 && <Divider />}
        {staff && (
          <MenuItem
            onClick={() => {
              setUserEl(null);
              navigate('/settings');
            }}
          >
            Cài đặt
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            session.signOut();
            setUserEl(null);
          }}
        >
          Đăng xuất
        </MenuItem>
      </Menu>
    </AppBar>
  );
}
