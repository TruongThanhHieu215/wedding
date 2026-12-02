import EventSeatRounded from '@mui/icons-material/EventSeatRounded';
import { Button, Card, CardContent, CardHeader, Checkbox, Chip, Divider, List, ListItem, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Stack, Toolbar, Typography } from '@mui/material';
import { useMemo, useState, type DragEvent } from 'react';
import { useSession } from '../../contexts/SessionContext';
import { seatsOf, type TableLoad } from '../../hooks/useWeddingStats';
import type { Guest } from '../../types';
import { SideDot } from '../guests/SideDot';
import { DRAG_MIME } from './TableCard';

interface UnseatedPanelProps {
  guests: Guest[];
  loads: TableLoad[];
  onAssign: (guests: Guest[], tableId: string) => Promise<boolean>;
  onDropGuest: (guestId: string) => void;
}

export function UnseatedPanel({ guests, loads, onAssign, onDropGuest }: UnseatedPanelProps) {
  const { can } = useSession();
  const canAssign = can('table:assign');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [menuEl, setMenuEl] = useState<HTMLElement | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const selected = useMemo(() => guests.filter((g) => selectedIds.has(g.id)), [guests, selectedIds]);
  const selectedSeats = selected.reduce((a, g) => a + seatsOf(g), 0);
  const totalSeats = guests.reduce((a, g) => a + seatsOf(g), 0);
  const allSelected = guests.length > 0 && selected.length === guests.length;

  const toggle = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(guests.map((g) => g.id)));

  const assignTo = async (tableId: string) => {
    setMenuEl(null);
    setBusy(true);
    const ok = await onAssign(selected, tableId);
    setBusy(false);
    if (ok) setSelectedIds(new Set());
  };

  return (
    <Card
      raised={over}
      sx={{ position: { md: 'sticky' }, top: { md: 88 } }}
      onDragOver={(e) => {
        if (!canAssign || !e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer.getData(DRAG_MIME);
        if (id) onDropGuest(id);
      }}
    >
      <CardHeader
        avatar={
          canAssign && (
            <Checkbox
              checked={allSelected}
              indeterminate={selected.length > 0 && !allSelected}
              disabled={guests.length === 0}
              onChange={toggleAll}
              slotProps={{ input: { 'aria-label': 'Chọn tất cả khách chưa xếp' } }}
            />
          )
        }
        title="Chưa xếp mâm"
        subheader={`${guests.length} lượt mời, ${totalSeats} người`}
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }}
      />

      {canAssign && selected.length > 0 && (
        <Toolbar variant="dense" sx={{ gap: 1, bgcolor: 'action.selected' }}>
          <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
            Đã chọn {selected.length}, {selectedSeats} người
          </Typography>
          <Button size="small" color="inherit" onClick={() => setSelectedIds(new Set())}>
            Bỏ chọn
          </Button>
          <Button size="small" variant="contained" startIcon={<EventSeatRounded />} disabled={busy || loads.length === 0} onClick={(e) => setMenuEl(e.currentTarget)}>
            Xếp vào mâm
          </Button>
        </Toolbar>
      )}

      <Divider />

      {/* Long lists (hundreds of guests) scroll inside the panel instead of pushing the tables off-screen. */}
      <List dense sx={{ maxHeight: { xs: '50vh', md: '60vh' }, overflow: 'auto' }}>
        {guests.map((g) => (
          <UnseatedRow key={g.id} guest={g} canAssign={canAssign} checked={selectedIds.has(g.id)} onToggle={() => toggle(g.id)} />
        ))}
        {guests.length === 0 && (
          <ListItem>
            <ListItemText secondary="Tất cả khách đã có mâm." sx={{ textAlign: 'center' }} />
          </ListItem>
        )}
      </List>

      <Divider />
      <CardContent>
        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
          <Chip size="small" variant="outlined" icon={<SideDot side="groom" />} label="Nhà trai" />
          <Chip size="small" variant="outlined" icon={<SideDot side="bride" />} label="Nhà gái" />
          <Chip size="small" variant="outlined" color="warning" label="Chờ xác nhận" />
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {canAssign ? 'Kéo một khách vào mâm, hoặc tick nhiều khách rồi bấm "Xếp vào mâm".' : 'Chỉ xem'}
        </Typography>
      </CardContent>

      <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)} slotProps={{ paper: { sx: { maxHeight: 400, minWidth: 240 } } }}>
        <ListSubheader>
          Xếp {selected.length} lượt ({selectedSeats} người) vào
        </ListSubheader>
        {loads.map((l) => {
          const after = l.seated + selectedSeats;
          return (
            <MenuItem key={l.table.id} onClick={() => void assignTo(l.table.id)}>
              <ListItemText primary={l.table.name} secondary={l.table.zone || undefined} />
              <Chip size="small" sx={{ ml: 2 }} color={after > l.table.capacity ? 'error' : 'default'} label={`${l.seated} → ${after}/${l.table.capacity}`} />
            </MenuItem>
          );
        })}
      </Menu>
    </Card>
  );
}

function UnseatedRow({ guest, canAssign, checked, onToggle }: { guest: Guest; canAssign: boolean; checked: boolean; onToggle: () => void }) {
  const companions = guest.partySize - 1;
  return (
    <ListItem
      disablePadding
      draggable={canAssign}
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.setData(DRAG_MIME, guest.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      secondaryAction={
        <Stack direction="row" spacing={0.5}>
          {guest.rsvp === 'pending' && <Chip size="small" variant="outlined" color="warning" label="Chờ" title="Chờ xác nhận" />}
          {companions > 0 && <Chip size="small" label={`+${companions}`} title={`Đi cùng ${companions} người`} />}
        </Stack>
      }
    >
      <ListItemButton onClick={onToggle} disabled={!canAssign} selected={checked} dense sx={{ pr: 11, '&.Mui-disabled': { opacity: 1 } }}>
        {canAssign && (
          <ListItemIcon sx={{ minWidth: 36 }}>
            <Checkbox edge="start" size="small" checked={checked} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-label': `Chọn ${guest.name}` } }} />
          </ListItemIcon>
        )}
        <ListItemIcon sx={{ minWidth: 20 }}>
          <SideDot side={guest.side} />
        </ListItemIcon>
        <ListItemText primary={guest.name} slotProps={{ primary: { noWrap: true } }} />
      </ListItemButton>
    </ListItem>
  );
}
