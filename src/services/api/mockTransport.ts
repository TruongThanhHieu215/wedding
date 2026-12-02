import type { Activity, Role, Snapshot } from '../../types';
import { newId } from '../../utils/format';
import { ApiError, type ApiAction, type ApiActions, type ApiRequest, type Transport } from './contract';
import { createDemoSnapshot } from './mockData';
import { assertAllowed, lookupSeat, normalizeGuest, snapshotForRole, validateGuest } from './shared';

// Bump the version whenever seed data changes so browsers drop their cached demo copy.
const STORAGE_KEY = 'wm.mockDb.v2';
const LATENCY_MS = 250;

/**
 * In-browser backend with the same contract and permission checks as Code.gs.
 * Data persists in localStorage so demo edits survive a reload.
 */
export class MockTransport implements Transport {
  private db: Snapshot = load();

  async send<A extends ApiAction>(req: ApiRequest<A>): Promise<{ data: ApiActions[A]['res']; role: Role }> {
    await new Promise((r) => setTimeout(r, LATENCY_MS));
    // Demo mode trusts the requested role; there is nothing secret to protect in the browser.
    const role = req.role;
    assertAllowed(req.action, role, req.data);
    const data = this.handle(req.action, req.data, role) as ApiActions[A]['res'];
    if (req.action !== 'ping' && req.action !== 'bootstrap' && req.action !== 'seat.lookup') save(this.db);
    return { data: structuredClone(data), role };
  }

  reset() {
    this.db = createDemoSnapshot();
    save(this.db);
  }

  private log(role: Role, message: string) {
    const a: Activity = { id: newId('a'), at: new Date().toISOString(), role, message };
    this.db.activities = [a, ...this.db.activities].slice(0, 50);
  }

  private handle(action: ApiAction, data: unknown, role: Role): unknown {
    const db = this.db;
    switch (action) {
      case 'ping':
        return { version: 'mock-1' };
      case 'bootstrap':
        return snapshotForRole(db, role);
      case 'seat.lookup':
        return lookupSeat((data as { query: string }).query, db.guests, db.tables);

      case 'guest.upsert':
      case 'guest.bulkUpsert': {
        const list = (Array.isArray(data) ? data : [data]).map((g) => normalizeGuest({ ...g, updatedAt: new Date().toISOString() }));
        list.forEach(validateGuest);
        for (const g of list) {
          const i = db.guests.findIndex((x) => x.id === g.id);
          if (i < 0) db.guests.push(g);
          else db.guests[i] = g;
        }
        this.log(role, list.length === 1 ? `Cập nhật khách ${list[0].name}` : `Cập nhật ${list.length} khách`);
        return Array.isArray(data) ? list : list[0];
      }
      case 'guest.delete': {
        const ids = new Set((data as { ids: string[] }).ids);
        db.guests = db.guests.filter((g) => !ids.has(g.id));
        this.log(role, `Xóa ${ids.size} khách`);
        return { ids: [...ids] };
      }

      case 'table.upsert': {
        const t = data as Snapshot['tables'][number];
        if (!t.name.trim()) throw new ApiError('VALIDATION', 'Tên mâm không được để trống.');
        const i = db.tables.findIndex((x) => x.id === t.id);
        if (i < 0) db.tables.push(t);
        else db.tables[i] = t;
        this.log(role, `Cập nhật ${t.name}`);
        return t;
      }
      case 'table.delete': {
        const { id } = data as { id: string };
        db.tables = db.tables.filter((t) => t.id !== id);
        // Unseat guests rather than leave dangling references.
        db.guests = db.guests.map((g) => (g.tableId === id ? { ...g, tableId: null } : g));
        this.log(role, 'Xóa một mâm');
        return { id };
      }

      case 'expense.upsert': {
        const e = data as Snapshot['expenses'][number];
        const i = db.expenses.findIndex((x) => x.id === e.id);
        if (i < 0) db.expenses.push(e);
        else db.expenses[i] = e;
        this.log(role, `Cập nhật chi phí "${e.title}"`);
        return e;
      }
      case 'expense.delete': {
        const { id } = data as { id: string };
        db.expenses = db.expenses.filter((e) => e.id !== id);
        return { id };
      }

      case 'settings.save':
        db.settings = data as Snapshot['settings'];
        this.log(role, 'Cập nhật cấu hình sự kiện');
        return db.settings;
    }
  }
}

function load(): Snapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Snapshot;
  } catch {
    /* fall through to a fresh demo */
  }
  const s = createDemoSnapshot();
  save(s);
  return s;
}

function save(s: Snapshot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* quota or private mode: keep working in memory */
  }
}
