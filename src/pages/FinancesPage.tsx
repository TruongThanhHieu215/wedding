import AccountBalanceRounded from '@mui/icons-material/AccountBalanceRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import RedeemRounded from '@mui/icons-material/RedeemRounded';
import SavingsRounded from '@mui/icons-material/SavingsRounded';
import { Button, Card, Chip, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { DataGrid, GridActionsCellItem, type GridColDef } from '@mui/x-data-grid';
import Grid from '@mui/material/Grid2';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { KpiCard } from '../components/common/KpiCard';
import { PageHeader } from '../components/common/PageHeader';
import { ExpenseFormDialog, blankExpense } from '../components/finances/ExpenseFormDialog';
import { GiftBreakdown, type BreakdownRow } from '../components/finances/GiftBreakdown';
import { GuestFormDialog } from '../components/guests/GuestFormDialog';
import { EXPENSE_CATEGORY_LABEL, GIFT_STATUS_LABEL, GROUP_LABEL, METHOD_LABEL, SIDE_LABEL, entries } from '../constants/labels';
import { useData } from '../contexts/DataContext';
import { useSession } from '../contexts/SessionContext';
import { useWeddingStats } from '../hooks/useWeddingStats';
import type { Expense, GiftStatus, Guest, PaymentMethod } from '../types';
import { exportCsv, stamp } from '../utils/export';
import { formatCompactVnd, formatDate, formatVnd, normalizeText, percent } from '../utils/format';

function groupBy(guests: Guest[], key: (g: Guest) => string): BreakdownRow[] {
  const map = new Map<string, BreakdownRow>();
  for (const g of guests) {
    const k = key(g);
    const row = map.get(k) ?? { label: k, amount: 0, count: 0 };
    row.amount += g.giftAmount;
    row.count += 1;
    map.set(k, row);
  }
  return [...map.values()];
}

export function FinancesPage() {
  const { data, client } = useData();
  const stats = useWeddingStats(data);
  const [tab, setTab] = useState<'gifts' | 'expenses'>('gifts');
  const showExpenses = client.source !== 'legacy';

  if (!data || !stats) return null;

  return (
    <>
      <PageHeader title="Tiền mừng & Chi phí" subtitle="Đối chiếu tiền mừng đã nhận với chi phí tiệc" />
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard title="Tiền mừng đã nhận" value={formatVnd(stats.giftTotal)} icon={<RedeemRounded />} tone="secondary" footer={`${stats.giftCount} phong bì, ${stats.giftPending} người hứa gửi`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Tiền mặt"
            value={formatVnd(stats.giftCash)}
            icon={<AccountBalanceRounded />}
            tone="info"
            progress={percent(stats.giftCash, stats.giftTotal)}
            footer={`Chuyển khoản ${formatCompactVnd(stats.giftTransfer)}`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Chi phí thực tế"
            value={formatVnd(stats.actualCost)}
            icon={<ReceiptLongRounded />}
            tone={stats.actualCost > stats.estimatedCost ? 'error' : 'warning'}
            progress={percent(stats.actualCost, stats.estimatedCost)}
            footer={`Dự kiến ${formatCompactVnd(stats.estimatedCost)}, đã trả ${formatCompactVnd(stats.paidCost)}`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Tiền mừng trừ chi phí"
            value={formatVnd(stats.balance)}
            icon={<SavingsRounded />}
            tone={stats.balance >= 0 ? 'success' : 'warning'}
            footer={stats.actualCost ? 'So với chi phí thực tế' : 'So với chi phí dự kiến'}
          />
        </Grid>
      </Grid>

      <Tabs value={showExpenses ? tab : 'gifts'} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab value="gifts" label="Tiền mừng" />
        {showExpenses && <Tab value="expenses" label="Chi phí tiệc" />}
      </Tabs>

      {showExpenses && tab === 'expenses' ? <ExpensesTab /> : <GiftsTab />}
    </>
  );
}

function GiftsTab() {
  const { data } = useData();
  const { can } = useSession();
  const [status, setStatus] = useState<GiftStatus | 'all'>('all');
  const [method, setMethod] = useState<PaymentMethod | 'all'>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Guest | null>(null);

  const guests = useMemo(() => data?.guests ?? [], [data]);
  const tableName = useMemo(() => new Map((data?.tables ?? []).map((t) => [t.id, t.name])), [data]);
  const received = guests.filter((g) => g.giftStatus === 'received');

  const rows = guests
    .filter((g) => (status === 'all' ? g.giftStatus !== 'none' || g.giftAmount > 0 : g.giftStatus === status))
    .filter((g) => method === 'all' || g.giftMethod === method)
    .filter((g) => !q || normalizeText(g.name).includes(normalizeText(q)))
    .sort((a, b) => b.giftAmount - a.giftAmount);

  const doExport = () =>
    exportCsv(`gifts-${stamp()}.csv`, rows, [
      { header: 'Họ tên', value: (g) => g.name },
      { header: 'Bên', value: (g) => SIDE_LABEL[g.side] },
      { header: 'Nhóm', value: (g) => GROUP_LABEL[g.group] },
      { header: 'Mâm', value: (g) => (g.tableId ? tableName.get(g.tableId) ?? '' : '') },
      { header: 'Số tiền', value: (g) => g.giftAmount },
      { header: 'Hình thức', value: (g) => METHOD_LABEL[g.giftMethod] },
      { header: 'Trạng thái', value: (g) => GIFT_STATUS_LABEL[g.giftStatus] },
      { header: 'Quà hiện vật', value: (g) => g.giftItem },
    ]);

  const giftColumns: GridColDef<Guest>[] = [
    {
      field: 'name',
      headerName: 'Khách',
      flex: 1.4,
      minWidth: 200,
      renderCell: ({ row: g }) => (
        <Stack justifyContent="center" sx={{ height: '100%' }}>
          <Typography variant="body2" fontWeight={600} noWrap>
            {g.name}
          </Typography>
          {g.giftItem && (
            <Typography variant="caption" color="text.secondary" noWrap>
              Quà: {g.giftItem}
            </Typography>
          )}
        </Stack>
      ),
    },
    { field: 'side', headerName: 'Bên / Nhóm', flex: 1, minWidth: 170, valueGetter: (_v, g) => `${SIDE_LABEL[g.side]}, ${GROUP_LABEL[g.group]}` },
    { field: 'tableId', headerName: 'Mâm', width: 110, valueGetter: (_v, g) => (g.tableId ? tableName.get(g.tableId) ?? '' : '—') },
    { field: 'giftMethod', headerName: 'Hình thức', width: 130, valueGetter: (_v, g) => METHOD_LABEL[g.giftMethod] },
    {
      field: 'giftStatus',
      headerName: 'Trạng thái',
      width: 130,
      valueGetter: (_v, g) => GIFT_STATUS_LABEL[g.giftStatus],
      renderCell: ({ row: g, value }) => (
        <Chip size="small" variant="outlined" label={value} color={g.giftStatus === 'received' ? 'success' : g.giftStatus === 'pending' ? 'warning' : 'default'} />
      ),
    },
    { field: 'giftAmount', headerName: 'Số tiền', type: 'number', width: 150, valueFormatter: (v: number) => (v ? formatVnd(v) : '—') },
    ...(can('gift:update')
      ? [
          {
            field: 'actions',
            type: 'actions',
            width: 56,
            getActions: ({ row }) => [<GridActionsCellItem key="edit" icon={<EditRounded />} label="Sửa tiền mừng" onClick={() => setEditing(row)} />],
          } satisfies GridColDef<Guest>,
        ]
      : []),
  ];

  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 4 }}>
        <GiftBreakdown title="Theo bên" rows={groupBy(received, (g) => SIDE_LABEL[g.side])} />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <GiftBreakdown title="Theo nhóm khách" rows={groupBy(received, (g) => GROUP_LABEL[g.group])} />
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <GiftBreakdown title="Theo mâm" rows={groupBy(received, (g) => (g.tableId ? tableName.get(g.tableId) ?? '?' : 'Chưa xếp'))} />
      </Grid>
      <Grid size={{ xs: 12 }}>
        <Card>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ p: 2 }}>
            <TextField placeholder="Tìm tên khách…" value={q} onChange={(e) => setQ(e.target.value)} sx={{ flex: 1 }} />
            <TextField select label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value as GiftStatus | 'all')} sx={{ minWidth: 150 }}>
              <MenuItem value="all">Có tiền mừng</MenuItem>
              {entries(GIFT_STATUS_LABEL).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label="Hình thức" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | 'all')} sx={{ minWidth: 150 }}>
              <MenuItem value="all">Tất cả</MenuItem>
              {entries(METHOD_LABEL).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="outlined" startIcon={<DownloadRounded />} onClick={doExport}>
              CSV
            </Button>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ px: 2, pb: 1.5 }}>
            <Chip label={`${rows.length} khách`} />
            <Chip color="secondary" label={`Tổng ${formatVnd(rows.reduce((a, g) => a + g.giftAmount, 0))}`} />
          </Stack>
          <DataGrid
            rows={rows}
            columns={giftColumns}
            autoHeight
            initialState={{ pagination: { paginationModel: { pageSize: 25 } }, sorting: { sortModel: [{ field: 'giftAmount', sort: 'desc' }] } }}
            slots={{ noRowsOverlay: () => null }}
          />
          {rows.length === 0 && <EmptyState title="Chưa có tiền mừng nào khớp" hint="Ghi nhận tiền mừng ở trang Khách mời hoặc bấm sửa ở đây." />}
        </Card>
      </Grid>
      <GuestFormDialog guest={editing} onClose={() => setEditing(null)} />
    </Grid>
  );
}

