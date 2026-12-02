import type { Permission } from '../../rbac/permissions';
import type { EventSettings, Expense, Guest, Role, SeatLookupResult, Snapshot, WeddingTable } from '../../types';

/**
 * Every call is one POST with this envelope. The same shape is implemented by
 * the mock backend (in-browser) and apps-script/Code.gs (server).
 */
export interface ApiRequest<A extends ApiAction = ApiAction> {
  action: A;
  /** Role the client wants to act as. The server caps it at the role the PIN grants. */
  role: Role;
  pin: string;
  /** Login name; lets the v2 server check the password against that role's PIN. */
  username?: string;
  data: ApiActions[A]['req'];
  requestId: string;
}

export type ApiResponse<T = unknown> =
  | { ok: true; data: T; role: Role; serverTime: string }
  | { ok: false; error: { code: ApiErrorCode; message: string } };

export interface ApiActions {
  ping: { req: null; res: { version: string } };
  bootstrap: { req: null; res: Snapshot };
  'guest.upsert': { req: Guest; res: Guest };
  'guest.bulkUpsert': { req: Guest[]; res: Guest[] };
  'guest.delete': { req: { ids: string[] }; res: { ids: string[] } };
  'table.upsert': { req: WeddingTable; res: WeddingTable };
  'table.delete': { req: { id: string }; res: { id: string } };
  'expense.upsert': { req: Expense; res: Expense };
  'expense.delete': { req: { id: string }; res: { id: string } };
  'settings.save': { req: EventSettings; res: EventSettings };
  'seat.lookup': { req: { query: string }; res: SeatLookupResult[] };
}

export type ApiAction = keyof ApiActions;

/** Permission required per action. `guest.delete` with >1 id additionally needs guest:bulkDelete. */
export const ACTION_PERMISSION: Record<ApiAction, Permission | null> = {
  ping: null,
  bootstrap: 'dashboard:view',
  'guest.upsert': 'guest:update',
  'guest.bulkUpsert': 'guest:update',
  'guest.delete': 'guest:delete',
  'table.upsert': 'table:manage',
  'table.delete': 'table:manage',
  'expense.upsert': 'expense:manage',
  'expense.delete': 'expense:manage',
  'settings.save': 'settings:event',
  'seat.lookup': 'seat:lookup',
};

/** Actions safe to retry and to serve from mock data when the server is unreachable. */
export const READ_ACTIONS: ReadonlySet<ApiAction> = new Set(['ping', 'bootstrap', 'seat.lookup']);

export type ApiErrorCode =
  | 'NETWORK'
  | 'TIMEOUT'
  | 'BAD_RESPONSE'
  | 'AUTH'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'NOT_SUPPORTED'
  | 'VALIDATION'
  | 'SERVER';

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Errors that mean "could not reach a working backend", as opposed to a rejected request. */
  get isConnectivity() {
    return this.code === 'NETWORK' || this.code === 'TIMEOUT' || this.code === 'BAD_RESPONSE';
  }
}

export interface Transport {
  send<A extends ApiAction>(req: ApiRequest<A>): Promise<{ data: ApiActions[A]['res']; role: Role }>;
}
