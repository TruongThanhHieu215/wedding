import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { apiClient, ApiError, type ClientState } from '../services/api/apiClient';
import type { ApiAction, ApiActions } from '../services/api/contract';
import type { EventSettings, Expense, Guest, SeatLookupResult, Snapshot, WeddingTable } from '../types';
import { useNotify } from './NotifyContext';
import { useSession } from './SessionContext';

interface DataValue {
  data: Snapshot | null;
  loading: boolean;
  error: ApiError | null;
  client: ClientState;
  reload: () => Promise<void>;
  saveGuest: (g: Guest, msg?: string) => Promise<boolean>;
  saveGuests: (gs: Guest[], msg?: string) => Promise<boolean>;
  deleteGuests: (ids: string[]) => Promise<boolean>;
  saveTable: (t: WeddingTable) => Promise<boolean>;
  deleteTable: (id: string) => Promise<boolean>;
  saveExpense: (e: Expense) => Promise<boolean>;
  deleteExpense: (id: string) => Promise<boolean>;
  saveSettings: (s: EventSettings) => Promise<boolean>;
  lookupSeat: (query: string) => Promise<SeatLookupResult[]>;
}

const DataContext = createContext<DataValue | null>(null);

const upsert = <T extends { id: string }>(list: T[], items: T[]) => {
  const next = [...list];
  for (const item of items) {
    const i = next.findIndex((x) => x.id === item.id);
    if (i < 0) next.push(item);
    else next[i] = item;
  }
  return next;
};

export function DataProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const notify = useNotify();
  const client = useSyncExternalStore(
    (cb) => apiClient.subscribe(cb),
    () => apiClient.snapshot,
  );
  const [data, setData] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const loadSeq = useRef(0);
  const dataRef = useRef(data);
  dataRef.current = data;

  // Every backend gets the login; the Netlify proxy and the v2 server check it.
  const creds = useMemo(
    () => ({ role: session.role, username: session.username, pin: session.pin }),
    [session.role, session.username, session.pin],
  );
  const signedIn = session.signedIn;
  const signOutRef = useRef(session.signOut);
  signOutRef.current = session.signOut;

  /** The server rejected the login: back to the login screen. */
  const onAuthError = useCallback(() => {
    notify('Sai tên đăng nhập hoặc mật khẩu trên máy chủ. Vui lòng đăng nhập lại.', 'error');
    signOutRef.current();
  }, [notify]);

  const reload = useCallback(async () => {
    const seq = ++loadSeq.current;
    if (!signedIn) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.call('bootstrap', null, creds);
      if (seq !== loadSeq.current) return; // a newer load superseded this one
      setData(res.data);
      session.confirmRole(creds.role, res.role);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      const err = e as ApiError;
      setError(err);
      if (err.code === 'AUTH') onAuthError();
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
    // Deliberately not depending on `session`: its identity changes on every update,
    // and confirmRole itself updates the session, which would reload in a loop.
  }, [creds, client.source, signedIn, onAuthError]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Runs a write, applies the result locally, and reports success/failure as a toast. */
  const run = useCallback(
    async <A extends ApiAction>(action: A, payload: ApiActions[A]['req'], apply: (s: Snapshot, res: ApiActions[A]['res']) => Snapshot, okMsg?: string) => {
      try {
        const res = await apiClient.call(action, payload, creds);
        setData((s) => (s ? apply(s, res.data) : s));
        if (okMsg) notify(okMsg);
        return true;
      } catch (e) {
        const err = e as ApiError;
        if (err.code === 'AUTH') onAuthError();
        else notify(err.message || 'Có lỗi xảy ra', 'error');
        return false;
      }
    },
    [creds, notify, onAuthError],
  );

  /**
   * Guest writes show immediately (check-in at the door can't wait for a 2s Apps Script
   * round-trip) and are reverted guest-by-guest if the server rejects them.
   */
  const saveGuestsOptimistic = useCallback(
    async (items: Guest[], action: 'guest.upsert' | 'guest.bulkUpsert', msg: string) => {
      const current = dataRef.current?.guests ?? [];
      const before = new Map(items.map((g) => [g.id, current.find((x) => x.id === g.id)]));
      setData((s) => (s ? { ...s, guests: upsert(s.guests, items) } : s));
      const ok =
        action === 'guest.upsert'
          ? await run('guest.upsert', items[0], (s, r) => ({ ...s, guests: upsert(s.guests, [r]) }), msg)
          : await run('guest.bulkUpsert', items, (s, r) => ({ ...s, guests: upsert(s.guests, r) }), msg);
      if (!ok) {
        setData((s) => {
          if (!s) return s;
          const restored = s.guests.flatMap((g) => (before.has(g.id) ? (before.get(g.id) ? [before.get(g.id)!] : []) : [g]));
          return { ...s, guests: restored };
        });
      }
      return ok;
    },
    [run],
  );

  const value = useMemo<DataValue>(
    () => ({
      data,
      loading,
      error,
      client,
      reload,
      saveGuest: (g, msg = 'Đã lưu khách mời') => saveGuestsOptimistic([g], 'guest.upsert', msg),
      saveGuests: (gs, msg = `Đã cập nhật ${gs.length} khách`) => saveGuestsOptimistic(gs, 'guest.bulkUpsert', msg),
      deleteGuests: (ids) =>
        run('guest.delete', { ids }, (s, r) => ({ ...s, guests: s.guests.filter((g) => !r.ids.includes(g.id)) }), `Đã xóa ${ids.length} khách`),
      saveTable: (t) => run('table.upsert', t, (s, r) => ({ ...s, tables: upsert(s.tables, [r]) }), `Đã lưu ${t.name}`),
      deleteTable: (id) =>
        run(
          'table.delete',
          { id },
          (s) => ({ ...s, tables: s.tables.filter((t) => t.id !== id), guests: s.guests.map((g) => (g.tableId === id ? { ...g, tableId: null } : g)) }),
          'Đã xóa mâm',
        ),
      saveExpense: (e) => run('expense.upsert', e, (s, r) => ({ ...s, expenses: upsert(s.expenses, [r]) }), 'Đã lưu chi phí'),
      deleteExpense: (id) => run('expense.delete', { id }, (s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }), 'Đã xóa chi phí'),
      saveSettings: async (st) => {
        const ok = await run('settings.save', st, (s, r) => ({ ...s, settings: r }), 'Đã lưu cấu hình');
        // Legacy backend derives tables from settings, so refresh to pick them up.
        if (ok && client.source === 'legacy') void reload();
        return ok;
      },
      lookupSeat: async (query) => {
        try {
          return (await apiClient.call('seat.lookup', { query }, creds)).data;
        } catch (e) {
          notify((e as ApiError).message, 'error');
          return [];
        }
      },
    }),
    [data, loading, error, client, reload, run, saveGuestsOptimistic, creds, notify],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
