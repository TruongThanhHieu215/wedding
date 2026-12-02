import { useCallback } from 'react';
import { useData } from '../contexts/DataContext';
import { useNotify } from '../contexts/NotifyContext';
import type { Guest } from '../types';

/**
 * Marks a guest as arrived (or not) and offers an undo in the toast, since check-in
 * happens fast at the door and mis-taps are common.
 */
export function useCheckIn() {
  const { saveGuest } = useData();
  const notify = useNotify();

  const apply = useCallback(
    (g: Guest, on: boolean) =>
      // An empty message suppresses the generic toast; we show our own with an undo.
      saveGuest({ ...g, checkedIn: on, checkedInCount: on ? g.partySize : 0, rsvp: on ? 'confirmed' : g.rsvp }, ''),
    [saveGuest],
  );

  return useCallback(
    async (g: Guest, on: boolean) => {
      const ok = await apply(g, on);
      if (ok) notify(on ? `Đã đón ${g.name}` : `Đã bỏ check-in ${g.name}`, 'success', { label: 'Hoàn tác', onClick: () => void saveGuest(g, '') });
      return ok;
    },
    [apply, notify, saveGuest],
  );
}
