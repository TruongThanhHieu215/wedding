import type { Activity, Expense, Guest, GuestGroup, Side, Snapshot, WeddingTable } from '../../types';
import { normalizeGuest } from './shared';

const FAMILY = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'];
const MIDDLE = ['Văn', 'Thị', 'Minh', 'Thu', 'Đức', 'Ngọc', 'Quang', 'Thanh', 'Hải', 'Bảo'];
const GIVEN = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Hùng', 'Lan', 'Long', 'Mai', 'Nam', 'Phương', 'Quân', 'Sơn', 'Trang', 'Tuấn', 'Vy', 'Yến'];
const GROUPS: GuestGroup[] = ['family', 'family', 'friend', 'friend', 'colleague', 'neighbor', 'parentsFriend', 'vip'];

/** Small deterministic PRNG so the demo looks the same on every reload. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function createDemoSnapshot(): Snapshot {
  const rand = rng(20261212);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  const tables: WeddingTable[] = Array.from({ length: 10 }, (_, i) => ({
    id: `t${i + 1}`,
    name: `Mâm ${i + 1}`,
    zone: i < 2 ? 'Sảnh VIP' : i < 6 ? 'Sảnh A' : 'Sảnh B',
    capacity: 10,
    note: i === 0 ? 'Gần sân khấu' : '',
  }));

  const now = Date.now();
  const guests: Guest[] = Array.from({ length: 46 }, (_, i) => {
    const side: Side = i % 2 === 0 ? 'groom' : 'bride';
    const group = i < 4 ? 'vip' : pick(GROUPS);
    const r = rand();
    const rsvp = r < 0.62 ? 'confirmed' : r < 0.88 ? 'pending' : 'declined';
    const partySize = rand() < 0.55 ? 1 : rand() < 0.8 ? 2 : 3;
    const seated = rsvp !== 'declined' && rand() < 0.8;
    const gift = rsvp === 'confirmed' && rand() < 0.6;
    const amount = gift ? pick([300_000, 500_000, 500_000, 1_000_000, 2_000_000, 5_000_000]) : 0;
    return normalizeGuest({
      id: `g${i + 1}`,
      name: `${pick(FAMILY)} ${pick(MIDDLE)} ${pick(GIVEN)}`,
      phone: `09${Math.floor(10_000_000 + rand() * 89_999_999)}`,
      side,
      group,
      partySize,
      rsvp,
      invited: rsvp !== 'pending' || rand() < 0.5,
      // VIPs go to tables 1-2, everyone else fills 3-10 by side.
      tableId: seated ? (group === 'vip' ? `t${1 + (i % 2)}` : `t${3 + ((i * 7) % 8)}`) : null,
      vegetarian: rand() < 0.1,
      children: partySize > 2 ? 1 : 0,
      needsTransport: rand() < 0.08,
      note: '',
      giftAmount: amount,
      giftMethod: rand() < 0.55 ? 'transfer' : 'cash',
      giftStatus: gift ? 'received' : rsvp === 'confirmed' && rand() < 0.3 ? 'pending' : 'none',
      updatedAt: new Date(now - i * 3_600_000).toISOString(),
    });
  });

  const expenses: Expense[] = [
    { id: 'e1', title: 'Đặt cọc nhà hàng', category: 'venue', estimated: 30_000_000, actual: 30_000_000, paid: 30_000_000, dueDate: '2026-11-15', note: 'Cọc 30%' },
    { id: 'e2', title: 'Cỗ cưới (10 mâm)', category: 'catering', estimated: 45_000_000, actual: 0, paid: 0, dueDate: '2026-12-20', note: '4,5tr/mâm' },
    { id: 'e3', title: 'Hoa tươi & backdrop', category: 'decoration', estimated: 12_000_000, actual: 13_500_000, paid: 6_000_000, dueDate: '2026-12-18', note: '' },
    { id: 'e4', title: 'Chụp ảnh cưới + quay phim', category: 'photo', estimated: 18_000_000, actual: 18_000_000, paid: 9_000_000, dueDate: '2026-12-01', note: '' },
    { id: 'e5', title: 'Váy cưới & vest', category: 'attire', estimated: 10_000_000, actual: 8_500_000, paid: 8_500_000, dueDate: '2026-10-30', note: '' },
    { id: 'e6', title: 'Nhẫn cưới', category: 'ring', estimated: 15_000_000, actual: 16_200_000, paid: 16_200_000, dueDate: '2026-10-10', note: '' },
  ];

  const activities: Activity[] = guests.slice(0, 6).map((g, i) => ({
    id: `a${i}`,
    at: g.updatedAt,
    role: i % 2 ? 'manager' : 'admin',
    message: g.giftStatus === 'received' ? `Ghi nhận tiền mừng của ${g.name}` : `Cập nhật khách ${g.name}`,
  }));

  return {
    guests,
    tables,
    expenses,
    activities,
    settings: {
      coupleName: 'Huy & Nhung',
      eventDate: '2026-12-26',
      venue: 'Trung tâm tiệc cưới Hoa Sen, Hà Nội',
      defaultCapacity: 10,
      plannedGuests: 100,
      plannedTables: 10,
      pricePerTable: 4_500_000,
    },
  };
}
