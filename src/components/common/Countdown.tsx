import { Paper, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

const UNITS = [
  { label: 'ngày', ms: 86_400_000 },
  { label: 'giờ', ms: 3_600_000 },
  { label: 'phút', ms: 60_000 },
  { label: 'giây', ms: 1_000 },
] as const;

/** Live countdown to `target`, ticking every second. Stops at zero. */
export function Countdown({ target }: { target: Date }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  let rest = Math.max(0, target.getTime() - now);
  const parts = UNITS.map((u) => {
    const value = Math.floor(rest / u.ms);
    rest -= value * u.ms;
    return { label: u.label, value };
  });

  return (
    // role="timer" is not announced on every tick, so screen readers aren't flooded each second.
    <Stack direction="row" spacing={1} role="timer" aria-label={`Còn ${parts.map((p) => `${p.value} ${p.label}`).join(' ')}`}>
      {parts.map((p) => (
        <Paper key={p.label} variant="outlined" sx={{ px: 1.5, py: 1, minWidth: 64, textAlign: 'center' }}>
          <Typography variant="h4" component="span" color="primary" display="block">
            {p.label === 'ngày' ? p.value : String(p.value).padStart(2, '0')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {p.label}
          </Typography>
        </Paper>
      ))}
    </Stack>
  );
}
