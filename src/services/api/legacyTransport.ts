import type { EventSettings, Guest, GuestGroup, Role, RsvpStatus, Side, Snapshot, WeddingTable } from '../../types';
import { ApiError, type ApiAction, type ApiActions, type ApiRequest, type Transport } from './contract';
import { postJson, withRetry } from './http';
import { DEFAULT_SETTINGS, assertAllowed, effectiveRole, lookupSeat, normalizeGuest, snapshotForRole } from './shared';

/**
 * Adapter for the already-deployed "Sổ khách mời cưới" script.
 * Its doPost takes {fn, pin, args} and returns {ok, result | error}; the script
 * prepends `pin` to args itself. Known functions: getAll(side), saveGuests(guests[]),
 * patchGuest(id, patch), deleteGuest(id), saveSettings(settings, side).
 *
 * That backend has no tables/expenses sheets: tables are derived from
 * settings.tables × settings.perTable, and expenses are not supported.
 */
type LegacySide = 'trai' | 'gai';
type LegacyGuest = Record<string, unknown> & { id: string; side?: LegacySide };
type LegacySettings = Record<string, unknown> & { tables?: number; perTable?: number; couple?: string; date?: string; weddingDate?: string; place?: string; price?: number };
/** `appRole` is added by the Netlify proxy (netlify/functions/sheet.mts) from the signed-in account. */
interface LegacyAll { role?: string; appRole?: Role; side?: LegacySide; guests?: LegacyGuest[]; settings?: LegacySettings }

const GROUP_FROM_LEGACY: Record<string, GuestGroup> = {
  'Họ hàng': 'family',
  'Bạn bè': 'friend',
  'Đồng nghiệp': 'colleague',
  'Hàng xóm': 'neighbor',
  'Bạn của bố mẹ': 'parentsFriend',
  Khác: 'other',
};
const GROUP_TO_LEGACY = Object.fromEntries(Object.entries(GROUP_FROM_LEGACY).map(([k, v]) => [v, k])) as Record<GuestGroup, string>;
const RSVP_FROM: Record<string, RsvpStatus> = { cho: 'pending', den: 'confirmed', khong: 'declined' };
const RSVP_TO: Record<RsvpStatus, string> = { pending: 'cho', confirmed: 'den', declined: 'khong' };
const sideFrom = (s: unknown): Side => (s === 'gai' ? 'bride' : 'groom');
const sideTo = (s: Side): LegacySide => (s === 'bride' ? 'gai' : 'trai');

export class LegacyGasTransport implements Transport {
  /** Original rows keyed by id, so unknown legacy fields survive a save. */
  private raw = new Map<string, LegacyGuest>();
  private rawSettings = new Map<LegacySide, LegacySettings>();
  private grantedRole: Role = 'manager';
  private sides: LegacySide[] = ['trai'];
  private cache: Snapshot | null = null;

  constructor(
    private url: string,
    private timeoutMs: number,
  ) {}

  private username = '';

  private async fn<T>(name: string, pin: string, args: unknown[], read: boolean): Promise<T> {
    // `username` is ignored by the script itself and used by the proxy to check the login.
    const res = (await withRetry(() => postJson(this.url, { fn: name, pin, args, username: this.username }, this.timeoutMs), read ? 1 : 0)) as {
      ok: boolean;
      result?: T;
      error?: string;
      message?: string;
    };
    if (!res?.ok) {
      const msg = res?.error ?? 'ERR';
      // The script (and the proxy, for a bad login) answer exactly "PIN".
      if (msg.trim() === 'PIN') throw new ApiError('AUTH', 'Sai tên đăng nhập hoặc mật khẩu.');
      // The proxy is up but has no Sheet connection yet: treat like an unreachable backend so reads fall back to demo data.
      if (msg === 'NOT_CONFIGURED') throw new ApiError('BAD_RESPONSE', res.message ?? 'Chưa kết nối Google Sheet.');
      throw new ApiError('SERVER', msg);
    }
    return res.result as T;
  }

  async send<A extends ApiAction>(req: ApiRequest<A>): Promise<{ data: ApiActions[A]['res']; role: Role }> {
    if (req.username !== this.username) this.cache = null; // another account signed in
    this.username = req.username ?? '';
    if (req.action === 'bootstrap' || req.action === 'ping' || !this.cache) await this.load(req.pin);
    const role = effectiveRole(req.role, this.grantedRole);
    assertAllowed(req.action, role, req.data);
    const data = (await this.handle(req, role)) as ApiActions[A]['res'];
    return { data, role };
  }

