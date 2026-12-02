import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import { Card, CardContent, CardHeader, Chip, IconButton, LinearProgress, Stack, Typography } from '@mui/material';
import { useState, type DragEvent } from 'react';
import { useSession } from '../../contexts/SessionContext';
import type { TableLoad } from '../../hooks/useWeddingStats';
import type { Guest } from '../../types';
import { percent } from '../../utils/format';
import { SideDot } from '../guests/SideDot';

export const DRAG_MIME = 'application/x-wedding-guest';

/**
 * Guest on the seating board. The icon shows the side (groom/bride), an outlined
 * warning chip means RSVP pending, and "+2" means two companions.
 */
export function GuestChip({ guest, onClick }: { guest: Guest; onClick?: (el: HTMLElement) => void }) {
  const { can } = useSession();
  const draggable = can('table:assign');
  return (
    <Chip
      size="small"
      variant="outlined"
      color={guest.rsvp === 'pending' ? 'warning' : 'default'}
      icon={<SideDot side={guest.side} />}
      label={guest.partySize > 1 ? `${guest.name} +${guest.partySize - 1}` : guest.name}
      onClick={draggable && onClick ? (e) => onClick(e.currentTarget) : undefined}
      draggable={draggable}
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.setData(DRAG_MIME, guest.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
    />
  );
}

interface TableCardProps {
  load: TableLoad;
  onDropGuest: (guestId: string) => void;
  onGuestClick: (g: Guest, el: HTMLElement) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** False when the backend can't edit tables (they come from settings). */
  canManage?: boolean;
}

export function TableCard({ load, onDropGuest, onGuestClick, onEdit, onDelete, canManage = true }: TableCardProps) {
  const { can } = useSession();
  const [over, setOver] = useState(false);
  const { table, guests, seated, overCapacity } = load;
  const pct = percent(seated, table.capacity);
  const full = pct === 100;

  return (
    <Card
      // Raised while a guest is dragged over it, so the drop target is obvious.
      raised={over}
      sx={{ height: '100%', borderColor: overCapacity ? 'error.main' : undefined }}
      onDragOver={(e) => {
        if (!can('table:assign') || !e.dataTransfer.types.includes(DRAG_MIME)) return;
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
        title={table.name}
        subheader={[table.zone, table.note].filter(Boolean).join(', ') || undefined}
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }}
        action={
          can('table:manage') &&
          canManage && (
            <>
              <IconButton size="small" onClick={onEdit} aria-label="Sửa mâm">
                <EditRounded fontSize="small" />
              </IconButton>
              <IconButton size="small" onClick={onDelete} aria-label="Xóa mâm">
                <DeleteOutlineRounded fontSize="small" />
              </IconButton>
            </>
          )
        }
        sx={{ pb: 0 }}
      />
      <CardContent>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, pct)}
            color={overCapacity ? 'error' : full ? 'success' : 'primary'}
            sx={{ flex: 1 }}
            aria-label={`${seated} trên ${table.capacity} chỗ`}
          />
          <Chip
            size="small"
            label={`${seated}/${table.capacity}`}
            color={overCapacity ? 'error' : full ? 'success' : 'default'}
            variant={overCapacity || full ? 'filled' : 'outlined'}
          />
        </Stack>
        <Stack direction="row" flexWrap="wrap" gap={0.75}>
          {guests.map((g) => (
            <GuestChip key={g.id} guest={g} onClick={(el) => onGuestClick(g, el)} />
          ))}
          {guests.length === 0 && (
            <Typography variant="caption" color="text.secondary">
              {can('table:assign') ? 'Kéo khách vào đây, hoặc bấm tên khách để chọn mâm' : 'Trống'}
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
