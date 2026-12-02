import AddRounded from '@mui/icons-material/AddRounded';
import { Box, Button, ListSubheader, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { PageHeader } from '../components/common/PageHeader';
import { SeatLookup } from '../components/tables/SeatLookup';
import { TableCard } from '../components/tables/TableCard';
import { UnseatedPanel } from '../components/tables/UnseatedPanel';
import { TableFormDialog } from '../components/tables/TableFormDialog';
import { useData } from '../contexts/DataContext';
import { useSession } from '../contexts/SessionContext';
import { computeTableLoads, seatsOf } from '../hooks/useWeddingStats';
import type { Guest, WeddingTable } from '../types';
import { newId, normalizeText } from '../utils/format';

export function TablesPage() {
  const { can } = useSession();
  const [params] = useSearchParams();

  if (!can('table:view')) {
    return (
      <>
        <PageHeader title="Chỗ ngồi của tôi" subtitle="Tìm mâm của bạn trong tiệc cưới" />
        <SeatLookup initialQuery={params.get('q') ?? ''} />
      </>
    );
  }
  return <SeatingBoard />;
}

function SeatingBoard() {
  const { data, saveGuest, saveGuests, deleteTable, client } = useData();
  const { can } = useSession();
  const [zone, setZone] = useState('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<WeddingTable | null>(null);
  const [toDelete, setToDelete] = useState<WeddingTable | null>(null);
  const [moveMenu, setMoveMenu] = useState<{ guest: Guest; el: HTMLElement } | null>(null);

  const guests = useMemo(() => data?.guests ?? [], [data]);
  const tables = useMemo(() => data?.tables ?? [], [data]);
  const zones = useMemo(() => [...new Set(tables.map((t) => t.zone).filter(Boolean))], [tables]);
  const loads = useMemo(() => computeTableLoads(guests, tables), [guests, tables]);

  const nq = normalizeText(q.trim());
  const matches = (g: Guest) => !nq || normalizeText(g.name).includes(nq);
  const visibleLoads = loads
    .filter((l) => zone === 'all' || l.table.zone === zone)
    .map((l) => ({ ...l, guests: l.guests.filter(matches) }))
    .filter((l) => !nq || l.guests.length > 0);

  const tableIds = new Set(tables.map((t) => t.id));
  const unseated = guests.filter((g) => g.rsvp !== 'declined' && (!g.tableId || !tableIds.has(g.tableId)) && matches(g));
  const capacityLeft = loads.reduce((a, l) => a + Math.max(0, l.table.capacity - l.seated), 0);

  const move = async (guestId: string, tableId: string | null) => {
    const g = guests.find((x) => x.id === guestId);
    if (!g || g.tableId === tableId) return;
    const target = loads.find((l) => l.table.id === tableId);
    const label = target ? target.table.name : 'danh sách chưa xếp';
    await saveGuest({ ...g, tableId }, `Đã chuyển ${g.name} → ${label}`);
  };

  const assignMany = (selected: Guest[], tableId: string) => {
    const target = loads.find((l) => l.table.id === tableId);
    return saveGuests(
      selected.map((g) => ({ ...g, tableId })),
      `Đã xếp ${selected.length} khách → ${target?.table.name ?? 'mâm'}`,
    );
  };

  const newTable = (): WeddingTable => ({
    id: newId('t'),
    name: `Mâm ${tables.length + 1}`,
    zone: zone === 'all' ? '' : zone,
    capacity: data?.settings.defaultCapacity ?? 10,
    note: '',
  });

  return (
    <>
      <PageHeader
        title="Phân mâm / bàn"
        subtitle={`${tables.length} mâm, còn trống ${capacityLeft} chỗ, ${unseated.reduce((a, g) => a + seatsOf(g), 0)} người chưa xếp`}
        actions={
          // The old Sheet builds tables from "Số mâm" in Settings, so there is nothing to add here.
          can('table:manage') &&
          client.source !== 'legacy' && (
            <Button variant="contained" startIcon={<AddRounded />} onClick={() => setEditing(newTable())}>
              Thêm mâm
            </Button>
          )
        }
      />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField placeholder="Tìm khách trong sơ đồ" value={q} onChange={(e) => setQ(e.target.value)} sx={{ flex: 1, maxWidth: 360 }} />
        {zones.length > 0 && (
          <TextField select label="Khu vực" value={zone} onChange={(e) => setZone(e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="all">Tất cả</MenuItem>
            {zones.map((z) => (
              <MenuItem key={z} value={z}>
                {z}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Stack>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 4, lg: 3 }}>
          <UnseatedPanel guests={unseated} loads={loads} onAssign={assignMany} onDropGuest={(id) => void move(id, null)} />
        </Grid>

        <Grid size={{ xs: 12, md: 8, lg: 9 }}>
          <Grid container spacing={2}>
            {visibleLoads.map((l) => (
              <Grid key={l.table.id} size={{ xs: 12, sm: 6, xl: 4 }}>
                <TableCard
                  load={l}
                  onDropGuest={(id) => void move(id, l.table.id)}
                  onGuestClick={(guest, el) => setMoveMenu({ guest, el })}
                  onEdit={() => setEditing(l.table)}
                  onDelete={() => setToDelete(l.table)}
                  canManage={client.source !== 'legacy'}
                />
              </Grid>
            ))}
          </Grid>
          {visibleLoads.length === 0 && (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>{tables.length ? 'Không có mâm nào khớp.' : 'Chưa có mâm nào.'}</Box>
          )}
        </Grid>
      </Grid>

      <Menu anchorEl={moveMenu?.el} open={!!moveMenu} onClose={() => setMoveMenu(null)} slotProps={{ paper: { sx: { maxHeight: 400 } } }}>
        <ListSubheader>Chuyển {moveMenu?.guest.name} tới</ListSubheader>
        {moveMenu?.guest.tableId && (
          <MenuItem
            onClick={() => {
              void move(moveMenu.guest.id, null);
              setMoveMenu(null);
            }}
          >
            Bỏ xếp mâm
          </MenuItem>
        )}
        {loads.map((l) => {
          const after = l.seated + (moveMenu ? seatsOf(moveMenu.guest) : 0);
          return (
            <MenuItem
              key={l.table.id}
              selected={moveMenu?.guest.tableId === l.table.id}
              onClick={() => {
                if (moveMenu) void move(moveMenu.guest.id, l.table.id);
                setMoveMenu(null);
              }}
            >
              <Box sx={{ flex: 1 }}>{l.table.name}</Box>
              <Typography variant="caption" color={after > l.table.capacity ? 'error.main' : 'text.secondary'} sx={{ ml: 2 }}>
                {l.seated}/{l.table.capacity}
              </Typography>
            </MenuItem>
          );
        })}
      </Menu>

      <TableFormDialog table={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!toDelete}
        title={`Xóa ${toDelete?.name}?`}
        message="Khách đang ngồi mâm này sẽ chuyển về danh sách chưa xếp."
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && void deleteTable(toDelete.id)}
      />
    </>
  );
}