  private async load(pin: string) {
    const first = await this.fn<LegacyAll>('getAll', pin, ['trai'], true);
    // Legacy role "all" = couple (both sides). Anything else is a per-side PIN.
    // Behind the proxy, the account's role decides instead.
    this.grantedRole = first.appRole ?? (first.role === 'all' ? 'admin' : 'manager');
    const all: LegacyAll[] = [first];
    if (first.role === 'all') {
      all.push(await this.fn<LegacyAll>('getAll', pin, ['gai'], true));
      this.sides = ['trai', 'gai'];
    } else {
      this.sides = [first.side ?? 'trai'];
    }

    this.raw.clear();
    const guests: Guest[] = [];
    all.forEach((part, i) => {
      const side = part.side ?? this.sides[i];
      this.rawSettings.set(side, part.settings ?? {});
      for (const g of part.guests ?? []) {
        this.raw.set(g.id, { ...g, side: g.side ?? side });
        guests.push(fromLegacy({ ...g, side: g.side ?? side }));
      }
    });

    const s = this.rawSettings.get(this.sides[0]) ?? {};
    const capacity = Number(s.perTable) || 10;
    const tableCount = Math.max(1, Number(s.tables) || 1);
    const tables: WeddingTable[] = Array.from({ length: tableCount }, (_, i) => ({
      id: String(i + 1),
      name: `Mâm ${i + 1}`,
      zone: '',
      capacity,
      note: '',
    }));
    const settings: EventSettings = {
      ...DEFAULT_SETTINGS,
      coupleName: String(s.couple ?? ''),
      eventDate: String(s.weddingDate || s.date || ''),
      venue: String(s.place ?? ''),
      defaultCapacity: capacity,
      plannedTables: tableCount,
      plannedGuests: tableCount * capacity,
      pricePerTable: Number(s.price) || 0,
    };
    this.cache = { guests, tables, expenses: [], activities: [], settings };
  }

  private async handle(req: ApiRequest, role: Role): Promise<unknown> {
    const c = this.cache!;
    switch (req.action) {
      case 'ping':
        return { version: 'legacy' };
      case 'bootstrap':
        return snapshotForRole(c, role);
      case 'seat.lookup':
        return lookupSeat((req.data as { query: string }).query, c.guests, c.tables);

      case 'guest.upsert':
      case 'guest.bulkUpsert': {
        const list = (Array.isArray(req.data) ? req.data : [req.data]) as Guest[];
        const rows = list.map((g) => toLegacy(normalizeGuest(g), this.raw.get(g.id)));
        // Legacy saveGuests is batched by 100 rows in its own UI; mirror that.
        for (let i = 0; i < rows.length; i += 100) await this.fn('saveGuests', req.pin, [rows.slice(i, i + 100)], false);
        rows.forEach((r) => this.raw.set(r.id, r));
        const saved = rows.map(fromLegacy);
        for (const g of saved) {
          const i = c.guests.findIndex((x) => x.id === g.id);
          if (i < 0) c.guests.push(g);
          else c.guests[i] = g;
        }
        return Array.isArray(req.data) ? saved : saved[0];
      }
      case 'guest.delete': {
        const { ids } = req.data as { ids: string[] };
        for (const id of ids) await this.fn('deleteGuest', req.pin, [id], false);
        c.guests = c.guests.filter((g) => !ids.includes(g.id));
        return { ids };
      }

      case 'settings.save': {
        const s = req.data as EventSettings;
        for (const side of this.sides) {
          const merged: LegacySettings = {
            ...this.rawSettings.get(side),
            couple: s.coupleName,
            weddingDate: s.eventDate,
            place: s.venue,
            perTable: s.defaultCapacity,
            tables: s.plannedTables,
            price: s.pricePerTable,
          };
          await this.fn('saveSettings', req.pin, [merged, side], false);
          this.rawSettings.set(side, merged);
        }
        this.cache = null; // tables derive from settings; force reload next call
        return s;
      }

      case 'table.upsert':
      case 'table.delete':
        throw new ApiError('NOT_SUPPORTED', 'Backend legacy không có danh sách mâm riêng — đổi "Số mâm" và "Sức chứa" trong Cài đặt.');
      case 'expense.upsert':
      case 'expense.delete':
        throw new ApiError('NOT_SUPPORTED', 'Backend legacy chưa hỗ trợ chi phí. Hãy deploy apps-script/Code.gs (protocol v2).');
    }
    return undefined;
  }
}

function fromLegacy(g: LegacyGuest): Guest {
  const money = Number(g.giftMoney) || 0;
  return normalizeGuest({
    id: g.id,
    name: String(g.name ?? ''),
    phone: String(g.phone ?? ''),
    side: sideFrom(g.side),
    group: GROUP_FROM_LEGACY[String(g.group)] ?? 'other',
    partySize: Number(g.people) || 1,
    rsvp: RSVP_FROM[String(g.rsvp)] ?? 'pending',
    invited: !!g.invited,
    tableId: g.table ? String(g.table) : null,
    note: String(g.note ?? ''),
    checkedIn: !!g.arrived,
    checkedInCount: Number(g.arrivedCount) || 0,
    giftAmount: money,
    giftItem: String(g.giftItem ?? ''),
    giftStatus: money > 0 || g.giftItem ? 'received' : 'none',
    giftMethod: 'cash',
  });
}

function toLegacy(g: Guest, prev?: LegacyGuest): LegacyGuest {
  return {
    ...prev,
    id: g.id,
    side: sideTo(g.side),
    name: g.name,
    phone: g.phone,
    group: GROUP_TO_LEGACY[g.group] ?? 'Khác',
    people: g.partySize,
    rsvp: RSVP_TO[g.rsvp],
    invited: g.invited,
    table: g.tableId ?? '',
    note: g.note,
    arrived: g.checkedIn,
    arrivedCount: g.checkedInCount,
    giftMoney: g.giftAmount,
    giftItem: g.giftItem,
  };
}
