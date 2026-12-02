import { Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, MenuItem, TextField } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useEffect, useState } from 'react';
import { EXPENSE_CATEGORY_LABEL, entries } from '../../constants/labels';
import { useData } from '../../contexts/DataContext';
import type { Expense } from '../../types';
import { formatVnd, newId, parseMoney } from '../../utils/format';

export const blankExpense = (): Expense => ({ id: newId('e'), title: '', category: 'other', estimated: 0, actual: 0, paid: 0, dueDate: '', note: '' });

type MoneyKey = 'estimated' | 'actual' | 'paid';
const MONEY_FIELDS: [MoneyKey, string][] = [
  ['estimated', 'Dự kiến'],
  ['actual', 'Thực tế'],
  ['paid', 'Đã thanh toán / đặt cọc'],
];

export function ExpenseFormDialog({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const { saveExpense } = useData();
  const [form, setForm] = useState<Expense | null>(expense);
  const [money, setMoney] = useState<Record<MoneyKey, string>>({ estimated: '', actual: '', paid: '' });

  useEffect(() => {
    setForm(expense);
    if (expense) setMoney({ estimated: String(expense.estimated || ''), actual: String(expense.actual || ''), paid: String(expense.paid || '') });
  }, [expense]);

  if (!form) return null;
  const set = <K extends keyof Expense>(k: K, v: Expense[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const submit = async () => {
    const ok = await saveExpense({
      ...form,
      title: form.title.trim(),
      estimated: parseMoney(money.estimated),
      actual: parseMoney(money.actual),
      paid: parseMoney(money.paid),
    });
    if (ok) onClose();
  };

  return (
    <Dialog open={!!expense} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{expense?.title ? `Sửa: ${expense.title}` : 'Thêm khoản chi'}</DialogTitle>
      <DialogContent>
        <Grid container spacing={2} sx={{ pt: 1 }}>
          <Grid size={{ xs: 12, sm: 7 }}>
            <TextField label="Khoản chi *" fullWidth value={form.title} onChange={(e) => set('title', e.target.value)} autoFocus />
          </Grid>
          <Grid size={{ xs: 12, sm: 5 }}>
            <TextField select label="Hạng mục" fullWidth value={form.category} onChange={(e) => set('category', e.target.value as Expense['category'])}>
              {entries(EXPENSE_CATEGORY_LABEL).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          {MONEY_FIELDS.map(([k, label]) => (
            <Grid key={k} size={{ xs: 12, sm: 4 }}>
              <TextField
                label={label}
                fullWidth
                value={money[k]}
                onChange={(e) => setMoney((m) => ({ ...m, [k]: e.target.value }))}
                helperText={money[k] ? formatVnd(parseMoney(money[k])) : ' '}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">₫</InputAdornment> } }}
              />
            </Grid>
          ))}
          <Grid size={{ xs: 12, sm: 5 }}>
            <TextField label="Hạn thanh toán" type="date" fullWidth value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 7 }}>
            <TextField label="Ghi chú" fullWidth value={form.note} onChange={(e) => set('note', e.target.value)} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="contained" onClick={submit} disabled={!form.title.trim()}>
          Lưu
        </Button>
      </DialogActions>
    </Dialog>
  );
}
