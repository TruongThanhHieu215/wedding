import { Card, CardHeader, LinearProgress, Stack, Typography } from '@mui/material';
import { formatVnd, percent } from '../../utils/format';

export interface BreakdownRow {
  label: string;
  amount: number;
  count: number;
}

export function GiftBreakdown({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  const sorted = [...rows].sort((a, b) => b.amount - a.amount);
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title={title} slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }} />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2, maxHeight: 300, overflow: 'auto' }}>
        {sorted.map((r) => (
          <div key={r.label}>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2">
                {r.label}{' '}
                <Typography component="span" variant="caption" color="text.secondary">
                  ({r.count})
                </Typography>
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {formatVnd(r.amount)}
              </Typography>
            </Stack>
            <LinearProgress variant="determinate" value={percent(r.amount, max)} color="success" sx={{ height: 5, borderRadius: 3, mt: 0.5 }} />
          </div>
        ))}
        {sorted.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            Chưa có dữ liệu.
          </Typography>
        )}
      </Stack>
    </Card>
  );
}