function ExpensesTab() {
  const { data, deleteExpense } = useData();
  const { can } = useSession();
  const [editing, setEditing] = useState<Expense | null>(null);
  const [toDelete, setToDelete] = useState<Expense | null>(null);
  const expenses = data?.expenses ?? [];
  const sum = (k: 'estimated' | 'actual' | 'paid') => expenses.reduce((a, e) => a + e[k], 0);
  const today = new Date().toISOString().slice(0, 10);

  const owedOf = (e: Expense) => Math.max(0, (e.actual || e.estimated) - e.paid);
  const money = (v: number) => (v ? formatVnd(v) : '—');
  const expenseColumns: GridColDef<Expense>[] = [
    {
      field: 'title',
      headerName: 'Khoản chi',
      flex: 1.4,
      minWidth: 200,
      renderCell: ({ row: e }) => (
        <Stack justifyContent="center" sx={{ height: '100%' }}>
          <Typography variant="body2" fontWeight={600} noWrap>
            {e.title}
          </Typography>
          {e.note && (
            <Typography variant="caption" color="text.secondary" noWrap>
              {e.note}
            </Typography>
          )}
        </Stack>
      ),
    },
    { field: 'category', headerName: 'Hạng mục', flex: 1, minWidth: 150, valueGetter: (_v, e) => EXPENSE_CATEGORY_LABEL[e.category] },
    { field: 'estimated', headerName: 'Dự kiến', type: 'number', width: 140, valueFormatter: money },
    {
      field: 'actual',
      headerName: 'Thực tế',
      type: 'number',
      width: 140,
      renderCell: ({ row: e }) => (
        <Typography variant="body2" color={e.actual > e.estimated ? 'error' : 'text.primary'}>
          {money(e.actual)}
        </Typography>
      ),
    },
    { field: 'paid', headerName: 'Đã trả', type: 'number', width: 140, valueFormatter: money },
    {
      field: 'owed',
      headerName: 'Còn phải trả',
      type: 'number',
      width: 150,
      valueGetter: (_v, e) => owedOf(e),
      renderCell: ({ row: e, value }) => {
        const overdue = value > 0 && !!e.dueDate && e.dueDate < today;
        return value ? <Chip size="small" variant="outlined" color={overdue ? 'error' : 'warning'} label={formatVnd(value)} /> : <Chip size="small" variant="outlined" color="success" label="Đủ" />;
      },
    },
    { field: 'dueDate', headerName: 'Hạn', width: 120, valueFormatter: (v: string) => (v ? formatDate(v) : '—') },
    ...(can('expense:manage')
      ? [
          {
            field: 'actions',
            type: 'actions',
            width: 96,
            getActions: ({ row }) => [
              <GridActionsCellItem key="edit" icon={<EditRounded />} label="Sửa" onClick={() => setEditing(row)} />,
              <GridActionsCellItem key="delete" icon={<DeleteOutlineRounded />} label="Xóa" onClick={() => setToDelete(row)} />,
            ],
          } satisfies GridColDef<Expense>,
        ]
      : []),
  ];

  return (
    <Card>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          {expenses.length} khoản chi
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<DownloadRounded />}
            onClick={() =>
              exportCsv(`expenses-${stamp()}.csv`, expenses, [
                { header: 'Khoản chi', value: (e) => e.title },
                { header: 'Hạng mục', value: (e) => EXPENSE_CATEGORY_LABEL[e.category] },
                { header: 'Dự kiến', value: (e) => e.estimated },
                { header: 'Thực tế', value: (e) => e.actual },
                { header: 'Đã trả', value: (e) => e.paid },
                { header: 'Hạn', value: (e) => e.dueDate },
                { header: 'Ghi chú', value: (e) => e.note },
              ])
            }
          >
            CSV
          </Button>
          {can('expense:manage') && (
            <Button variant="contained" startIcon={<AddRounded />} onClick={() => setEditing(blankExpense())}>
              Thêm khoản chi
            </Button>
          )}
        </Stack>
      </Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ px: 2, pb: 1.5 }}>
        <Chip label={`Dự kiến ${formatVnd(sum('estimated'))}`} />
        <Chip label={`Thực tế ${formatVnd(sum('actual'))}`} />
        <Chip color="success" variant="outlined" label={`Đã trả ${formatVnd(sum('paid'))}`} />
        <Chip color="warning" variant="outlined" label={`Còn phải trả ${formatVnd(expenses.reduce((a, e) => a + owedOf(e), 0))}`} />
      </Stack>
      <DataGrid rows={expenses} columns={expenseColumns} autoHeight hideFooter={expenses.length <= 25} slots={{ noRowsOverlay: () => null }} />
      {expenses.length === 0 && <EmptyState title="Chưa có khoản chi nào" hint="Thêm đặt cọc nhà hàng, hoa, chụp ảnh… để đối chiếu với tiền mừng." />}
      <ExpenseFormDialog expense={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!toDelete} title={`Xóa "${toDelete?.title}"?`} message="Khoản chi sẽ bị xóa vĩnh viễn." onClose={() => setToDelete(null)} onConfirm={() => toDelete && void deleteExpense(toDelete.id)} />
    </Card>
  );
}
