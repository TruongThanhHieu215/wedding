import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import HowToRegRounded from '@mui/icons-material/HowToRegRounded';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CardHeader,
  Chip,
  Divider,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Countdown } from '../components/common/Countdown';
import { SeatLookup } from '../components/tables/SeatLookup';
import { useData } from '../contexts/DataContext';
import { useSession } from '../contexts/SessionContext';
import { useWeddingStats, type WeddingStats } from '../hooks/useWeddingStats';
import { ROLE_SHORT } from '../rbac/permissions';
import type { Snapshot } from '../types';
import { daysUntil, formatCompactVnd, formatLongDate, percent, relativeTime } from '../utils/format';

export function DashboardPage() {
  const { data } = useData();
  const { can } = useSession();
  const stats = useWeddingStats(data);

  if (!data || !stats) {
    return (
      <Stack spacing={3}>
        <Skeleton variant="rounded" height={96} />
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Skeleton variant="rounded" height={280} />
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Skeleton variant="rounded" height={280} />
          </Grid>
        </Grid>
      </Stack>
    );
  }

  // Guests (role "user") only need to find their seat.
  if (!can('guest:list')) {
    return (
      <>
        <Hero data={data} />
        <SeatLookup />
      </>
    );
  }

  return (
    <>
      <Hero data={data} />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <TodoCard data={data} stats={stats} />
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <NumbersCard stats={stats} />
        </Grid>
        <Grid size={{ xs: 12, lg: 7 }}>
          <SeatingMap stats={stats} />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <ActivityCard data={data} />
        </Grid>
      </Grid>
    </>
  );
}

function Hero({ data }: { data: Snapshot }) {
  const { can } = useSession();
  const { coupleName, eventDate } = data.settings;
  const days = daysUntil(eventDate);
  const isToday = days === 0;

  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      alignItems={{ xs: 'flex-start', md: 'flex-end' }}
      justifyContent="space-between"
      spacing={2}
      sx={{ mb: { xs: 3, md: 4 } }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h1">
          {coupleName || 'Lễ cưới'}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          {eventDate ? formatLongDate(eventDate) : 'Chưa đặt ngày cưới'}
        </Typography>
        {!eventDate && can('settings:event') && (
          <Button component={RouterLink} to="/settings" size="small" sx={{ mt: 1, ml: -1 }}>
            Đặt ngày cưới
          </Button>
        )}
        {isToday && can('guest:checkin') && (
          <Button component={RouterLink} to="/checkin" variant="contained" size="large" startIcon={<HowToRegRounded />} sx={{ mt: 2 }}>
            Mở màn hình đón khách
          </Button>
        )}
      </Box>
      {days != null && days > 0 && <Countdown target={new Date(new Date(eventDate).setHours(0, 0, 0, 0))} />}
      {isToday && (
        <Typography variant="h4" component="p" color="primary" sx={{ flexShrink: 0 }}>
          Hôm nay
        </Typography>
      )}
    </Stack>
  );
}

interface Todo {
  key: string;
  count: number;
  title: string;
  hint: string;
  to: string;
  urgent?: boolean;
}

function TodoCard({ data, stats }: { data: Snapshot; stats: WeddingStats }) {
  const { can } = useSession();
  const expectedHeads = stats.confirmedHeads + stats.pendingHeads;
  const notInvited = data.guests.filter((g) => !g.invited).length;
  const todos: Todo[] = [];

  if (stats.overCapacityTables.length)
    todos.push({
      key: 'over',
      count: stats.overCapacityTables.length,
      title: 'mâm đang quá chỗ',
      hint: stats.overCapacityTables.map((l) => `${l.table.name} (${l.seated}/${l.table.capacity})`).join(', '),
      to: '/tables',
      urgent: true,
    });
  if (expectedHeads > stats.capacity && stats.capacity > 0)
    todos.push({
      key: 'short',
      count: expectedHeads - stats.capacity,
      title: 'chỗ ngồi còn thiếu',
      hint: `Dự kiến ${expectedHeads} người nhưng ${stats.tableCount} mâm chỉ có ${stats.capacity} chỗ`,
      to: '/tables',
      urgent: true,
    });
  if (stats.pending)
    todos.push({ key: 'pending', count: stats.pending, title: 'khách chưa xác nhận', hint: `${stats.pendingHeads} người. Gọi hỏi để chốt số mâm`, to: '/guests?view=pending' });
  if (notInvited) todos.push({ key: 'invite', count: notInvited, title: 'khách chưa gửi thiệp', hint: 'Đánh dấu "Đã gửi thiệp" khi gửi xong', to: '/guests?view=notInvited' });
  if (stats.unseatedHeads)
    todos.push({ key: 'seat', count: stats.unseatedHeads, title: 'người chưa có mâm', hint: `${stats.unseatedGuests.length} lượt mời cần xếp chỗ`, to: '/tables' });
  if (can('gift:view') && stats.giftPending)
    todos.push({ key: 'gift', count: stats.giftPending, title: 'khách hứa gửi tiền mừng', hint: 'Cập nhật khi đã nhận', to: '/finances' });

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Việc cần làm" slotProps={{ title: { variant: 'h6' } }} sx={{ pb: 0 }} />
      {todos.length === 0 ? (
        <CardContent sx={{ textAlign: 'center', py: 5 }}>
          <CheckCircleRounded color="success" fontSize="large" />
          <Typography fontWeight={600}>Mọi việc đã xong</Typography>
          <Typography variant="body2" color="text.secondary">
            Khách đã xác nhận, đã có thiệp và đã có chỗ ngồi.
          </Typography>
        </CardContent>
      ) : (
        <List>
          {todos.map((t) => (
            <ListItemButton key={t.key} component={RouterLink} to={t.to}>
              <ListItemAvatar>
                <Avatar variant="rounded" sx={{ bgcolor: t.urgent ? 'error.main' : 'primary.main', typography: 'subtitle2' }}>
                  {t.count}
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={t.title.charAt(0).toUpperCase() + t.title.slice(1)}
                secondary={t.hint}
                slotProps={{ primary: { fontWeight: 600 }, secondary: { noWrap: true } }}
              />
              <ChevronRightRounded color="action" />
            </ListItemButton>
          ))}
        </List>
      )}
    </Card>
  );
}

