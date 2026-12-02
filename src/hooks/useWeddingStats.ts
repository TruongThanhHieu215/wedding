import { useMemo } from 'react';
import type { Guest, Snapshot, WeddingTable } from '../types';

export interface TableLoad {
  table: WeddingTable;
  guests: Guest[];
  seated: number;
  overCapacity: boolean;
}

/** Heads a guest occupies at a table. Declined guests don't take a seat. */
export const seatsOf = (g: Guest) => (g.rsvp === 'declined' ? 0 : g.partySize);

export function computeTableLoads(guests: Guest[], tables: WeddingTable[]): TableLoad[] {
  return tables.map((table) => {
    const at = guests.filter((g) => g.tableId === table.id);
    const seated = at.reduce((a, g) => a + seatsOf(g), 0);
    return { table, guests: at, seated, overCapacity: seated > table.capacity };
  });
}

export function useWeddingStats(data: Snapshot | null) {
  return useMemo(() => {
    if (!data) return null;
    const { guests, tables, expenses, settings } = data;

    const heads = (list: Guest[]) => list.reduce((a, g) => a + g.partySize, 0);
    const confirmed = guests.filter((g) => g.rsvp === 'confirmed');
    const pending = guests.filter((g) => g.rsvp === 'pending');
    const declined = guests.filter((g) => g.rsvp === 'declined');
    const attending = guests.filter((g) => g.rsvp !== 'declined');

    const loads = computeTableLoads(guests, tables);
    const capacity = tables.reduce((a, t) => a + t.capacity, 0);
    const seated = loads.reduce((a, l) => a + l.seated, 0);
    const unseatedGuests = attending.filter((g) => !g.tableId || !tables.some((t) => t.id === g.tableId));

    const received = guests.filter((g) => g.giftStatus === 'received');
    const giftTotal = received.reduce((a, g) => a + g.giftAmount, 0);
    const giftCash = received.filter((g) => g.giftMethod === 'cash').reduce((a, g) => a + g.giftAmount, 0);

    const estimatedFromExpenses = expenses.reduce((a, e) => a + e.estimated, 0);
    // With no expense rows (e.g. legacy backend), estimate catering from price per table.
    const estimatedCost = estimatedFromExpenses || settings.pricePerTable * tables.length;
    const actualCost = expenses.reduce((a, e) => a + (e.actual || 0), 0);
    const paidCost = expenses.reduce((a, e) => a + e.paid, 0);

    return {
      guestCount: guests.length,
      totalHeads: heads(guests),
      confirmedHeads: heads(confirmed),
      pendingHeads: heads(pending),
      declinedHeads: heads(declined),
      confirmed: confirmed.length,
      pending: pending.length,
      declined: declined.length,
      checkedInHeads: guests.filter((g) => g.checkedIn).reduce((a, g) => a + (g.checkedInCount || g.partySize), 0),
      tableCount: tables.length,
      capacity,
      seated,
      overCapacityTables: loads.filter((l) => l.overCapacity),
      loads,
      unseatedGuests,
      unseatedHeads: heads(unseatedGuests),
      giftTotal,
      giftCash,
      giftTransfer: giftTotal - giftCash,
      giftCount: received.length,
      giftPending: guests.filter((g) => g.giftStatus === 'pending').length,
      estimatedCost,
      actualCost,
      paidCost,
      balance: giftTotal - (actualCost || estimatedCost),
    };
  }, [data]);
}

export type WeddingStats = NonNullable<ReturnType<typeof useWeddingStats>>;
