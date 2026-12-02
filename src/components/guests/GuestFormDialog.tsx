import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useEffect, useState } from 'react';
import { GIFT_STATUS_LABEL, GROUP_LABEL, METHOD_LABEL, RSVP_LABEL, SIDE_LABEL, entries } from '../../constants/labels';
import { useData } from '../../contexts/DataContext';
import { useSession } from '../../contexts/SessionContext';
import { normalizeGuest } from '../../services/api/shared';
import type { Guest } from '../../types';
import { formatVnd, newId, parseMoney } from '../../utils/format';

export const blankGuest = (): Guest => normalizeGuest({ id: newId('g'), name: '' });

export function GuestFormDialog({ guest, onClose, onDelete }: { guest: Guest | null; onClose: () => void; onDelete?: (g: Guest) => void }) {
  const { data, saveGuest } = useData();
  const { can } = useSession();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [form, setForm] = useState<Guest>(guest ?? blankGuest());
  const [moneyText, setMoneyText] = useState('');
  const [saving, setSaving] = useState(false);
  const isNew = !data?.guests.some((g) => g.id === guest?.id);

  useEffect(() => {
    if (guest) {
      setForm(guest);
      setMoneyText(guest.giftAmount ? String(guest.giftAmount) : '');
    }
  }, [guest]);

  const set = <K extends keyof Guest>(k: K, v: Guest[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setSaving(true);
    const amount = parseMoney(moneyText);
    const ok = await saveGuest({
      ...form,
      name: form.name.trim(),
      giftAmount: amount,
      // Entering an amount implies it was received unless explicitly marked otherwise.
      giftStatus: amount > 0 && form.giftStatus === 'none' ? 'received' : form.giftStatus,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={!!guest} onClose={onClose} fullScreen={fullScreen} maxWidth="md" fullWidth>
      <DialogTitle>{isNew ? 'Thêm khách mời' : guest?.name}</DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField label="Họ tên *" fullWidth autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Số điện thoại" fullWidth value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField select label="Bên" fullWidth value={form.side} onChange={(e) => set('side', e.target.value as Guest['side'])}>
              {entries(SIDE_LABEL).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField select label="Nhóm" fullWidth value={form.group} onChange={(e) => set('group', e.target.value as Guest['group'])}>
              {entries(GROUP_LABEL).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField
              label="Tổng số người"
              type="number"
              fullWidth
              value={form.partySize}
              onChange={(e) => set('partySize', Math.max(1, Number(e.target.value) || 1))}
              helperText="Kể cả khách"
              slotProps={{ htmlInput: { min: 1 } }}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField select label="RSVP" fullWidth value={form.rsvp} onChange={(e) => set('rsvp', e.target.value as Guest['rsvp'])}>
              {entries(RSVP_LABEL).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              select
              label="Mâm"
              fullWidth
              value={form.tableId ?? ''}
              onChange={(e) => set('tableId', e.target.value || null)}
              disabled={!can('table:assign')}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">— Chưa xếp —</MenuItem>
              {data?.tables.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.name}
                  {t.zone ? ` · ${t.zone}` : ''}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Trẻ em đi cùng"
              type="number"
              fullWidth
              value={form.children}
              onChange={(e) => set('children', Math.max(0, Number(e.target.value) || 0))}
              slotProps={{ htmlInput: { min: 0 } }}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Stack direction="row" flexWrap="wrap" columnGap={2}>
              <FormControlLabel control={<Checkbox checked={form.invited} onChange={(e) => set('invited', e.target.checked)} />} label="Đã gửi thiệp" />
              <FormControlLabel control={<Checkbox checked={form.vegetarian} onChange={(e) => set('vegetarian', e.target.checked)} />} label="Ăn chay" />
              <FormControlLabel control={<Checkbox checked={form.needsTransport} onChange={(e) => set('needsTransport', e.target.checked)} />} label="Cần đưa đón" />
              {can('guest:checkin') && (
                <FormControlLabel
                  control={<Checkbox checked={form.checkedIn} onChange={(e) => setForm((f) => ({ ...f, checkedIn: e.target.checked, checkedInCount: e.target.checked ? f.checkedInCount || f.partySize : 0 }))} />}
                  label="Đã đến (check-in)"
                />
              )}
            </Stack>
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField label="Ghi chú" fullWidth multiline minRows={2} value={form.note} onChange={(e) => set('note', e.target.value)} />
          </Grid>

          {can('gift:update') && (
            <>
              <Grid size={{ xs: 12 }}>
                <Divider textAlign="left">
                  <Typography variant="caption" color="text.secondary">
                    Tiền mừng
                  </Typography>
                </Divider>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Số tiền"
                  fullWidth
                  value={moneyText}
                  onChange={(e) => setMoneyText(e.target.value)}
                  helperText={moneyText ? formatVnd(parseMoney(moneyText)) : 'VD: 500k, 1,5tr, 2000000'}
                  slotProps={{ input: { endAdornment: <InputAdornment position="end">₫</InputAdornment> } }}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField select label="Hình thức" fullWidth value={form.giftMethod} onChange={(e) => set('giftMethod', e.target.value as Guest['giftMethod'])}>
                  {entries(METHOD_LABEL).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField select label="Trạng thái" fullWidth value={form.giftStatus} onChange={(e) => set('giftStatus', e.target.value as Guest['giftStatus'])}>
                  {entries(GIFT_STATUS_LABEL).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField label="Quà hiện vật" fullWidth value={form.giftItem} onChange={(e) => set('giftItem', e.target.value)} />
              </Grid>
            </>
          )}
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        {onDelete && !isNew && guest && (
          <Button color="error" onClick={() => onDelete(guest)} sx={{ mr: 'auto' }}>
            Xóa khách
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="contained" onClick={submit} disabled={!form.name.trim() || saving}>
          {saving ? 'Đang lưu…' : isNew ? 'Thêm khách' : 'Lưu thay đổi'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
