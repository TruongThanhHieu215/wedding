import CheckRounded from '@mui/icons-material/CheckRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  InputAdornment,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { PageHeader } from '../components/common/PageHeader';
import { RoleSwitcher } from '../components/common/RoleSwitcher';
import { useData } from '../contexts/DataContext';
import { useNotify } from '../contexts/NotifyContext';
import { useSession } from '../contexts/SessionContext';
import { PERMISSIONS, ROLE_LABEL, ROLE_SHORT, type Permission } from '../rbac/permissions';
import { apiClient, ApiError } from '../services/api/apiClient';
import { envApiConfig, hasApiOverride, saveApiOverride, type ApiConfig } from '../services/config';
import type { EventSettings, Role } from '../types';
import { formatVnd, parseMoney } from '../utils/format';

const PERMISSION_LABEL: Record<Permission, string> = {
  'dashboard:view': 'Xem tổng quan',
  'finance:view': 'Xem trang tiền mừng & ngân sách',
  'guest:list': 'Xem danh sách khách',
  'guest:create': 'Thêm khách',
  'guest:update': 'Sửa khách / RSVP',
  'guest:delete': 'Xóa khách',
  'guest:bulkDelete': 'Xóa hàng loạt',
  'guest:checkin': 'Check-in tại tiệc',
  'guest:export': 'Xuất CSV/JSON',
  'table:view': 'Xem sơ đồ mâm',
  'table:manage': 'Thêm/sửa/xóa mâm',
  'table:assign': 'Xếp / đổi mâm cho khách',
  'seat:lookup': 'Tra cứu chỗ ngồi',
  'gift:view': 'Xem tiền mừng từng khách',
  'gift:update': 'Ghi nhận tiền mừng',
  'expense:view': 'Xem chi phí',
  'expense:manage': 'Sửa chi phí',
  'settings:event': 'Cấu hình sự kiện',
  'settings:connection': 'Cấu hình kết nối API',
};

const ROLES: Role[] = ['admin', 'manager', 'user'];

export function SettingsPage() {
  const { can } = useSession();
  return (
    <>
      <PageHeader title="Cài đặt" subtitle="Tài khoản, thông tin tiệc cưới và kết nối dữ liệu" />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={3}>
            <AccessCard />
            {can('settings:connection') && <ConnectionCard />}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={3}>
            <EventCard />
            <PermissionMatrix />
          </Stack>
        </Grid>
      </Grid>
    </>
  );
}

