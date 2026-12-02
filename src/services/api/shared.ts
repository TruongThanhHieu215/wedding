import { can } from '../../rbac/permissions';
import type { EventSettings, Guest, Role, SeatLookupResult, Snapshot, WeddingTable } from '../../types';
import { normalizeText } from '../../utils/format';
import { ACTION_PERMISSION, ApiError, type ApiAction } from './contract';

export const ROLE_RANK: Record<Role, number> = { user: 0, manager: 1, admin: 2 };

/** A PIN for `granted` may act as `requested` only if it is not a higher role. */
export function effectiveRole(requested: Role, granted: Role): Role {
  return ROLE_RANK[requested] <= ROLE_RANK[granted] ? requested : granted;
}

export function assertAllowed(action: ApiAction, role: Role, data: unknown) {
  const perm = ACTION_PERMISSION[action];
  if (perm && !can(role, perm)) throw new ApiError('FORBIDDEN', `Vai trò "${role}" không được phép thực hiện "${action}".`);
  if (action === 'guest.delete' && (data as { ids: string[] }).ids.length > 1 && !can(role, 'guest:bulkDelete')) {
    throw new ApiError('FORBIDDEN', 'Chỉ admin được xóa hàng loạt.');
  }
}

export const DEFAULT_SETTINGS: EventSettings = {
  coupleName: '',
  eventDate: '',
  venue: '',
  defaultCapacity: 10,
  plannedGuests: 0,
  plannedTables: 0,
  pricePerTable: 0,
};

export function normalizeGuest(g: Partial<Guest> & Pick<Guest, 'id' | 'name'>): Guest {
  return {
    phone: '',
    side: 'groom',
    group: 'other',
    rsvp: 'pending',
    invited: false,
    tableId: null,
    vegetarian: false,
    children: 0,
    needsTransport: false,
    note: '',
    checkedIn: false,
    checkedInCount: 0,
    giftMethod: 'cash',
    giftStatus: 'none',
    giftItem: '',
    ...g,
    partySize: Math.max(1, Math.round(Number(g.partySize) || 1)),
    giftAmount: Math.max(0, Math.round(Number(g.giftAmount) || 0)),
    updatedAt: g.updatedAt || new Date().toISOString(),
  };
}

export function validateGuest(g: Guest) {
  if (!g.name.trim()) throw new ApiError('VALIDATION', 'Tên khách không được để trống.');
}

/** What a read-only user gets: the snapshot minus guest identities and all money. */
export function snapshotForRole(s: Snapshot, role: Role): Snapshot {
  if (can(role, 'guest:list') && can(role, 'gift:view')) return s;
  return {
    ...s,
    // Users get guest rows only so dashboard counts work; identities and gifts are stripped.
    guests: s.guests.map((g, i) => ({
      ...normalizeGuest({ id: `anon_${i}`, name: '' }),
      side: g.side,
      group: g.group,
      partySize: g.partySize,
      rsvp: g.rsvp,
      tableId: g.tableId,
      checkedIn: g.checkedIn,
    })),
    expenses: can(role, 'expense:view') ? s.expenses : [],
    activities: [],
  };
}

export function lookupSeat(query: string, guests: Guest[], tables: WeddingTable[]): SeatLookupResult[] {
  const q = normalizeText(query.trim());
  const digits = query.replace(/\D/g, '');
  if (q.length < 2) return [];
  const byId = new Map(tables.map((t) => [t.id, t]));
  return guests
    .filter((g) => normalizeText(g.name).includes(q) || (digits.length >= 4 && g.phone.replace(/\D/g, '').endsWith(digits)))
    .slice(0, 10)
    .map((g) => {
      const t = g.tableId ? byId.get(g.tableId) : undefined;
      return { name: g.name, side: g.side, tableName: t?.name ?? null, zone: t?.zone || null };
    });
}
