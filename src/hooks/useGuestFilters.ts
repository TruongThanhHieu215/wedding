import { useMemo, useState } from 'react';
import type { Guest, GuestGroup, Side, WeddingTable } from '../types';
import { normalizeText } from '../utils/format';

/** Quick views shown as chips above the guest list; each answers one planning question. */
export type GuestView = 'all' | 'pending' | 'unseated' | 'notInvited' | 'arrived' | 'declined';

export const GUEST_VIEW_LABEL: Record<GuestView, string> = {
  all: 'Tất cả',
  pending: 'Chờ xác nhận',
  unseated: 'Chưa xếp mâm',
  notInvited: 'Chưa gửi thiệp',
  arrived: 'Đã đến',
  declined: 'Không đến',
};

export const isGuestView = (v: string | null): v is GuestView => !!v && v in GUEST_VIEW_LABEL;

export function matchesView(g: Guest, view: GuestView, tableIds: Set<string>): boolean {
  switch (view) {
    case 'pending':
      return g.rsvp === 'pending';
    case 'unseated':
      return g.rsvp !== 'declined' && (!g.tableId || !tableIds.has(g.tableId));
    case 'notInvited':
      return !g.invited;
    case 'arrived':
      return g.checkedIn;
    case 'declined':
      return g.rsvp === 'declined';
    default:
      return true;
  }
}

export interface GuestFilters {
  q: string;
  side: Side | 'all';
  group: GuestGroup | 'all';
  view: GuestView;
}

export const EMPTY_FILTERS: GuestFilters = { q: '', side: 'all', group: 'all', view: 'all' };

export function useGuestFilters(guests: Guest[], tables: WeddingTable[], initial: Partial<GuestFilters> = {}) {
  const [filters, setFilters] = useState<GuestFilters>({ ...EMPTY_FILTERS, ...initial });
  const tableIds = useMemo(() => new Set(tables.map((t) => t.id)), [tables]);

  // Search + side + group narrow the list first; view counts are computed on that base.
  const base = useMemo(() => {
    const q = normalizeText(filters.q.trim());
    const digits = filters.q.replace(/\D/g, '');
    return guests
      .filter((g) => {
        if (filters.side !== 'all' && g.side !== filters.side) return false;
        if (filters.group !== 'all' && g.group !== filters.group) return false;
        if (!q) return true;
        return normalizeText(g.name).includes(q) || normalizeText(g.note).includes(q) || (digits.length >= 3 && g.phone.includes(digits));
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [guests, filters.q, filters.side, filters.group]);

  const filtered = useMemo(() => base.filter((g) => matchesView(g, filters.view, tableIds)), [base, filters.view, tableIds]);

  const viewCounts = useMemo(() => {
    const counts = {} as Record<GuestView, number>;
    for (const v of Object.keys(GUEST_VIEW_LABEL) as GuestView[]) counts[v] = base.filter((g) => matchesView(g, v, tableIds)).length;
    return counts;
  }, [base, tableIds]);

  const active = Object.entries(filters).some(([k, v]) => v !== EMPTY_FILTERS[k as keyof GuestFilters]);

  return {
    filters,
    setFilter: <K extends keyof GuestFilters>(k: K, v: GuestFilters[K]) => setFilters((f) => ({ ...f, [k]: v })),
    reset: () => setFilters(EMPTY_FILTERS),
    filtered,
    viewCounts,
    active,
  };
}