function AccessCard() {
  const session = useSession();
  return (
    <Card>
      <CardHeader title="Tài khoản" slotProps={{ title: { variant: 'h6' } }} />
      <CardContent sx={{ pt: 0 }}>
        <Stack spacing={2}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
            <Typography variant="body2">
              Đang đăng nhập: <b>{session.username}</b> ({ROLE_LABEL[session.grantedRole]})
            </Typography>
            <Button variant="outlined" color="inherit" onClick={session.signOut}>
              Đăng xuất
            </Button>
          </Stack>
          {session.grantedRole !== 'user' && (
            <>
              <RoleSwitcher fullWidth />
              <Typography variant="body2" color="text.secondary">
                Xem thử giao diện của vai trò thấp hơn. Không thể chuyển lên vai trò cao hơn tài khoản.
              </Typography>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function EventCard() {
  const { data, saveSettings, client } = useData();
  const { can } = useSession();
  const [form, setForm] = useState<EventSettings | null>(data?.settings ?? null);
  const [price, setPrice] = useState('');
  const editable = can('settings:event');

  useEffect(() => {
    if (data) {
      setForm(data.settings);
      setPrice(String(data.settings.pricePerTable || ''));
    }
  }, [data]);

  if (!form) return null;
  const set = <K extends keyof EventSettings>(k: K, v: EventSettings[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const num = (k: 'defaultCapacity' | 'plannedGuests' | 'plannedTables', label: string, help?: string) => (
    <TextField
      label={label}
      type="number"
      fullWidth
      value={form[k]}
      onChange={(e) => set(k, Math.max(0, Number(e.target.value) || 0))}
      disabled={!editable}
      helperText={help}
    />
  );

  return (
    <Card>
      <CardHeader title="Cấu hình sự kiện" slotProps={{ title: { variant: 'h6' } }} subheader={editable ? undefined : 'Chỉ admin được sửa'} />
      <CardContent sx={{ pt: 0 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Tên cô dâu & chú rể" fullWidth value={form.coupleName} onChange={(e) => set('coupleName', e.target.value)} disabled={!editable} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Ngày cưới" type="date" fullWidth value={form.eventDate} onChange={(e) => set('eventDate', e.target.value)} disabled={!editable} slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField label="Địa điểm" fullWidth value={form.venue} onChange={(e) => set('venue', e.target.value)} disabled={!editable} />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>{num('defaultCapacity', 'Người / mâm', 'Mặc định khi thêm mâm')}</Grid>
          <Grid size={{ xs: 6, sm: 3 }}>{num('plannedTables', 'Số mâm dự kiến', client.source === 'legacy' ? 'Sơ đồ mâm tạo theo số này' : undefined)}</Grid>
          <Grid size={{ xs: 6, sm: 3 }}>{num('plannedGuests', 'Số khách dự kiến')}</Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField
              label="Giá / mâm"
              fullWidth
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={!editable}
              helperText={price ? formatVnd(parseMoney(price)) : 'Ước tính chi phí cỗ'}
              slotProps={{ input: { endAdornment: <InputAdornment position="end">₫</InputAdornment> } }}
            />
          </Grid>
        </Grid>
        {editable && (
          <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
            <Button variant="contained" onClick={() => void saveSettings({ ...form, pricePerTable: parseMoney(price) })}>
              Lưu cấu hình
            </Button>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

function ConnectionCard() {
  const notify = useNotify();
  const { client, reload } = useData();
  const session = useSession();
  const current = apiClient.settings;
  const [url, setUrl] = useState(current.url);
  const [protocol, setProtocol] = useState<ApiConfig['protocol']>(current.protocol);
  const [pin, setPin] = useState(session.pin);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const test = async () => {
    setBusy(true);
    setResult(null);
    try {
      const r = await apiClient.testConnection(url.trim(), protocol, pin, 'admin');
      setResult({ ok: true, text: `Kết nối OK trong ${r.ms} ms · phiên bản ${r.data.version} · PIN cấp quyền ${ROLE_SHORT[r.role]}` });
    } catch (e) {
      setResult({ ok: false, text: e instanceof ApiError ? `[${e.code}] ${e.message}` : String(e) });
    } finally {
      setBusy(false);
    }
  };

  const apply = (override: Pick<ApiConfig, 'url' | 'protocol'> | null) => {
    saveApiOverride(override);
    apiClient.reconfigure();
    notify(override ? 'Đã lưu kết nối cho trình duyệt này' : 'Đã quay về cấu hình từ biến môi trường');
  };

  return (
    <Card>
      <CardHeader
        title="Kết nối Google Apps Script"
        slotProps={{ title: { variant: 'h6' } }}
        action={<Chip size="small" color={client.source === 'mock' ? 'warning' : 'success'} label={client.source === 'mock' ? 'Đang dùng demo' : `Đang dùng ${client.source}`} sx={{ mt: 1, mr: 1 }} />}
      />
      <CardContent sx={{ pt: 0 }}>
        <Stack spacing={2}>
          <TextField label="Web App URL (/exec)" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" fullWidth />
          <Stack direction="row" spacing={1}>
            <TextField select label="Giao thức" value={protocol} onChange={(e) => setProtocol(e.target.value as ApiConfig['protocol'])} sx={{ minWidth: 200 }}>
              <MenuItem value="v2">v2 — apps-script/Code.gs</MenuItem>
              <MenuItem value="legacy">legacy — Sổ khách mời cưới</MenuItem>
            </TextField>
            <TextField label="PIN" type="password" value={pin} onChange={(e) => setPin(e.target.value)} fullWidth autoComplete="off" />
          </Stack>
          {result && <Alert severity={result.ok ? 'success' : 'error'}>{result.text}</Alert>}
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button variant="outlined" onClick={() => void test()} disabled={busy || !url.trim()}>
              {busy ? 'Đang thử…' : 'Test kết nối'}
            </Button>
            <Button variant="contained" onClick={() => apply({ url: url.trim(), protocol })} disabled={!url.trim()}>
              Dùng URL này
            </Button>
            {hasApiOverride() && <Button onClick={() => apply(null)}>Về mặc định (env)</Button>}
            {client.source !== 'mock' && <Button onClick={() => void reload()}>Tải lại dữ liệu</Button>}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Biến môi trường lúc build: VITE_GAS_WEBAPP_URL = {envApiConfig.url ? <code>{envApiConfig.url}</code> : '(trống → demo)'}, protocol = {envApiConfig.protocol}, fallback = {String(envApiConfig.mockFallback)}. URL nhập ở đây chỉ lưu trên trình duyệt này.
          </Typography>
          {client.source === 'mock' && (
            <Button color="warning" onClick={() => setConfirmReset(true)} sx={{ alignSelf: 'flex-start' }}>
              Khôi phục dữ liệu demo
            </Button>
          )}
        </Stack>
      </CardContent>
      <ConfirmDialog
        open={confirmReset}
        title="Khôi phục dữ liệu demo?"
        message="Mọi thay đổi trong chế độ demo trên trình duyệt này sẽ mất."
        confirmLabel="Khôi phục"
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          apiClient.resetDemoData();
          void reload();
        }}
      />
    </Card>
  );
}

function PermissionMatrix() {
  const { role } = useSession();
  return (
    <Card>
      <CardHeader title="Ma trận phân quyền" subheader="Mỗi vai trò được xem và làm những gì" slotProps={{ title: { variant: 'h6' } }} />
      <TableContainer sx={{ maxHeight: 460 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell>Quyền</TableCell>
              {ROLES.map((r) => (
                <TableCell key={r} align="center" sx={{ color: r === role ? 'primary.main' : undefined }}>
                  {ROLE_SHORT[r]}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {(Object.keys(PERMISSIONS) as Permission[]).map((p) => (
              <TableRow key={p} hover>
                <TableCell>
                  <Typography variant="body2">{PERMISSION_LABEL[p]}</Typography>
                  <Typography variant="caption" color="text.disabled">
                    {p}
                  </Typography>
                </TableCell>
                {ROLES.map((r) => (
                  <TableCell key={r} align="center">
                    {(PERMISSIONS[p] as readonly Role[]).includes(r) ? <CheckRounded color="success" fontSize="small" /> : <RemoveRounded color="disabled" fontSize="small" />}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  );
}