/** A label/value row; the value sits on the right as the list item's secondary action. */
function Row({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <ListItem disableGutters secondaryAction={<Typography fontWeight={700}>{value}</Typography>}>
      <ListItemText primary={label} secondary={sub} />
    </ListItem>
  );
}

function NumbersCard({ stats }: { stats: WeddingStats }) {
  const { can } = useSession();
  const cost = stats.actualCost || stats.estimatedCost;
  const attending = stats.totalHeads - stats.declinedHeads;

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Khách mời" subheader={`${stats.guestCount} lượt mời`} slotProps={{ title: { variant: 'h6' } }} sx={{ pb: 0 }} />
      <CardContent>
        <Typography variant="h3" component="p" fontWeight={700}>
          {stats.totalHeads}{' '}
          <Typography component="span" color="text.secondary">
            người
          </Typography>
        </Typography>
        <LinearProgress variant="determinate" color="success" value={percent(stats.confirmedHeads, attending)} sx={{ my: 1.5 }} aria-label="Tỉ lệ đã xác nhận" />
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Chip size="small" color="success" variant="outlined" label={`Sẽ đến ${stats.confirmedHeads}`} />
          <Chip size="small" color="warning" variant="outlined" label={`Đang chờ ${stats.pendingHeads}`} />
          <Chip size="small" variant="outlined" label={`Không đến ${stats.declinedHeads}`} />
        </Stack>

        <List dense sx={{ mt: 1 }}>
          <Divider component="li" />
          <Row label="Đã xếp chỗ" value={`${stats.seated}/${stats.capacity}`} sub={`${stats.tableCount} mâm, lấp đầy ${percent(stats.seated, stats.capacity)}%`} />
          <Row label="Đã đến" value={stats.checkedInHeads} sub="Cập nhật ở màn hình Đón khách" />
          {can('finance:view') && (
            <>
              <Divider component="li" />
              <Row label="Tiền mừng đã nhận" value={formatCompactVnd(stats.giftTotal)} sub={`${stats.giftCount} phong bì`} />
              <Row label={stats.actualCost ? 'Chi phí thực tế' : 'Chi phí dự kiến'} value={formatCompactVnd(cost)} />
              <Row label="Tiền mừng trừ chi phí" value={`${stats.balance > 0 ? '+' : ''}${formatCompactVnd(stats.balance)}`} />
            </>
          )}
        </List>
      </CardContent>
    </Card>
  );
}

function SeatingMap({ stats }: { stats: WeddingStats }) {
  return (
    <Card>
      <CardHeader
        title="Sơ đồ mâm"
        slotProps={{ title: { variant: 'h6' } }}
        action={
          <Button component={RouterLink} to="/tables" size="small" endIcon={<ChevronRightRounded />}>
            Xếp chỗ
          </Button>
        }
        sx={{ pb: 0 }}
      />
      <CardContent>
        {stats.loads.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Chưa có mâm nào. Thêm mâm ở trang Mâm / Bàn.
          </Typography>
        ) : (
          <Grid container spacing={1.5}>
            {stats.loads.map((l) => {
              const pct = percent(l.seated, l.table.capacity);
              return (
                <Grid key={l.table.id} size={{ xs: 6, sm: 4, md: 3, xl: 2 }}>
                  <Card variant="outlined" sx={{ borderColor: l.overCapacity ? 'error.main' : undefined }}>
                    <CardActionArea component={RouterLink} to="/tables" aria-label={`${l.table.name}: ${l.seated} trên ${l.table.capacity} chỗ`}>
                      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                        <Typography variant="body2" fontWeight={600} noWrap>
                          {l.table.name}
                        </Typography>
                        <Typography variant="caption" color={l.overCapacity ? 'error' : 'text.secondary'}>
                          {l.seated}/{l.table.capacity} chỗ
                        </Typography>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(100, pct)}
                          color={l.overCapacity ? 'error' : pct === 100 ? 'success' : 'primary'}
                          sx={{ mt: 1 }}
                        />
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </CardContent>
    </Card>
  );
}

function ActivityCard({ data }: { data: Snapshot }) {
  return (
    <Card>
      <CardHeader title="Cập nhật gần đây" slotProps={{ title: { variant: 'h6' } }} sx={{ pb: 0 }} />
      <List dense>
        {data.activities.slice(0, 6).map((a, i, arr) => (
          <ListItem key={a.id} divider={i < arr.length - 1}>
            <ListItemText primary={a.message} secondary={`${ROLE_SHORT[a.role]}, ${relativeTime(a.at)}`} />
          </ListItem>
        ))}
        {data.activities.length === 0 && (
          <ListItem>
            <ListItemText secondary="Chưa có cập nhật nào." />
          </ListItem>
        )}
      </List>
    </Card>
  );
}
