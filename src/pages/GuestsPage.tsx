import AddRounded from '@mui/icons-material/AddRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ChildCareRounded from '@mui/icons-material/ChildCareRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DirectionsCarRounded from '@mui/icons-material/DirectionsCarRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import NotesRounded from '@mui/icons-material/NotesRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SpaRounded from '@mui/icons-material/SpaRounded';
import {
  Button,
  Card,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Tab,
  TablePagination,
  Tabs,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { DataGrid, GridActionsCellItem, type GridColDef } from '@mui/x-data-grid';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { PageHeader } from '../components/common/PageHeader';
import { GuestFormDialog, blankGuest } from '../components/guests/GuestFormDialog';
import { RsvpChip } from '../components/guests/RsvpChip';
import { SideDot } from '../components/guests/SideDot';
import { GIFT_STATUS_LABEL, GROUP_LABEL, METHOD_LABEL, RSVP_LABEL, SIDE_LABEL, entries } from '../constants/labels';
import { useData } from '../contexts/DataContext';
import { useSession } from '../contexts/SessionContext';
import { useCheckIn } from '../hooks/useCheckIn';
import { GUEST_VIEW_LABEL, isGuestView, useGuestFilters, type GuestView } from '../hooks/useGuestFilters';
import type { Guest, RsvpStatus } from '../types';
import { exportCsv, exportJson, stamp } from '../utils/export';
import { formatVnd } from '../utils/format';

const VIEWS = Object.keys(GUEST_VIEW_LABEL) as GuestView[];

export function GuestsPage() {
  const { data, saveGuests, deleteGuests } = useData();
  const { can } = useSession();
  const checkIn = useCheckIn();
  const wide = useMediaQuery(useTheme().breakpoints.up('md'));
  const [params] = useSearchParams();
  const guests = useMemo(() => data?.guests ?? [], [data]);
  const tables = useMemo(() => data?.tables ?? [], [data]);
  const tableName = useMemo(() => new Map(tables.map((t) => [t.id, t.name])), [tables]);
  const urlView = params.get('view');
  const { filters, setFilter, reset, filtered, viewCounts, active } = useGuestFilters(guests, tables, {
    q: params.get('q') ?? '',
    view: isGuestView(urlView) ? urlView : 'all',
  });

  const [editing, setEditing] = useState<Guest | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toDelete, setToDelete] = useState<string[] | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [bulkEl, setBulkEl] = useState<{ el: HTMLElement; kind: 'table' | 'rsvp' } | null>(null);
  const [exportEl, setExportEl] = useState<HTMLElement | null>(null);

  // Top-bar search and dashboard links navigate here with ?q= / ?view=; keep filters in sync.
  useEffect(() => {
    const q = params.get('q');
    const v = params.get('view');
    if (q != null) setFilter('q', q);
    if (isGuestView(v)) setFilter('view', v);
    // setFilter is recreated each render; only URL changes should trigger this.
  }, [params]);

  useEffect(() => setPage(0), [filters]);

  const pageRows = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const selectedGuests = guests.filter((g) => selected.has(g.id));
  const showGift = can('gift:view');
  const canEdit = can('guest:update');
  const heads = filtered.reduce((a, g) => a + g.partySize, 0);

  const bulkUpdate = async (patch: Partial<Guest>) => {
    setBulkEl(null);
    if (await saveGuests(selectedGuests.map((g) => ({ ...g, ...patch })))) setSelected(new Set());
  };

  const doExport = (kind: 'csv' | 'json') => {
    setExportEl(null);
    const rows = filtered;
    if (kind === 'json') return exportJson(`guests-${stamp()}.json`, rows);
    exportCsv(`guests-${stamp()}.csv`, rows, [
      { header: 'Họ tên', value: (g) => g.name },
      { header: 'SĐT', value: (g) => g.phone },
      { header: 'Bên', value: (g) => SIDE_LABEL[g.side] },
      { header: 'Nhóm', value: (g) => GROUP_LABEL[g.group] },
      { header: 'Số người', value: (g) => g.partySize },
      { header: 'RSVP', value: (g) => RSVP_LABEL[g.rsvp] },
      { header: 'Mâm', value: (g) => (g.tableId ? tableName.get(g.tableId) ?? '' : '') },
      { header: 'Ăn chay', value: (g) => (g.vegetarian ? 'x' : '') },
      { header: 'Trẻ em', value: (g) => g.children || '' },
      { header: 'Đưa đón', value: (g) => (g.needsTransport ? 'x' : '') },
      { header: 'Đã đến', value: (g) => (g.checkedIn ? 'x' : '') },
      ...(showGift
        ? [
            { header: 'Tiền mừng', value: (g: Guest) => g.giftAmount || '' },
            { header: 'Hình thức', value: (g: Guest) => (g.giftAmount ? METHOD_LABEL[g.giftMethod] : '') },
            { header: 'Trạng thái quà', value: (g: Guest) => GIFT_STATUS_LABEL[g.giftStatus] },
            { header: 'Quà hiện vật', value: (g: Guest) => g.giftItem },
          ]
        : []),
      { header: 'Ghi chú', value: (g) => g.note },
    ]);
  };

  const arrival = (g: Guest) =>
    can('guest:checkin') &&
    (g.checkedIn ? (
      <Button size="small" color="success" variant="outlined" startIcon={<CheckRounded />} onClick={(e) => (e.stopPropagation(), void checkIn(g, false))} aria-label={`Bỏ check-in ${g.name}`}>
        Đã đến
      </Button>
    ) : (
      <Button size="small" variant="outlined" color="inherit" onClick={(e) => (e.stopPropagation(), void checkIn(g, true))} aria-label={`Đón ${g.name}`} sx={{ color: 'text.secondary', borderColor: 'divider' }}>
        Đón
      </Button>
    ));

  const columns: GridColDef<Guest>[] = [
    {
      field: 'name',
      headerName: 'Khách',
      flex: 1.6,
      minWidth: 220,
      renderCell: ({ row: g }) => (
        <Stack justifyContent="center" sx={{ height: '100%' }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <SideDot side={g.side} />
            <Typography variant="body2" fontWeight={600} noWrap>
              {g.name}
            </Typography>
            <GuestFlags g={g} />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ pl: 2.25 }}>
            {g.phone || 'Chưa có SĐT'}
          </Typography>
        </Stack>
      ),
    },
    { field: 'group', headerName: 'Nhóm', flex: 1, minWidth: 130, valueGetter: (_v, g) => GROUP_LABEL[g.group] },
    { field: 'partySize', headerName: 'Số người', type: 'number', width: 100 },
    {
      field: 'rsvp',
      headerName: 'Trạng thái',
      width: 150,
      valueGetter: (_v, g) => RSVP_LABEL[g.rsvp],
      renderCell: ({ row }) => <RsvpChip rsvp={row.rsvp} />,
    },
    {
      field: 'tableId',
      headerName: 'Mâm',
      width: 120,
      valueGetter: (_v, g) => (g.tableId ? tableName.get(g.tableId) ?? `#${g.tableId}` : ''),
      renderCell: ({ value }) => value || <Typography variant="body2" color="text.secondary" component="span">Chưa xếp</Typography>,
    },
    ...(showGift
      ? [
          {
            field: 'giftAmount',
            headerName: 'Tiền mừng',
            type: 'number',
            width: 160,
            renderCell: ({ row: g }) =>
              g.giftAmount > 0 ? (
                <Stack justifyContent="center" alignItems="flex-end" sx={{ height: '100%' }}>
                  <Typography variant="body2" fontWeight={600}>
                    {formatVnd(g.giftAmount)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {g.giftStatus === 'pending' ? 'Hứa gửi' : METHOD_LABEL[g.giftMethod]}
                  </Typography>
                </Stack>
              ) : (
                g.giftItem || '—'
              ),
          } satisfies GridColDef<Guest>,
        ]
      : []),
    ...(can('guest:checkin')
      ? [
          {
            field: 'arrival',
            headerName: 'Đã đến',
            width: 130,
            align: 'center',
            headerAlign: 'center',
            valueGetter: (_v, g) => g.checkedIn,
            renderCell: ({ row }) => arrival(row),
          } satisfies GridColDef<Guest>,
        ]
      : []),
    ...(can('guest:delete')
      ? [
          {
            field: 'actions',
            type: 'actions',
            width: 56,
            getActions: ({ row }) => [
              <GridActionsCellItem key="delete" icon={<DeleteOutlineRounded />} label={`Xóa ${row.name}`} onClick={() => setToDelete([row.id])} />,
            ],
          } satisfies GridColDef<Guest>,
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Khách mời"
        subtitle={`${filtered.length} lượt mời, ${heads} người${active ? ' (đang lọc)' : ''}`}
        actions={
          <>
            {can('guest:export') && (
              <Button variant="outlined" color="inherit" startIcon={<DownloadRounded />} onClick={(e) => setExportEl(e.currentTarget)}>
                Xuất file
              </Button>
            )}
            {can('guest:create') && (
              <Button variant="contained" startIcon={<AddRounded />} onClick={() => setEditing(blankGuest())}>
                Thêm khách
              </Button>
            )}
          </>
        }
      />

      <Card>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ p: 2, pb: 1.5 }}>
          <TextField
            placeholder="Tìm tên, SĐT, ghi chú"
            value={filters.q}
            onChange={(e) => setFilter('q', e.target.value)}
            sx={{ flex: 1 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> } }}
          />
          <Stack direction="row" spacing={1.5}>
            <FilterSelect label="Bên" value={filters.side} onChange={(v) => setFilter('side', v)} options={entries(SIDE_LABEL)} />
            <FilterSelect label="Nhóm" value={filters.group} onChange={(v) => setFilter('group', v)} options={entries(GROUP_LABEL)} />
          </Stack>
        </Stack>

        {/* Quick views: one tap answers "who still needs X?". Scrolls sideways on phones. */}
        <Stack direction="row" alignItems="center" sx={{ px: 1, borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={filters.view} onChange={(_, v: GuestView) => setFilter('view', v)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile sx={{ flex: 1, minWidth: 0 }}>
            {VIEWS.map((v) => (
              <Tab key={v} value={v} label={`${GUEST_VIEW_LABEL[v]} (${viewCounts[v]})`} />
            ))}
          </Tabs>
          {active && (
            <Button size="small" onClick={reset} sx={{ flexShrink: 0 }}>
              Xóa lọc
            </Button>
          )}
        </Stack>

        {selected.size > 0 && (
          <Toolbar variant="dense" sx={{ bgcolor: 'action.selected', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ flex: 1 }} variant="subtitle2">
              Đã chọn {selected.size} khách
            </Typography>
            {can('table:assign') && (
              <Button size="small" onClick={(e) => setBulkEl({ el: e.currentTarget, kind: 'table' })}>
                Xếp vào mâm
              </Button>
            )}
            {canEdit && (
              <Button size="small" onClick={(e) => setBulkEl({ el: e.currentTarget, kind: 'rsvp' })}>
                Đổi trạng thái
              </Button>
            )}
            {can(selected.size > 1 ? 'guest:bulkDelete' : 'guest:delete') && (
              <Button size="small" color="error" onClick={() => setToDelete([...selected])}>
                Xóa
              </Button>
            )}
            <Button size="small" color="inherit" onClick={() => setSelected(new Set())}>
              Bỏ chọn
            </Button>
          </Toolbar>
        )}

        {wide ? (
          <DataGrid
            rows={filtered}
            columns={columns}
            autoHeight
            checkboxSelection
            rowSelectionModel={[...selected]}
            onRowSelectionModelChange={(m) => setSelected(new Set(m.map(String)))}
            onCellClick={(p) => {
              // Row click opens the editor, except on the checkbox and on the action buttons.
              if (canEdit && !['__check__', 'arrival', 'actions'].includes(p.field)) setEditing(p.row);
            }}
            initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
            slots={{ noRowsOverlay: () => null }}
            sx={{ '& .MuiDataGrid-row': { cursor: canEdit ? 'pointer' : 'default' } }}
          />
        ) : (
          <List disablePadding>
            {pageRows.map((g) => (
              <ListItem key={g.id} divider disablePadding secondaryAction={arrival(g)}>
                <ListItemButton onClick={() => setEditing(g)} disabled={!canEdit} sx={{ pr: 12, '&.Mui-disabled': { opacity: 1 } }}>
                  <ListItemIcon sx={{ minWidth: 24 }}>
                    <SideDot side={g.side} />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Stack direction="row" alignItems="center" spacing={1} component="span">
                        <span>{g.name}</span>
                        <GuestFlags g={g} />
                      </Stack>
                    }
                    secondary={
                      <Stack component="span" spacing={0.5} alignItems="flex-start">
                        <span>
                          {g.partySize} người, {GROUP_LABEL[g.group]}, {g.tableId ? tableName.get(g.tableId) ?? '' : 'chưa xếp mâm'}
                        </span>
                        <RsvpChip rsvp={g.rsvp} />
                      </Stack>
                    }
                    slotProps={{ primary: { fontWeight: 600 }, secondary: { component: 'span' } }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            title={guests.length ? 'Không có khách nào khớp' : 'Chưa có khách mời'}
            hint={guests.length ? 'Bỏ bớt điều kiện lọc hoặc chọn "Tất cả".' : 'Bấm "Thêm khách" để thêm người đầu tiên.'}
          />
        ) : (
          !wide && (
          <TablePagination
            component="div"
            count={filtered.length}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[25, 50, 100]}
            onPageChange={(_, p) => setPage(p)}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setPage(0);
            }}
            labelRowsPerPage="Số dòng"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count}`}
            sx={{ borderTop: 1, borderColor: 'divider' }}
          />
          )
        )}
      </Card>

      <Menu anchorEl={bulkEl?.el} open={!!bulkEl} onClose={() => setBulkEl(null)}>
        {bulkEl?.kind === 'table' && [
          <MenuItem key="none" onClick={() => void bulkUpdate({ tableId: null })}>
            Bỏ xếp mâm
          </MenuItem>,
          ...tables.map((t) => (
            <MenuItem key={t.id} onClick={() => void bulkUpdate({ tableId: t.id })}>
              {t.name}
              {t.zone ? `, ${t.zone}` : ''}
            </MenuItem>
          )),
        ]}
        {bulkEl?.kind === 'rsvp' &&
          entries(RSVP_LABEL).map(([k, v]) => (
            <MenuItem key={k} onClick={() => void bulkUpdate({ rsvp: k as RsvpStatus })}>
              {v}
            </MenuItem>
          ))}
      </Menu>

      <Menu anchorEl={exportEl} open={!!exportEl} onClose={() => setExportEl(null)}>
        <MenuItem onClick={() => doExport('csv')}>CSV (mở bằng Excel)</MenuItem>
        <MenuItem onClick={() => doExport('json')}>JSON (sao lưu)</MenuItem>
      </Menu>

      <GuestFormDialog guest={editing} onClose={() => setEditing(null)} onDelete={can('guest:delete') ? (g) => setToDelete([g.id]) : undefined} />

      <ConfirmDialog
        open={!!toDelete}
        title="Xóa khách mời?"
        message={toDelete && toDelete.length > 1 ? `Xóa ${toDelete.length} khách đã chọn. Không thể hoàn tác.` : 'Khách này sẽ bị xóa khỏi danh sách. Không thể hoàn tác.'}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete && (await deleteGuests(toDelete))) {
            setSelected(new Set());
            setEditing(null);
          }
        }}
      />
    </>
  );
}

/** Small icons for needs the venue has to prepare for; the note shows on hover. */
function GuestFlags({ g }: { g: Guest }) {
  const flags = [
    g.vegetarian && { key: 'veg', title: 'Ăn chay', icon: <SpaRounded fontSize="small" color="success" /> },
    g.children > 0 && { key: 'kid', title: `${g.children} trẻ em`, icon: <ChildCareRounded fontSize="small" color="info" /> },
    g.needsTransport && { key: 'car', title: 'Cần đưa đón', icon: <DirectionsCarRounded fontSize="small" color="warning" /> },
    g.note && { key: 'note', title: g.note, icon: <NotesRounded fontSize="small" color="action" /> },
  ].filter(Boolean) as { key: string; title: string; icon: ReactElement }[];
  if (!flags.length) return null;
  return (
    <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
      {flags.map((f) => (
        <Tooltip key={f.key} title={f.title} aria-label={f.title}>
          {f.icon}
        </Tooltip>
      ))}
    </Stack>
  );
}

function FilterSelect<V extends string>({ label, value, onChange, options }: { label: string; value: V | 'all'; onChange: (v: V | 'all') => void; options: [V, string][] }) {
  return (
    <TextField select label={label} value={value} onChange={(e) => onChange(e.target.value as V | 'all')} sx={{ minWidth: 130, flex: { xs: 1, sm: 'none' } }}>
      <MenuItem value="all">Tất cả</MenuItem>
      {options.map(([k, v]) => (
        <MenuItem key={k} value={k}>
          {v}
        </MenuItem>
      ))}
    </TextField>
  );
}
