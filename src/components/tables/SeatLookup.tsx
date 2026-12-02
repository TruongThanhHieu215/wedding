import SearchRounded from '@mui/icons-material/SearchRounded';
import TableRestaurantRounded from '@mui/icons-material/TableRestaurantRounded';
import { Alert, Avatar, Box, Button, Card, CardContent, List, ListItem, ListItemAvatar, ListItemText, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { SIDE_LABEL } from '../../constants/labels';
import { useData } from '../../contexts/DataContext';
import type { SeatLookupResult } from '../../types';

/** Read-only seat finder for guests. Only returns name + table, never contact or gift data. */
export function SeatLookup({ initialQuery = '' }: { initialQuery?: string }) {
  const { lookupSeat } = useData();
  const [q, setQ] = useState(initialQuery);
  const [results, setResults] = useState<SeatLookupResult[] | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async (query = q) => {
    if (query.trim().length < 2) return;
    setBusy(true);
    setResults(await lookupSeat(query));
    setBusy(false);
  };

  useEffect(() => {
    if (initialQuery) {
      setQ(initialQuery);
      void search(initialQuery);
    }
    // Run when arriving with a new ?q= only.
  }, [initialQuery]);

  return (
    <Card>
      <CardContent>
        <Typography variant="h6">Tìm chỗ ngồi của bạn</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Nhập họ tên của bạn để xem bạn ngồi mâm nào.
        </Typography>
        <Stack direction="row" spacing={1}>
          <TextField fullWidth value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} placeholder="VD: Nguyễn Văn An" />
          <Button variant="contained" onClick={() => void search()} disabled={busy || q.trim().length < 2} startIcon={<SearchRounded />}>
            Tìm
          </Button>
        </Stack>
        {results && results.length === 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Không tìm thấy. Hãy thử tên đầy đủ có dấu, hoặc hỏi ban tổ chức.
          </Alert>
        )}
        {results && results.length > 0 && (
          <List sx={{ mt: 1 }}>
            {results.map((r, i) => (
              <ListItem key={i} divider>
                <ListItemAvatar>
                  <Avatar sx={{ bgcolor: r.tableName ? 'primary.main' : 'action.disabled' }}>
                    <TableRestaurantRounded />
                  </Avatar>
                </ListItemAvatar>
                <ListItemText primary={r.name} secondary={SIDE_LABEL[r.side]} />
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="subtitle1" fontWeight={700} color={r.tableName ? 'primary.main' : 'text.secondary'}>
                    {r.tableName ?? 'Chưa xếp mâm'}
                  </Typography>
                  {r.zone && (
                    <Typography variant="caption" color="text.secondary">
                      {r.zone}
                    </Typography>
                  )}
                </Box>
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
}
