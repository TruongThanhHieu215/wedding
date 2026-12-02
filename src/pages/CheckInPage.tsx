import CheckRounded from '@mui/icons-material/CheckRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import {
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  InputAdornment,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { useMemo, useState } from 'react';
import { GuestFormDialog } from '../components/guests/GuestFormDialog';
import { SideDot } from '../components/guests/SideDot';
import { GROUP_LABEL } from '../constants/labels';
import { useData } from '../contexts/DataContext';
import { useSession } from '../contexts/SessionContext';
import { useCheckIn } from '../hooks/useCheckIn';
import type { Guest } from '../types';
import { normalizeText } from '../utils/format';

type View = 'waiting' | 'arrived' | 'all';

/** Door-side check-in: one search box, one big button per guest. Built for a phone held in one hand. */
export function CheckInPage() {
  const { data } = useData();
  const { can } = useSession();
  const checkIn = useCheckIn();
  const desktop = useMediaQuery(useTheme().breakpoints.up('md'));
  const [q, setQ] = useState('');
  const [view, setView] = useState<View>('waiting');
  const [editing, setEditing] = useState<Guest | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const guests = useMemo(() => data?.guests ?? [], [data]);
  const tableName = useMemo(() => new Map((data?.tables ?? []).map((t) => [t.id, t.name])), [data]);

  const expected = guests.filter((g) => g.rsvp !== 'declined' || g.checkedIn);
  const arrivedHeads = guests.filter((g) => g.checkedIn).reduce((a, g) => a + (g.checkedInCount || g.partySize), 0);
  const expectedHeads = expected.reduce((a, g) => a + g.partySize, 0);
  const waitingCount = expected.filter((g) => !g.checkedIn).length;
  const arrivedCount = guests.filter((g) => g.checkedIn).length;

  const nq = normalizeText(q.trim());
  const digits = q.replace(/\D/g, '');
  // While searching, look through everyone (a declined guest may still turn up).
  const list = (nq ? guests : view === 'arrived' ? guests.filter((g) => g.checkedIn) : view === 'waiting' ? expected.filter((g) => !g.checkedIn) : guests)
    .filter((g) => !nq || normalizeText(g.name).includes(nq) || (digits.length >= 3 && g.phone.includes(digits)))
    .sort((a, b) => Number(a.checkedIn) - Number(b.checkedIn) || a.name.localeCompare(b.name, 'vi'));

  const toggle = async (g: Guest) => {
    setBusy(g.id);
    await checkIn(g, !g.checkedIn);
    setBusy(null);
    if (!g.checkedIn) setQ('');
  };

  return (
    <Box>
      <Stack direction="row" alignItems="flex-end" justifyContent="space-between" sx={{ mb: 1.5 }}>
        <Box>
          <Typography variant="h4" component="h1">
            Đón khách
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tìm tên khách rồi bấm Đón. Bấm nhầm thì chọn Hoàn tác.
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="h4" component="p" color="primary">
            {arrivedHeads}
            <Typography component="span" variant="body1" color="text.secondary">
              /{expectedHeads}
            </Typography>
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="p">
            người đã đến
          </Typography>
        </Box>
      </Stack>
      <LinearProgress variant="determinate" value={expectedHeads ? Math.min(100, (arrivedHeads / expectedHeads) * 100) : 0} sx={{ height: 6, mb: 2 }} />

      {/* Search stays pinned under the top bar while scrolling through results. */}
      <Box sx={{ position: 'sticky', top: { xs: 56, sm: 64 }, zIndex: 2, bgcolor: 'background.default', pb: 1.5, pt: 0.5 }}>
        <TextField
          fullWidth
          autoFocus={desktop}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tên hoặc 3 số cuối SĐT"
          size="medium"
          sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded />
                </InputAdornment>
              ),
              endAdornment: q && (
                <IconButton onClick={() => setQ('')} aria-label="Xóa tìm kiếm" edge="end">
                  <CloseRounded />
                </IconButton>
              ),
            },
          }}
        />
        {!nq && (
          <Tabs value={view} onChange={(_, v: View) => setView(v)} variant="fullWidth" sx={{ mt: 1 }}>
            <Tab value="waiting" label={`Chưa đến (${waitingCount})`} />
            <Tab value="arrived" label={`Đã đến (${arrivedCount})`} />
            <Tab value="all" label="Tất cả" />
          </Tabs>
        )}
      </Box>

      <Card>
        <List disablePadding>
          {list.map((g, i) => (
            <ListItem
              key={g.id}
              divider={i < list.length - 1}
              disablePadding
              secondaryAction={
                <Stack direction="row" alignItems="center" spacing={1.5}>
                  <Chip label={g.tableId ? tableName.get(g.tableId) ?? '—' : 'Chưa xếp'} variant={g.tableId ? 'filled' : 'outlined'} />
                  <Button
                    size="large"
                    variant={g.checkedIn ? 'outlined' : 'contained'}
                    color={g.checkedIn ? 'success' : 'primary'}
                    startIcon={g.checkedIn ? <CheckRounded /> : undefined}
                    disabled={busy === g.id}
                    onClick={() => void toggle(g)}
                    aria-label={g.checkedIn ? `Bỏ check-in ${g.name}` : `Đón ${g.name}`}
                  >
                    {g.checkedIn ? 'Đã đến' : 'Đón'}
                  </Button>
                </Stack>
              }
              sx={{ '& .MuiListItemButton-root': { pr: 28 } }}
            >
              <ListItemButton onClick={() => setEditing(g)} disabled={!can('guest:update')} sx={{ '&.Mui-disabled': { opacity: 1 } }}>
                <ListItemIcon sx={{ minWidth: 24 }}>
                  <SideDot side={g.side} />
                </ListItemIcon>
                <ListItemText
                  primary={g.name}
                  secondary={`${g.partySize} người, ${GROUP_LABEL[g.group]}${g.rsvp === 'declined' ? ', đã báo không đến' : ''}`}
                  slotProps={{ primary: { fontWeight: 600, noWrap: true }, secondary: { noWrap: true } }}
                />
              </ListItemButton>
            </ListItem>
          ))}
          {list.length === 0 && (
            <ListItem>
              <ListItemText
                sx={{ textAlign: 'center', py: 3 }}
                secondary={nq ? `Không có khách nào tên "${q.trim()}". Kiểm tra lại dấu, hoặc thêm khách mới ở trang Khách mời.` : view === 'waiting' ? 'Đã đón đủ khách.' : 'Chưa có ai đến.'}
              />
            </ListItem>
          )}
        </List>
      </Card>

      <GuestFormDialog guest={editing} onClose={() => setEditing(null)} />
    </Box>
  );
}
