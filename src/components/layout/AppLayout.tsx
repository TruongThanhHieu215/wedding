import CloudOffRounded from '@mui/icons-material/CloudOffRounded';
import { Box, Button, Card, LinearProgress, Typography, useMediaQuery, useTheme } from '@mui/material';
import { Outlet } from 'react-router-dom';
import { useData } from '../../contexts/DataContext';
import { useSession } from '../../contexts/SessionContext';
import { BOTTOM_NAV_HEIGHT } from '../../theme/theme';
import { BottomNav } from './BottomNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppLayout() {
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const { loading, error, data, reload } = useData();

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {wide && <Sidebar />}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar />
        {loading && <LinearProgress sx={{ position: 'sticky', top: { xs: 56, sm: 64 }, zIndex: 1, height: 2, borderRadius: 0 }} />}
        <Box
          component="main"
          sx={{ flex: 1, px: { xs: 2, md: 4 }, pt: { xs: 2, md: 3 }, pb: { xs: `${BOTTOM_NAV_HEIGHT + 24}px`, md: 4 }, width: '100%' }}
        >
          {/* No data and no demo stand-in: say what's going on instead of showing empty pages. */}
          {error && !data ? <NoData message={error.message} onRetry={() => void reload()} busy={loading} /> : <Outlet />}
        </Box>
      </Box>
      {!wide && <BottomNav />}
    </Box>
  );
}

function NoData({ message, onRetry, busy }: { message: string; onRetry: () => void; busy: boolean }) {
  const { can } = useSession();
  const staff = can('guest:list');
  return (
    <Card sx={{ maxWidth: 520, mx: 'auto', mt: { xs: 4, md: 8 }, p: { xs: 3, md: 4 }, textAlign: 'center' }}>
      <CloudOffRounded fontSize="large" color="action" />
      <Typography variant="h6" sx={{ mt: 1.5 }}>
        {staff ? 'Chưa kết nối dữ liệu' : 'Danh sách chỗ ngồi chưa sẵn sàng'}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        {staff ? message : 'Vui lòng quay lại sau.'}
      </Typography>
      <Button variant="outlined" color="inherit" onClick={onRetry} disabled={busy} sx={{ mt: 3 }}>
        {busy ? 'Đang tải…' : 'Tải lại'}
      </Button>
    </Card>
  );
}
