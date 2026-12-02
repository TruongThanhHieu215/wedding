import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { useData } from '../../contexts/DataContext';
import type { WeddingTable } from '../../types';

export function TableFormDialog({ table, onClose }: { table: WeddingTable | null; onClose: () => void }) {
  const { saveTable } = useData();
  const [form, setForm] = useState<WeddingTable | null>(table);
  const [saving, setSaving] = useState(false);

  useEffect(() => setForm(table), [table]);

  if (!form) return null;
  const set = <K extends keyof WeddingTable>(k: K, v: WeddingTable[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const submit = async () => {
    setSaving(true);
    const ok = await saveTable({ ...form, name: form.name.trim(), zone: form.zone.trim() });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={!!table} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{table?.name ? `Sửa ${table.name}` : 'Thêm mâm'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Tên / Số mâm *" value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          <TextField label="Khu vực / Sảnh" value={form.zone} onChange={(e) => set('zone', e.target.value)} placeholder="VD: Sảnh A, Khu VIP" />
          <TextField
            label="Sức chứa tối đa (người)"
            type="number"
            value={form.capacity}
            onChange={(e) => set('capacity', Math.max(1, Number(e.target.value) || 1))}
            slotProps={{ htmlInput: { min: 1 } }}
          />
          <TextField label="Ghi chú" value={form.note} onChange={(e) => set('note', e.target.value)} multiline minRows={2} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="contained" onClick={submit} disabled={!form.name.trim() || saving}>
          Lưu
        </Button>
      </DialogActions>
    </Dialog>
  );
}
