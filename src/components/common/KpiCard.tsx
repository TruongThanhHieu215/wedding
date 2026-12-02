import { Box, Card, LinearProgress, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

type Tone = 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'error';

interface KpiCardProps {
  title: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: Tone;
  /** 0-100; renders a progress bar when given. */
  progress?: number;
  footer?: ReactNode;
}

/** Figure-first stat card: the number leads, label and icon stay quiet. */
export function KpiCard({ title, value, icon, tone = 'primary', progress, footer }: KpiCardProps) {
  return (
    <Card sx={{ height: '100%', p: 2.5 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ color: 'text.secondary' }}>
        <Box sx={{ display: 'inline-flex', color: `${tone}.main`, '& svg': { fontSize: 20 } }}>{icon}</Box>
        <Typography variant="body2" fontWeight={500}>
          {title}
        </Typography>
      </Stack>
      <Typography variant="h4" component="p" sx={{ mt: 1 }} noWrap>
        {value}
      </Typography>
      {progress != null && (
        <LinearProgress variant="determinate" value={Math.min(100, progress)} color={progress > 100 ? 'error' : tone} sx={{ mt: 1.5, height: 6 }} />
      )}
      {footer && <Box sx={{ mt: 1, typography: 'body2', color: 'text.secondary' }}>{footer}</Box>}
    </Card>
  );
}
